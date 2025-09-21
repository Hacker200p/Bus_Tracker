const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Calculate ETA for a specific stop
router.get('/stop/:stopId', async (req, res) => {
  try {
    const stopId = req.params.stopId;
    
    // Get stop details
    const stopResult = await pool.query(`
      SELECT s.*, r.name as route_name
      FROM stops s
      JOIN routes r ON s.route_id = r.id
      WHERE s.id = $1
    `, [stopId]);
    
    if (stopResult.rows.length === 0) {
      return res.status(404).json({ error: 'Stop not found' });
    }
    
    const stop = stopResult.rows[0];
    
    // Get buses on this route with their current positions
    const busesResult = await pool.query(`
      SELECT b.*, 
             p.lat as current_lat, 
             p.lon as current_lon, 
             p.timestamp as last_update
      FROM buses b
      LEFT JOIN LATERAL (
        SELECT lat, lon, timestamp
        FROM positions
        WHERE bus_id = b.id
        ORDER BY timestamp DESC
        LIMIT 1
      ) p ON true
      WHERE b.route_id = $1 AND b.is_active = true
      ORDER BY s.order_index
    `, [stop.route_id]);
    
    // Get all stops on this route ordered by position
    const routeStopsResult = await pool.query(`
      SELECT * FROM stops 
      WHERE route_id = $1 
      ORDER BY order_index
    `, [stop.route_id]);
    
    const routeStops = routeStopsResult.rows;
    const currentStopIndex = routeStops.findIndex(s => s.id == stopId);
    
    const etaData = [];
    
    for (const bus of busesResult.rows) {
      if (!bus.current_lat || !bus.current_lon) continue;
      
      // Find which stop the bus is closest to
      let closestStopIndex = 0;
      let minDistance = Infinity;
      
      for (let i = 0; i < routeStops.length; i++) {
        const distance = calculateDistance(
          bus.current_lat, bus.current_lon,
          routeStops[i].lat, routeStops[i].lon
        );
        if (distance < minDistance) {
          minDistance = distance;
          closestStopIndex = i;
        }
      }
      
      // Calculate ETA based on stops remaining
      let stopsRemaining;
      if (closestStopIndex <= currentStopIndex) {
        stopsRemaining = currentStopIndex - closestStopIndex;
      } else {
        // Bus has passed the stop, calculate for next loop
        stopsRemaining = routeStops.length - closestStopIndex + currentStopIndex;
      }
      
      // Estimate 2 minutes per stop (can be made more sophisticated)
      const etaMinutes = Math.max(0, stopsRemaining * 2);
      
      etaData.push({
        bus_id: bus.id,
        bus_number: bus.bus_number,
        current_position: {
          lat: bus.current_lat,
          lon: bus.current_lon
        },
        closest_stop: routeStops[closestStopIndex].name,
        stops_remaining: stopsRemaining,
        eta_minutes: etaMinutes,
        last_update: bus.last_update
      });
    }
    
    res.json({
      stop: stop,
      eta_data: etaData.sort((a, b) => a.eta_minutes - b.eta_minutes)
    });
    
  } catch (error) {
    console.error('Error calculating ETA:', error);
    res.status(500).json({ error: 'Failed to calculate ETA' });
  }
});

// Helper function to calculate distance between two points
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of the Earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c; // Distance in km
  return distance;
}

module.exports = router;

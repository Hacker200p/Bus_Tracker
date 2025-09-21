const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get all active buses with their current positions
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT b.*, 
             r.name as route_name,
             p.lat, p.lon, p.timestamp as last_position_time
      FROM buses b
      JOIN routes r ON b.route_id = r.id
      LEFT JOIN LATERAL (
        SELECT lat, lon, timestamp
        FROM positions
        WHERE bus_id = b.id
        ORDER BY timestamp DESC
        LIMIT 1
      ) p ON true
      WHERE b.is_active = true
      ORDER BY b.bus_number
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching buses:', error);
    res.status(500).json({ error: 'Failed to fetch buses' });
  }
});

// Get buses for a specific route
router.get('/route/:routeId', async (req, res) => {
  try {
    const routeId = req.params.routeId;
    const result = await pool.query(`
      SELECT b.*, 
             r.name as route_name,
             p.lat, p.lon, p.timestamp as last_position_time
      FROM buses b
      JOIN routes r ON b.route_id = r.id
      LEFT JOIN LATERAL (
        SELECT lat, lon, timestamp
        FROM positions
        WHERE bus_id = b.id
        ORDER BY timestamp DESC
        LIMIT 1
      ) p ON true
      WHERE b.route_id = $1 AND b.is_active = true
      ORDER BY b.bus_number
    `, [routeId]);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching route buses:', error);
    res.status(500).json({ error: 'Failed to fetch route buses' });
  }
});

// Get bus position history
router.get('/:busId/positions', async (req, res) => {
  try {
    const busId = req.params.busId;
    const limit = req.query.limit || 50;
    
    const result = await pool.query(`
      SELECT lat, lon, timestamp
      FROM positions
      WHERE bus_id = $1
      ORDER BY timestamp DESC
      LIMIT $2
    `, [busId, limit]);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching bus positions:', error);
    res.status(500).json({ error: 'Failed to fetch bus positions' });
  }
});

module.exports = router;

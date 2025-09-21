const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get all routes
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.*, 
             COUNT(DISTINCT s.id) as stop_count,
             COUNT(DISTINCT b.id) as bus_count
      FROM routes r
      LEFT JOIN stops s ON r.id = s.route_id
      LEFT JOIN buses b ON r.id = b.route_id AND b.is_active = true
      GROUP BY r.id, r.name, r.created_at
      ORDER BY r.name
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching routes:', error);
    res.status(500).json({ error: 'Failed to fetch routes' });
  }
});

// Get route details with stops
router.get('/:id', async (req, res) => {
  try {
    const routeId = req.params.id;
    
    const routeResult = await pool.query('SELECT * FROM routes WHERE id = $1', [routeId]);
    if (routeResult.rows.length === 0) {
      return res.status(404).json({ error: 'Route not found' });
    }

    const stopsResult = await pool.query(`
      SELECT * FROM stops 
      WHERE route_id = $1 
      ORDER BY order_index
    `, [routeId]);

    const busesResult = await pool.query(`
      SELECT * FROM buses 
      WHERE route_id = $1 AND is_active = true
    `, [routeId]);

    res.json({
      route: routeResult.rows[0],
      stops: stopsResult.rows,
      buses: busesResult.rows
    });
  } catch (error) {
    console.error('Error fetching route details:', error);
    res.status(500).json({ error: 'Failed to fetch route details' });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// List schedules with bus and route info; filters by route or date range
router.get('/', async (req, res) => {
  try {
    const { route_id, from, to } = req.query;
    const params = [];
    const where = [];
    if (route_id) { params.push(route_id); where.push(`s.route_id = $${params.length}`); }
    if (from) { params.push(from); where.push(`s.departure_time >= $${params.length}`); }
    if (to) { params.push(to); where.push(`s.departure_time <= $${params.length}`); }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const result = await pool.query(`
      SELECT s.*, b.bus_number, b.seat_count, r.name AS route_name
      FROM schedules s
      JOIN buses b ON s.bus_id = b.id
      JOIN routes r ON s.route_id = r.id
      ${whereSql}
      ORDER BY s.departure_time ASC
    `, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Error listing schedules:', err);
    res.status(500).json({ error: 'Failed to list schedules' });
  }
});

// Create schedule
router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const { bus_id, route_id, departure_time, arrival_time, status } = req.body;
    await client.query('BEGIN');
    const insert = await client.query(`
      INSERT INTO schedules (bus_id, route_id, departure_time, arrival_time, status)
      VALUES ($1,$2,$3,$4,COALESCE($5,'scheduled'))
      RETURNING *
    `, [bus_id, route_id, departure_time, arrival_time, status]);
    await client.query('COMMIT');
    res.status(201).json(insert.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating schedule:', err);
    res.status(500).json({ error: 'Failed to create schedule' });
  } finally {
    client.release();
  }
});

// Update schedule status/times
router.patch('/:id', async (req, res) => {
  const { id } = req.params;
  const { departure_time, arrival_time, status } = req.body;
  try {
    const result = await pool.query(`
      UPDATE schedules SET 
        departure_time = COALESCE($1, departure_time),
        arrival_time = COALESCE($2, arrival_time),
        status = COALESCE($3, status)
      WHERE id = $4
      RETURNING *
    `, [departure_time, arrival_time, status, id]);
    if (!result.rows.length) return res.status(404).json({ error: 'Schedule not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating schedule:', err);
    res.status(500).json({ error: 'Failed to update schedule' });
  }
});

// Get availability summary for a schedule (booked vs available)
router.get('/:id/availability', async (req, res) => {
  try {
    const { id } = req.params;
    const scheduleRes = await pool.query(`
      SELECT s.id, b.seat_count FROM schedules s JOIN buses b ON s.bus_id = b.id WHERE s.id = $1
    `, [id]);
    if (!scheduleRes.rows.length) return res.status(404).json({ error: 'Schedule not found' });
    const { seat_count } = scheduleRes.rows[0];
    const bookedRes = await pool.query(`
      SELECT COUNT(*)::int AS booked
      FROM bookings
      WHERE schedule_id = $1 AND status = 'booked'
    `, [id]);
    const booked = bookedRes.rows[0].booked;
    res.json({ schedule_id: Number(id), total_seats: seat_count, booked_seats: booked, available_seats: seat_count - booked });
  } catch (err) {
    console.error('Error fetching availability:', err);
    res.status(500).json({ error: 'Failed to fetch availability' });
  }
});

module.exports = router;



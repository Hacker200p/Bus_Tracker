const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { redisClient } = require('../config/redis');
const { io } = require('../server');

function seatKey(scheduleId) {
  return `schedule:${scheduleId}:bookedSeats`;
}

// Helper to warm seat cache from DB
async function ensureSeatCache(scheduleId) {
  const key = seatKey(scheduleId);
  const exists = await redisClient.exists(key);
  if (!exists) {
    const rows = await pool.query(
      `SELECT seat_number FROM bookings WHERE schedule_id = $1 AND status = 'booked'`,
      [scheduleId]
    );
    if (rows.rows.length) {
      await redisClient.sAdd(key, rows.rows.map(r => String(r.seat_number)));
    } else {
      await redisClient.sAdd(key, []);
    }
    await redisClient.expire(key, 60 * 10); // 10 minutes TTL
  }
}

// Get seat map for a schedule
router.get('/schedule/:scheduleId/seats', async (req, res) => {
  try {
    const { scheduleId } = req.params;
    const info = await pool.query(
      `SELECT b.seat_count FROM schedules s JOIN buses b ON s.bus_id = b.id WHERE s.id = $1`,
      [scheduleId]
    );
    if (!info.rows.length) return res.status(404).json({ error: 'Schedule not found' });
    const seatCount = info.rows[0].seat_count;
    await ensureSeatCache(scheduleId);
    const booked = await redisClient.sMembers(seatKey(scheduleId));
    const bookedSet = new Set(booked.map(Number));
    const seats = Array.from({ length: seatCount }, (_, i) => i + 1).map(n => ({
      seat_number: n,
      status: bookedSet.has(n) ? 'booked' : 'available'
    }));
    res.json({ schedule_id: Number(scheduleId), seats });
  } catch (err) {
    console.error('Error fetching seats:', err);
    res.status(500).json({ error: 'Failed to fetch seats' });
  }
});

// Create a booking (transactional + double-booking prevention)
router.post('/', async (req, res) => {
  const client = await pool.connect();
  try {
    const { user_id, schedule_id, seat_number } = req.body;
    if (!user_id || !schedule_id || !seat_number) {
      return res.status(400).json({ error: 'user_id, schedule_id, seat_number are required' });
    }

    // Redis optimistic check before DB
    await ensureSeatCache(schedule_id);
    const wasAdded = await redisClient.sAdd(seatKey(schedule_id), String(seat_number));
    if (wasAdded === 0) {
      return res.status(409).json({ error: 'Seat already booked' });
    }

    await client.query('BEGIN');
    // Lock schedule row to avoid race conditions across app instances
    const scheduleRes = await client.query('SELECT s.id, b.id as bus_id FROM schedules s JOIN buses b ON s.bus_id = b.id WHERE s.id = $1 FOR UPDATE', [schedule_id]);
    if (!scheduleRes.rows.length) {
      await client.query('ROLLBACK');
      await redisClient.sRem(seatKey(schedule_id), String(seat_number));
      return res.status(404).json({ error: 'Schedule not found' });
    }
    const { bus_id } = scheduleRes.rows[0];

    // Insert booking (will fail on unique constraint if duplicate)
    const insert = await client.query(
      `INSERT INTO bookings (user_id, bus_id, schedule_id, seat_number, status)
       VALUES ($1,$2,$3,$4,'booked') RETURNING *`,
      [user_id, bus_id, schedule_id, seat_number]
    );
    await client.query('COMMIT');

    const booking = insert.rows[0];

    // Emit WebSocket seat update to schedule room
    io.emit('seat-update', { schedule_id, seat_number, status: 'booked', booking_id: booking.id });

    res.status(201).json(booking);
  } catch (err) {
    await client.query('ROLLBACK');
    // If DB failed, remove from Redis set to avoid phantom booking
    const { schedule_id, seat_number } = req.body || {};
    if (schedule_id && seat_number) {
      await redisClient.sRem(seatKey(schedule_id), String(seat_number));
    }
    console.error('Error creating booking:', err);
    if (err && err.code === '23505') {
      return res.status(409).json({ error: 'Seat already booked' });
    }
    res.status(500).json({ error: 'Failed to create booking' });
  } finally {
    client.release();
  }
});

// Cancel a booking
router.post('/:id/cancel', async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    await client.query('BEGIN');
    const bk = await client.query('SELECT * FROM bookings WHERE id = $1 FOR UPDATE', [id]);
    if (!bk.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Booking not found' });
    }
    const booking = bk.rows[0];
    if (booking.status !== 'booked') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Booking not active' });
    }
    const upd = await client.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *", [id]);
    await client.query('COMMIT');

    await redisClient.sRem(seatKey(booking.schedule_id), String(booking.seat_number));
    io.emit('seat-update', { schedule_id: booking.schedule_id, seat_number: booking.seat_number, status: 'cancelled', booking_id: booking.id });

    res.json(upd.rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error cancelling booking:', err);
    res.status(500).json({ error: 'Failed to cancel booking' });
  } finally {
    client.release();
  }
});

// Booking history for user
router.get('/user/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const rows = await pool.query(`
      SELECT bk.*, b.bus_number, r.name AS route_name, s.departure_time, s.arrival_time
      FROM bookings bk
      JOIN schedules s ON bk.schedule_id = s.id
      JOIN buses b ON bk.bus_id = b.id
      JOIN routes r ON s.route_id = r.id
      WHERE bk.user_id = $1
      ORDER BY bk.created_at DESC
    `, [userId]);
    res.json(rows.rows);
  } catch (err) {
    console.error('Error fetching booking history:', err);
    res.status(500).json({ error: 'Failed to fetch booking history' });
  }
});

// Analytics: most booked seats and buses
router.get('/analytics/summary', async (_req, res) => {
  try {
    const mostSeats = await pool.query(`
      SELECT seat_number, COUNT(*)::int AS times
      FROM bookings
      WHERE status = 'booked'
      GROUP BY seat_number
      ORDER BY times DESC
      LIMIT 10
    `);
    const mostBuses = await pool.query(`
      SELECT bus_id, COUNT(*)::int AS bookings
      FROM bookings
      WHERE status = 'booked'
      GROUP BY bus_id
      ORDER BY bookings DESC
      LIMIT 10
    `);
    const peakTimes = await pool.query(`
      SELECT date_trunc('hour', created_at) AS hour, COUNT(*)::int AS bookings
      FROM bookings
      GROUP BY hour
      ORDER BY hour DESC
      LIMIT 48
    `);
    res.json({ most_booked_seats: mostSeats.rows, most_booked_buses: mostBuses.rows, peak_booking_times: peakTimes.rows });
  } catch (err) {
    console.error('Error fetching analytics:', err);
    res.status(500).json({ error: 'Failed to fetch analytics' });
  }
});

module.exports = router;



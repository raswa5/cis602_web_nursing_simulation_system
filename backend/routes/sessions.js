
// Read-only views across scheduled sessions: calendar and teaching lists.

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser } = require('../middleware/auth');

// Optional date_from/date_to (YYYY-MM-DD) filter.
router.get('/calendar', authenticateUser, async (req, res) => {
  try {
    const { date_from, date_to } = req.query;

    let sql = `
      SELECT
        sd.session_detail_id,
        s.session_id,
        s.name,
        s.description,
        s.category,
        sd.session_date,
        sd.start_time,
        sd.end_time,
        sd.max_students,
        sd.status,
        u.name AS instructor_name,
        (SELECT GROUP_CONCAT(r.room_name ORDER BY r.room_name SEPARATOR ', ')
           FROM session_detail_rooms sdr JOIN rooms r ON sdr.room_id = r.room_id
          WHERE sdr.session_detail_id = sd.session_detail_id) AS room_names
      FROM session_details sd
      JOIN sessions s ON sd.session_id = s.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
    `;
    const params = [];
    const where = [];

    if (date_from) { where.push('sd.session_date >= ?'); params.push(date_from); }
    if (date_to)   { where.push('sd.session_date <= ?'); params.push(date_to); }

    if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
    sql += ' ORDER BY sd.session_date ASC, sd.start_time ASC';

    const rows = await db.query(sql, params);
    console.log(`User ${req.user.user_id} viewed calendar`);
    res.json(rows || []);
  } catch (error) {
    console.error('Calendar fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch calendar' });
  }
});

// Admin view of every session with enrollment and unread-feedback counts.
router.get('/all-teaching-sessions', authenticateUser, async (req, res) => {
  try {
    const user_role = req.user?.role;

    if (user_role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const rows = await db.query(`
      SELECT
        sd.session_detail_id,
        ses.name as session_name,
        ses.description as session_description,
        sd.session_date,
        sd.start_time,
        sd.end_time,
        sd.max_students,
        sd.status,
        u.name AS instructor_name,
        u.role AS instructor_role,
        COUNT(DISTINCT e.enrollment_id) as enrolled_count,
        COUNT(DISTINCT CASE WHEN e.feedback_submitted = TRUE THEN e.enrollment_id END) as feedback_count,
        COUNT(DISTINCT CASE WHEN e.feedback_submitted = TRUE AND f.viewed_at IS NULL THEN e.enrollment_id END) as unread_count
      FROM session_details sd
      JOIN sessions ses ON sd.session_id = ses.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
      LEFT JOIN session_enrollments e ON sd.session_detail_id = e.session_detail_id
      LEFT JOIN session_feedback f ON e.enrollment_id = f.enrollment_id
      GROUP BY sd.session_detail_id, ses.name, ses.description, sd.session_date,
               sd.start_time, sd.end_time, sd.max_students, sd.status, u.name, u.role
      ORDER BY sd.session_date ASC, sd.start_time ASC
    `);
    
    for (let session of rows) {
      const rooms = await db.query(`
        SELECT r.room_id, r.room_name, r.room_type, r.location, sdr.room_purpose
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = ?
      `, [session.session_detail_id]);
      
      session.rooms = rooms || [];
    }
    
    res.json(rows || []);
  } catch (error) {
    console.error('Fetch all teaching sessions error:', error);
    res.status(500).json({ error: 'Failed to fetch teaching sessions' });
  }
});

// Sessions the caller instructs; any role may instruct (including students).
router.get('/my-teaching-sessions', authenticateUser, async (req, res) => {
  try {
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const rows = await db.query(`
      SELECT
        sd.session_detail_id,
        ses.name as session_name,
        ses.description as session_description,
        sd.session_date,
        sd.start_time,
        sd.end_time,
        sd.max_students,
        sd.status,
        sd.user_id,
        u.name AS instructor_name,
        u.role AS instructor_role,
        COUNT(DISTINCT e.enrollment_id) as enrolled_count,
        COUNT(DISTINCT CASE WHEN e.feedback_submitted = TRUE THEN e.enrollment_id END) as feedback_count,
        COUNT(DISTINCT CASE WHEN e.feedback_submitted = TRUE AND f.viewed_at IS NULL THEN e.enrollment_id END) as unread_count
      FROM session_details sd
      JOIN sessions ses ON sd.session_id = ses.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
      LEFT JOIN session_enrollments e ON sd.session_detail_id = e.session_detail_id
      LEFT JOIN session_feedback f ON e.enrollment_id = f.enrollment_id
      WHERE sd.user_id = ?
      GROUP BY sd.session_detail_id, ses.name, ses.description, sd.session_date,
               sd.start_time, sd.end_time, sd.max_students, sd.status, sd.user_id, u.name, u.role
      ORDER BY sd.session_date ASC, sd.start_time ASC
    `, [user_id]);
    
    for (let session of rows) {
      const rooms = await db.query(`
        SELECT r.room_id, r.room_name, r.room_type, r.location, sdr.room_purpose
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = ?
      `, [session.session_detail_id]);
      
      session.rooms = rooms || [];
    }
    
    res.json(rows || []);
  } catch (error) {
    console.error('Fetch teaching sessions error:', error);
    res.status(500).json({ error: 'Failed to fetch teaching sessions' });
  }
});

module.exports = router;


// Handle session-related API requests

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser } = require('../middleware/auth');


// Get all sessions for calendar and lists
router.get('/', authenticateUser, async (req, res) => {
  try {
    const rows = await db.query(`
      SELECT
        s.session_id,
        s.name,
        s.description,
        s.session_date,
        s.start_time,
        s.end_time,
        s.max_students,
        s.status,
        s.room_id,
        r.room_name,
        u.name AS instructor_name
      FROM sessions s
      LEFT JOIN rooms r ON s.room_id = r.room_id
      LEFT JOIN users u ON s.user_id = u.user_id
      ORDER BY s.session_date ASC, s.start_time ASC
    `);
    console.log(`✅ User ${req.user.user_id} viewed session page`);
    res.json(rows || []);
  } catch (error) {
    console.error('❌ Fetch sessions error:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

// Calendar view with optional date range
router.get('/calendar', authenticateUser, async (req, res) => {
  try {
    const { date_from, date_to } = req.query;

    let sql = `
      SELECT
        sd.session_detail_id,
        s.session_id,
        s.name,
        s.description,
        sd.session_date,
        sd.start_time,
        sd.end_time,
        sd.max_students,
        sd.status,
        u.name AS instructor_name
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
    console.log(`✅ User ${req.user.user_id} viewed calendar`);
    res.json(rows || []);
  } catch (error) {
    console.error('❌ Calendar fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch calendar' });
  }
});

// Browse open sessions only (optional)
router.get('/browse', authenticateUser, async (req, res) => {
  try {
    const rows = await db.query(`
      SELECT 
        s.session_id,
        s.name,
        s.description,
        s.session_date,
        s.start_time,
        s.end_time,
        s.max_students,
        s.status,
        r.room_name,
        u.name AS instructor_name
      FROM sessions s
      LEFT JOIN rooms r ON s.room_id = r.room_id
      LEFT JOIN users u ON s.user_id = u.user_id
      WHERE s.status = 'open'
      ORDER BY s.session_date ASC, s.start_time ASC
    `);
    console.log(`✅ Browsed ${rows?.length || 0} open sessions by ${req.user.user_id}`);
    res.json(rows || []);
  } catch (error) {
    console.error('❌ Browse fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

// Get sessions where current user is the instructor (faculty/students who created sessions)
// Get all teaching sessions (for admin to see all sessions with feedback counts)
router.get('/all-teaching-sessions', authenticateUser, async (req, res) => {
  try {
    const user_role = req.user?.role;

    // Only admins can view all sessions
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
    
    // Get rooms for each session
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
    console.error('❌ Fetch all teaching sessions error:', error);
    res.status(500).json({ error: 'Failed to fetch teaching sessions' });
  }
});

router.get('/my-teaching-sessions', authenticateUser, async (req, res) => {
  try {
    const user_id = req.user?.user_id;

    // Allow faculty, admin, and students to view sessions they created/teach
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
               sd.start_time, sd.end_time, sd.max_students, sd.status, u.name, u.role
      ORDER BY sd.session_date ASC, sd.start_time ASC
    `, [user_id]);
    
    // Get rooms for each session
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
    console.error('❌ Fetch teaching sessions error:', error);
    res.status(500).json({ error: 'Failed to fetch teaching sessions' });
  }
});

/* ========================== READ ========================== */

// Get one session by id (used by api.js:getSessionById)
router.get('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await db.query(
      `
      SELECT
        s.session_id,
        s.name,
        s.description,
        s.session_date,
        s.start_time,
        s.end_time,
        s.status,
        s.room_id,
        r.room_name,
        s.user_id,
        u.name AS instructor_name
      FROM sessions s
      LEFT JOIN rooms r ON s.room_id = r.room_id
      LEFT JOIN users u ON s.user_id = u.user_id
      WHERE s.session_id = ?
      `,
      [id]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error('❌ Get session error:', error);
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

/* ========================== CREATE ========================== */

// Create session (used by api.js:createSession)
// Assumes req.user is set by authenticateUser; you may restrict to admins/instructors
router.post('/', authenticateUser, async (req, res) => {
  try {
    console.log('🔵 POST /api/sessions - Creating new session:', req.body);
    const { name, description, session_date, start_time, end_time, status, room_id, instructor_name, max_students } = req.body;
    const creator_user_id = req.user?.user_id; // instructor/admin creating it

    if (!name || !session_date || !start_time || !end_time) {
      return res.status(400).json({ error: 'Missing required fields: name, session_date, start_time, end_time' });
    }

    // If instructor_name is provided (admin selecting instructor), find the corresponding user_id
    let session_user_id = creator_user_id; // Default to creator
    if (instructor_name) {
      const instructorResult = await db.query(
        'SELECT user_id FROM users WHERE name = ? AND role = ?',
        [instructor_name, 'faculty']
      );
      if (instructorResult.length > 0) {
        session_user_id = instructorResult[0].user_id;
      }
    }

    // ==================== CONFLICT DETECTION ====================
    console.log('🔍 Checking conflicts for:', { room_id, session_date, start_time, end_time, session_user_id });
    
    // Check for room conflicts (same room, same date, overlapping time)
    if (room_id) {
      const roomConflicts = await db.query(`
        SELECT s.session_id, s.name, s.start_time, s.end_time, r.room_name
        FROM sessions s
        LEFT JOIN rooms r ON s.room_id = r.room_id
        WHERE s.room_id = ?
        AND s.session_date = ?
        AND s.status != 'cancelled'
        AND (
          (s.start_time < ? AND s.end_time > ?) OR
          (s.start_time < ? AND s.end_time > ?) OR
          (s.start_time >= ? AND s.end_time <= ?)
        )
      `, [room_id, session_date, end_time, start_time, end_time, start_time, start_time, end_time]);

      console.log('📅 Room conflicts found:', roomConflicts?.length || 0);

      if (roomConflicts && roomConflicts.length > 0) {
        console.log('❌ BLOCKING: Room conflict detected!', roomConflicts[0]);
        return res.status(409).json({
          error: 'Room conflict detected',
          message: `Room "${roomConflicts[0].room_name}" is already booked from ${roomConflicts[0].start_time} to ${roomConflicts[0].end_time} for session "${roomConflicts[0].title}"`,
          conflictingSession: roomConflicts[0]
        });
      }
      console.log('✅ No room conflicts - proceeding');
    }

    // Check for instructor conflicts (same instructor, same date, overlapping time)
    if (session_user_id) {
      const instructorConflicts = await db.query(`
        SELECT s.session_id, s.name, s.start_time, s.end_time, u.name as instructor_name
        FROM sessions s
        LEFT JOIN users u ON s.user_id = u.user_id
        WHERE s.user_id = ?
        AND s.session_date = ?
        AND s.status != 'cancelled'
        AND (
          (s.start_time < ? AND s.end_time > ?) OR
          (s.start_time < ? AND s.end_time > ?) OR
          (s.start_time >= ? AND s.end_time <= ?)
        )
      `, [session_user_id, session_date, end_time, start_time, end_time, start_time, start_time, end_time]);

      if (instructorConflicts && instructorConflicts.length > 0) {
        return res.status(409).json({
          error: 'Instructor conflict detected',
          message: `Instructor "${instructorConflicts[0].instructor_name}" is already teaching from ${instructorConflicts[0].start_time} to ${instructorConflicts[0].end_time} for session "${instructorConflicts[0].name}"`,
          conflictingSession: instructorConflicts[0]
        });
      }
    }

    const result = await db.query(
      `
      INSERT INTO sessions (title, scenario, session_date, start_time, end_time, status, room_id, user_id, max_students)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [name, description || null, session_date, start_time, end_time, status || 'scheduled', room_id || null, session_user_id || null, max_students || 12]
    );

    const insertedId = result.insertId ?? (Array.isArray(result) ? result[0]?.insertId : undefined);

    const created = await db.query(
      `
      SELECT
        s.session_id, s.name, s.description, s.session_date, s.start_time, s.end_time, s.max_students, s.status,
        s.room_id, r.room_name, u.name AS instructor_name
      FROM sessions s
      LEFT JOIN rooms r ON s.room_id = r.room_id
      LEFT JOIN users u ON s.user_id = u.user_id
      WHERE s.session_id = ?
      `,
      [insertedId]
    );

    console.log(`✅ Session created: ${insertedId} (${name}) by ${req.user.user_id}`);
    res.status(201).json(created?.[0] || { session_id: insertedId, name, session_date, start_time, end_time, status });
  } catch (error) {
    console.error('❌ Create session error:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

/* ========================== UPDATE ========================== */

router.put('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, scenario, session_date, start_time, end_time, status, room_id, instructor_name, max_students } = req.body;

    // Get current session data for conflict checking
    const currentSession = await db.query('SELECT * FROM sessions WHERE session_id = ?', [id]);
    if (!currentSession || currentSession.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const current = currentSession[0];
    const newDate = session_date || current.session_date;
    const newStartTime = start_time || current.start_time;
    const newEndTime = end_time || current.end_time;
    const newRoomId = room_id !== undefined ? room_id : current.room_id;
    const newStatus = status || current.status;

    // Determine new instructor user_id
    let newUserId = current.user_id;
    if (instructor_name !== undefined) {
      const instructorResult = await db.query(
        'SELECT user_id FROM users WHERE name = ? AND role = ?',
        [instructor_name, 'faculty']
      );
      if (instructorResult.length > 0) {
        newUserId = instructorResult[0].user_id;
      }
    }

    // ==================== CONFLICT DETECTION ====================
    // Only check conflicts if schedule/room/instructor is changing and session is not cancelled
    if ((session_date || start_time || end_time || room_id !== undefined || instructor_name !== undefined) && newStatus !== 'cancelled') {
      
      // Check for room conflicts (exclude current session)
      if (newRoomId) {
        const roomConflicts = await db.query(`
          SELECT s.session_id, s.title, s.start_time, s.end_time, r.room_name
          FROM sessions s
          LEFT JOIN rooms r ON s.room_id = r.room_id
          WHERE s.room_id = ?
          AND s.session_date = ?
          AND s.status != 'cancelled'
          AND s.session_id != ?
          AND (
            (s.start_time < ? AND s.end_time > ?) OR
            (s.start_time < ? AND s.end_time > ?) OR
            (s.start_time >= ? AND s.end_time <= ?)
          )
        `, [newRoomId, newDate, id, newEndTime, newStartTime, newEndTime, newStartTime, newStartTime, newEndTime]);

        if (roomConflicts && roomConflicts.length > 0) {
          return res.status(409).json({
            error: 'Room conflict detected',
            message: `Room "${roomConflicts[0].room_name}" is already booked from ${roomConflicts[0].start_time} to ${roomConflicts[0].end_time} for session "${roomConflicts[0].title}"`,
            conflictingSession: roomConflicts[0]
          });
        }
      }

      // Check for instructor conflicts (exclude current session)
      if (newUserId) {
        const instructorConflicts = await db.query(`
          SELECT s.session_id, s.title, s.start_time, s.end_time, u.name as instructor_name
          FROM sessions s
          LEFT JOIN users u ON s.user_id = u.user_id
          WHERE s.user_id = ?
          AND s.session_date = ?
          AND s.status != 'cancelled'
          AND s.session_id != ?
          AND (
            (s.start_time < ? AND s.end_time > ?) OR
            (s.start_time < ? AND s.end_time > ?) OR
            (s.start_time >= ? AND s.end_time <= ?)
          )
        `, [newUserId, newDate, id, newEndTime, newStartTime, newEndTime, newStartTime, newStartTime, newEndTime]);

        if (instructorConflicts && instructorConflicts.length > 0) {
          return res.status(409).json({
            error: 'Instructor conflict detected',
            message: `Instructor "${instructorConflicts[0].instructor_name}" is already teaching from ${instructorConflicts[0].start_time} to ${instructorConflicts[0].end_time} for session "${instructorConflicts[0].title}"`,
            conflictingSession: instructorConflicts[0]
          });
        }
      }
    }

    // Build dynamic update query based on provided fields
    const updates = [];
    const values = [];

    if (title !== undefined) {
      updates.push('title = ?');
      values.push(title);
    }
    if (scenario !== undefined) {
      updates.push('scenario = ?');
      values.push(scenario);
    }
    if (session_date !== undefined) {
      updates.push('session_date = ?');
      values.push(session_date);
    }
    if (start_time !== undefined) {
      updates.push('start_time = ?');
      values.push(start_time);
    }
    if (end_time !== undefined) {
      updates.push('end_time = ?');
      values.push(end_time);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      values.push(status);
    }
    if (room_id !== undefined) {
      updates.push('room_id = ?');
      values.push(room_id);
    }
    if (max_students !== undefined) {
      updates.push('max_students = ?');
      values.push(max_students);
    }

    // If instructor_name is provided, find the corresponding user_id
    if (instructor_name !== undefined) {
      const instructorResult = await db.query(
        'SELECT user_id FROM users WHERE name = ? AND role = ?',
        [instructor_name, 'faculty']
      );
      if (instructorResult.length > 0) {
        updates.push('user_id = ?');
        values.push(instructorResult[0].user_id);
      }
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(id);

    const result = await db.query(
      `UPDATE sessions SET ${updates.join(', ')} WHERE session_id = ?`,
      values
    );

    const affected = result.affectedRows ?? (Array.isArray(result) ? result[0]?.affectedRows : undefined);
    if (!affected) return res.status(404).json({ error: 'Session not found' });

    const updated = await db.query(
      `
      SELECT
        s.session_id, s.name, s.description, s.session_date, s.start_time, s.end_time, s.status, s.max_students,
        s.room_id, r.room_name, u.name AS instructor_name
      FROM sessions s
      LEFT JOIN rooms r ON s.room_id = r.room_id
      LEFT JOIN users u ON s.user_id = u.user_id
      WHERE s.session_id = ?
      `,
      [id]
    );

    res.json(updated?.[0] || { message: 'Session updated', session_id: id });
  } catch (error) {
    console.error('❌ Update session error:', error);
    res.status(500).json({ error: 'Failed to update session' });
  }
});

/* ========================== DELETE ========================== */

router.delete('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    // Transaction: remove enrollments first if no FK cascade
    await db.query('START TRANSACTION');
    await db.query('DELETE FROM session_enrollments WHERE session_id = ?', [id]);

    const result = await db.query('DELETE FROM sessions WHERE session_id = ?', [id]);
    const affected = result.affectedRows ?? (Array.isArray(result) ? result[0]?.affectedRows : undefined);

    if (!affected) {
      await db.query('ROLLBACK');
      return res.status(404).json({ error: 'Session not found' });
    }

    await db.query('COMMIT');
    res.json({ message: 'Session deleted successfully', session_id: id });
  } catch (error) {
    console.error('❌ Delete session error:', error);
    try { await db.query('ROLLBACK'); } catch {}
    res.status(500).json({ error: 'Failed to delete session' });
  }
});

/* ========================== GET SESSION ENROLLMENTS ========================== */

router.get('/:id/enrollments', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Get enrolled students for the session
    const enrollments = await db.query(`
      SELECT 
        e.enrollment_id,
        e.user_id,
        e.registered_at,
        e.attendance,
        e.feedback_submitted,
        u.name as student_name,
        u.email as student_email
      FROM session_enrollments e
      JOIN users u ON e.user_id = u.user_id
      WHERE e.session_id = ?
      ORDER BY e.registered_at ASC
    `, [id]);

    res.json(enrollments || []);
  } catch (error) {
    console.error('❌ Get session enrollments error:', error);
    res.status(500).json({ error: 'Failed to fetch session enrollments' });
  }
});

module.exports = router;
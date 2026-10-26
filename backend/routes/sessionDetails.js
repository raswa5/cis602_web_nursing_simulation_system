// Handle session details API requests (scheduled instances from session_details table)

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser } = require('../middleware/auth');

// Get all session details (scheduled instances) with rooms
router.get('/', authenticateUser, async (req, res) => {
  try {
    const { date_from, date_to } = req.query;

    let sql = `
      SELECT
        sd.session_detail_id,
        sd.session_id,
        s.name AS session_name,
        s.description AS session_description,
        s.category,
        s.color,
        sd.session_date,
        sd.start_time,
        sd.end_time,
        sd.max_students,
        sd.status,
        sd.user_id,
        u.name AS instructor_name,
        u.role AS instructor_role,
        sd.created_at,
        sd.updated_at
      FROM session_details sd
      JOIN sessions s ON sd.session_id = s.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
    `;

    const params = [];
    const where = [];

    if (date_from) { where.push('sd.session_date >= ?'); params.push(date_from); }
    if (date_to) { where.push('sd.session_date <= ?'); params.push(date_to); }

    if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
    sql += ' ORDER BY sd.session_date ASC, sd.start_time ASC';

    const sessionDetails = await db.query(sql, params);

    // Get rooms for each session detail
    for (const sd of sessionDetails) {
      const rooms = await db.query(`
        SELECT
          sdr.room_id,
          sdr.room_purpose,
          r.room_name,
          r.room_type,
          r.capacity
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = ?
        ORDER BY 
          CASE sdr.room_purpose
            WHEN 'sim_lab' THEN 1
            WHEN 'debrief_room' THEN 2
            WHEN 'med_room' THEN 3
            WHEN 'control_room' THEN 4
            ELSE 5
          END
      `, [sd.session_detail_id]);

      sd.rooms = rooms || [];
    }

    console.log(`✅ User ${req.user.user_id} viewed sessions`);
    res.json(sessionDetails || []);
  } catch (error) {
    console.error('❌ Fetch session details error:', error);
    res.status(500).json({ error: 'Failed to fetch session details' });
  }
});

// Get one session detail by id
router.get('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    const rows = await db.query(`
      SELECT
        sd.session_detail_id,
        sd.session_id,
        s.name AS session_name,
        s.description AS session_description,
        s.category,
        s.color,
        sd.session_date,
        sd.start_time,
        sd.end_time,
        sd.max_students,
        sd.status,
        sd.user_id,
        u.name AS instructor_name,
        u.role AS instructor_role,
        sd.created_at,
        sd.updated_at
      FROM session_details sd
      JOIN sessions s ON sd.session_id = s.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
      WHERE sd.session_detail_id = ?
    `, [id]);

    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: 'Session detail not found' });
    }

    const sessionDetail = rows[0];

    // Get rooms
    const rooms = await db.query(`
      SELECT
        sdr.room_id,
        sdr.room_purpose,
        r.room_name,
        r.room_type,
        r.capacity
      FROM session_detail_rooms sdr
      JOIN rooms r ON sdr.room_id = r.room_id
      WHERE sdr.session_detail_id = ?
      ORDER BY 
        CASE sdr.room_purpose
          WHEN 'sim_lab' THEN 1
          WHEN 'debrief_room' THEN 2
          WHEN 'med_room' THEN 3
          WHEN 'control_room' THEN 4
          ELSE 5
        END
    `, [id]);

    sessionDetail.rooms = rooms || [];

    console.log(`✅ User ${req.user.user_id} viewed session page`);
    res.json(sessionDetail);
  } catch (error) {
    console.error('❌ Get session detail error:', error);
    res.status(500).json({ error: 'Failed to fetch session detail' });
  }
});

// Create session detail (scheduled instance)
router.post('/', authenticateUser, async (req, res) => {
  try {
    console.log('🔵 POST /api/session-details - Creating new session detail:', req.body);
    
    const {
      session_id,
      session_date,
      start_time,
      end_time,
      max_students,
      status,
      instructor_name,
      rooms // Array of {room_id, room_purpose}
    } = req.body;

    const creator_user_id = req.user?.user_id;

    // Validation
    if (!session_id || !session_date || !start_time || !end_time) {
      return res.status(400).json({ error: 'Missing required fields: session_id, session_date, start_time, end_time' });
    }

    if (!rooms || !Array.isArray(rooms) || rooms.length === 0) {
      return res.status(400).json({ error: 'At least one room is required' });
    }

    // Determine instructor user_id
    let session_user_id = creator_user_id;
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
    console.log('🔍 Checking conflicts for rooms:', rooms);

    // Check each room for conflicts
    for (const room of rooms) {
      const { room_id, room_purpose } = room;

      if (!room_id || !room_purpose) {
        return res.status(400).json({ error: 'Each room must have room_id and room_purpose' });
      }

      const roomConflicts = await db.query(`
        SELECT
          sd.session_detail_id,
          s.name AS session_name,
          sd.start_time,
          sd.end_time,
          r.room_name,
          sdr.room_purpose
        FROM session_detail_rooms sdr
        JOIN session_details sd ON sdr.session_detail_id = sd.session_detail_id
        JOIN sessions s ON sd.session_id = s.session_id
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.room_id = ?
        AND sd.session_date = ?
        AND sd.status != 'cancelled'
        AND (
          (sd.start_time < ? AND sd.end_time > ?) OR
          (sd.start_time < ? AND sd.end_time > ?) OR
          (sd.start_time >= ? AND sd.end_time <= ?)
        )
      `, [room_id, session_date, end_time, start_time, end_time, start_time, start_time, end_time]);

      if (roomConflicts && roomConflicts.length > 0) {
        console.log('❌ BLOCKING: Room conflict detected!', roomConflicts[0]);
        return res.status(409).json({
          error: 'Room conflict detected',
          message: `Room "${roomConflicts[0].room_name}" (${roomConflicts[0].room_purpose}) is already booked from ${roomConflicts[0].start_time} to ${roomConflicts[0].end_time} for session "${roomConflicts[0].session_name}"`,
          conflictingSession: roomConflicts[0]
        });
      }
    }
    console.log('✅ No room conflicts - proceeding');

    // Check instructor conflicts
    if (session_user_id) {
      const instructorConflicts = await db.query(`
        SELECT
          sd.session_detail_id,
          s.name AS session_name,
          sd.start_time,
          sd.end_time,
          u.name AS instructor_name
        FROM session_details sd
        JOIN sessions s ON sd.session_id = s.session_id
        LEFT JOIN users u ON sd.user_id = u.user_id
        WHERE sd.user_id = ?
        AND sd.session_date = ?
        AND sd.status != 'cancelled'
        AND (
          (sd.start_time < ? AND sd.end_time > ?) OR
          (sd.start_time < ? AND sd.end_time > ?) OR
          (sd.start_time >= ? AND sd.end_time <= ?)
        )
      `, [session_user_id, session_date, end_time, start_time, end_time, start_time, start_time, end_time]);

      if (instructorConflicts && instructorConflicts.length > 0) {
        console.log('❌ BLOCKING: Instructor conflict detected!', instructorConflicts[0]);
        return res.status(409).json({
          error: 'Instructor conflict detected',
          message: `Instructor "${instructorConflicts[0].instructor_name}" is already teaching from ${instructorConflicts[0].start_time} to ${instructorConflicts[0].end_time} for session "${instructorConflicts[0].session_name}"`,
          conflictingSession: instructorConflicts[0]
        });
      }
    }
    console.log('✅ No instructor conflicts - proceeding');

    // Start transaction
    await db.query('START TRANSACTION');

    try {
      // Insert session detail
      const result = await db.query(
        `
        INSERT INTO session_details (session_id, session_date, start_time, end_time, user_id, max_students, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [session_id, session_date, start_time, end_time, session_user_id || null, max_students || 12, status || 'scheduled']
      );

      const insertedId = result.insertId ?? (Array.isArray(result) ? result[0]?.insertId : undefined);

      // Insert room assignments
      for (const room of rooms) {
        await db.query(
          `INSERT INTO session_detail_rooms (session_detail_id, room_id, room_purpose) VALUES (?, ?, ?)`,
          [insertedId, room.room_id, room.room_purpose]
        );
      }

      await db.query('COMMIT');

      // Fetch the created session detail with all data
      const created = await db.query(`
        SELECT
          sd.session_detail_id,
          sd.session_id,
          s.name AS session_name,
          s.description AS session_description,
          s.category,
          s.color,
          sd.session_date,
          sd.start_time,
          sd.end_time,
          sd.max_students,
          sd.status,
          sd.user_id,
          u.name AS instructor_name
        FROM session_details sd
        JOIN sessions s ON sd.session_id = s.session_id
        LEFT JOIN users u ON sd.user_id = u.user_id
        WHERE sd.session_detail_id = ?
      `, [insertedId]);

      const createdDetail = created[0];

      // Get rooms
      const createdRooms = await db.query(`
        SELECT
          sdr.room_id,
          sdr.room_purpose,
          r.room_name,
          r.room_type
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = ?
      `, [insertedId]);

      createdDetail.rooms = createdRooms || [];

      res.status(201).json(createdDetail);
    } catch (err) {
      await db.query('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('❌ Create session detail error:', error);
    res.status(500).json({ error: 'Failed to create session detail' });
  }
});

// Update session detail
router.put('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      session_date,
      start_time,
      end_time,
      max_students,
      status,
      instructor_name,
      rooms // Optional: array of {room_id, room_purpose}
    } = req.body;

    // Get current session data
    const currentSession = await db.query('SELECT * FROM session_details WHERE session_detail_id = ?', [id]);
    if (!currentSession || currentSession.length === 0) {
      return res.status(404).json({ error: 'Session detail not found' });
    }

    const current = currentSession[0];
    const newDate = session_date || current.session_date;
    const newStartTime = start_time || current.start_time;
    const newEndTime = end_time || current.end_time;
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
    // Only check if schedule/rooms/instructor is changing and not cancelled
    if ((session_date || start_time || end_time || instructor_name !== undefined || rooms) && newStatus !== 'cancelled') {
      
      // If rooms are being updated, check conflicts for new rooms
      const roomsToCheck = rooms || await db.query(
        'SELECT room_id, room_purpose FROM session_detail_rooms WHERE session_detail_id = ?',
        [id]
      );

      for (const room of roomsToCheck) {
        const roomConflicts = await db.query(`
          SELECT
            sd.session_detail_id,
            s.name AS session_name,
            sd.start_time,
            sd.end_time,
            r.room_name,
            sdr.room_purpose
          FROM session_detail_rooms sdr
          JOIN session_details sd ON sdr.session_detail_id = sd.session_detail_id
          JOIN sessions s ON sd.session_id = s.session_id
          JOIN rooms r ON sdr.room_id = r.room_id
          WHERE sdr.room_id = ?
          AND sd.session_date = ?
          AND sd.status != 'cancelled'
          AND sd.session_detail_id != ?
          AND (
            (sd.start_time < ? AND sd.end_time > ?) OR
            (sd.start_time < ? AND sd.end_time > ?) OR
            (sd.start_time >= ? AND sd.end_time <= ?)
          )
        `, [room.room_id, newDate, id, newEndTime, newStartTime, newEndTime, newStartTime, newStartTime, newEndTime]);

        if (roomConflicts && roomConflicts.length > 0) {
          return res.status(409).json({
            error: 'Room conflict detected',
            message: `Room "${roomConflicts[0].room_name}" (${roomConflicts[0].room_purpose}) is already booked from ${roomConflicts[0].start_time} to ${roomConflicts[0].end_time} for session "${roomConflicts[0].session_name}"`,
            conflictingSession: roomConflicts[0]
          });
        }
      }

      // Check instructor conflicts
      if (newUserId) {
        const instructorConflicts = await db.query(`
          SELECT
            sd.session_detail_id,
            s.name AS session_name,
            sd.start_time,
            sd.end_time,
            u.name AS instructor_name
          FROM session_details sd
          JOIN sessions s ON sd.session_id = s.session_id
          LEFT JOIN users u ON sd.user_id = u.user_id
          WHERE sd.user_id = ?
          AND sd.session_date = ?
          AND sd.status != 'cancelled'
          AND sd.session_detail_id != ?
          AND (
            (sd.start_time < ? AND sd.end_time > ?) OR
            (sd.start_time < ? AND sd.end_time > ?) OR
            (sd.start_time >= ? AND sd.end_time <= ?)
          )
        `, [newUserId, newDate, id, newEndTime, newStartTime, newEndTime, newStartTime, newStartTime, newEndTime]);

        if (instructorConflicts && instructorConflicts.length > 0) {
          return res.status(409).json({
            error: 'Instructor conflict detected',
            message: `Instructor "${instructorConflicts[0].instructor_name}" is already teaching from ${instructorConflicts[0].start_time} to ${instructorConflicts[0].end_time} for session "${instructorConflicts[0].session_name}"`,
            conflictingSession: instructorConflicts[0]
          });
        }
      }
    }

    // Start transaction
    await db.query('START TRANSACTION');

    try {
      // Build dynamic update for session_details
      const updates = [];
      const values = [];

      if (session_date !== undefined) { updates.push('session_date = ?'); values.push(session_date); }
      if (start_time !== undefined) { updates.push('start_time = ?'); values.push(start_time); }
      if (end_time !== undefined) { updates.push('end_time = ?'); values.push(end_time); }
      if (max_students !== undefined) { updates.push('max_students = ?'); values.push(max_students); }
      if (status !== undefined) { updates.push('status = ?'); values.push(status); }
      if (instructor_name !== undefined) { updates.push('user_id = ?'); values.push(newUserId); }

      if (updates.length > 0) {
        values.push(id);
        await db.query(
          `UPDATE session_details SET ${updates.join(', ')} WHERE session_detail_id = ?`,
          values
        );
      }

      // Update rooms if provided
      if (rooms && Array.isArray(rooms)) {
        // Delete existing room assignments
        await db.query('DELETE FROM session_detail_rooms WHERE session_detail_id = ?', [id]);

        // Insert new room assignments
        for (const room of rooms) {
          await db.query(
            `INSERT INTO session_detail_rooms (session_detail_id, room_id, room_purpose) VALUES (?, ?, ?)`,
            [id, room.room_id, room.room_purpose]
          );
        }
      }

      await db.query('COMMIT');

      // Fetch updated session detail
      const updated = await db.query(`
        SELECT
          sd.session_detail_id,
          sd.session_id,
          s.name AS session_name,
          s.description AS session_description,
          s.category,
          s.color,
          sd.session_date,
          sd.start_time,
          sd.end_time,
          sd.max_students,
          sd.status,
          sd.user_id,
          u.name AS instructor_name
        FROM session_details sd
        JOIN sessions s ON sd.session_id = s.session_id
        LEFT JOIN users u ON sd.user_id = u.user_id
        WHERE sd.session_detail_id = ?
      `, [id]);

      const updatedDetail = updated[0];

      // Get rooms
      const updatedRooms = await db.query(`
        SELECT
          sdr.room_id,
          sdr.room_purpose,
          r.room_name,
          r.room_type
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = ?
      `, [id]);

      updatedDetail.rooms = updatedRooms || [];

      // Log status change if it occurred
      if (newStatus !== current.status) {
        console.log(`✅ Session status updated: ${id} (${current.status} → ${newStatus}) by ${req.user.user_id}`);
      }

      res.json(updatedDetail);
    } catch (err) {
      await db.query('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('❌ Update session detail error:', error);
    res.status(500).json({ error: 'Failed to update session detail' });
  }
});

// Delete session detail
router.delete('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    await db.query('START TRANSACTION');

    try {
      // Delete enrollments first
      await db.query('DELETE FROM session_enrollments WHERE session_detail_id = ?', [id]);

      // Delete room assignments (will cascade but being explicit)
      await db.query('DELETE FROM session_detail_rooms WHERE session_detail_id = ?', [id]);

      // Delete session detail
      const result = await db.query('DELETE FROM session_details WHERE session_detail_id = ?', [id]);
      const affected = result.affectedRows ?? (Array.isArray(result) ? result[0]?.affectedRows : undefined);

      if (!affected) {
        await db.query('ROLLBACK');
        return res.status(404).json({ error: 'Session detail not found' });
      }

      await db.query('COMMIT');
      console.log(`✅ Session detail deleted: ${id} by ${req.user.user_id}`);
      res.json({ message: 'Session detail deleted successfully', session_detail_id: id });
    } catch (err) {
      await db.query('ROLLBACK');
      throw err;
    }
  } catch (error) {
    console.error('❌ Delete session detail error:', error);
    res.status(500).json({ error: 'Failed to delete session detail' });
  }
});

// Get enrollments for a session detail
router.get('/:id/enrollments', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    const enrollments = await db.query(`
      SELECT 
        e.enrollment_id,
        e.user_id,
        e.registered_at,
        e.attendance,
        e.feedback_submitted,
        u.name AS student_name,
        u.email AS student_email
      FROM session_enrollments e
      JOIN users u ON e.user_id = u.user_id
      WHERE e.session_detail_id = ?
      ORDER BY e.registered_at ASC
    `, [id]);

    res.json(enrollments || []);
  } catch (error) {
    console.error('❌ Get session detail enrollments error:', error);
    res.status(500).json({ error: 'Failed to fetch session detail enrollments' });
  }
});

// Mark session as complete (for students who created their own sessions)
router.patch('/:id/complete', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.user_id;

    // Verify the user is enrolled in this session
    const enrollment = await db.query(
      `SELECT e.enrollment_id FROM enrollments e
       WHERE e.session_detail_id = ? AND e.user_id = ?`,
      [id, userId]
    );

    if (!enrollment || enrollment.length === 0) {
      return res.status(403).json({ error: 'You are not enrolled in this session' });
    }

    // Update session status to completed
    await db.query(
      `UPDATE session_details SET status = 'completed' WHERE session_detail_id = ?`,
      [id]
    );

    res.json({ message: 'Session marked as complete', session_detail_id: id });
  } catch (error) {
    console.error('❌ Complete session error:', error);
    res.status(500).json({ error: 'Failed to mark session as complete' });
  }
});

module.exports = router;

// Scheduled session instances (session_details) and their room assignments.

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser } = require('../middleware/auth');

// Faculty/admin can manage any session; others only sessions they instruct/created.
const canManage = (user, sessionDetail) =>
  user.role === 'admin' || user.role === 'faculty' || sessionDetail.user_id === user.user_id;

const invalidInstructorResponse = { error: 'Invalid instructor', message: 'Choose a faculty member as the instructor.' };

// Returns the user_id when it belongs to a faculty member, otherwise null.
const findFacultyId = async (instructorId) => {
  const rows = await db.query(`SELECT user_id FROM users WHERE user_id = ? AND role = 'faculty'`, [instructorId]);
  return rows[0]?.user_id ?? null;
};

// MySQL TIME ('HH:MM:SS') to '9:00 AM'.
const fmtTime = (t) => {
  const [h, m] = String(t).split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};
const roomConflictMessage = (c) =>
  `${c.room_name} is already booked from ${fmtTime(c.start_time)} to ${fmtTime(c.end_time)} for "${c.session_name}". Choose another room or time.`;
const instructorConflictMessage = (c) =>
  `${c.instructor_name} is already teaching "${c.session_name}" from ${fmtTime(c.start_time)} to ${fmtTime(c.end_time)}. Choose another instructor or time.`;
const equipmentConflictMessage = (c) =>
  `${c.equipment_name} is already booked from ${fmtTime(c.start_time)} to ${fmtTime(c.end_time)} for "${c.session_name}". Choose other equipment or a time.`;
const maintenanceConflictMessage = (c) =>
  `${c.equipment_name} is in maintenance${c.reason ? ` (${c.reason})` : ''} during this time. Choose other equipment or a time.`;
const patientConflictMessage = (c) =>
  `${c.sp_name} is already booked from ${fmtTime(c.start_time)} to ${fmtTime(c.end_time)} for "${c.session_name}". Choose another standardized patient or time.`;

const invalidResourceListResponse = { error: 'Invalid resource list', message: 'Equipment and standardized patients must be lists of ids.' };
const resourceBookingForbidden = { error: 'Not allowed', message: 'Only faculty and admins can book equipment and standardized patients.' };

// Returns the unique positive integer ids (empty when omitted), or null if the value is not a valid list.
const parseIdList = (value) => {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) return null;
  const ids = value.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) return null;
  return [...new Set(ids)];
};

const canBookResources = (user) => user.role === 'admin' || user.role === 'faculty';

// Returns an error body if any equipment or patient is unknown or inactive, otherwise null.
async function findInvalidResource(equipmentIds, spIds) {
  if (equipmentIds.length > 0) {
    const rows = await db.query('SELECT equipment_id FROM equipment WHERE equipment_id IN (?) AND is_active = TRUE', [equipmentIds]);
    if (rows.length !== equipmentIds.length) {
      return { error: 'Invalid equipment', message: 'Choose only active equipment.' };
    }
  }
  if (spIds.length > 0) {
    const rows = await db.query('SELECT sp_id FROM standardized_patients WHERE sp_id IN (?) AND is_active = TRUE', [spIds]);
    if (rows.length !== spIds.length) {
      return { error: 'Invalid standardized patient', message: 'Choose only active standardized patients.' };
    }
  }
  return null;
}

// Locks in a fixed order (rooms, equipment, patients, instructor) so concurrent bookings cannot deadlock.
// Run the conflict check after this, inside the transaction.
async function lockBookingResources(tx, { roomIds = [], equipmentIds = [], spIds = [], userId }) {
  const lockRows = async (sql, ids) => {
    const unique = [...new Set(ids)].sort((a, b) => a - b);
    if (unique.length > 0) await tx.query(sql, [unique]);
  };
  await lockRows('SELECT room_id FROM rooms WHERE room_id IN (?) ORDER BY room_id FOR UPDATE', roomIds);
  await lockRows('SELECT equipment_id FROM equipment WHERE equipment_id IN (?) ORDER BY equipment_id FOR UPDATE', equipmentIds);
  await lockRows('SELECT sp_id FROM standardized_patients WHERE sp_id IN (?) ORDER BY sp_id FOR UPDATE', spIds);
  if (userId) {
    await tx.query('SELECT user_id FROM users WHERE user_id = ? FOR UPDATE', [userId]);
  }
}

// Equipment and standardized patients booked for one scheduled session.
async function loadBookedResources(sessionDetailId) {
  const equipment = await db.query(`
    SELECT e.equipment_id, e.name, e.equipment_type
    FROM session_detail_equipment sde
    JOIN equipment e ON sde.equipment_id = e.equipment_id
    WHERE sde.session_detail_id = ?
    ORDER BY e.name`, [sessionDetailId]);
  const standardized_patients = await db.query(`
    SELECT sp.sp_id, sp.name
    FROM session_detail_standardized_patients sdp
    JOIN standardized_patients sp ON sdp.sp_id = sp.sp_id
    WHERE sdp.session_detail_id = ?
    ORDER BY sp.name`, [sessionDetailId]);
  return { equipment: equipment || [], standardized_patients: standardized_patients || [] };
}

// Returns a 409 response body if any room, the instructor, equipment or a patient is double-booked
// (or equipment is in maintenance), otherwise null.
// excludeId skips the session being edited; non-cancelled sessions on the same date count as busy.
async function findConflict({ query, rooms, userId, equipmentIds = [], spIds = [], date, start, end, excludeId = 0 }) {
  const overlap = `sd.session_date = ? AND sd.status != 'cancelled' AND sd.session_detail_id != ?
    AND sd.start_time < ? AND sd.end_time > ?`;
  const slot = [date, excludeId, end, start];

  for (const room of rooms) {
    const [hit] = await query(`
      SELECT s.name AS session_name, sd.start_time, sd.end_time, r.room_name
      FROM session_detail_rooms sdr
      JOIN session_details sd ON sdr.session_detail_id = sd.session_detail_id
      JOIN sessions s ON sd.session_id = s.session_id
      JOIN rooms r ON sdr.room_id = r.room_id
      WHERE sdr.room_id = ? AND ${overlap}
      LIMIT 1`, [room.room_id, ...slot]);
    if (hit) return { error: 'Room conflict detected', message: roomConflictMessage(hit), conflictingSession: hit };
  }

  if (userId) {
    const [hit] = await query(`
      SELECT s.name AS session_name, sd.start_time, sd.end_time, u.name AS instructor_name
      FROM session_details sd
      JOIN sessions s ON sd.session_id = s.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
      WHERE sd.user_id = ? AND ${overlap}
      LIMIT 1`, [userId, ...slot]);
    if (hit) return { error: 'Instructor conflict detected', message: instructorConflictMessage(hit), conflictingSession: hit };
  }

  for (const equipmentId of equipmentIds) {
    const [hit] = await query(`
      SELECT s.name AS session_name, sd.start_time, sd.end_time, e.name AS equipment_name
      FROM session_detail_equipment sde
      JOIN session_details sd ON sde.session_detail_id = sd.session_detail_id
      JOIN sessions s ON sd.session_id = s.session_id
      JOIN equipment e ON sde.equipment_id = e.equipment_id
      WHERE sde.equipment_id = ? AND ${overlap}
      LIMIT 1`, [equipmentId, ...slot]);
    if (hit) return { error: 'Equipment conflict detected', message: equipmentConflictMessage(hit), conflictingSession: hit };

    const [maintenance] = await query(`
      SELECT e.name AS equipment_name, em.reason
      FROM equipment_maintenance em
      JOIN equipment e ON em.equipment_id = e.equipment_id
      WHERE em.equipment_id = ? AND TIMESTAMP(?, ?) < em.end_at AND TIMESTAMP(?, ?) > em.start_at
      LIMIT 1`, [equipmentId, date, start, date, end]);
    if (maintenance) return { error: 'Equipment conflict detected', message: maintenanceConflictMessage(maintenance) };
  }

  for (const spId of spIds) {
    const [hit] = await query(`
      SELECT s.name AS session_name, sd.start_time, sd.end_time, sp.name AS sp_name
      FROM session_detail_standardized_patients sdp
      JOIN session_details sd ON sdp.session_detail_id = sd.session_detail_id
      JOIN sessions s ON sd.session_id = s.session_id
      JOIN standardized_patients sp ON sdp.sp_id = sp.sp_id
      WHERE sdp.sp_id = ? AND ${overlap}
      LIMIT 1`, [spId, ...slot]);
    if (hit) return { error: 'Standardized patient conflict detected', message: patientConflictMessage(hit), conflictingSession: hit };
  }

  return null;
}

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
      Object.assign(sd, await loadBookedResources(sd.session_detail_id));
    }

    res.json(sessionDetails || []);
  } catch (error) {
    console.error('Fetch session details error:', error);
    res.status(500).json({ error: 'Failed to fetch session details' });
  }
});

router.post('/', authenticateUser, async (req, res) => {
  try {
    const {
      session_id,
      session_date,
      start_time,
      end_time,
      max_students,
      status,
      instructor_id,
      rooms, // Array of {room_id, room_purpose}
      equipment, // Optional array of equipment_id (faculty/admin only)
      standardized_patients // Optional array of sp_id (faculty/admin only)
    } = req.body;

    const creator_user_id = req.user?.user_id;

    if (!session_id || !session_date || !start_time || !end_time) {
      return res.status(400).json({ error: 'Missing required fields: session_id, session_date, start_time, end_time' });
    }

    if (!rooms || !Array.isArray(rooms) || rooms.length === 0) {
      return res.status(400).json({ error: 'At least one room is required' });
    }

    if (rooms.some((r) => !r.room_id || !r.room_purpose)) {
      return res.status(400).json({ error: 'Each room must have room_id and room_purpose' });
    }

    const equipmentIds = parseIdList(equipment);
    const spIds = parseIdList(standardized_patients);
    if (equipmentIds === null || spIds === null) {
      return res.status(400).json(invalidResourceListResponse);
    }
    if ((equipmentIds.length || spIds.length) && !canBookResources(req.user)) {
      return res.status(403).json(resourceBookingForbidden);
    }
    const invalidResource = await findInvalidResource(equipmentIds, spIds);
    if (invalidResource) return res.status(400).json(invalidResource);

    // Defaults to the creator unless a faculty instructor is chosen.
    let session_user_id = creator_user_id;
    if (instructor_id) {
      session_user_id = await findFacultyId(instructor_id);
      if (!session_user_id) return res.status(400).json(invalidInstructorResponse);
    }

    const tx = await db.beginTransaction();

    try {
      await lockBookingResources(tx, {
        roomIds: rooms.map((r) => r.room_id), equipmentIds, spIds, userId: session_user_id
      });
      const conflict = await findConflict({
        query: tx.query, rooms, userId: session_user_id, equipmentIds, spIds,
        date: session_date, start: start_time, end: end_time
      });
      if (conflict) {
        await tx.rollback();
        return res.status(409).json(conflict);
      }

      const result = await tx.query(
        `
        INSERT INTO session_details (session_id, session_date, start_time, end_time, user_id, max_students, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [session_id, session_date, start_time, end_time, session_user_id || null, max_students || 12, status || 'scheduled']
      );

      const insertedId = result.insertId ?? (Array.isArray(result) ? result[0]?.insertId : undefined);

      for (const room of rooms) {
        await tx.query(
          `INSERT INTO session_detail_rooms (session_detail_id, room_id, room_purpose) VALUES (?, ?, ?)`,
          [insertedId, room.room_id, room.room_purpose]
        );
      }

      for (const equipmentId of equipmentIds) {
        await tx.query(
          'INSERT INTO session_detail_equipment (session_detail_id, equipment_id) VALUES (?, ?)',
          [insertedId, equipmentId]
        );
      }

      for (const spId of spIds) {
        await tx.query(
          'INSERT INTO session_detail_standardized_patients (session_detail_id, sp_id) VALUES (?, ?)',
          [insertedId, spId]
        );
      }

      // A student's own session is practice for them, so they are its first participant.
      if (req.user.role === 'student' && session_user_id === creator_user_id) {
        await tx.query(
          'INSERT INTO session_enrollments (session_detail_id, user_id) VALUES (?, ?)',
          [insertedId, creator_user_id]
        );
      }

      await tx.commit();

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
      Object.assign(createdDetail, await loadBookedResources(insertedId));

      res.status(201).json(createdDetail);
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  } catch (error) {
    console.error('Create session detail error:', error);
    res.status(500).json({ error: 'Failed to create session detail' });
  }
});

router.put('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const {
      session_date,
      start_time,
      end_time,
      max_students,
      status,
      instructor_id,
      rooms, // Optional: array of {room_id, room_purpose}
      equipment, // Optional: array of equipment_id (faculty/admin only)
      standardized_patients // Optional: array of sp_id (faculty/admin only)
    } = req.body;

    const currentSession = await db.query('SELECT * FROM session_details WHERE session_detail_id = ?', [id]);
    if (!currentSession || currentSession.length === 0) {
      return res.status(404).json({ error: 'Session detail not found' });
    }

    const current = currentSession[0];
    if (!canManage(req.user, current)) {
      return res.status(403).json({ error: 'You can only modify sessions you created or instruct' });
    }

    // Running a session (start, revert to scheduled, complete) is reserved for its owner.
    const isRunTransition = status && status !== current.status &&
      (['in-progress', 'completed'].includes(status) || current.status === 'in-progress');
    if (isRunTransition && status !== 'cancelled' && current.user_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Only the session owner can start, revert or complete it' });
    }
    const newDate = session_date || current.session_date;
    const newStartTime = start_time || current.start_time;
    const newEndTime = end_time || current.end_time;
    const newStatus = status || current.status;

    let newUserId = current.user_id;
    if (instructor_id !== undefined) {
      newUserId = await findFacultyId(instructor_id);
      if (!newUserId) return res.status(400).json(invalidInstructorResponse);
    }

    const equipmentIds = parseIdList(equipment);
    const spIds = parseIdList(standardized_patients);
    if (equipmentIds === null || spIds === null) {
      return res.status(400).json(invalidResourceListResponse);
    }
    if ((equipmentIds.length || spIds.length) && !canBookResources(req.user)) {
      return res.status(403).json(resourceBookingForbidden);
    }
    const invalidResource = await findInvalidResource(equipmentIds, spIds);
    if (invalidResource) return res.status(400).json(invalidResource);
    const resourcesProvided = equipment !== undefined || standardized_patients !== undefined;

    // Moving a cancelled session back to an active status must not double-book it.
    const reactivating = current.status === 'cancelled' && newStatus !== 'cancelled';
    const scheduleChanged = Boolean(session_date || start_time || end_time || rooms || instructor_id !== undefined || resourcesProvided);
    const needsConflictCheck = newStatus !== 'cancelled' && (scheduleChanged || reactivating);

    const tx = await db.beginTransaction();

    try {
      if (needsConflictCheck) {
        const roomsToCheck = rooms || await tx.query(
          'SELECT room_id, room_purpose FROM session_detail_rooms WHERE session_detail_id = ?',
          [id]
        );
        const equipmentToCheck = equipment !== undefined ? equipmentIds : (await tx.query(
          'SELECT equipment_id FROM session_detail_equipment WHERE session_detail_id = ?',
          [id]
        )).map((r) => r.equipment_id);
        const spToCheck = standardized_patients !== undefined ? spIds : (await tx.query(
          'SELECT sp_id FROM session_detail_standardized_patients WHERE session_detail_id = ?',
          [id]
        )).map((r) => r.sp_id);

        await lockBookingResources(tx, {
          roomIds: roomsToCheck.map((r) => r.room_id),
          equipmentIds: equipmentToCheck,
          spIds: spToCheck,
          userId: newUserId
        });
        const conflict = await findConflict({
          query: tx.query, rooms: roomsToCheck, userId: newUserId,
          equipmentIds: equipmentToCheck, spIds: spToCheck,
          date: newDate, start: newStartTime, end: newEndTime, excludeId: id
        });
        if (conflict) {
          await tx.rollback();
          return res.status(409).json(conflict);
        }
      }

      const updates = [];
      const values = [];

      if (session_date !== undefined) { updates.push('session_date = ?'); values.push(session_date); }
      if (start_time !== undefined) { updates.push('start_time = ?'); values.push(start_time); }
      if (end_time !== undefined) { updates.push('end_time = ?'); values.push(end_time); }
      if (max_students !== undefined) { updates.push('max_students = ?'); values.push(max_students); }
      if (status !== undefined) { updates.push('status = ?'); values.push(status); }
      if (instructor_id !== undefined) { updates.push('user_id = ?'); values.push(newUserId); }

      if (updates.length > 0) {
        values.push(id);
        await tx.query(
          `UPDATE session_details SET ${updates.join(', ')} WHERE session_detail_id = ?`,
          values
        );
      }

      // Replace room assignments wholesale when a rooms array is provided.
      if (rooms && Array.isArray(rooms)) {
        await tx.query('DELETE FROM session_detail_rooms WHERE session_detail_id = ?', [id]);

        for (const room of rooms) {
          await tx.query(
            `INSERT INTO session_detail_rooms (session_detail_id, room_id, room_purpose) VALUES (?, ?, ?)`,
            [id, room.room_id, room.room_purpose]
          );
        }
      }

      // Replace equipment and patient bookings wholesale when their arrays are provided.
      if (equipment !== undefined) {
        await tx.query('DELETE FROM session_detail_equipment WHERE session_detail_id = ?', [id]);
        for (const equipmentId of equipmentIds) {
          await tx.query(
            'INSERT INTO session_detail_equipment (session_detail_id, equipment_id) VALUES (?, ?)',
            [id, equipmentId]
          );
        }
      }

      if (standardized_patients !== undefined) {
        await tx.query('DELETE FROM session_detail_standardized_patients WHERE session_detail_id = ?', [id]);
        for (const spId of spIds) {
          await tx.query(
            'INSERT INTO session_detail_standardized_patients (session_detail_id, sp_id) VALUES (?, ?)',
            [id, spId]
          );
        }
      }

      await tx.commit();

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
      Object.assign(updatedDetail, await loadBookedResources(id));

      if (newStatus !== current.status) {
        console.log(`Session status updated: ${id} (${current.status} -> ${newStatus}) by ${req.user.user_id}`);
      }

      res.json(updatedDetail);
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  } catch (error) {
    console.error('Update session detail error:', error);
    res.status(500).json({ error: 'Failed to update session detail' });
  }
});

router.delete('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    const rows = await db.query('SELECT user_id FROM session_details WHERE session_detail_id = ?', [id]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: 'Session detail not found' });
    }
    if (!canManage(req.user, rows[0])) {
      return res.status(403).json({ error: 'You can only delete sessions you created or instruct' });
    }

    const tx = await db.beginTransaction();

    try {
      // Enrollments reference the session detail, so remove them first.
      await tx.query('DELETE FROM session_enrollments WHERE session_detail_id = ?', [id]);

      await tx.query('DELETE FROM session_detail_rooms WHERE session_detail_id = ?', [id]);

      const result = await tx.query('DELETE FROM session_details WHERE session_detail_id = ?', [id]);
      const affected = result.affectedRows ?? (Array.isArray(result) ? result[0]?.affectedRows : undefined);

      if (!affected) {
        await tx.rollback();
        return res.status(404).json({ error: 'Session detail not found' });
      }

      await tx.commit();
      console.log(`Session detail deleted: ${id} by ${req.user.user_id}`);
      res.json({ message: 'Session detail deleted successfully', session_detail_id: id });
    } catch (err) {
      await tx.rollback();
      throw err;
    }
  } catch (error) {
    console.error('Delete session detail error:', error);
    res.status(500).json({ error: 'Failed to delete session detail' });
  }
});

router.get('/:id/enrollments', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;

    const rows = await db.query('SELECT user_id FROM session_details WHERE session_detail_id = ?', [id]);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: 'Session detail not found' });
    }
    if (!canManage(req.user, rows[0])) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const isStaff = req.user.role === 'admin' || req.user.role === 'faculty';
    const enrollments = await db.query(`
      SELECT 
        e.enrollment_id,
        e.user_id,
        e.registered_at,
        e.attendance,
        e.feedback_submitted,
        u.name AS student_name,
        ${isStaff ? 'u.email' : 'NULL'} AS student_email
      FROM session_enrollments e
      JOIN users u ON e.user_id = u.user_id
      WHERE e.session_detail_id = ?
      ORDER BY e.registered_at ASC
    `, [id]);

    res.json(enrollments || []);
  } catch (error) {
    console.error('Get session detail enrollments error:', error);
    res.status(500).json({ error: 'Failed to fetch session detail enrollments' });
  }
});

module.exports = router;

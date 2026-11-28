// Student enrollment, attendance, and enrollment notification emails.

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser } = require('../middleware/auth');
const { sendEmail } = require('../config/email');
const { getEnrollmentConfirmationTemplate } = require('../config/emailTemplates');
const { scheduleReminderEmails } = require('../services/emailScheduler');

router.get('/my-enrollments', authenticateUser, async (req, res) => {
  try {
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const enrollments = await db.query(`
      SELECT e.enrollment_id, e.session_detail_id, e.user_id, e.registered_at as enrolled_at,
             e.attendance, e.feedback_submitted, ses.name as session_name, 
             sd.session_date, sd.start_time, sd.end_time, sd.user_id as instructor_id,
             u.name as instructor_name, ses.description as session_description, sd.status
      FROM session_enrollments e
      JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
      JOIN sessions ses ON sd.session_id = ses.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
      WHERE e.user_id = ?
      ORDER BY sd.session_date ASC, sd.start_time ASC
    `, [user_id]);

    for (let enrollment of enrollments) {
      const rooms = await db.query(`
        SELECT r.room_id, r.room_name, r.room_type, r.location, sdr.room_purpose
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = ?
      `, [enrollment.session_detail_id]);
      
      enrollment.rooms = rooms || [];
    }

    res.json(enrollments || []);
  } catch (error) {
    console.error('Failed to fetch enrollments:', error);
    res.status(500).json({ error: 'Failed to fetch enrollments' });
  }
});

router.post('/', authenticateUser, async (req, res) => {
  try {
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    const { session_detail_id } = req.body;

    if (!session_detail_id) {
      return res.status(400).json({ error: 'session_detail_id is required' });
    }

    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Only students can enroll in sessions' });
    }

    const tx = await db.beginTransaction();
    let enrollment_id;
    try {
      // Locking the session row serializes concurrent enrollments so the seat count stays accurate.
      const [session] = await tx.query(`
        SELECT sd.status, sd.max_students, sd.user_id,
               sd.session_date < CURDATE() AS is_past,
               (SELECT COUNT(*) FROM session_enrollments e WHERE e.session_detail_id = sd.session_detail_id) AS enrolled_count
        FROM session_details sd
        WHERE sd.session_detail_id = ?
        FOR UPDATE`, [session_detail_id]);

      let rejection = null;
      if (!session) {
        rejection = [404, { error: 'Session not found', message: 'This session no longer exists.' }];
      } else if (session.user_id === user_id) {
        rejection = [403, { error: 'Cannot enroll', message: 'You created or teach this session.' }];
      } else if (session.status !== 'scheduled') {
        rejection = [409, { error: 'Session not open', message: 'This session is not open for enrollment.' }];
      } else if (session.is_past) {
        rejection = [409, { error: 'Session has passed', message: 'This session has already taken place.' }];
      } else if (session.enrolled_count >= session.max_students) {
        rejection = [409, { error: 'Session full', message: 'This session has no seats left.' }];
      }

      if (rejection) {
        await tx.rollback();
        return res.status(rejection[0]).json(rejection[1]);
      }

      const insert = await tx.query(
        'INSERT INTO session_enrollments (session_detail_id, user_id) VALUES (?, ?)',
        [session_detail_id, user_id]
      );
      enrollment_id = insert.insertId;
      await tx.commit();
    } catch (err) {
      await tx.rollback();
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
          error: 'Already enrolled',
          message: 'You are already enrolled in this session'
        });
      }
      throw err;
    }

    const enrollmentData = await db.query(`
      SELECT
        e.enrollment_id,
        u.email as student_email,
        u.name as student_name,
        ses.name as session_title,
        sd.session_date,
        sd.start_time,
        sd.end_time,
        CONCAT(sd.session_date, ' ', sd.start_time) as session_start,
        i.name as instructor_name,
        i.email as instructor_email
      FROM session_enrollments e
      JOIN users u ON e.user_id = u.user_id
      JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
      JOIN sessions ses ON sd.session_id = ses.session_id
      LEFT JOIN users i ON sd.user_id = i.user_id
      WHERE e.enrollment_id = ?
    `, [enrollment_id]);
    
    if (enrollmentData && enrollmentData.length > 0) {
      const data = enrollmentData[0];
      
      const rooms = await db.query(`
        SELECT r.room_name
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = (SELECT session_detail_id FROM session_enrollments WHERE enrollment_id = ?)
      `, [enrollment_id]);
      
      data.room_name = rooms && rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'TBD';

      try {
        const templateData = {
          studentName: data.student_name,
          sessionTitle: data.session_title,
          sessionDate: new Date(data.session_start).toLocaleDateString(),
          sessionTime: new Date(data.session_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          roomName: data.room_name || 'TBD',
          instructorName: data.instructor_name || 'TBD',
        };

        const { subject, html } = getEnrollmentConfirmationTemplate(templateData);
        const emailResult = await sendEmail({
          to: data.student_email,
          subject,
          html,
        });

        if (emailResult.success) {
          scheduleReminderEmails(data);

          console.log('Enrollment emails sent and reminders scheduled');
        } else {
          console.log('Email notifications skipped (service not configured)');
        }
      } catch (emailError) {
        console.error('Email sending failed:', emailError);
        // Email is best-effort; the enrollment has already been committed.
      }
    }

    res.status(201).json({ message: 'Successfully enrolled in session' });
  } catch (error) {
    console.error('Enrollment failed:', error);
    res.status(500).json({ error: 'Failed to enroll in session' });
  }
});


router.delete('/:session_detail_id', authenticateUser, async (req, res) => {
  try {
    const { session_detail_id } = req.params;
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const sessionInfo = await db.query(`
      SELECT ses.name as session_name, sd.session_date, sd.status,
             sd.session_date < CURDATE() AS is_past
      FROM session_details sd
      JOIN sessions ses ON sd.session_id = ses.session_id
      WHERE sd.session_detail_id = ?
    `, [session_detail_id]);

    if (sessionInfo?.length > 0 && (sessionInfo[0].status !== 'scheduled' || sessionInfo[0].is_past)) {
      return res.status(409).json({
        error: 'Cannot unenroll',
        message: 'You can only unenroll from upcoming scheduled sessions.'
      });
    }

    const sessionName = sessionInfo?.length > 0 ? sessionInfo[0].session_name : 'Unknown';

    const result = await db.query(
      'DELETE FROM session_enrollments WHERE session_detail_id = ? AND user_id = ?',
      [session_detail_id, user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Enrollment not found' });
    }

    console.log(`Student unenrolled by ${user_id} from session: ${sessionName}`);
    res.json({ message: 'Successfully unenrolled from session' });
  } catch (error) {
    console.error('Unenrollment failed:', error);
    res.status(500).json({ error: 'Failed to unenroll from session' });
  }
});

router.get('/available', authenticateUser, async (req, res) => {
  try {
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Scheduled, not full, not already joined, and not taught by the caller.
    const available = await db.query(`
      SELECT sd.session_detail_id, ses.name as session_name, 
             ses.description as session_description, sd.session_date, 
             sd.start_time, sd.end_time, sd.max_students, sd.status,
             u.name as instructor_name,
             COUNT(DISTINCT e.user_id) as enrolled_count
      FROM session_details sd
      JOIN sessions ses ON sd.session_id = ses.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
      LEFT JOIN session_enrollments e ON sd.session_detail_id = e.session_detail_id
      WHERE sd.status = 'scheduled'
        AND sd.session_date >= CURDATE()
        AND (sd.user_id IS NULL OR sd.user_id != ?)
        AND sd.session_detail_id NOT IN (
          SELECT session_detail_id FROM session_enrollments WHERE user_id = ?
        )
      GROUP BY sd.session_detail_id, ses.name, ses.description, sd.session_date,
               sd.start_time, sd.end_time, sd.max_students, sd.status, u.name
      HAVING COUNT(DISTINCT e.user_id) < sd.max_students
      ORDER BY sd.session_date ASC, sd.start_time ASC
    `, [user_id, user_id]);

    for (let session of available) {
      const rooms = await db.query(`
        SELECT r.room_id, r.room_name, r.room_type, r.location, sdr.room_purpose
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = ?
      `, [session.session_detail_id]);
      
      session.rooms = rooms || [];
    }

    res.json(available || [])
  } catch (error) {
    console.error('Failed to fetch available sessions:', error);
    res.status(500).json({ error: 'Failed to fetch available sessions' });
  }
});

router.put('/attendance', authenticateUser, async (req, res) => {
  try {
    const { attendanceRecords } = req.body;

    if (!Array.isArray(attendanceRecords) || attendanceRecords.length === 0) {
      return res.status(400).json({ error: 'Invalid attendance records' });
    }
    if (attendanceRecords.some(r => !['present', 'absent', null].includes(r.attendance ?? null))) {
      return res.status(400).json({ error: "attendance must be 'present', 'absent' or null" });
    }
    if (attendanceRecords.some(r => !Number.isInteger(r.enrollment_id))) {
      return res.status(400).json({ error: 'Invalid attendance records', message: 'Each record needs a numeric enrollment_id.' });
    }

    // Only faculty/admin or the session's instructor may record attendance.
    if (req.user.role !== 'faculty' && req.user.role !== 'admin') {
      const ids = attendanceRecords.map(r => r.enrollment_id);
      const owned = await db.query(
        `SELECT COUNT(*) AS n FROM session_enrollments e
         JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
         WHERE e.enrollment_id IN (?) AND sd.user_id = ?`,
        [ids, req.user.user_id]
      );
      if (owned[0].n !== new Set(ids).size) {
        return res.status(403).json({ error: 'You can only record attendance for sessions you instruct' });
      }
    }

    for (const record of attendanceRecords) {
      await db.query(
        'UPDATE session_enrollments SET attendance = ? WHERE enrollment_id = ?',
        [record.attendance, record.enrollment_id]
      );
    }

    res.json({ message: 'Attendance updated successfully', count: attendanceRecords.length });
  } catch (error) {
    console.error('Failed to update attendance:', error);
    res.status(500).json({ error: 'Failed to update attendance' });
  }
});

router.post('/bulk', authenticateUser, async (req, res) => {
  try {
    const requester = req.user;
    const { session_detail_id, attendees } = req.body;

    if (!session_detail_id || !Array.isArray(attendees) || attendees.length === 0) {
      return res.status(400).json({ error: 'session_detail_id and attendees are required' });
    }
    const badAttendee = attendees.some(a => !a || (a.user_id !== undefined && typeof a.user_id !== 'string')
      || (a.attendance !== undefined && a.attendance !== null && !['present', 'absent'].includes(a.attendance)));
    if (badAttendee || !Number.isInteger(session_detail_id)) {
      return res.status(400).json({ error: 'Invalid attendees', message: 'Each attendee needs a user_id, and attendance must be present or absent.' });
    }

    // Only the session's creator, faculty, or admin may add attendees.
    const sdRows = await db.query(
      'SELECT user_id FROM session_details WHERE session_detail_id = ? LIMIT 1',
      [session_detail_id]
    );

    if (!sdRows || sdRows.length === 0) {
      return res.status(404).json({ error: 'Session detail not found' });
    }

    const creatorUserId = sdRows[0].user_id;
    const requesterRole = requester.role;

    if (requester.user_id !== creatorUserId && requesterRole !== 'faculty' && requesterRole !== 'admin') {
      return res.status(403).json({ error: 'Only the session creator, faculty, or admin can add attendees' });
    }

    const requestedIds = [...new Set(attendees.map(a => a.user_id).filter(Boolean))];
    if (requestedIds.length > 0) {
      const students = await db.query(
        'SELECT user_id FROM users WHERE role = ? AND user_id IN (?)',
        ['student', requestedIds]
      );
      if (students.length !== requestedIds.length) {
        return res.status(400).json({
          error: 'Invalid attendees',
          message: 'Only students can be added as attendees.'
        });
      }
    }

    const tx = await db.beginTransaction();
    const createdOrUpdated = [];
    try {
      const [session] = await tx.query(
        'SELECT max_students FROM session_details WHERE session_detail_id = ? FOR UPDATE',
        [session_detail_id]
      );
      const [{ enrolled_count }] = await tx.query(
        'SELECT COUNT(*) AS enrolled_count FROM session_enrollments WHERE session_detail_id = ?',
        [session_detail_id]
      );

      const existingRows = requestedIds.length > 0
        ? await tx.query(
            'SELECT enrollment_id, user_id FROM session_enrollments WHERE session_detail_id = ? AND user_id IN (?)',
            [session_detail_id, requestedIds]
          )
        : [];
      const existingByUser = new Map(existingRows.map(r => [r.user_id, r.enrollment_id]));
      const newCount = requestedIds.filter(id => !existingByUser.has(id)).length;

      if (enrolled_count + newCount > session.max_students) {
        await tx.rollback();
        return res.status(409).json({
          error: 'Session full',
          message: `Adding these attendees would exceed the session capacity of ${session.max_students}.`
        });
      }

      for (const at of attendees) {
        if (!at.user_id) continue;

        if (existingByUser.has(at.user_id)) {
          const enrollment_id = existingByUser.get(at.user_id);
          if (at.attendance) {
            await tx.query(
              'UPDATE session_enrollments SET attendance = ? WHERE enrollment_id = ?',
              [at.attendance, enrollment_id]
            );
          }
          createdOrUpdated.push({ enrollment_id, user_id: at.user_id, updated: true });
        } else {
          const result = await tx.query(
            'INSERT INTO session_enrollments (session_detail_id, user_id, attendance) VALUES (?, ?, ?)',
            [session_detail_id, at.user_id, at.attendance || null]
          );
          existingByUser.set(at.user_id, result.insertId);
          createdOrUpdated.push({ enrollment_id: result.insertId, user_id: at.user_id, created: true });
        }
      }

      await tx.commit();
    } catch (err) {
      await tx.rollback();
      throw err;
    }

    res.status(201).json({ message: 'Attendees processed', processed: createdOrUpdated.length, details: createdOrUpdated });
  } catch (error) {
    console.error('Failed to bulk enroll attendees:', error);
    res.status(500).json({ error: 'Failed to process attendees' });
  }
});

module.exports = router;
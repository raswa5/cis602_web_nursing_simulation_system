// Enrollment management routes

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser } = require('../middleware/auth');
const { sendEmail } = require('../config/email');
const { getSignupConfirmationTemplate } = require('../config/emailTemplates');
const { scheduleReminderEmails } = require('../services/emailScheduler');

// Get user's enrollments
router.get('/my-enrollments', authenticateUser, async (req, res) => {
  try {
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    const enrollments = await db.query(`
      SELECT e.enrollment_id, e.session_detail_id, e.user_id, e.registered_at as enrolled_at,
             e.attendance, e.feedback_submitted, ses.name as session_name, 
             sd.session_date, sd.start_time, sd.end_time, u.name as instructor_name,
             ses.description as session_description, sd.status
      FROM session_enrollments e
      JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
      JOIN sessions ses ON sd.session_id = ses.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
      WHERE e.user_id = ?
      ORDER BY sd.session_date ASC, sd.start_time ASC
    `, [user_id]);

    // Get rooms for each enrollment
    for (let enrollment of enrollments) {
      const rooms = await db.query(`
        SELECT r.room_id, r.room_name, r.room_type, r.location, sdr.room_purpose
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = ?
      `, [enrollment.session_detail_id]);
      
      enrollment.rooms = rooms || [];
    }

    console.log(`✅ User ${user_id} viewed session page`);
    res.json(enrollments || []);
  } catch (error) {
    console.error('❌ Failed to fetch enrollments:', error);
    res.status(500).json({ error: 'Failed to fetch enrollments' });
  }
});

// Enroll in session
router.post('/', authenticateUser, async (req, res) => {
  try {
    const { session_detail_id } = req.body;
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }
    
    console.log('📝 Enrolling user:', user_id, 'in session_detail:', session_detail_id);

    // Validate session_detail_id
    if (!session_detail_id) {
      return res.status(400).json({ error: 'session_detail_id is required' });
    }

    // Check if user is already enrolled
    const existing = await db.query(
      'SELECT * FROM session_enrollments WHERE session_detail_id = ? AND user_id = ?',
      [session_detail_id, user_id]
    );

    if (existing && existing.length > 0) {
      return res.status(409).json({ 
        error: 'Already enrolled',
        message: 'You are already enrolled in this session' 
      });
    }

    // Create enrollment record
    const enrollmentResult = await db.query(
      'INSERT INTO session_enrollments (session_detail_id, user_id) VALUES (?, ?)',
      [session_detail_id, user_id]
    );

    const enrollment_id = enrollmentResult.insertId;

    // Get enrollment details for email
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
      
      // Get rooms separately
      const rooms = await db.query(`
        SELECT r.room_name
        FROM session_detail_rooms sdr
        JOIN rooms r ON sdr.room_id = r.room_id
        WHERE sdr.session_detail_id = (SELECT session_detail_id FROM session_enrollments WHERE enrollment_id = ?)
      `, [enrollment_id]);
      
      data.room_name = rooms && rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'TBD';

      try {
        // Send confirmation email to student
        const templateData = {
          studentName: data.student_name,
          sessionTitle: data.session_title,
          sessionDate: new Date(data.session_start).toLocaleDateString(),
          sessionTime: new Date(data.session_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          roomName: data.room_name || 'TBD',
          instructorName: data.instructor_name || 'TBD',
        };

        const { subject, html } = getSignupConfirmationTemplate(templateData);
        const emailResult = await sendEmail({
          to: data.student_email,
          subject,
          html,
        });

        if (emailResult.success) {
          // Schedule reminder emails (for both students and instructors)
          scheduleReminderEmails(data);

          console.log('📧 Enrollment emails sent and reminders scheduled');
        } else {
          console.log('📧 Email notifications skipped (service not configured)');
        }
      } catch (emailError) {
        console.error('❌ Email sending failed:', emailError);
        // Don't fail the enrollment if emails fail
      }
    }

    console.log('✅ Enrollment successful');
    res.status(201).json({ message: 'Successfully enrolled in session' });
  } catch (error) {
    console.error('❌ Enrollment failed:', error);
    res.status(500).json({ error: 'Failed to enroll in session' });
  }
});


// Unenroll from session
router.delete('/:session_detail_id', authenticateUser, async (req, res) => {
  try {
    const { session_detail_id } = req.params;
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Get session details for logging
    const sessionInfo = await db.query(`
      SELECT ses.name as session_name, sd.session_date
      FROM session_details sd
      JOIN sessions ses ON sd.session_id = ses.session_id
      WHERE sd.session_detail_id = ?
    `, [session_detail_id]);

    const sessionName = sessionInfo?.length > 0 ? sessionInfo[0].session_name : 'Unknown';

    // Delete enrollment record
    const result = await db.query(
      'DELETE FROM session_enrollments WHERE session_detail_id = ? AND user_id = ?',
      [session_detail_id, user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Enrollment not found' });
    }

    console.log(`✅ Student unenrolled by ${user_id} from session: ${sessionName}`);
    res.json({ message: 'Successfully unenrolled from session' });
  } catch (error) {
    console.error('❌ Unenrollment failed:', error);
    res.status(500).json({ error: 'Failed to unenroll from session' });
  }
});

// Get available sessions for enrollment
router.get('/available', authenticateUser, async (req, res) => {
  try {
    const user_id = req.user?.user_id;

    if (!user_id) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Get sessions user is not enrolled in, are scheduled, and user is not the creator
    // Exclude sessions where the current user is the instructor/creator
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
        AND (sd.user_id IS NULL OR sd.user_id != ?)
        AND sd.session_detail_id NOT IN (
          SELECT session_detail_id FROM session_enrollments WHERE user_id = ?
        )
      GROUP BY sd.session_detail_id, ses.name, ses.description, sd.session_date,
               sd.start_time, sd.end_time, sd.max_students, sd.status, u.name
      HAVING COUNT(DISTINCT e.user_id) < sd.max_students
      ORDER BY sd.session_date ASC, sd.start_time ASC
    `, [user_id, user_id]);

    // Get rooms for each available session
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
    console.error('❌ Failed to fetch available sessions:', error);
    res.status(500).json({ error: 'Failed to fetch available sessions' });
  }
});

// Update attendance for enrolled students
router.put('/attendance', authenticateUser, async (req, res) => {
  try {
    const { attendanceRecords } = req.body;

    if (!Array.isArray(attendanceRecords) || attendanceRecords.length === 0) {
      return res.status(400).json({ error: 'Invalid attendance records' });
    }

    // Update each attendance record
    for (const record of attendanceRecords) {
      await db.query(
        'UPDATE session_enrollments SET attendance = ? WHERE enrollment_id = ?',
        [record.attendance, record.enrollment_id]
      );
    }

    res.json({ message: 'Attendance updated successfully', count: attendanceRecords.length });
  } catch (error) {
    console.error('❌ Failed to update attendance:', error);
    res.status(500).json({ error: 'Failed to update attendance' });
  }
});

// Bulk enroll attendees (for session creators)
router.post('/bulk', authenticateUser, async (req, res) => {
  try {
    const requester = req.user;
    const { session_detail_id, attendees } = req.body;

    if (!session_detail_id || !Array.isArray(attendees) || attendees.length === 0) {
      return res.status(400).json({ error: 'session_detail_id and attendees are required' });
    }

    // Verify permission: requester must be creator of session_detail or faculty/admin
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

    const createdOrUpdated = [];

    for (const at of attendees) {
      if (!at.user_id) continue; // skip invalid entries

      // check existing enrollment
      const existing = await db.query(
        'SELECT enrollment_id FROM session_enrollments WHERE session_detail_id = ? AND user_id = ? LIMIT 1',
        [session_detail_id, at.user_id]
      );

      if (existing && existing.length > 0) {
        // update attendance if provided
        if (at.attendance) {
          await db.query(
            'UPDATE session_enrollments SET attendance = ? WHERE enrollment_id = ?',
            [at.attendance, existing[0].enrollment_id]
          );
        }
        createdOrUpdated.push({ enrollment_id: existing[0].enrollment_id, user_id: at.user_id, updated: true });
      } else {
        // insert new enrollment
        const result = await db.query(
          'INSERT INTO session_enrollments (session_detail_id, user_id, attendance) VALUES (?, ?, ?)',
          [session_detail_id, at.user_id, at.attendance || null]
        );
        createdOrUpdated.push({ enrollment_id: result.insertId, user_id: at.user_id, created: true });
      }
    }

    res.status(201).json({ message: 'Attendees processed', processed: createdOrUpdated.length, details: createdOrUpdated });
  } catch (error) {
    console.error('❌ Failed to bulk enroll attendees:', error);
    res.status(500).json({ error: 'Failed to process attendees' });
  }
});

module.exports = router;
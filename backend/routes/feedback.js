/**
 * Maverick Nursing Center - Session Feedback Routes
 * Handles student feedback submission and instructor/admin feedback viewing
 */

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser } = require('../middleware/auth');

// ==================== SUBMIT FEEDBACK ====================
/**
 * POST /api/feedback
 * Submit feedback for a completed session (students only)
 */
router.post('/', authenticateUser, async (req, res) => {
  try {
    const { enrollment_id, rating, comments } = req.body;
    const user_id = req.user?.user_id;
    const user_role = req.user?.role;

    // Only students can submit feedback
    if (user_role !== 'student') {
      return res.status(403).json({ error: 'Only students can submit feedback' });
    }

    // Validate required fields
    if (!enrollment_id || !rating) {
      return res.status(400).json({ error: 'enrollment_id and rating are required' });
    }

    // Validate rating range
    if (rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    // Verify enrollment belongs to user and session is completed
    const enrollmentCheck = await db.query(`
      SELECT e.enrollment_id, e.user_id, sd.status, ses.name as title
      FROM session_enrollments e
      JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
      JOIN sessions ses ON sd.session_id = ses.session_id
      WHERE e.enrollment_id = ? AND e.user_id = ?
    `, [enrollment_id, user_id]);

    if (!enrollmentCheck || enrollmentCheck.length === 0) {
      return res.status(404).json({ error: 'Enrollment not found or access denied' });
    }

    const enrollment = enrollmentCheck[0];
    if (enrollment.status !== 'completed') {
      return res.status(400).json({ error: 'Feedback can only be submitted for completed sessions' });
    }

    // Check if feedback already exists
    const existingFeedback = await db.query(
      'SELECT feedback_id FROM session_feedback WHERE enrollment_id = ?',
      [enrollment_id]
    );

    if (existingFeedback && existingFeedback.length > 0) {
      return res.status(409).json({ error: 'Feedback already submitted for this session' });
    }

    // Insert feedback
    const result = await db.query(
      'INSERT INTO session_feedback (enrollment_id, rating, comments) VALUES (?, ?, ?)',
      [enrollment_id, rating, comments || null]
    );

    // Mark feedback as submitted in enrollment
    await db.query(
      'UPDATE session_enrollments SET feedback_submitted = TRUE WHERE enrollment_id = ?',
      [enrollment_id]
    );

    console.log('✅ Feedback submitted by student:', user_id, 'for enrollment:', enrollment_id, 'rating:', rating);
    res.status(201).json({
      message: 'Feedback submitted successfully',
      feedback_id: result.insertId
    });

  } catch (error) {
    console.error('❌ Submit feedback error:', error);
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
});

// ==================== GET FEEDBACK FOR SESSION ====================
/**
 * GET /api/feedback/session/:session_id
 * Get all feedback for a specific session (instructors and admins only)
 */
router.get('/session/:session_detail_id', authenticateUser, async (req, res) => {
  try {
    const { session_detail_id } = req.params;
    const user_id = req.user?.user_id;
    const user_role = req.user?.role;

    // Verify session exists and user has permission
    const sessionCheck = await db.query(`
      SELECT sd.user_id, ses.name as title, sd.session_date, i.name as instructor_name
      FROM session_details sd
      JOIN sessions ses ON sd.session_id = ses.session_id
      LEFT JOIN users i ON sd.user_id = i.user_id
      WHERE sd.session_detail_id = ?
    `, [session_detail_id]);

    if (!sessionCheck || sessionCheck.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const session = sessionCheck[0];

    // Check permissions: admin can see all, instructors can see their own sessions
    if (user_role !== 'admin' && session.user_id !== user_id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Get all feedback for this session
    const feedback = await db.query(`
      SELECT
        f.feedback_id,
        f.rating,
        f.comments,
        f.submitted_at,
        f.viewed_at,
        u.name as student_name,
        u.user_id as student_id,
        e.enrollment_id,
        sd.session_date,
        sd.start_time,
        sd.end_time,
        ses.description as scenario,
        ses.name as session_title
      FROM session_feedback f
      JOIN session_enrollments e ON f.enrollment_id = e.enrollment_id
      JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
      JOIN sessions ses ON sd.session_id = ses.session_id
      JOIN users u ON e.user_id = u.user_id
      WHERE e.session_detail_id = ?
      ORDER BY f.submitted_at DESC
    `, [session_detail_id]);

    const unreadCount = feedback?.filter(f => !f.viewed_at).length || 0;
    console.log(`✅ User ${user_id} viewed feedback`);

    res.json({
      session_title: session.title,
      session_date: session.session_date,
      instructor_name: session.instructor_name,
      feedback: feedback || []
    });

  } catch (error) {
    console.error('❌ Get session feedback error:', error);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// ==================== GET STUDENT'S FEEDBACK ====================
/**
 * GET /api/feedback/my-feedback
 * Get feedback submitted by current user (students only)
 */
router.get('/my-feedback', authenticateUser, async (req, res) => {
  try {
    const user_id = req.user?.user_id;
    const user_role = req.user?.role;

    // Only students can view their own feedback
    if (user_role !== 'student') {
      return res.status(403).json({ error: 'Only students can view their feedback' });
    }

    const feedback = await db.query(`
      SELECT
        f.feedback_id,
        f.feedback_id,
        f.rating,
        f.comments,
        f.submitted_at,
        f.viewed_at,
        ses.name as session_title,
        sd.session_date,
        u.name as instructor_name,
        e.enrollment_id
      FROM session_feedback f
      JOIN session_enrollments e ON f.enrollment_id = e.enrollment_id
      JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
      JOIN sessions ses ON sd.session_id = ses.session_id
      LEFT JOIN users u ON sd.user_id = u.user_id
      WHERE e.user_id = ?
      ORDER BY f.submitted_at DESC
    `, [user_id]);

    const unreadCount = feedback?.filter(f => !f.viewed_at).length || 0;
    console.log(`✅ User ${req.user.user_id} viewed feedback`);
    res.json(feedback || []);

  } catch (error) {
    console.error('❌ Get my feedback error:', error);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// ==================== GET ALL FEEDBACK ====================
/**
 * GET /api/feedback/all
 * Get all feedback (admins only)
 */
router.get('/all', authenticateUser, async (req, res) => {
  try {
    const user_role = req.user?.role;

    // Only admins can view all feedback
    if (user_role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const feedback = await db.query(`
      SELECT
        f.feedback_id,
        f.rating,
        f.comments,
        f.submitted_at,
        ses.name as session_title,
        sd.session_date,
        sd.start_time,
        f.feedback_id,
        f.rating,
        f.comments,
        f.submitted_at,
        f.viewed_at,
        ses.name as session_name,
        sd.session_date,
        u_student.name as student_name,
        u_instructor.name as instructor_name,
        e.enrollment_id,
        sd.session_detail_id
      FROM session_feedback f
      JOIN session_enrollments e ON f.enrollment_id = e.enrollment_id
      JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
      JOIN sessions ses ON sd.session_id = ses.session_id
      JOIN users u_student ON e.user_id = u_student.user_id
      LEFT JOIN users u_instructor ON sd.user_id = u_instructor.user_id
      ORDER BY f.submitted_at DESC
    `);

    const unreadCount = feedback?.filter(f => !f.viewed_at).length || 0;
    console.log(`✅ User ${req.user.user_id} viewed feedback`);
    res.json(feedback || []);

  } catch (error) {
    console.error('❌ Get all feedback error:', error);
    res.status(500).json({ error: 'Failed to fetch feedback' });
  }
});

// ==================== CHECK FEEDBACK STATUS ====================
/**
 * GET /api/feedback/status/:enrollment_id
 * Check if feedback has been submitted for an enrollment
 */
router.get('/status/:enrollment_id', authenticateUser, async (req, res) => {
  try {
    const { enrollment_id } = req.params;
    const user_id = req.user?.user_id;

    // Verify enrollment belongs to user
    const enrollmentCheck = await db.query(
      'SELECT enrollment_id FROM session_enrollments WHERE enrollment_id = ? AND user_id = ?',
      [enrollment_id, user_id]
    );

    if (!enrollmentCheck || enrollmentCheck.length === 0) {
      return res.status(404).json({ error: 'Enrollment not found' });
    }

    // Check if feedback exists
    const feedbackCheck = await db.query(
      'SELECT feedback_id FROM session_feedback WHERE enrollment_id = ?',
      [enrollment_id]
    );

    res.json({
      feedback_submitted: (feedbackCheck && feedbackCheck.length > 0)
    });

  } catch (error) {
    console.error('❌ Check feedback status error:', error);
    res.status(500).json({ error: 'Failed to check feedback status' });
  }
});

// ==================== MARK FEEDBACK AS VIEWED ====================
/**
 * PUT /api/feedback/:feedback_id/mark-viewed
 * Mark feedback as viewed by instructor/admin
 */
router.put('/:feedback_id/mark-viewed', authenticateUser, async (req, res) => {
  try {
    const { feedback_id } = req.params;
    const user_id = req.user?.user_id;

    // Get feedback details to verify permissions
    const feedbackCheck = await db.query(
      `SELECT f.feedback_id, sd.user_id as instructor_id
       FROM session_feedback f
       JOIN session_enrollments e ON f.enrollment_id = e.enrollment_id
       JOIN session_details sd ON e.session_detail_id = sd.session_detail_id
       WHERE f.feedback_id = ?`,
      [feedback_id]
    );

    if (!feedbackCheck || feedbackCheck.length === 0) {
      return res.status(404).json({ error: 'Feedback not found' });
    }

    const feedback = feedbackCheck[0];

    // Only the instructor or admin can mark feedback as viewed
    if (req.user.role !== 'admin' && feedback.instructor_id !== user_id) {
      return res.status(403).json({ error: 'You can only mark your own feedback as viewed' });
    }

    // Update feedback as viewed
    await db.query(
      'UPDATE session_feedback SET viewed_at = CURRENT_TIMESTAMP WHERE feedback_id = ?',
      [feedback_id]
    );

    console.log(`✅ Feedback marked as viewed: ${feedback_id} by ${user_id}`);
    res.json({ message: 'Feedback marked as viewed' });

  } catch (error) {
    console.error('❌ Mark feedback viewed error:', error);
    res.status(500).json({ error: 'Failed to mark feedback as viewed' });
  }
});

module.exports = router;

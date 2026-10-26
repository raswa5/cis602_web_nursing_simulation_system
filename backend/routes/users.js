// User management and authentication routes

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const supertokens = require('supertokens-node');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const { authenticateUser, requireRole } = require('../middleware/auth');
const { generateUserId } = require('../config/supertokens');

// Admin-only access: verify session, then require admin role
const requireAdmin = [authenticateUser, requireRole('admin')];

// Admin or Faculty access: verify session, then require one of the roles
const requireAdminOrFaculty = [authenticateUser, requireRole('admin', 'faculty')];

// NOTE: user registration is now handled by SuperTokens' /auth/signup route
// (see the signUpPOST override in backend/config/supertokens.js), which
// creates both the SuperTokens identity and the local `users` row.

/**
 * GET /api/users
 * Get all users (for admin dashboard and user lists)
 */
router.get('/', async (req, res) => {
  try {
    const users = await db.query(
      'SELECT user_id, name, email, role, department, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(users);
  } catch (error) {
    console.error('❌ Failed to fetch users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

/**
 * GET /api/users/profile
 * Get current user's profile from the verified SuperTokens session
 */
router.get('/profile', authenticateUser, async (req, res) => {
  res.json(req.user);
});

/**
 * GET /api/users/my-sessions/:user_id
 * Get all sessions a user is enrolled in
 */
router.get('/my-sessions/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    
    const sessions = await db.query(
      `SELECT s.session_id, s.title, s.session_date, s.start_time, s.end_time, s.status, r.room_name
       FROM sessions s
       INNER JOIN session_enrollments e ON s.session_id = e.session_id
       LEFT JOIN rooms r ON s.room_id = r.room_id
       WHERE e.user_id = ?
       ORDER BY s.session_date ASC, s.start_time ASC`,
      [user_id]
    );
    
    res.json(sessions || []);
  } catch (error) {
    console.error('❌ Failed to fetch user sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

// Get all users (admin only)
router.get('/admin/users', requireAdmin, async (req, res) => {
  try {
    const users = await db.query(
      'SELECT user_id, name, email, role, department, created_at FROM users ORDER BY created_at DESC'
    );
    console.log(`✅ User ${req.user.user_id} viewed users list`);
    res.json(users || []);
  } catch (error) {
    console.error('❌ Failed to fetch users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get all faculty members (admin only)
router.get('/admin/faculty', requireAdmin, async (req, res) => {
  try {
    const faculty = await db.query(
      'SELECT user_id, name, email, department FROM users WHERE role = ? ORDER BY name',
      ['faculty']
    );
    res.json(faculty || []);
  } catch (error) {
    console.error('❌ Failed to fetch faculty:', error);
    res.status(500).json({ error: 'Failed to fetch faculty' });
  }
});

// Get students with statistics (admin & faculty)
router.get('/admin/students/statistics', requireAdminOrFaculty, async (req, res) => {
  try {
    // First, get all students
    const allStudents = await db.query(`
      SELECT 
        user_id,
        name,
        email,
        department,
        created_at
      FROM users
      WHERE role = 'student'
      ORDER BY name ASC
    `);

    if (!allStudents || allStudents.length === 0) {
      console.log('✅ No students found');
      return res.json([]);
    }

    // Get statistics for each student
    const studentsWithStats = await Promise.all(
      allStudents.map(async (student) => {
        // Get enrollment statistics
        const enrollmentStats = await db.query(`
          SELECT 
            COUNT(*) as total_enrollments,
            SUM(CASE WHEN attendance = 'present' THEN 1 ELSE 0 END) as present_count,
            SUM(CASE WHEN feedback_submitted = TRUE THEN 1 ELSE 0 END) as feedback_count
          FROM session_enrollments
          WHERE user_id = ?
        `, [student.user_id]);

        const stats = enrollmentStats && enrollmentStats.length > 0 ? enrollmentStats[0] : {
          total_enrollments: 0,
          present_count: 0,
          feedback_count: 0
        };

        const totalEnrollments = parseInt(stats.total_enrollments) || 0;
        const presentCount = parseInt(stats.present_count) || 0;
        const feedbackCount = parseInt(stats.feedback_count) || 0;
        
        // Calculate attendance rate
        const attendanceRate = totalEnrollments > 0 
          ? Math.round((presentCount / totalEnrollments) * 100)
          : 0;

        return {
          ...student,
          total_enrollments: totalEnrollments,
          present_count: presentCount,
          feedback_count: feedbackCount,
          attendance_rate: attendanceRate
        };
      })
    );
    
    console.log(`✅ User ${req.user.user_id} viewed student statistics`);
    res.json(studentsWithStats);
  } catch (error) {
    console.error('❌ Failed to fetch student statistics:', error);
    console.error('Error details:', error.message);
    if (error.stack) {
      console.error('Stack trace:', error.stack);
    }
    res.status(500).json({ 
      error: 'Failed to fetch student statistics',
      message: error.message 
    });
  }
});

/**
 * DELETE /api/users/admin/users/:user_id
 * Delete user and their enrollments (admin only)
 * Uses transaction to ensure data consistency
 */
router.delete('/admin/users/:user_id', requireAdmin, async (req, res) => {
  const { user_id } = req.params;
  
  if (!user_id) {
    return res.status(400).json({ error: 'User ID is required' });
  }

  try {
    // First, get user data including the SuperTokens auth_user_id
    const userData = await db.query(
      'SELECT * FROM users WHERE user_id = ?',
      [user_id]
    );

    if (!userData || userData.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userData[0];

    // Prevent admin from deleting themselves
    if (user_id === req.user.user_id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    // Remove the SuperTokens identity (credentials + sessions) as well
    await supertokens.deleteUser(user.auth_user_id);

    // Start database transaction
    await db.query('START TRANSACTION');

    // Update sessions where this user is the instructor (set instructor to NULL)
    await db.query('UPDATE sessions SET user_id = NULL WHERE user_id = ?', [user_id]);

    // Delete user's enrollments first
    await db.query('DELETE FROM session_enrollments WHERE user_id = ?', [user_id]);

    // Delete user record
    const result = await db.query('DELETE FROM users WHERE user_id = ?', [user_id]);

    // Check if user was actually deleted
    const affected = Array.isArray(result) 
      ? result[0]?.affectedRows ?? result.affectedRows 
      : result?.affectedRows;

    if (!affected) {
      await db.query('ROLLBACK');
      return res.status(404).json({ error: 'User not found' });
    }

    // Commit transaction
    await db.query('COMMIT');
    
    console.log('✅ User deleted from database:', user_id);
    res.json({ message: 'User deleted successfully from database', user_id });
    
  } catch (error) {
    console.error('❌ Delete user failed:', error);
    
    // Rollback transaction on error
    try { 
      await db.query('ROLLBACK'); 
    } catch (rollbackError) {
      console.error('❌ Rollback failed:', rollbackError);
    }
    
    res.status(500).json({
      error: 'Failed to delete user',
      message: error.message
    });
  }
});

// ==================== CREATE USER (ADMIN ONLY) ====================
/**
 * POST /api/users/admin/users
 * Create a new user account (Admin only)
 * Creates the account via SuperTokens EmailPassword sign-up
 */
router.post('/admin/users', requireAdmin, async (req, res) => {
  try {
    const { name, email, role, department } = req.body;

    // Validate required fields
    if (!name || !email || !role) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'name, email, and role are required'
      });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: 'Invalid email format',
        message: 'Please provide a valid email address'
      });
    }

    // Validate role
    const validRoles = ['student', 'faculty', 'admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        error: 'Invalid role',
        message: 'Role must be student, faculty, or admin'
      });
    }

    // Check if email already exists
    const existing = await db.query(
      'SELECT user_id FROM users WHERE email = ?',
      [email.toLowerCase()]
    );

    if (existing && existing.length > 0) {
      return res.status(409).json({
        error: 'Email already exists',
        message: 'A user with this email already exists'
      });
    }

    // Create the SuperTokens identity with a random temporary password;
    // the user resets it via the "forgot password" flow on first login
    const tempPassword = `${Math.random().toString(36).slice(2)}Aa1!`;
    const signUpResult = await EmailPassword.signUp('public', email.toLowerCase().trim(), tempPassword);

    if (signUpResult.status !== 'OK') {
      return res.status(409).json({
        error: 'Email already exists',
        message: 'A user with this email already exists'
      });
    }

    const user_id = generateUserId(role);

    // Create local app-level user record linked to the SuperTokens identity
    await db.query(
      'INSERT INTO users (user_id, auth_user_id, name, email, role, department) VALUES (?, ?, ?, ?, ?, ?)',
      [user_id, signUpResult.user.id, name.trim(), email.toLowerCase().trim(), role, department || 'Nursing']
    );

    console.log('✅ User created by admin:', user_id, name, email);

    res.status(201).json({
      message: 'User created successfully',
      user: {
        user_id,
        name: name.trim(),
        email: email.toLowerCase().trim(),
        role,
        department: department || 'Nursing'
      }
    });

  } catch (error) {
    console.error('❌ Failed to create user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// ==================== UPDATE USER (ADMIN ONLY) ====================
/**
 * PUT /api/users/admin/users/:user_id
 * Update user information (Admin only)
 * Cannot change email address
 */
router.put('/admin/users/:user_id', requireAdmin, async (req, res) => {
  try {
    const { user_id } = req.params;
    const { name, role, department } = req.body;

    // Check if user exists
    const user = await db.query(
      'SELECT * FROM users WHERE user_id = ?',
      [user_id]
    );

    if (!user || user.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Validate role if provided
    if (role) {
      const validRoles = ['student', 'faculty', 'admin'];
      if (!validRoles.includes(role)) {
        return res.status(400).json({
          error: 'Invalid role',
          message: 'Role must be student, faculty, or admin'
        });
      }
    }

    // Build update query dynamically
    const updates = [];
    const values = [];

    if (name !== undefined) {
      updates.push('name = ?');
      values.push(name.trim());
    }
    if (role !== undefined) {
      updates.push('role = ?');
      values.push(role);
    }
    if (department !== undefined) {
      updates.push('department = ?');
      values.push(department.trim());
    }

    if (updates.length === 0) {
      return res.status(400).json({
        error: 'No updates provided',
        message: 'At least one field must be updated'
      });
    }

    // Execute update
    values.push(user_id); // Add user_id for WHERE clause
    await db.query(
      `UPDATE users SET ${updates.join(', ')} WHERE user_id = ?`,
      values
    );

    console.log('✅ User updated by admin:', user_id);

    res.json({
      message: 'User updated successfully',
      user_id
    });

  } catch (error) {
    console.error('❌ Failed to update user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Logout endpoint - revokes the current SuperTokens session
router.post('/logout', authenticateUser, async (req, res) => {
  try {
    await req.session.revokeSession();
    console.log(`✅ User ${req.user.user_id} logged out`);
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('❌ Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

module.exports = router;
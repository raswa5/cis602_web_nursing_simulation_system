// User profile and admin user management. Self sign-up is handled by the
// signUpPOST override in config/supertokens.js, not here.

const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../config/db');
const supertokens = require('supertokens-node');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const { authenticateUser, requireRole } = require('../middleware/auth');
const { generateUserId } = require('../config/supertokens');

const requireAdmin = [authenticateUser, requireRole('admin')];

const requireAdminOrFaculty = [authenticateUser, requireRole('admin', 'faculty')];

router.get('/', authenticateUser, async (req, res) => {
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

router.get('/profile', authenticateUser, async (req, res) => {
  res.json(req.user);
});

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

router.get('/admin/students/statistics', requireAdminOrFaculty, async (req, res) => {
  try {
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

    const studentsWithStats = await Promise.all(
      allStudents.map(async (student) => {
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

router.delete('/admin/users/:user_id', requireAdmin, async (req, res) => {
  const { user_id } = req.params;
  
  if (!user_id) {
    return res.status(400).json({ error: 'User ID is required' });
  }

  try {
    const userData = await db.query(
      'SELECT * FROM users WHERE user_id = ?',
      [user_id]
    );

    if (!userData || userData.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userData[0];

    if (user_id === req.user.user_id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    // session_details.user_id is NOT NULL, so instructors must be reassigned first.
    const taught = await db.query('SELECT COUNT(*) AS n FROM session_details WHERE user_id = ?', [user_id]);
    if (taught[0].n > 0) {
      return res.status(409).json({
        error: 'User is assigned to sessions',
        message: `Reassign or delete this user's ${taught[0].n} scheduled session(s) first`
      });
    }

    const tx = await db.beginTransaction();
    try {
      await tx.query('DELETE FROM session_enrollments WHERE user_id = ?', [user_id]);
      await tx.query('DELETE FROM users WHERE user_id = ?', [user_id]);
      await tx.commit();
    } catch (err) {
      await tx.rollback();
      throw err;
    }

    // Remove the SuperTokens identity only after the local delete succeeds.
    await supertokens.deleteUser(user.auth_user_id);
    
    console.log('✅ User deleted from database:', user_id);
    res.json({ message: 'User deleted successfully from database', user_id });
    
  } catch (error) {
    console.error('❌ Delete user failed:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

router.post('/admin/users', requireAdmin, async (req, res) => {
  try {
    const { name, email, role, department } = req.body;

    if (!name || !email || !role) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'name, email, and role are required'
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        error: 'Invalid email format',
        message: 'Please provide a valid email address'
      });
    }

    const validRoles = ['student', 'faculty', 'admin'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        error: 'Invalid role',
        message: 'Role must be student, faculty, or admin'
      });
    }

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

    // Random temporary password; the user sets their own via "forgot password".
    // The suffix guarantees SuperTokens' letter+digit password rule is met.
    const tempPassword = `${crypto.randomBytes(18).toString('base64url')}Aa1!`;
    const signUpResult = await EmailPassword.signUp('public', email.toLowerCase().trim(), tempPassword);

    if (signUpResult.status !== 'OK') {
      return res.status(409).json({
        error: 'Email already exists',
        message: 'A user with this email already exists'
      });
    }

    const user_id = generateUserId(role);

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

// Email is immutable here because it is the SuperTokens login identifier.
router.put('/admin/users/:user_id', requireAdmin, async (req, res) => {
  try {
    const { user_id } = req.params;
    const { name, role, department } = req.body;

    const user = await db.query(
      'SELECT * FROM users WHERE user_id = ?',
      [user_id]
    );

    if (!user || user.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (role) {
      const validRoles = ['student', 'faculty', 'admin'];
      if (!validRoles.includes(role)) {
        return res.status(400).json({
          error: 'Invalid role',
          message: 'Role must be student, faculty, or admin'
        });
      }
    }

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

    values.push(user_id);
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
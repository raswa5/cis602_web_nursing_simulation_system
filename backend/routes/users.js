// User profile and admin user management. Accounts are created only by administrators.

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const supertokens = require('supertokens-node');
const EmailPassword = require('supertokens-node/recipe/emailpassword');
const { authenticateUser, requireRole } = require('../middleware/auth');
const {
  normalizeUser,
  parseSemester,
  createUserWithTempPassword,
  resetToTempPassword
} = require('../services/userAccounts');

const MAX_BULK_USERS = 500;

const requireAdmin = [authenticateUser, requireRole('admin')];

const requireAdminOrFaculty = [authenticateUser, requireRole('admin', 'faculty')];

router.get('/', requireAdminOrFaculty, async (req, res) => {
  try {
    const users = await db.query(
      'SELECT user_id, name, email, role, department, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(users);
  } catch (error) {
    console.error('Failed to fetch users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Students see classmates by name only; emails stay with staff.
router.get('/students', authenticateUser, async (req, res) => {
  try {
    const students = await db.query(
      "SELECT user_id, name FROM users WHERE role = 'student' ORDER BY name ASC"
    );
    res.json(students || []);
  } catch (error) {
    console.error('Failed to fetch students:', error);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
});

router.get('/profile', authenticateUser, async (req, res) => {
  res.json(req.user);
});

router.get('/admin/users', requireAdmin, async (req, res) => {
  try {
    const users = await db.query(
      'SELECT user_id, name, email, role, department, semester, section, must_change_password, temp_password_expires_at, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(users || []);
  } catch (error) {
    console.error('Failed to fetch users:', error);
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
    console.error('Failed to fetch faculty:', error);
    res.status(500).json({ error: 'Failed to fetch faculty' });
  }
});

router.get('/admin/students/statistics', requireAdminOrFaculty, async (req, res) => {
  try {
    const students = await db.query(`
      SELECT
        u.user_id,
        u.name,
        u.email,
        u.department,
        u.semester,
        u.created_at,
        COUNT(e.enrollment_id) AS total_enrollments,
        COALESCE(SUM(e.attendance = 'present'), 0) AS present_count,
        COALESCE(SUM(e.feedback_submitted = TRUE), 0) AS feedback_count
      FROM users u
      LEFT JOIN session_enrollments e ON e.user_id = u.user_id
      WHERE u.role = 'student'
      GROUP BY u.user_id
      ORDER BY u.name ASC
    `);

    res.json(students.map((s) => {
      const total = Number(s.total_enrollments);
      const present = Number(s.present_count);
      return {
        ...s,
        total_enrollments: total,
        present_count: present,
        feedback_count: Number(s.feedback_count),
        attendance_rate: total > 0 ? Math.round((present / total) * 100) : 0
      };
    }));
  } catch (error) {
    console.error('Failed to fetch student statistics:', error);
    res.status(500).json({
      error: 'Failed to fetch student statistics',
      message: 'Student statistics could not be loaded. Please try again.'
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
    
    console.log('User deleted from database:', user_id);
    res.json({ message: 'User deleted successfully from database', user_id });
    
  } catch (error) {
    console.error('Delete user failed:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

router.post('/admin/users', requireAdmin, async (req, res) => {
  try {
    const { user, error } = normalizeUser(req.body, ['student', 'faculty', 'admin']);
    if (error) {
      return res.status(400).json({ error: 'Invalid user', message: error });
    }

    const existing = await db.query('SELECT user_id FROM users WHERE email = ?', [user.email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Email already exists', message: 'A user with this email already exists' });
    }

    const result = await createUserWithTempPassword(user);
    if (result.status !== 'OK') {
      return res.status(409).json({ error: 'Email already exists', message: 'A user with this email already exists' });
    }

    console.log(`User ${result.user.user_id} created by ${req.user.user_id}`);
    res.status(201).json({
      message: 'User created successfully',
      user: result.user,
      emailSent: result.emailSent,
      ...(result.tempPassword && { tempPassword: result.tempPassword })
    });
  } catch (error) {
    console.error('Failed to create user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// Rows are processed independently: invalid or duplicate rows are reported without blocking the rest.
router.post('/admin/users/bulk', requireAdmin, async (req, res) => {
  const users = req.body?.users;
  if (!Array.isArray(users) || users.length === 0) {
    return res.status(400).json({ error: 'Invalid file', message: 'Expected a non-empty "users" array' });
  }
  if (users.length > MAX_BULK_USERS) {
    return res.status(400).json({ error: 'Too many users', message: `Upload at most ${MAX_BULK_USERS} users at a time` });
  }

  const created = [];
  const skipped = [];
  const failed = [];
  const seen = new Set();

  for (const [index, raw] of users.entries()) {
    const row = index + 1;
    const { user, error } = normalizeUser(raw, ['student', 'faculty']);
    if (error) {
      failed.push({ row, email: typeof raw?.email === 'string' ? raw.email : null, reason: error });
      continue;
    }
    if (seen.has(user.email)) {
      skipped.push({ row, email: user.email, reason: 'Duplicate email in file' });
      continue;
    }
    seen.add(user.email);

    try {
      const existing = await db.query('SELECT user_id FROM users WHERE email = ?', [user.email]);
      if (existing.length > 0) {
        skipped.push({ row, email: user.email, reason: 'Email already exists' });
        continue;
      }

      const result = await createUserWithTempPassword(user);
      if (result.status !== 'OK') {
        skipped.push({ row, email: user.email, reason: 'Email already registered' });
        continue;
      }

      created.push({
        row,
        ...result.user,
        emailSent: result.emailSent,
        ...(result.tempPassword && { tempPassword: result.tempPassword })
      });
    } catch (err) {
      console.error(`Bulk upload row ${row} failed:`, err);
      failed.push({ row, email: user.email, reason: 'Server error' });
    }
  }

  console.log(`Bulk upload by ${req.user.user_id}: ${created.length} created, ${skipped.length} skipped, ${failed.length} failed`);
  res.json({ created, skipped, failed });
});

router.post('/admin/users/:user_id/reset-password', requireAdmin, async (req, res) => {
  try {
    const rows = await db.query(
      'SELECT user_id, auth_user_id, name, email, role FROM users WHERE user_id = ?',
      [req.params.user_id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (rows[0].user_id === req.user.user_id) {
      return res.status(400).json({ error: 'Use Change Password for your own account' });
    }

    const result = await resetToTempPassword(rows[0]);
    console.log(`Temporary password issued for ${rows[0].user_id} by ${req.user.user_id}`);
    res.json({ message: 'Temporary password issued', ...result });
  } catch (error) {
    if (error.code === 'NO_SIGN_IN') {
      return res.status(400).json({
        error: 'Cannot reset password',
        message: 'This account has no sign-in, so it has no password to reset.'
      });
    }
    console.error('Failed to reset password:', error);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});

router.post('/change-password', authenticateUser, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must be different from the current password' });
    }

    const check = await EmailPassword.verifyCredentials('public', req.user.email, currentPassword);
    if (check.status !== 'OK') {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    const update = await EmailPassword.updateEmailOrPassword({
      recipeUserId: supertokens.convertToRecipeUserId(req.user.auth_user_id),
      password: newPassword,
      tenantIdForPasswordPolicy: 'public'
    });
    if (update.status === 'PASSWORD_POLICY_VIOLATED_ERROR') {
      return res.status(400).json({ error: update.failureReason });
    }
    if (update.status !== 'OK') {
      throw new Error(`updateEmailOrPassword returned ${update.status}`);
    }

    await db.query(
      'UPDATE users SET must_change_password = FALSE, temp_password_expires_at = NULL WHERE user_id = ?',
      [req.user.user_id]
    );

    console.log(`User ${req.user.user_id} changed their password`);
    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Failed to change password:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
});

// Email is immutable here because it is the SuperTokens login identifier.
router.put('/admin/users/:user_id', requireAdmin, async (req, res) => {
  try {
    const { user_id } = req.params;
    const { name, role, department, semester } = req.body;

    if (name !== undefined && typeof name !== 'string') {
      return res.status(400).json({ error: 'Invalid name', message: 'Name must be text.' });
    }
    if (department !== undefined && department !== null && typeof department !== 'string') {
      return res.status(400).json({ error: 'Invalid department', message: 'Department must be text.' });
    }

    if (req.user.user_id === user_id && role !== undefined && role !== req.user.role) {
      return res.status(400).json({
        error: 'Cannot change own role',
        message: 'Ask another administrator to change your role.'
      });
    }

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

    // Semester applies to students only; changing a student to another role clears it.
    const finalRole = role || user[0].role;
    if (finalRole !== 'student') {
      updates.push('semester = NULL');
    } else if (semester !== undefined) {
      const parsed = parseSemester(semester);
      if (parsed === undefined) {
        return res.status(400).json({ error: 'Invalid semester', message: 'Semester must be 1, 2, 3 or 4' });
      }
      updates.push('semester = ?');
      values.push(parsed);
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

    console.log('User updated by admin:', user_id);

    res.json({
      message: 'User updated successfully',
      user_id
    });

  } catch (error) {
    console.error('Failed to update user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

module.exports = router;
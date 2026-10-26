// Handle session template API requests (from sessions table)

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser } = require('../middleware/auth');

// Get all session templates
// For students: only return templates where student_schedulable = TRUE
// For faculty/admin: return all templates
router.get('/', authenticateUser, async (req, res) => {
  try {
    const user_role = req.user?.role;
    
    let sql = `
      SELECT
        session_id,
        name,
        description,
        category,
        color,
        typical_duration,
        recommended_max_students,
        student_schedulable,
        faculty_schedulable,
        required_room_types,
        created_at,
        updated_at
      FROM sessions
    `;

    // Filter for students
    if (user_role === 'student') {
      sql += ' WHERE student_schedulable = TRUE';
    }

    sql += ' ORDER BY category ASC, name ASC';

    const rows = await db.query(sql);
    res.json(rows || []);
  } catch (error) {
    console.error('❌ Fetch session templates error:', error);
    res.status(500).json({ error: 'Failed to fetch session templates' });
  }
});

// Get one session template by id
router.get('/:id', authenticateUser, async (req, res) => {
  try {
    const { id } = req.params;
    const rows = await db.query(
      `
      SELECT
        session_id,
        name,
        description,
        category,
        color,
        typical_duration,
        recommended_max_students,
        student_schedulable,
        faculty_schedulable,
        required_room_types,
        created_at,
        updated_at
      FROM sessions
      WHERE session_id = ?
      `,
      [id]
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: 'Session template not found' });
    }

    res.json(rows[0]);
  } catch (error) {
    console.error('❌ Get session template error:', error);
    res.status(500).json({ error: 'Failed to fetch session template' });
  }
});

// Create session template (admin/faculty only)
router.post('/', authenticateUser, async (req, res) => {
  try {
    const user_role = req.user?.role;
    
    if (user_role !== 'admin' && user_role !== 'faculty') {
      return res.status(403).json({ error: 'Only admins and faculty can create session templates' });
    }

    const {
      name,
      description,
      category,
      color,
      typical_duration,
      recommended_max_students,
      student_schedulable,
      required_room_types
    } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Session name is required' });
    }

    const result = await db.query(
      `
      INSERT INTO sessions (name, description, category, color, typical_duration, recommended_max_students, student_schedulable, required_room_types)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        name,
        description || null,
        category || 'Clinical Simulation',
        color || '#3b82f6',
        typical_duration || 120,
        recommended_max_students || 12,
        student_schedulable || false,
        required_room_types || null
      ]
    );

    const insertedId = result.insertId ?? (Array.isArray(result) ? result[0]?.insertId : undefined);

    const created = await db.query(
      'SELECT * FROM sessions WHERE session_id = ?',
      [insertedId]
    );

    res.status(201).json(created?.[0] || { session_id: insertedId, name });
  } catch (error) {
    console.error('❌ Create session template error:', error);
    res.status(500).json({ error: 'Failed to create session template' });
  }
});

// Update session template (admin/faculty only)
router.put('/:id', authenticateUser, async (req, res) => {
  try {
    const user_role = req.user?.role;
    
    if (user_role !== 'admin' && user_role !== 'faculty') {
      return res.status(403).json({ error: 'Only admins and faculty can update session templates' });
    }

    const { id } = req.params;
    const {
      name,
      description,
      category,
      color,
      typical_duration,
      recommended_max_students,
      student_schedulable,
      required_room_types
    } = req.body;

    const updates = [];
    const values = [];

    if (name !== undefined) { updates.push('name = ?'); values.push(name); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (category !== undefined) { updates.push('category = ?'); values.push(category); }
    if (color !== undefined) { updates.push('color = ?'); values.push(color); }
    if (typical_duration !== undefined) { updates.push('typical_duration = ?'); values.push(typical_duration); }
    if (recommended_max_students !== undefined) { updates.push('recommended_max_students = ?'); values.push(recommended_max_students); }
    if (student_schedulable !== undefined) { updates.push('student_schedulable = ?'); values.push(student_schedulable); }
    if (required_room_types !== undefined) { updates.push('required_room_types = ?'); values.push(required_room_types); }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(id);

    const result = await db.query(
      `UPDATE sessions SET ${updates.join(', ')} WHERE session_id = ?`,
      values
    );

    const affected = result.affectedRows ?? (Array.isArray(result) ? result[0]?.affectedRows : undefined);
    if (!affected) return res.status(404).json({ error: 'Session template not found' });

    const updated = await db.query('SELECT * FROM sessions WHERE session_id = ?', [id]);
    
    // Log the changes
    const changedFields = [];
    if (name !== undefined) changedFields.push('name');
    if (description !== undefined) changedFields.push('description');
    if (category !== undefined) changedFields.push('category');
    if (color !== undefined) changedFields.push('color');
    if (typical_duration !== undefined) changedFields.push('typical_duration');
    if (recommended_max_students !== undefined) changedFields.push('recommended_max_students');
    if (student_schedulable !== undefined) changedFields.push('student_schedulable');
    if (required_room_types !== undefined) changedFields.push('required_room_types');
    
    console.log(`✅ Session template updated: ${id} (${changedFields.join(', ')}) by ${req.user.user_id}`);
    
    res.json(updated?.[0] || { message: 'Session template updated', session_id: id });
  } catch (error) {
    console.error('❌ Update session template error:', error);
    res.status(500).json({ error: 'Failed to update session template' });
  }
});

// Delete session template (admin only)
router.delete('/:id', authenticateUser, async (req, res) => {
  try {
    const user_role = req.user?.role;
    
    if (user_role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can delete session templates' });
    }

    const { id } = req.params;

    const result = await db.query('DELETE FROM sessions WHERE session_id = ?', [id]);
    const affected = result.affectedRows ?? (Array.isArray(result) ? result[0]?.affectedRows : undefined);

    if (!affected) {
      return res.status(404).json({ error: 'Session template not found' });
    }

    console.log(`✅ Session template deleted: ${id} by ${req.user.user_id}`);
    res.json({ message: 'Session template deleted successfully', session_id: id });
  } catch (error) {
    console.error('❌ Delete session template error:', error);
    res.status(500).json({ error: 'Failed to delete session template' });
  }
});

module.exports = router;

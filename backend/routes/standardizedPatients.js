// Standardized patients (no login): reads need a sign-in, writes are admin-only.

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser, requireRole } = require('../middleware/auth');

router.get('/', authenticateUser, async (req, res) => {
  try {
    const patients = await db.query(
      'SELECT sp_id, name, notes, is_active FROM standardized_patients ORDER BY name'
    );
    res.json(patients || []);
  } catch (error) {
    console.error('Failed to fetch standardized patients:', error);
    res.status(500).json({ error: 'Failed to fetch standardized patients' });
  }
});

router.post('/', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { name, notes } = req.body;
    const trimmedName = String(name || '').trim();

    if (!trimmedName) {
      return res.status(400).json({ error: 'Missing required fields', message: 'name is required' });
    }

    const existing = await db.query('SELECT sp_id FROM standardized_patients WHERE name = ?', [trimmedName]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Standardized patient already exists', message: 'A standardized patient with this name already exists' });
    }

    const result = await db.query(
      'INSERT INTO standardized_patients (name, notes) VALUES (?, ?)',
      [trimmedName, notes || null]
    );

    console.log(`Standardized patient created: ${trimmedName} by ${req.user.user_id}`);
    res.status(201).json({ message: 'Standardized patient created successfully', sp_id: result.insertId });
  } catch (error) {
    console.error('Failed to create standardized patient:', error);
    res.status(500).json({ error: 'Failed to create standardized patient' });
  }
});

router.put('/:id', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, notes, is_active } = req.body;

    const existing = await db.query('SELECT sp_id FROM standardized_patients WHERE sp_id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Standardized patient not found' });
    }

    if (is_active !== undefined && typeof is_active !== 'boolean') {
      return res.status(400).json({ error: 'Invalid status', message: 'is_active must be true or false' });
    }

    const updates = [];
    const values = [];

    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (!trimmedName) {
        return res.status(400).json({ error: 'Missing required fields', message: 'name cannot be empty' });
      }
      const clash = await db.query('SELECT sp_id FROM standardized_patients WHERE name = ? AND sp_id != ?', [trimmedName, id]);
      if (clash.length > 0) {
        return res.status(409).json({ error: 'Name already exists', message: 'Another standardized patient with this name already exists' });
      }
      updates.push('name = ?');
      values.push(trimmedName);
    }
    if (notes !== undefined) { updates.push('notes = ?'); values.push(notes || null); }
    if (is_active !== undefined) { updates.push('is_active = ?'); values.push(is_active); }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No updates provided', message: 'At least one field must be updated' });
    }

    values.push(id);
    await db.query(`UPDATE standardized_patients SET ${updates.join(', ')} WHERE sp_id = ?`, values);

    console.log(`Standardized patient updated: ${id} by ${req.user.user_id}`);
    res.json({ message: 'Standardized patient updated successfully', sp_id: Number(id) });
  } catch (error) {
    console.error('Failed to update standardized patient:', error);
    res.status(500).json({ error: 'Failed to update standardized patient' });
  }
});

router.delete('/:id', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await db.query('SELECT name FROM standardized_patients WHERE sp_id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Standardized patient not found' });
    }

    const booked = await db.query(
      'SELECT COUNT(*) AS count FROM session_detail_standardized_patients WHERE sp_id = ?',
      [id]
    );
    if (booked[0].count > 0) {
      return res.status(409).json({
        error: 'Standardized patient in use',
        message: 'This standardized patient is booked for scheduled sessions. Deactivate them instead, or remove them from those sessions first.'
      });
    }

    await db.query('DELETE FROM standardized_patients WHERE sp_id = ?', [id]);

    console.log(`Standardized patient deleted: ${existing[0].name} by ${req.user.user_id}`);
    res.json({ message: 'Standardized patient deleted successfully', name: existing[0].name });
  } catch (error) {
    console.error('Failed to delete standardized patient:', error);
    res.status(500).json({ error: 'Failed to delete standardized patient' });
  }
});

module.exports = router;

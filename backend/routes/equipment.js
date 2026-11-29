// Bookable equipment (manikins, IV pumps) and maintenance windows; reads need a sign-in, writes are admin-only.

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser, requireRole } = require('../middleware/auth');

// Must match the equipment.equipment_type ENUM in database/create.sql.
const EQUIPMENT_TYPES = ['manikin', 'task_trainer', 'screen_simulator', 'patient_monitor_ehr', 'medical_emergency', 'other'];

// Accepts 'YYYY-MM-DD HH:MM' or the datetime-local form 'YYYY-MM-DDTHH:MM', with optional seconds.
const parseDateTime = (value) => {
  const text = String(value || '').replace('T', ' ');
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(text) || Number.isNaN(Date.parse(text.replace(' ', 'T')))) {
    return null;
  }
  return text.length === 16 ? `${text}:00` : text;
};

// Formats datetimes in SQL so mysql2 does not convert them to JS Dates and shift the time zone.
const MAINTENANCE_COLUMNS = `
  maintenance_id,
  DATE_FORMAT(start_at, '%Y-%m-%d %H:%i:%s') AS start_at,
  DATE_FORMAT(end_at, '%Y-%m-%d %H:%i:%s') AS end_at,
  reason`;

router.get('/', authenticateUser, async (req, res) => {
  try {
    const items = await db.query(
      'SELECT equipment_id, name, equipment_type, location, notes, is_active FROM equipment ORDER BY equipment_type, name'
    );
    res.json(items || []);
  } catch (error) {
    console.error('Failed to fetch equipment:', error);
    res.status(500).json({ error: 'Failed to fetch equipment' });
  }
});

router.post('/', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { name, equipment_type = 'other', location, notes } = req.body;
    const trimmedName = String(name || '').trim();

    if (!trimmedName) {
      return res.status(400).json({ error: 'Missing required fields', message: 'name is required' });
    }

    if (!EQUIPMENT_TYPES.includes(equipment_type)) {
      return res.status(400).json({ error: 'Invalid equipment type', message: `equipment_type must be one of: ${EQUIPMENT_TYPES.join(', ')}` });
    }

    const existing = await db.query('SELECT equipment_id FROM equipment WHERE name = ?', [trimmedName]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Equipment already exists', message: 'An equipment item with this name already exists' });
    }

    const result = await db.query(
      'INSERT INTO equipment (name, equipment_type, location, notes) VALUES (?, ?, ?, ?)',
      [trimmedName, equipment_type, location || null, notes || null]
    );

    console.log(`Equipment created: ${trimmedName} by ${req.user.user_id}`);
    res.status(201).json({ message: 'Equipment created successfully', equipment_id: result.insertId });
  } catch (error) {
    console.error('Failed to create equipment:', error);
    res.status(500).json({ error: 'Failed to create equipment' });
  }
});

router.put('/:id', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, equipment_type, location, notes, is_active } = req.body;

    const existing = await db.query('SELECT equipment_id FROM equipment WHERE equipment_id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    if (equipment_type !== undefined && !EQUIPMENT_TYPES.includes(equipment_type)) {
      return res.status(400).json({ error: 'Invalid equipment type', message: `equipment_type must be one of: ${EQUIPMENT_TYPES.join(', ')}` });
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
      const clash = await db.query('SELECT equipment_id FROM equipment WHERE name = ? AND equipment_id != ?', [trimmedName, id]);
      if (clash.length > 0) {
        return res.status(409).json({ error: 'Equipment name already exists', message: 'Another equipment item with this name already exists' });
      }
      updates.push('name = ?');
      values.push(trimmedName);
    }
    if (equipment_type !== undefined) { updates.push('equipment_type = ?'); values.push(equipment_type); }
    if (location !== undefined) { updates.push('location = ?'); values.push(location || null); }
    if (notes !== undefined) { updates.push('notes = ?'); values.push(notes || null); }
    if (is_active !== undefined) { updates.push('is_active = ?'); values.push(is_active); }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No updates provided', message: 'At least one field must be updated' });
    }

    values.push(id);
    await db.query(`UPDATE equipment SET ${updates.join(', ')} WHERE equipment_id = ?`, values);

    console.log(`Equipment updated: ${id} by ${req.user.user_id}`);
    res.json({ message: 'Equipment updated successfully', equipment_id: Number(id) });
  } catch (error) {
    console.error('Failed to update equipment:', error);
    res.status(500).json({ error: 'Failed to update equipment' });
  }
});

router.delete('/:id', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await db.query('SELECT name FROM equipment WHERE equipment_id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    const booked = await db.query(
      'SELECT COUNT(*) AS count FROM session_detail_equipment WHERE equipment_id = ?',
      [id]
    );
    if (booked[0].count > 0) {
      return res.status(409).json({
        error: 'Equipment in use',
        message: 'This equipment is booked for scheduled sessions. Deactivate it instead, or remove it from those sessions first.'
      });
    }

    await db.query('DELETE FROM equipment WHERE equipment_id = ?', [id]);

    console.log(`Equipment deleted: ${existing[0].name} by ${req.user.user_id}`);
    res.json({ message: 'Equipment deleted successfully', name: existing[0].name });
  } catch (error) {
    console.error('Failed to delete equipment:', error);
    res.status(500).json({ error: 'Failed to delete equipment' });
  }
});

router.get('/:id/maintenance', authenticateUser, async (req, res) => {
  try {
    const windows = await db.query(
      `SELECT ${MAINTENANCE_COLUMNS} FROM equipment_maintenance WHERE equipment_id = ? ORDER BY start_at`,
      [req.params.id]
    );
    res.json(windows || []);
  } catch (error) {
    console.error('Failed to fetch maintenance windows:', error);
    res.status(500).json({ error: 'Failed to fetch maintenance windows' });
  }
});

router.post('/:id/maintenance', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { start_at, end_at, reason } = req.body;

    const start = parseDateTime(start_at);
    const end = parseDateTime(end_at);
    if (!start || !end) {
      return res.status(400).json({ error: 'Invalid maintenance window', message: 'Start and end must be a valid date and time.' });
    }
    if (end <= start) {
      return res.status(400).json({ error: 'Invalid maintenance window', message: 'The end must be after the start.' });
    }
    if (reason && String(reason).length > 200) {
      return res.status(400).json({ error: 'Reason too long', message: 'The reason must be 200 characters or fewer.' });
    }

    const existing = await db.query('SELECT equipment_id FROM equipment WHERE equipment_id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    const result = await db.query(
      'INSERT INTO equipment_maintenance (equipment_id, start_at, end_at, reason) VALUES (?, ?, ?, ?)',
      [id, start, end, reason || null]
    );

    res.status(201).json({ message: 'Maintenance window added', maintenance_id: result.insertId });
  } catch (error) {
    console.error('Failed to add maintenance window:', error);
    res.status(500).json({ error: 'Failed to add maintenance window' });
  }
});

router.delete('/:id/maintenance/:maintenanceId', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { id, maintenanceId } = req.params;
    const result = await db.query(
      'DELETE FROM equipment_maintenance WHERE maintenance_id = ? AND equipment_id = ?',
      [maintenanceId, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Maintenance window not found' });
    }

    res.json({ message: 'Maintenance window removed' });
  } catch (error) {
    console.error('Failed to remove maintenance window:', error);
    res.status(500).json({ error: 'Failed to remove maintenance window' });
  }
});

module.exports = router;

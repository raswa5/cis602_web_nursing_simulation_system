/**
 * Maverick Nursing Center - Room Management Routes
 * Handles simulation lab room information and availability
 */

const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateUser, requireRole } = require('../middleware/auth');

// ==================== GET ALL ROOMS ====================
/**
 * GET /api/rooms
 * Retrieve all available simulation lab rooms
 * Returns room details including capacity
 */
router.get('/', async (req, res) => {
  try {
    const rooms = await db.query(
      'SELECT * FROM rooms ORDER BY room_name'
    );
    res.json(rooms || []);
  } catch (error) {
    console.error('❌ Failed to fetch rooms:', error);
    res.status(500).json({ error: 'Failed to fetch rooms' });
  }
});

// ==================== GET SINGLE ROOM ====================
/**
 * GET /api/rooms/:id
 * Get details for a specific room
 */
router.get('/:id', async (req, res) => {
  try {
    const rooms = await db.query(
      'SELECT * FROM rooms WHERE room_id = ?',
      [req.params.id]
    );
    
    if (!rooms || rooms.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }
    
    res.json(rooms[0]);
  } catch (error) {
    console.error('❌ Failed to fetch room:', error);
    res.status(500).json({ error: 'Failed to fetch room details' });
  }
});

// ==================== CREATE ROOM (ADMIN ONLY) ====================
/**
 * POST /api/rooms
 * Create a new simulation room (Admin only)
 * Requires: room_name, capacity, location (optional), description (optional)
 */
router.post('/', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const { room_name, capacity, location, description } = req.body;

    // Validate required fields
    if (!room_name || !capacity) {
      return res.status(400).json({
        error: 'Missing required fields',
        message: 'room_name and capacity are required'
      });
    }

    // Validate capacity is a positive number
    if (capacity <= 0 || !Number.isInteger(capacity)) {
      return res.status(400).json({
        error: 'Invalid capacity',
        message: 'Capacity must be a positive integer'
      });
    }

    // Check if room name already exists
    const existing = await db.query(
      'SELECT room_id FROM rooms WHERE room_name = ?',
      [room_name]
    );

    if (existing && existing.length > 0) {
      return res.status(409).json({
        error: 'Room already exists',
        message: 'A room with this name already exists'
      });
    }

    // Create the room
    const result = await db.query(
      'INSERT INTO rooms (room_name, capacity, location, description) VALUES (?, ?, ?, ?)',
      [room_name, capacity, location || null, description || null]
    );

    console.log(`✅ Room created: ${room_name} by ${req.user.user_id}`);

    res.status(201).json({
      message: 'Room created successfully',
      room_id: result.insertId,
      room_name,
      capacity,
      location,
      description
    });

  } catch (error) {
    console.error('❌ Failed to create room:', error);
    res.status(500).json({ error: 'Failed to create room' });
  }
});

// ==================== UPDATE ROOM (ADMIN ONLY) ====================
/**
 * PUT /api/rooms/:id
 * Update room information (Admin only)
 * Can update: room_name, capacity, location, description
 */
router.put('/:id', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const roomId = req.params.id;
    const { room_name, capacity, location, description } = req.body;

    // Check if room exists
    const existing = await db.query(
      'SELECT * FROM rooms WHERE room_id = ?',
      [roomId]
    );

    if (!existing || existing.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }

    // Validate capacity if provided
    if (capacity !== undefined && (capacity <= 0 || !Number.isInteger(capacity))) {
      return res.status(400).json({
        error: 'Invalid capacity',
        message: 'Capacity must be a positive integer'
      });
    }

    // Check for name conflicts if name is being changed
    if (room_name && room_name !== existing[0].room_name) {
      const nameCheck = await db.query(
        'SELECT room_id FROM rooms WHERE room_name = ? AND room_id != ?',
        [room_name, roomId]
      );

      if (nameCheck && nameCheck.length > 0) {
        return res.status(409).json({
          error: 'Room name already exists',
          message: 'Another room with this name already exists'
        });
      }
    }

    // Build update query dynamically
    const updates = [];
    const values = [];

    if (room_name !== undefined) {
      updates.push('room_name = ?');
      values.push(room_name);
    }
    if (capacity !== undefined) {
      updates.push('capacity = ?');
      values.push(capacity);
    }
    if (location !== undefined) {
      updates.push('location = ?');
      values.push(location);
    }
    if (description !== undefined) {
      updates.push('description = ?');
      values.push(description);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        error: 'No updates provided',
        message: 'At least one field must be updated'
      });
    }

    // Execute update
    values.push(roomId); // Add room_id for WHERE clause
    await db.query(
      `UPDATE rooms SET ${updates.join(', ')} WHERE room_id = ?`,
      values
    );

    console.log(`✅ Room updated: ${roomId} by ${req.user.user_id}`);

    res.json({
      message: 'Room updated successfully',
      room_id: roomId
    });

  } catch (error) {
    console.error('❌ Failed to update room:', error);
    res.status(500).json({ error: 'Failed to update room' });
  }
});

// ==================== DELETE ROOM (ADMIN ONLY) ====================
/**
 * DELETE /api/rooms/:id
 * Delete a room (Admin only)
 * Checks for existing sessions before deletion
 */
router.delete('/:id', authenticateUser, requireRole('admin'), async (req, res) => {
  try {
    const roomId = req.params.id;

    // Check if room exists
    const room = await db.query(
      'SELECT * FROM rooms WHERE room_id = ?',
      [roomId]
    );

    if (!room || room.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }

    // Check if room is being used in any sessions
    const sessions = await db.query(`
      SELECT DISTINCT s.session_id
      FROM sessions s
      JOIN session_details sd ON s.session_id = sd.session_id
      JOIN session_detail_rooms sdr ON sd.session_detail_id = sdr.session_detail_id
      WHERE sdr.room_id = ?
    `, [roomId]);

    if (sessions && sessions.length > 0) {
      return res.status(409).json({
        error: 'Room in use',
        message: 'Cannot delete room that is assigned to existing sessions. Please reassign or delete those sessions first.'
      });
    }

    // Check if room is being used in any enrollments (through sessions)
    const enrollments = await db.query(`
      SELECT COUNT(*) as count FROM session_enrollments se
      JOIN session_details sd ON se.session_detail_id = sd.session_detail_id
      JOIN session_detail_rooms sdr ON sd.session_detail_id = sdr.session_detail_id
      WHERE sdr.room_id = ?
    `, [roomId]);

    if (enrollments && enrollments[0].count > 0) {
      return res.status(409).json({
        error: 'Room has enrollments',
        message: 'Cannot delete room that has student enrollments. Please handle existing enrollments first.'
      });
    }

    // Safe to delete
    await db.query('DELETE FROM rooms WHERE room_id = ?', [roomId]);

    console.log(`✅ Room deleted: ${room[0].room_name} by ${req.user.user_id}`);

    res.json({
      message: 'Room deleted successfully',
      room_name: room[0].room_name
    });

  } catch (error) {
    console.error('❌ Failed to delete room:', error);
    res.status(500).json({ error: 'Failed to delete room' });
  }
});

module.exports = router;
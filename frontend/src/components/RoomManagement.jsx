/**
 * Maverick Nursing Center - Room Management Component
 * Admin interface for managing simulation rooms
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import './RoomManagement.css';

function RoomManagement() {
  const { currentUser } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomTypeFilter, setRoomTypeFilter] = useState('all'); // 'all', 'sim_lab', 'debrief_room', etc.
  const [roomForm, setRoomForm] = useState({
    room_name: '',
    capacity: '',
    location: '',
    description: '',
    room_type: 'other'
  });

  // Filter rooms based on selected criteria
  const getFilteredRooms = () => {
    return rooms.filter(room => {
      const matchesType = roomTypeFilter === 'all' || room.room_type === roomTypeFilter;
      return matchesType;
    });
  };

  const loadRooms = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const token = await currentUser.getIdToken();
      const response = await fetch('http://localhost:4000/api/rooms', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to load rooms');
      }

      const data = await response.json();
      setRooms(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error loading rooms:', err);
      setError(err.message || 'Failed to load rooms');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const handleCreateNew = () => {
    setEditingRoom(null);
    setRoomForm({
      room_name: '',
      capacity: '',
      location: '',
      description: '',
      room_type: 'other'
    });
    setShowModal(true);
  };

  const handleEdit = (room) => {
    setEditingRoom(room);
    setRoomForm({
      room_name: room.room_name,
      capacity: room.capacity,
      location: room.location || '',
      description: room.description || '',
      room_type: room.room_type || 'other'
    });
    setShowModal(true);
  };

  const handleDelete = async (roomId, roomName) => {
    if (!window.confirm(`Are you sure you want to delete "${roomName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const token = await currentUser.getIdToken();

      const response = await fetch(`http://localhost:4000/api/rooms/${roomId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        alert('✅ Room deleted successfully');
        loadRooms();
      } else {
        const error = await response.json();
        alert('❌ Failed to delete room: ' + (error.message || error.error));
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!roomForm.room_name.trim() || !roomForm.capacity) {
      alert('❌ Please fill in room name and capacity');
      return;
    }

    if (roomForm.capacity <= 0) {
      alert('❌ Capacity must be greater than 0');
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      const isEditing = !!editingRoom;

      const url = isEditing
        ? `http://localhost:4000/api/rooms/${editingRoom.room_id}`
        : 'http://localhost:4000/api/rooms';

      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          room_name: roomForm.room_name.trim(),
          capacity: parseInt(roomForm.capacity),
          location: roomForm.location.trim() || null,
          description: roomForm.description.trim() || null
        })
      });

      if (response.ok) {
        alert(`✅ Room ${isEditing ? 'updated' : 'created'} successfully`);
        setShowModal(false);
        setRoomForm({
          room_name: '',
          capacity: '',
          location: '',
          description: ''
        });
        loadRooms();
      } else {
        const error = await response.json();
        alert(`❌ Failed to ${isEditing ? 'update' : 'create'} room: ${error.message || error.error}`);
      }
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleFormChange = (field, value) => {
    setRoomForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-state">Loading rooms...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <div className="error-state">
          <h3>Error Loading Rooms</h3>
          <p>{error}</p>
          <button onClick={loadRooms} className="btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header">
        <h1>🏫 Room Management</h1>
        <p>Manage simulation rooms and facilities</p>
      </div>

      {/* Room Filter Box */}
      <div className="filters-box">
        <div className="filters-wrapper">
          <div className="filters-content">
            <div className="filter-row">
              <button
                className={`filter-btn ${roomTypeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setRoomTypeFilter('all')}
              >
                🏫 All ({rooms.length})
              </button>
              <button
                className={`filter-btn ${roomTypeFilter === 'sim_lab' ? 'active' : ''}`}
                onClick={() => setRoomTypeFilter('sim_lab')}
              >
                🔬 Sim Lab ({rooms.filter(r => r.room_type === 'sim_lab').length})
              </button>
              <button
                className={`filter-btn ${roomTypeFilter === 'debrief_room' ? 'active' : ''}`}
                onClick={() => setRoomTypeFilter('debrief_room')}
              >
                💬 Debrief ({rooms.filter(r => r.room_type === 'debrief_room').length})
              </button>
              <button
                className={`filter-btn ${roomTypeFilter === 'med_room' ? 'active' : ''}`}
                onClick={() => setRoomTypeFilter('med_room')}
              >
                💊 Med Room ({rooms.filter(r => r.room_type === 'med_room').length})
              </button>
              <button
                className={`filter-btn ${roomTypeFilter === 'vr_lab' ? 'active' : ''}`}
                onClick={() => setRoomTypeFilter('vr_lab')}
              >
                🥽 VR Lab ({rooms.filter(r => r.room_type === 'vr_lab').length})
              </button>
              <button
                className={`filter-btn ${roomTypeFilter === 'skills_lab' ? 'active' : ''}`}
                onClick={() => setRoomTypeFilter('skills_lab')}
              >
                🎯 Skills Lab ({rooms.filter(r => r.room_type === 'skills_lab').length})
              </button>
            </div>
          </div>
          <button className="btn-primary" onClick={handleCreateNew}>
            ➕ Create Room
          </button>
        </div>
      </div>

      {/* Rooms Table */}
      <div className="content-card">
        <div className="table-container">
          <table className="data-table" style={{ tableLayout: 'fixed' }}>
            <thead>
              <tr>
                <th className="col-room-name">Room Name</th>
                <th className="col-capacity">Capacity</th>
                <th className="col-location">Location</th>
                <th className="col-description">Description</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
                <tbody>
                  {getFilteredRooms().map(room => (
                <tr key={room.room_id}>
                  <td className="col-room-name">
                    <strong style={{ color: 'var(--primary-blue)', fontSize: '1.05em' }}>
                      {room.room_name}
                    </strong>
                  </td>
                  <td className="col-capacity" style={{ textAlign: 'center', fontWeight: '600', fontSize: '1.1em' }}>
                    {room.capacity}
                    <span style={{ fontSize: '0.85em', color: 'var(--text-medium)', fontWeight: '400' }}>
                      {' '}students
                    </span>
                  </td>
                  <td className="col-location">
                    {room.location ? (
                      <span style={{ color: 'var(--success-text)', fontWeight: '500' }}>
                        📍 {room.location}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-light)', fontStyle: 'italic' }}>
                        No location set
                      </span>
                    )}
                  </td>
                  <td className="col-description">
                    {room.description ? (
                      <span style={{ lineHeight: '1.4' }}>
                        {room.description.length > 60
                          ? `${room.description.substring(0, 60)}...`
                          : room.description
                        }
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-light)', fontStyle: 'italic' }}>
                        No description
                      </span>
                    )}
                  </td>
                  <td className="col-actions">
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                      <button
                        className="btn-action-edit"
                        onClick={() => handleEdit(room)}
                        title="Edit Room"
                      >
                        ✏️
                      </button>
                      <button
                        className="btn-action-delete"
                        onClick={() => handleDelete(room.room_id, room.room_name)}
                        title="Delete Room"
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Room Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingRoom ? '✏️ Edit Room' : '➕ Create New Room'}</h3>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="modal-body">
              <div className="form-group">
                <label htmlFor="room_name">Room Name *</label>
                <input
                  type="text"
                  id="room_name"
                  value={roomForm.room_name}
                  onChange={(e) => handleFormChange('room_name', e.target.value)}
                  placeholder="e.g., Simulation Lab A"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="capacity">Capacity *</label>
                <input
                  type="number"
                  id="capacity"
                  value={roomForm.capacity}
                  onChange={(e) => handleFormChange('capacity', e.target.value)}
                  placeholder="e.g., 20"
                  min="1"
                  required
                />
                <small>Maximum number of students that can use this room</small>
              </div>

              <div className="form-group">
                <label htmlFor="room_type">Room Type *</label>
                <select
                  id="room_type"
                  value={roomForm.room_type}
                  onChange={(e) => handleFormChange('room_type', e.target.value)}
                  required
                >
                  <option value="sim_lab">🔬 Simulation Lab</option>
                  <option value="debrief_room">💬 Debrief Room</option>
                  <option value="med_room">💊 Medication Room</option>
                  <option value="control_room">🎛️ Control Room</option>
                  <option value="vr_lab">🥽 VR Lab</option>
                  <option value="skills_lab">🎯 Skills Lab</option>
                  <option value="rec_room">🎮 Recreation Room</option>
                  <option value="other">📌 Other</option>
                </select>
                <small>Select the primary purpose/type of this room</small>
              </div>

              <div className="form-group">
                <label htmlFor="location">Location</label>
                <input
                  type="text"
                  id="location"
                  value={roomForm.location}
                  onChange={(e) => handleFormChange('location', e.target.value)}
                  placeholder="e.g., Building A, Floor 2"
                />
                <small>Physical location of the room (optional)</small>
              </div>

              <div className="form-group">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  value={roomForm.description}
                  onChange={(e) => handleFormChange('description', e.target.value)}
                  placeholder="Additional details about the room..."
                  rows="3"
                />
                <small>Equipment, special features, or notes (optional)</small>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                >
                  {editingRoom ? '💾 Save Changes' : '➕ Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default RoomManagement;

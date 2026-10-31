import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getRooms, saveRoom, deleteRoom } from '../services/api';
import './RoomManagement.css';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import { Pencil, Trash } from './Icon';
import { ROOM_TYPES, roomTypeLabel } from '../utils/roomTypes';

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
      const data = await getRooms(token);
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
      await deleteRoom(roomId, token);
      toast.success('Room deleted');
      loadRooms();
    } catch (error) {
      toast.error('Failed to delete room: ' + error.message);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!roomForm.room_name.trim() || !roomForm.capacity) {
      toast.error('Please fill in room name and capacity');
      return;
    }

    if (roomForm.capacity <= 0) {
      toast.error('Capacity must be greater than 0');
      return;
    }

    const isEditing = !!editingRoom;
    try {
      const token = await currentUser.getIdToken();
      await saveRoom({
        room_name: roomForm.room_name.trim(),
        room_type: roomForm.room_type,
        capacity: parseInt(roomForm.capacity, 10),
        location: roomForm.location.trim() || null,
        description: roomForm.description.trim() || null
      }, token, editingRoom?.room_id);

      toast.success(`Room ${isEditing ? 'updated' : 'created'}`);
      setShowModal(false);
      loadRooms();
    } catch (error) {
      toast.error(`Failed to ${isEditing ? 'update' : 'create'} room: ${error.message}`);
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
        <LoadingSpinner message="Loading rooms..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <LoadError title="Could not load rooms" onRetry={loadRooms} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Room Management</h1>
        <p>Manage simulation rooms and facilities</p>
      </div>

      <div className="filters-box">
        <div className="filters-wrapper">
          <div className="filters-content">
            <div className="filter-row">
              <button
                className={`filter-btn ${roomTypeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setRoomTypeFilter('all')}
              >
                All ({rooms.length})
              </button>
              {ROOM_TYPES.filter(({ value }) => rooms.some(r => r.room_type === value)).map(({ value, label }) => (
                <button
                  key={value}
                  className={`filter-btn ${roomTypeFilter === value ? 'active' : ''}`}
                  onClick={() => setRoomTypeFilter(value)}
                >
                  {label} ({rooms.filter(r => r.room_type === value).length})
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary" onClick={handleCreateNew}>
            Create Room
          </button>
        </div>
      </div>

      <div className="content-card">
        <div className="table-container">
          <table className="data-table rooms-table">
            <thead>
              <tr>
                <th className="col-room-name">Room Name</th>
                <th>Type</th>
                <th className="col-number">Capacity</th>
                <th className="col-location">Location</th>
                <th className="col-description">Description</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
                <tbody>
                  {getFilteredRooms().map(room => (
                <tr key={room.room_id}>
                  <td className="col-room-name">
                    <strong>{room.room_name}</strong>
                  </td>
                  <td>{roomTypeLabel(room.room_type)}</td>
                  <td className="col-number">{room.capacity}</td>
                  <td className="col-location">
                    {room.location || <span className="text-muted">Not set</span>}
                  </td>
                  <td className="col-description">
                    {room.description
                      ? (room.description.length > 60
                          ? `${room.description.substring(0, 60)}...`
                          : room.description)
                      : <span className="text-muted">None</span>}
                  </td>
                  <td className="col-actions">
                    <div className="row-actions">
                      <button
                        className="icon-btn icon-btn-edit"
                        onClick={() => handleEdit(room)}
                        title="Edit room"
                        aria-label={`Edit ${room.room_name}`}
                      >
                        <Pencil />
                      </button>
                      <button
                        className="icon-btn icon-btn-danger"
                        onClick={() => handleDelete(room.room_id, room.room_name)}
                        title="Delete room"
                        aria-label={`Delete ${room.room_name}`}
                      >
                        <Trash />
                      </button>
                    </div>
                  </td>
                </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingRoom ? 'Edit Room' : 'Create New Room'}</h3>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                Close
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
                  {ROOM_TYPES.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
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
                  {editingRoom ? 'Save Changes' : 'Create Room'}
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

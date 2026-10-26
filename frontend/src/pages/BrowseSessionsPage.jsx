/**
 * Maverick Nursing Center - Browse Sessions Page
 * View and enroll in available simulation sessions
 */

import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { getSessionTemplates, getRooms, createSessionDetail } from '../services/api';
import './BrowseSessionsPage.css';

function BrowseSessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [formData, setFormData] = useState({
    session_id: '',
    session_date: '',
    start_time: '',
    end_time: '',
    room_id: '',
    max_students: 1
  });
  const { userProfile, currentUser } = useAuth();

  useEffect(() => {
    fetchAvailableSessions();
    loadTemplates();
    loadRooms();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadTemplates = async () => {
    try {
      const token = await currentUser.getIdToken();
      const data = await getSessionTemplates(token);
      // Filter for student-schedulable templates only
      const schedulableTemplates = data.filter(t => t.student_schedulable);
      setTemplates(schedulableTemplates);
    } catch (error) {
      console.error('Error loading templates:', error);
    }
  };

  const loadRooms = async () => {
    try {
      const token = await currentUser.getIdToken();
      const data = await getRooms(token);
      setRooms(data);
    } catch (error) {
      console.error('Error loading rooms:', error);
    }
  };

  const fetchAvailableSessions = async () => {
    try {
      setLoading(true);
      
      if (!currentUser) {
        setLoading(false);
        return;
      }
      
      const token = await currentUser.getIdToken();
      const response = await fetch('http://localhost:4000/api/enrollments/available', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      setSessions(data);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast.error(error.message || 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async (sessionDetailId) => {
    if (!userProfile) {
      toast.error('Please log in to enroll');
      return;
    }

    if (!currentUser) {
      toast.error('Authentication error. Please try logging in again.');
      return;
    }

    try {
      setEnrolling(sessionDetailId);
      const token = await currentUser.getIdToken();
      
      const response = await fetch('http://localhost:4000/api/enrollments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          session_detail_id: sessionDetailId
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
      }
      
      toast.success('Successfully enrolled!');
      fetchAvailableSessions(); // Refresh list
    } catch (error) {
      console.error('Error enrolling:', error);
      toast.error(error.message || 'Failed to enroll');
    } finally {
      setEnrolling(null);
    }
  };

  const formatDate = (dateString) => {
    try {
      if (!dateString) return 'No date';
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Invalid date';
      
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      console.warn('Error formatting date:', dateString, error);
      return 'Invalid date';
    }
  };

  const formatTime = (timeString) => {
    try {
      if (!timeString) return 'No time';
      // Handle time-only format (HH:MM:SS) from database
      if (typeof timeString === 'string' && timeString.match(/^\d{2}:\d{2}(:\d{2})?$/)) {
        const [hours, minutes] = timeString.split(':');
        const date = new Date();
        date.setHours(parseInt(hours), parseInt(minutes), 0, 0);
        return date.toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        });
      }
      // Handle full datetime format
      const date = new Date(timeString);
      if (isNaN(date.getTime())) return 'Invalid time';
      
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      console.warn('Error formatting time:', timeString, error);
      return 'Invalid time';
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    
    if (!formData.session_id || !formData.session_date || !formData.start_time || !formData.end_time || !formData.room_id) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      
      // Create session with student as instructor
      const sessionData = {
        session_id: parseInt(formData.session_id),
        session_date: formData.session_date,
        start_time: formData.start_time,
        end_time: formData.end_time,
        max_students: parseInt(formData.max_students),
        rooms: [{
          room_id: parseInt(formData.room_id),
          room_purpose: 'sim_lab'
        }]
      };

      await createSessionDetail(sessionData, token);
      toast.success('Session scheduled successfully! Check your Dashboard to start it.');
      
      // Reset form and close modal
      setFormData({
        session_id: '',
        session_date: '',
        start_time: '',
        end_time: '',
        room_id: '',
        max_students: 1
      });
      setShowCreateModal(false);
      
      // Refresh available sessions
      fetchAvailableSessions();
    } catch (error) {
      console.error('Error creating session:', error);
      toast.error(error.message || 'Failed to schedule session');
    }
  };

  const handleOpenCreateModal = () => {
    setShowCreateModal(true);
  };

  const handleCloseCreateModal = () => {
    setShowCreateModal(false);
    setFormData({
      session_id: '',
      session_date: '',
      start_time: '',
      end_time: '',
      room_id: '',
      max_students: 1
    });
  };

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading available sessions..." />
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Page Header */}
      <header className="page-header">
        <h1>📚 Browse Sessions</h1>
        <p>Find and enroll in available simulation sessions</p>
      </header>

      {/* Student Self-Scheduling Section */}
      {templates.length > 0 && (
        <div className="create-session-section">
          <div className="section-header">
            <h2>Schedule Your Own Session</h2>
            <p>Create a VR or Exam session at a time that works for you</p>
          </div>
          <button className="btn-primary" onClick={handleOpenCreateModal}>
            ➕ Create New Session
          </button>
        </div>
      )}

      <div className="page-divider"></div>
      
      {sessions.length === 0 ? (
        <div className="empty-state" role="status">
          <p>No available sessions at the moment.</p>
          <p>Check back later!</p>
        </div>
      ) : (
        <section className="sessions-grid" aria-label="Available sessions">
          {sessions.map((session) => {
            const rooms = Array.isArray(session.rooms) ? session.rooms : [];
            const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
            const location = rooms.length > 0 && rooms[0].location ? rooms[0].location : '';
            return (
            <div key={session.session_detail_id} className="session-card">
              <div className="session-header">
                <h3>{session.session_name}</h3>
                <span className="badge badge-info">
                  {session.max_students - session.enrolled_count} spots left
                </span>
              </div>

              <div className="session-details">
                <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                <p><strong>👨‍🏫 Instructor:</strong> {session.instructor_name}</p>
                <p><strong>📍 Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                <p><strong>👥 Capacity:</strong> {session.enrolled_count}/{session.max_students}</p>
              </div>

              <div className="session-description">
                <p>{session.session_description}</p>
              </div>

              <button
                className={`btn-primary ${enrolling === session.session_detail_id ? 'btn-loading' : ''}`}
                onClick={() => handleEnroll(session.session_detail_id)}
                disabled={enrolling === session.session_detail_id}
                aria-label={`Enroll in ${session.session_name}`}
                aria-busy={enrolling === session.session_detail_id}
              >
                {enrolling === session.session_detail_id ? 'Enrolling...' : 'Enroll'}
              </button>
            </div>
            );
          })}
        </section>
      )}

      {/* Create Session Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={handleCloseCreateModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Schedule Your Session</h2>
              <button className="modal-close" onClick={handleCloseCreateModal}>×</button>
            </div>

            <form onSubmit={handleCreateSession} className="create-session-form">
              <div className="form-group">
                <label htmlFor="session_id">Session Type *</label>
                <select
                  id="session_id"
                  name="session_id"
                  value={formData.session_id}
                  onChange={handleInputChange}
                  required
                >
                  <option value="">Select a session type...</option>
                  {templates.map(template => (
                    <option key={template.session_id} value={template.session_id}>
                      {template.name} - {template.category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="session_date">Date *</label>
                <input
                  type="date"
                  id="session_date"
                  name="session_date"
                  value={formData.session_date}
                  onChange={handleInputChange}
                  min={new Date().toISOString().split('T')[0]}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="start_time">Start Time *</label>
                  <input
                    type="time"
                    id="start_time"
                    name="start_time"
                    value={formData.start_time}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="end_time">End Time *</label>
                  <input
                    type="time"
                    id="end_time"
                    name="end_time"
                    value={formData.end_time}
                    onChange={handleInputChange}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="room_id">Room *</label>
                <select
                  id="room_id"
                  name="room_id"
                  value={formData.room_id}
                  onChange={handleInputChange}
                  required
                >
                  <option value="">Select a room...</option>
                  {rooms.map(room => (
                    <option key={room.room_id} value={room.room_id}>
                      {room.room_name} - {room.room_type} ({room.location})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="max_students">Max Participants</label>
                <input
                  type="number"
                  id="max_students"
                  name="max_students"
                  value={formData.max_students}
                  onChange={handleInputChange}
                  min="1"
                  max="20"
                />
                <small>How many people can join your session (including yourself)</small>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={handleCloseCreateModal}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Schedule Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default BrowseSessionsPage;
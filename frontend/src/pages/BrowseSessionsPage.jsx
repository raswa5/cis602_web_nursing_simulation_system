import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import { getAvailableSessions, enrollInSession, getSessionTemplates, getRooms, createSessionDetail } from '../services/api';
import './BrowseSessionsPage.css';
import { formatDate, formatTime } from '../utils/dateTime';
import { roomTypeLabel } from '../utils/roomTypes';

const addMinutes = (time, minutes) => {
  const [h, m] = time.split(':').map(Number);
  const end = new Date(2000, 0, 1, h, m + minutes);
  return `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
};

function BrowseSessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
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
      setLoadFailed(false);
      
      if (!currentUser) {
        setLoading(false);
        return;
      }
      
      const token = await currentUser.getIdToken();
      setSessions(await getAvailableSessions(token));
    } catch (error) {
      console.error('Error fetching sessions:', error);
      setLoadFailed(true);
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
      await enrollInSession(sessionDetailId, token);
      
      toast.success('Successfully enrolled!');
      fetchAvailableSessions();
    } catch (error) {
      console.error('Error enrolling:', error);
      toast.error(error.message || 'Failed to enroll');
    } finally {
      setEnrolling(null);
    }
  };



  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const next = { ...prev, [name]: value };
      if (name === 'session_id') next.room_id = '';
      const template = templates.find(t => t.session_id === Number(next.session_id));
      if ((name === 'start_time' || name === 'session_id') && next.start_time && template?.typical_duration) {
        next.end_time = addMinutes(next.start_time, template.typical_duration);
      }
      return next;
    });
  };

  const selectedTemplate = templates.find(t => t.session_id === Number(formData.session_id));
  const roomType = (selectedTemplate?.required_room_types || '').split(',')[0] || 'sim_lab';
  const roomsForTemplate = rooms.filter(r => r.room_type === roomType);

  const handleCreateSession = async (e) => {
    e.preventDefault();
    
    if (!formData.session_id || !formData.session_date || !formData.start_time || !formData.end_time || !formData.room_id) {
      toast.error('Please fill in all required fields');
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      
      // No instructor_name is sent, so the backend assigns the creating student as instructor.
      const sessionData = {
        session_id: parseInt(formData.session_id),
        session_date: formData.session_date,
        start_time: formData.start_time,
        end_time: formData.end_time,
        max_students: parseInt(formData.max_students),
        rooms: [{
          room_id: parseInt(formData.room_id),
          room_purpose: roomType
        }]
      };

      await createSessionDetail(sessionData, token);
      toast.success('Session scheduled successfully! Check your Dashboard to start it.');
      
      setFormData({
        session_id: '',
        session_date: '',
        start_time: '',
        end_time: '',
        room_id: '',
        max_students: 1
      });
      setShowCreateModal(false);
      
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

  if (loadFailed) {
    return (
      <div className="page-container">
        <LoadError title="Could not load available sessions" onRetry={fetchAvailableSessions} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>Browse Sessions</h1>
        <p>Find and enroll in available simulation sessions</p>
      </header>

      {templates.length > 0 && (
        <div className="filters-box">
          <div className="filters-wrapper browse-create-bar">
            <p className="browse-create-text">
              No time that works? Schedule your own VR or exam session.
            </p>
            <button className="btn-primary" onClick={handleOpenCreateModal}>
              Create Session
            </button>
          </div>
        </div>
      )}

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
                <p><strong>Date:</strong> {formatDate(session.session_date)}</p>
                <p><strong>Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                <p><strong>Instructor:</strong> {session.instructor_name}</p>
                <p><strong>Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                {session.session_description && (
                  <p className="browse-description">{session.session_description}</p>
                )}
              </div>

              <div className="session-actions">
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
            </div>
            );
          })}
        </section>
      )}

      {showCreateModal && (
        <div className="modal-overlay" onClick={handleCloseCreateModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Schedule Your Session</h2>
              <button className="modal-close" onClick={handleCloseCreateModal}>Close</button>
            </div>

            <form onSubmit={handleCreateSession} className="modal-body">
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
                  min={new Date().toLocaleDateString('en-CA')}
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
                <label htmlFor="room_id">{roomTypeLabel(roomType)} *</label>
                <select
                  id="room_id"
                  name="room_id"
                  value={formData.room_id}
                  onChange={handleInputChange}
                  required
                >
                  <option value="">
                    {roomsForTemplate.length ? `Select a ${roomTypeLabel(roomType)}...` : `No ${roomTypeLabel(roomType)} rooms exist yet`}
                  </option>
                  {roomsForTemplate.map(room => (
                    <option key={room.room_id} value={room.room_id}>
                      {room.room_name} (Capacity: {room.capacity})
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
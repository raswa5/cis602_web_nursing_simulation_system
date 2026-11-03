import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { getFaculty, getMySessions, unenrollFromSession, getMyTeachingSessions, getRooms, updateSessionDetail } from '../services/api';
import FeedbackForm from '../components/FeedbackForm';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import FacultyFilter from '../components/FacultyFilter';
import './MySessionsPage.css';
import { formatDate, formatTime } from '../utils/dateTime';
import { roomTypeLabel } from '../utils/roomTypes';

const STATUSES = [
  { status: 'scheduled', label: 'Scheduled', badge: 'badge-info' },
  { status: 'in-progress', label: 'In Progress', badge: 'badge-warning' },
  { status: 'completed', label: 'Completed', badge: 'badge-success' },
  { status: 'cancelled', label: 'Cancelled', badge: 'badge-danger' }
];

function MySessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [createdSessions, setCreatedSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [unenrolling, setUnenrolling] = useState(null);
  const [feedbackModal, setFeedbackModal] = useState(null);
  const [sessionType, setSessionType] = useState('all'); // 'all', 'enrolled' or 'created'
  const [statusFilter, setStatusFilter] = useState('all');
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [allFaculty, setAllFaculty] = useState([]);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const [rooms, setRooms] = useState([]);
  const { userProfile, currentUser } = useAuth();
  const navigate = useNavigate();

  const fetchMySessions = useCallback(async () => {
      try {
        setLoading(true);
        setLoadFailed(false);
        const token = await currentUser.getIdToken();

        if (userProfile?.role === 'admin') {
          setAllFaculty(await getFaculty(token).catch(() => []));
        }

        const [enrolledData, createdData] = await Promise.all([
          getMySessions(token),
          getMyTeachingSessions(token)
        ]);
        // Students are enrolled in sessions they created; list those once, as created sessions.
        const createdIds = new Set(createdData.map(s => s.session_detail_id));
        setSessions(enrolledData.filter(s => !createdIds.has(s.session_detail_id)));
        setCreatedSessions(createdData);
      } catch (error) {
        console.error('Error fetching my sessions:', error);
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
  }, [currentUser, userProfile]);

  useEffect(() => {
    if (currentUser) {
      fetchMySessions();
    }
  }, [currentUser, fetchMySessions]);

  const handleUnenroll = async (enrollmentId, sessionTitle, sessionDetailId) => {
    const confirmed = window.confirm(`Are you sure you want to unenroll from "${sessionTitle}"?`);

    if (!confirmed) return;

    try {
      setUnenrolling(enrollmentId);
      const token = await currentUser.getIdToken();

      await unenrollFromSession(sessionDetailId, token);

      toast.success('Successfully unenrolled!');
      await fetchMySessions();
    } catch (error) {
      console.error('Error unenrolling:', error);
      toast.error('Failed to unenroll from session');
    } finally {
      setUnenrolling(null);
    }
  };

  const handleFeedbackSubmit = () => {
    setFeedbackModal(null);
    fetchMySessions();
  };

  const handleEditOpen = async (session) => {
    const mainRoom = session.rooms?.[0];
    setEditing(session);
    setEditError('');
    setEditForm({
      session_date: String(session.session_date).slice(0, 10),
      start_time: String(session.start_time).slice(0, 5),
      end_time: String(session.end_time).slice(0, 5),
      max_students: session.max_students,
      room_id: mainRoom ? String(mainRoom.room_id) : '',
      room_purpose: mainRoom?.room_purpose || 'sim_lab'
    });
    if (rooms.length === 0) {
      try {
        setRooms(await getRooms());
      } catch (error) {
        console.error('Error loading rooms:', error);
      }
    }
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm(prev => ({ ...prev, [name]: value }));
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    setEditError('');
    if (editForm.end_time <= editForm.start_time) {
      setEditError('End time must be after start time');
      return;
    }
    const room = rooms.find(r => r.room_id === Number(editForm.room_id));
    if (room && Number(editForm.max_students) > room.capacity) {
      setEditError(`${room.room_name} holds ${room.capacity} people. Lower Max Participants or choose a larger room.`);
      return;
    }

    // Keep any additional rooms; only the main room is editable here.
    const otherRooms = (editing.rooms || []).slice(1).map(r => ({ room_id: r.room_id, room_purpose: r.room_purpose }));
    try {
      setSaving(true);
      const token = await currentUser.getIdToken();
      await updateSessionDetail(editing.session_detail_id, {
        session_date: editForm.session_date,
        start_time: editForm.start_time,
        end_time: editForm.end_time,
        max_students: Number(editForm.max_students),
        rooms: [{ room_id: Number(editForm.room_id), room_purpose: editForm.room_purpose }, ...otherRooms]
      }, token);
      toast.success('Session updated');
      setEditing(null);
      fetchMySessions();
    } catch (error) {
      console.error('Error updating session:', error);
      toast.error(error.message || 'Failed to update session', { duration: error.status === 409 ? 8000 : 5000 });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelSession = async (session) => {
    if (!window.confirm(`Cancel "${session.session_name}" on ${formatDate(session.session_date)}? This cannot be undone.`)) return;
    try {
      const token = await currentUser.getIdToken();
      await updateSessionDetail(session.session_detail_id, { status: 'cancelled' }, token);
      toast.success('Session cancelled');
      fetchMySessions();
    } catch (error) {
      console.error('Error cancelling session:', error);
      toast.error(error.message || 'Failed to cancel session');
    }
  };

  const handleSubmitFeedback = (enrollmentId, session) => {
    setFeedbackModal({
      enrollmentId,
      sessionTitle: session.session_name,
      sessionDate: session.session_date || null,
      sessionTime: session.start_time || null,
      sessionEndTime: session.end_time || null,
      instructorName: session.instructor_name,
      sessionScenario: session.session_description
    });
  };
  const filterByFaculty = (list) =>
    userProfile?.role !== 'admin' || facultyFilter === 'all'
      ? list
      : list.filter(session => session.instructor_name === facultyFilter);

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading your sessions..." />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="page-container">
        <LoadError title="Could not load your sessions" onRetry={fetchMySessions} />
      </div>
    );
  }

  const sourceSessions = {
    all: [...sessions, ...createdSessions],
    enrolled: sessions,
    created: createdSessions
  }[sessionType];
  const tabSessions = filterByFaculty(sourceSessions)
    .slice()
    .sort((a, b) => `${a.session_date} ${a.start_time}`.localeCompare(`${b.session_date} ${b.start_time}`));
  const countFor = (status) => tabSessions.filter(s => s.status === status).length;

  const switchTab = (type) => {
    setSessionType(type);
    setStatusFilter('all');
  };

  const renderCard = (session, { label, badge }) => {
    const rooms = Array.isArray(session.rooms) ? session.rooms : [];
    const roomNames = rooms.map(r => r.room_name).join(', ');
    const location = rooms[0]?.location;
    const busy = unenrolling === session.enrollment_id;
    // Enrollments carry an enrollment_id; sessions the user created do not.
    const isEnrollment = Boolean(session.enrollment_id);
    const showActions = session.status === 'scheduled' || (isEnrollment && session.status === 'completed');

    return (
      <div key={isEnrollment ? `e-${session.enrollment_id}` : `c-${session.session_detail_id}`} className="session-card">
        <div className="session-header">
          <h3>{session.session_name}</h3>
          <span className={`badge ${badge}`}>{label}</span>
        </div>

        <div className="session-details">
          <p><strong>Date:</strong> {formatDate(session.session_date)}</p>
          <p><strong>Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
          <p><strong>Instructor:</strong> {isEnrollment ? session.instructor_name : 'You'}</p>
          <p><strong>Location:</strong> {roomNames || 'Not assigned'}{location && ` - ${location}`}</p>
          {session.session_description && (
            <p className="my-sessions-description">{session.session_description}</p>
          )}
          {isEnrollment && session.enrolled_at && (
            // enrolled_at is a full timestamp, so parse it as an instant rather than a calendar day.
            <p className="my-sessions-enrolled">
              Enrolled {new Date(session.enrolled_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          )}
        </div>

        {showActions && (
          <div className="session-actions">
            {!isEnrollment && session.status === 'scheduled' && (
              <>
                <button className="btn-secondary-small" onClick={() => handleEditOpen(session)}>
                  Edit
                </button>
                <button className="btn-danger-small" onClick={() => handleCancelSession(session)}>
                  Cancel Session
                </button>
              </>
            )}
            {isEnrollment && session.status === 'scheduled' && (
              <button
                className="btn-danger-small"
                onClick={() => handleUnenroll(session.enrollment_id, session.session_name, session.session_detail_id)}
                disabled={busy}
                aria-busy={busy}
              >
                {busy ? 'Unenrolling...' : 'Unenroll'}
              </button>
            )}
            {session.status === 'completed' && (session.feedback_submitted ? (
              <span className="feedback-submitted">Feedback submitted</span>
            ) : (
              <button className="btn-primary" onClick={() => handleSubmitFeedback(session.enrollment_id, session)}>
                Submit Feedback
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>My Sessions</h1>
        <p>Sessions you are enrolled in and sessions you created</p>
      </header>

      <nav className="filters-box" aria-label="Session filters">
        <div className="filters-wrapper">
          <div className="filters-content">
            <div className="filter-row">
              <button
                className={`filter-btn ${sessionType === 'all' ? 'active' : ''}`}
                onClick={() => switchTab('all')}
              >
                All Sessions ({filterByFaculty(sessions).length + filterByFaculty(createdSessions).length})
              </button>
              <button
                className={`filter-btn ${sessionType === 'enrolled' ? 'active' : ''}`}
                onClick={() => switchTab('enrolled')}
              >
                Enrolled ({filterByFaculty(sessions).length})
              </button>
              <button
                className={`filter-btn ${sessionType === 'created' ? 'active' : ''}`}
                onClick={() => switchTab('created')}
              >
                Created by Me ({filterByFaculty(createdSessions).length})
              </button>
            </div>

            <div className="filter-row">
              <button
                className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                All ({tabSessions.length})
              </button>
              {STATUSES.map(({ status, label }) => (
                <button
                  key={status}
                  className={`filter-btn ${statusFilter === status ? 'active' : ''}`}
                  onClick={() => setStatusFilter(status)}
                >
                  {label} ({countFor(status)})
                </button>
              ))}
            </div>
          </div>
          {userProfile?.role === 'admin' && allFaculty.length > 0 && (
            <FacultyFilter faculty={allFaculty} value={facultyFilter} onChange={setFacultyFilter} />
          )}
        </div>
      </nav>

      {tabSessions.length === 0 ? (
        <div className="empty-state">
          {sessionType === 'created' ? (
            <p>You haven't created any sessions yet.</p>
          ) : (
            <>
              <p>{sessionType === 'all' ? "You don't have any sessions yet." : "You're not enrolled in any sessions yet."}</p>
              <button onClick={() => navigate('/browse')} className="btn-primary">
                Browse Sessions
              </button>
            </>
          )}
        </div>
      ) : (
        STATUSES
          .filter(({ status }) => (statusFilter === 'all' || statusFilter === status) && countFor(status) > 0)
          .map((section) => (
            <section key={section.status} className="section">
              <h2>{section.label} ({countFor(section.status)})</h2>
              <div className="sessions-grid">
                {tabSessions.filter(s => s.status === section.status).map(s => renderCard(s, section))}
              </div>
            </section>
          ))
      )}
      {tabSessions.length > 0 && statusFilter !== 'all' && countFor(statusFilter) === 0 && (
        <div className="empty-state">
          <p>No {STATUSES.find(s => s.status === statusFilter)?.label.toLowerCase()} sessions.</p>
        </div>
      )}

      {editing && (
        <div className="modal-overlay" onClick={() => setEditing(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit {editing.session_name}</h2>
              <button className="modal-close" onClick={() => setEditing(null)}>Close</button>
            </div>

            <form onSubmit={handleEditSave} className="modal-body">
              {editError && <div className="error-message">{editError}</div>}

              <div className="form-group">
                <label htmlFor="edit_session_date">Date *</label>
                <input
                  type="date"
                  id="edit_session_date"
                  name="session_date"
                  value={editForm.session_date}
                  onChange={handleEditChange}
                  min={new Date().toLocaleDateString('en-CA')}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="edit_start_time">Start Time *</label>
                  <input type="time" id="edit_start_time" name="start_time" value={editForm.start_time} onChange={handleEditChange} required />
                </div>
                <div className="form-group">
                  <label htmlFor="edit_end_time">End Time *</label>
                  <input type="time" id="edit_end_time" name="end_time" value={editForm.end_time} onChange={handleEditChange} required />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="edit_room_id">{roomTypeLabel(editForm.room_purpose)} *</label>
                <select id="edit_room_id" name="room_id" value={editForm.room_id} onChange={handleEditChange} required>
                  <option value="">Select a {roomTypeLabel(editForm.room_purpose)}...</option>
                  {rooms.filter(r => r.room_type === editForm.room_purpose).map(r => (
                    <option key={r.room_id} value={r.room_id}>{r.room_name} (Capacity: {r.capacity})</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="edit_max_students">Max Participants</label>
                <input
                  type="number"
                  id="edit_max_students"
                  name="max_students"
                  value={editForm.max_students}
                  onChange={handleEditChange}
                  min="1"
                  max="50"
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setEditing(null)}>
                  Close
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {feedbackModal && (
        <FeedbackForm
          enrollmentId={feedbackModal.enrollmentId}
          sessionTitle={feedbackModal.sessionTitle}
          sessionDate={feedbackModal.sessionDate}
          sessionTime={feedbackModal.sessionTime}
          sessionEndTime={feedbackModal.sessionEndTime}
          instructorName={feedbackModal.instructorName}
          sessionScenario={feedbackModal.sessionScenario}
          onClose={() => setFeedbackModal(null)}
          onSuccess={handleFeedbackSubmit}
        />
      )}
    </div>
  );
}

export default MySessionsPage;
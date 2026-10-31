import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { getFaculty, getMySessions, unenrollFromSession, getMyTeachingSessions } from '../services/api';
import FeedbackForm from '../components/FeedbackForm';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import FacultyFilter from '../components/FacultyFilter';
import './MySessionsPage.css';
import { formatDate, formatTime } from '../utils/dateTime';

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
        setSessions(enrolledData);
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

  const handleSubmitFeedback = (enrollmentId, session) => {
    setFeedbackModal({
      enrollmentId,
      sessionTitle: session.session_name,
      sessionDate: session.session_date || null,
      sessionTime: session.start_time || null,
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
    const showActions = isEnrollment && (session.status === 'scheduled' || session.status === 'completed');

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
            {session.status === 'scheduled' && (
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

      {feedbackModal && (
        <FeedbackForm
          enrollmentId={feedbackModal.enrollmentId}
          sessionTitle={feedbackModal.sessionTitle}
          sessionDate={feedbackModal.sessionDate}
          sessionTime={feedbackModal.sessionTime}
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
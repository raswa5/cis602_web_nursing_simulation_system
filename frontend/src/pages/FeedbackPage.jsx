import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getFaculty, getAllTeachingSessions, getMyTeachingSessions } from '../services/api';
import FeedbackView from '../components/FeedbackView';
import './FeedbackPage.css';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import FacultyFilter from '../components/FacultyFilter';
import { ArrowLeft } from '../components/Icon';
import { formatDate, formatTime } from '../utils/dateTime';

const feedbackBadge = (session) => {
  if (session.feedback_count === 0) return { badge: 'badge-secondary', label: 'No feedback yet' };
  if (session.unread_count > 0) return { badge: 'badge-warning', label: `${session.unread_count} new` };
  return { badge: 'badge-success', label: 'All read' };
};

function FeedbackPage() {
  const { userProfile, currentUser } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all', 'has-feedback', 'no-feedback'
  const [facultyFilter, setFacultyFilter] = useState('all');
  const [allFaculty, setAllFaculty] = useState([]);

  useEffect(() => {
    if (userProfile?.role) {
      loadSessions();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile]);

  const loadSessions = async () => {
    try {
      setLoading(true);
      setError('');
      const token = await currentUser.getIdToken();

      let sessionsData = [];

      if (userProfile.role === 'admin') {
        const [faculty, allSessions] = await Promise.all([
          getFaculty(token).catch(() => []),
          getAllTeachingSessions(token)
        ]);
        setAllFaculty(faculty);
        
        // Feedback is only accepted for completed sessions.
        sessionsData = allSessions
          .filter(session => session.status === 'completed')
          .sort((a, b) => new Date(b.session_date) - new Date(a.session_date));
      } else if (userProfile.role === 'faculty') {
        const result = await getMyTeachingSessions(token);
        
        sessionsData = result
          .filter(session => session.status === 'completed')
          .sort((a, b) => new Date(b.session_date) - new Date(a.session_date));
      }

      setSessions(sessionsData);
    } catch (err) {
      console.error('Error loading sessions:', err);
      setError('Failed to load sessions');
    } finally {
      setLoading(false);
    }
  };

  const handleSessionSelect = (session) => {
    setSelectedSession(session);
  };

  const handleBackToList = () => {
    setSelectedSession(null);
  };

  const visibleSessions = sessions.filter(session => {
    if (userProfile?.role === 'admin' && facultyFilter !== 'all' && session.instructor_name !== facultyFilter) {
      return false;
    }
    if (filter === 'has-feedback') return session.feedback_count > 0;
    if (filter === 'no-feedback') return session.feedback_count === 0;
    return true;
  });

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading feedback..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <LoadError title="Could not load feedback" onRetry={loadSessions} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Session Feedback</h1>
        <p>View and manage feedback from simulation sessions</p>
      </div>

      {selectedSession ? (
        <>
          <button className="btn-secondary-small feedback-back" onClick={handleBackToList}>
            <ArrowLeft /> Back to Sessions
          </button>

          <div className="feedback-session-heading">
            <h2>{selectedSession.session_name}</h2>
            <p>
              {formatDate(selectedSession.session_date)} • {formatTime(selectedSession.start_time)} - {formatTime(selectedSession.end_time)}
              {userProfile?.role === 'admin' && ` • ${selectedSession.instructor_name}`}
            </p>
          </div>

          <FeedbackView
            sessionId={selectedSession.session_detail_id}
            onFeedbackViewed={loadSessions}
          />
        </>
      ) : (
        <>
          <div className="filters-box">
            <div className="filters-wrapper">
              <div className="filters-content">
                <div className="filter-row">
                  <button
                    className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
                    onClick={() => setFilter('all')}
                  >
                    All
                  </button>
                  <button
                    className={`filter-btn ${filter === 'has-feedback' ? 'active' : ''}`}
                    onClick={() => setFilter('has-feedback')}
                  >
                    Has Feedback
                  </button>
                  <button
                    className={`filter-btn ${filter === 'no-feedback' ? 'active' : ''}`}
                    onClick={() => setFilter('no-feedback')}
                  >
                    No Feedback
                  </button>
                </div>
              </div>
              {userProfile?.role === 'admin' && allFaculty.length > 0 && (
                <FacultyFilter faculty={allFaculty} value={facultyFilter} onChange={setFacultyFilter} />
              )}
            </div>
          </div>

          {visibleSessions.length === 0 ? (
            <div className="empty-state">
              <p>{sessions.length === 0 ? 'No completed sessions yet. Feedback opens once a session is completed.' : 'No sessions match this filter.'}</p>
            </div>
          ) : (
            <div className="sessions-grid">
              {visibleSessions.map((session) => {
                const rooms = Array.isArray(session.rooms) ? session.rooms : [];
                const { badge, label } = feedbackBadge(session);
                return (
                  <div key={session.session_detail_id} className="session-card">
                    <div className="session-header">
                      <h3>{session.session_name}</h3>
                      <span className={`badge ${badge}`}>{label}</span>
                    </div>
                    <div className="session-details">
                      <p><strong>Date:</strong> {formatDate(session.session_date)}</p>
                      {userProfile?.role === 'admin' && (
                        <p><strong>Instructor:</strong> {session.instructor_name}</p>
                      )}
                      <p><strong>Room:</strong> {rooms.map(r => r.room_name).join(', ') || 'Not assigned'}</p>
                      <p><strong>Feedback:</strong> {session.feedback_count} of {session.enrolled_count} students</p>
                    </div>
                    <div className="session-actions">
                      <button className="btn-primary-small" onClick={() => handleSessionSelect(session)}>
                        View Feedback
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default FeedbackPage;

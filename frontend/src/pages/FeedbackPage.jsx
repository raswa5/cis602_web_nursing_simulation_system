import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL, getMyTeachingSessions } from '../services/api';
import FeedbackView from '../components/FeedbackView';
import './FeedbackPage.css';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import { formatDate } from '../utils/dateTime';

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
        const facultyResponse = await fetch(`${API_BASE_URL}/users/admin/faculty`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (facultyResponse.ok) {
          const faculty = await facultyResponse.json();
          setAllFaculty(faculty);
        }
        
        const response = await fetch(`${API_BASE_URL}/sessions/all-teaching-sessions`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch sessions: ${response.status}`);
        }
        const allSessions = await response.json();
        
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
        <div className="feedback-content">
          <button
            className="btn-secondary back-btn"
            onClick={handleBackToList}
          >
            Back to Sessions
          </button>

          <FeedbackView 
            sessionId={selectedSession.session_detail_id} 
            onFeedbackViewed={loadSessions}
          />
        </div>
      ) : (
        <>
          {userProfile?.role === 'admin' || userProfile?.role === 'faculty' ? (
            <>
              <div className="filters-box">
                <div className="filters-wrapper">
                  <div className="filters-content">
                    {userProfile?.role === 'admin' && allFaculty.length > 0 && (
                      <div className="filter-row" style={{ marginBottom: '12px' }}>
                        <button
                          className={`filter-btn ${facultyFilter === 'all' ? 'active' : ''}`}
                          onClick={() => setFacultyFilter('all')}
                        >
                          All Faculty
                        </button>
                        {allFaculty.map(faculty => (
                          <button
                            key={faculty.user_id}
                            className={`filter-btn ${facultyFilter === faculty.name ? 'active' : ''}`}
                            onClick={() => setFacultyFilter(faculty.name)}
                          >
                            {faculty.name}
                          </button>
                        ))}
                      </div>
                    )}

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
                </div>
              </div>

              {sessions.length === 0 ? (
                <div className="feedback-content">
                  <div className="no-sessions">
                    <p>No completed sessions with feedback yet.</p>
                  </div>
                </div>
              ) : (
                <div className="session-cards">
                  {sessions
                    .filter(session => {
                      if (userProfile?.role === 'admin' && facultyFilter !== 'all' && session.instructor_name !== facultyFilter) {
                        return false;
                      }
                      if (filter === 'has-feedback') return session.feedback_count > 0;
                      if (filter === 'no-feedback') return session.feedback_count === 0;
                      return true;
                    })
                    .map((session) => {
                    const roomNames = session.rooms ? session.rooms.map(r => r.room_name).join(', ') : 'TBA';
                    return (
                    <div
                      key={session.session_detail_id}
                      className="session-card"
                      onClick={() => handleSessionSelect(session)}
                    >
                      <div className="session-card-header">
                        <h3>{session.session_name}</h3>
                        <span className="session-date">
                          {formatDate(session.session_date)}
                        </span>
                      </div>

                      <div className="session-card-meta">
                        <p><strong>Location:</strong> {roomNames}</p>
                        <p><strong>Students Enrolled:</strong> {session.enrolled_count}</p>
                        <p><strong>Feedback Received:</strong> {session.feedback_count} of {session.enrolled_count}</p>
                        {session.feedback_count > 0 && session.unread_count === 0 ? (
                          <span className="feedback-indicator has-feedback">
                            Feedback Read ({session.feedback_count})
                          </span>
                        ) : session.feedback_count > 0 ? (
                          <span className="feedback-indicator unread-feedback">
                            Unread Feedback ({session.unread_count})
                          </span>
                        ) : (
                          <span className="feedback-indicator no-feedback">
                            No Feedback Yet
                          </span>
                        )}
                      </div>

                      <div className="session-card-action">
                        <button className="btn-primary">
                          View Feedback
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="feedback-content">
              <div className="access-denied">
                <p>You don't have permission to view this page.</p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default FeedbackPage;

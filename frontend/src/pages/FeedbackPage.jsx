/**
 * Maverick Nursing Center - Feedback Management Page
 * View feedback for instructors and admins
 */

import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getMyTeachingSessions } from '../services/api';
import FeedbackView from '../components/FeedbackView';
import './FeedbackPage.css';

function FeedbackPage() {
  const { userProfile, currentUser } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // 'all', 'has-feedback', 'no-feedback'
  const [facultyFilter, setFacultyFilter] = useState('all'); // For admin to filter by faculty
  const [allFaculty, setAllFaculty] = useState([]); // List of all faculty members

  useEffect(() => {
    if (userProfile?.role) {
      loadSessions();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userProfile]);

  const loadSessions = async () => {
    try {
      setLoading(true);
      const token = await currentUser.getIdToken();

      let sessionsData = [];

      if (userProfile.role === 'admin') {
        // Load all faculty members for filter
        const facultyResponse = await fetch('http://localhost:4000/api/users/admin/faculty', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (facultyResponse.ok) {
          const faculty = await facultyResponse.json();
          setAllFaculty(faculty);
        }
        
        // Admins can see all completed sessions with enrollment counts
        const response = await fetch('http://localhost:4000/api/sessions/all-teaching-sessions', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch sessions: ${response.status}`);
        }
        const allSessions = await response.json();
        
        // Filter to only show completed sessions and sort by date (newest first)
        sessionsData = allSessions
          .filter(session => session.status === 'completed')
          .sort((a, b) => new Date(b.session_date) - new Date(a.session_date));
      } else if (userProfile.role === 'faculty') {
        // Faculty can see their teaching sessions
        const result = await getMyTeachingSessions(token);
        
        // Filter to only show completed sessions and sort by date (newest first)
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
        <div className="loading-state">Loading feedback...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <div className="error-state">
          <h3>Error Loading Feedback</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header">
        <h1>📊 Session Feedback</h1>
        <p>View and manage feedback from simulation sessions</p>
      </div>

      {selectedSession ? (
        /* Individual Session Feedback View */
        <div className="feedback-content">
          <button
            className="btn-secondary back-btn"
            onClick={handleBackToList}
          >
            ← Back to Sessions
          </button>

          <FeedbackView 
            sessionId={selectedSession.session_detail_id} 
            onFeedbackViewed={loadSessions}
          />
        </div>
      ) : (
        /* Session List or All Feedback View */
        <>
          {userProfile?.role === 'admin' || userProfile?.role === 'faculty' ? (
            /* Admin and Faculty View - Session Cards */
            <>
              {/* Filters Box */}
              <div className="filters-box">
                <div className="filters-wrapper">
                  <div className="filters-content">
                    {/* Admin Faculty Filter Row */}
                    {userProfile?.role === 'admin' && allFaculty.length > 0 && (
                      <div className="filter-row" style={{ marginBottom: '12px' }}>
                        <button
                          className={`filter-btn ${facultyFilter === 'all' ? 'active' : ''}`}
                          onClick={() => setFacultyFilter('all')}
                        >
                          👥 All Faculty
                        </button>
                        {allFaculty.map(faculty => (
                          <button
                            key={faculty.user_id}
                            className={`filter-btn ${facultyFilter === faculty.name ? 'active' : ''}`}
                            onClick={() => setFacultyFilter(faculty.name)}
                          >
                            👨‍🏫 {faculty.name}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Feedback Status Filter Row */}
                    <div className="filter-row">
                      <button
                        className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
                        onClick={() => setFilter('all')}
                      >
                        📋 All
                      </button>
                      <button
                        className={`filter-btn ${filter === 'has-feedback' ? 'active' : ''}`}
                        onClick={() => setFilter('has-feedback')}
                      >
                        ✅ Has Feedback
                      </button>
                      <button
                        className={`filter-btn ${filter === 'no-feedback' ? 'active' : ''}`}
                        onClick={() => setFilter('no-feedback')}
                      >
                        ⏳ No Feedback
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
                      // Faculty filter (admin only)
                      if (userProfile?.role === 'admin' && facultyFilter !== 'all' && session.instructor_name !== facultyFilter) {
                        return false;
                      }
                      // Feedback filter
                      if (filter === 'has-feedback') return session.feedback_count > 0;
                      if (filter === 'no-feedback') return session.feedback_count === 0;
                      return true; // 'all'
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
                          {new Date(session.session_date).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="session-card-meta">
                        <p><strong>Location:</strong> {roomNames}</p>
                        <p><strong>Students Enrolled:</strong> {session.enrolled_count}</p>
                        <p><strong>Feedback Received:</strong> {session.feedback_count} of {session.enrolled_count}</p>
                        {session.feedback_count > 0 && session.unread_count === 0 ? (
                          <span className="feedback-indicator has-feedback">
                            ✅ Feedback Read ({session.feedback_count})
                          </span>
                        ) : session.feedback_count > 0 ? (
                          <span className="feedback-indicator unread-feedback">
                            📝 Unread Feedback ({session.unread_count})
                          </span>
                        ) : (
                          <span className="feedback-indicator no-feedback">
                            📝 No Feedback Yet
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
            /* Students - Shouldn't be here */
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

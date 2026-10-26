/**
 * Maverick Nursing Center - Student Enrollment Component
 * Student interface for browsing and enrolling in sessions
 */

import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getSessions, enrollInSession, unenrollFromSession, getMySessions } from '../services/api';
import './StudentEnrollment.css';

function StudentEnrollment() {
  const [sessions, setSessions] = useState([]);
  const [myEnrollments, setMyEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [view, setView] = useState('available');
  const { currentUser, isAuthenticated } = useAuth();

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      if (!isAuthenticated) {
        setError('You must be logged in to view sessions');
        setLoading(false);
        return;
      }

      const token = await currentUser.getIdToken();
      const allSessions = await getSessions(token);
      const availableSessions = allSessions.filter(s => s.status === 'scheduled');
      setSessions(availableSessions);

      const enrollments = await getMySessions(token);
      setMyEnrollments(enrollments);
    } catch (err) {
      console.error('Error loading data:', err);
      setError(err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [currentUser, isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const isEnrolled = (sessionId) => {
    return myEnrollments.some(e => e.session_id === sessionId);
  };

  const handleEnroll = async (sessionId) => {
    try {
      const token = await currentUser.getIdToken();
      await enrollInSession(sessionId, token);
      toast.success('Successfully enrolled!');
      loadData();
    } catch (err) {
      toast.error('Error enrolling: ' + err.message);
    }
  };

  const handleUnenroll = async (sessionId) => {
    if (!window.confirm('Are you sure you want to unenroll from this session?')) {
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      await unenrollFromSession(sessionId, token);
      toast.success('Successfully unenrolled');
      loadData();
    } catch (err) {
      toast.error('Error unenrolling: ' + err.message);
    }
  };

  const formatDate = (dateString) => {
    try {
      if (!dateString) return 'No date';
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Invalid date';
      
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch (error) {
      console.warn('Error formatting date:', dateString, error);
      return 'Invalid date';
    }
  };

  const formatTime = (timeString) => {
    try {
      if (!timeString) return 'N/A';
      // Handle time-only format (HH:MM:SS) from database
      if (typeof timeString === 'string' && timeString.match(/^\d{2}:\d{2}(:\d{2})?$/)) {
        return timeString.slice(0, 5) || 'N/A';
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
      return 'N/A';
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-state">Loading sessions...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <div className="error-message">Error: {error}</div>
      </div>
    );
  }

  const displaySessions = view === 'available' ? sessions : myEnrollments;

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header">
        <h1>🎓 Student Enrollment</h1>
        <p>Browse and enroll in available simulation sessions</p>
      </div>

      {/* View Toggle Tabs */}
      <div className="tabs-container">
        <button
          className={`tab-button ${view === 'available' ? 'active' : ''}`}
          onClick={() => setView('available')}
        >
          Available Sessions
        </button>
        <button
          className={`tab-button ${view === 'my-sessions' ? 'active' : ''}`}
          onClick={() => setView('my-sessions')}
        >
          My Sessions ({myEnrollments.length})
        </button>
      </div>

      {/* Sessions Display */}
      {displaySessions.length === 0 ? (
        <div className="empty-state">
          <p>
            {view === 'available' 
              ? 'No available sessions at this time' 
              : "You haven't enrolled in any sessions yet"}
          </p>
        </div>
      ) : (
        <div className="sessions-grid">
          {displaySessions.map(session => (
            <div key={session.session_id} className="session-card">
              <div className="card-header">
                <h3>{session.title}</h3>
                <span className={`badge badge-status-${session.status}`}>
                  {session.status}
                </span>
              </div>

              <div className="card-body">
                <div className="info-row">
                  <span className="icon">📝</span>
                  <span>{formatDate(session.session_date)}</span>
                </div>

                <div className="info-row">
                  <span className="icon">⏰</span>
                  <span>
                    {formatTime(session.start_time)} - {formatTime(session.end_time)}
                  </span>
                </div>

                <div className="info-row">
                  <span className="icon">🏫</span>
                  <span>{session.room_name || 'TBA'}</span>
                </div>

                <div className="info-row">
                  <span className="icon">👨‍🏫</span>
                  <span>{session.instructor_name || 'TBA'}</span>
                </div>

                <div className="info-row">
                  <span className="icon">👥</span>
                  <span>Max: {session.max_students} students</span>
                </div>

                {session.scenario && (
                  <div className="scenario">
                    <strong>Scenario:</strong>
                    <p>{session.scenario}</p>
                  </div>
                )}
              </div>

              <div className="card-footer">
                {view === 'available' ? (
                  isEnrolled(session.session_id) ? (
                    <button
                      className="btn-enrolled"
                      onClick={() => handleUnenroll(session.session_id)}
                    >
                      ✓ Enrolled - Click to Unenroll
                    </button>
                  ) : (
                    <button
                      className="btn-primary"
                      onClick={() => handleEnroll(session.session_id)}
                    >
                      Enroll Now
                    </button>
                  )
                ) : (
                  <div className="enrollment-info">
                    <span className="enrolled-date">
                      Enrolled: {new Date(session.registered_at).toLocaleDateString()}
                    </span>
                    {session.attendance && (
                      <span className={`badge badge-${session.attendance}`}>
                        {session.attendance}
                      </span>
                    )}
                    <button
                      className="btn-danger-small"
                      onClick={() => handleUnenroll(session.session_id)}
                    >
                      Unenroll
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default StudentEnrollment;
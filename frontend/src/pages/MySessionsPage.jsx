/**
 * Maverick Nursing Center - My Sessions Page
 * View and manage enrolled simulation sessions
 */

import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { getMySessions, unenrollFromSession, getMyTeachingSessions } from '../services/api';
import FeedbackForm from '../components/FeedbackForm';
import LoadingSpinner from '../components/LoadingSpinner';
import './MySessionsPage.css';

function MySessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [createdSessions, setCreatedSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unenrolling, setUnenrolling] = useState(null);
  const [feedbackModal, setFeedbackModal] = useState(null); // { enrollmentId, sessionTitle }
  const [sessionType, setSessionType] = useState('enrolled'); // 'enrolled' or 'created'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'scheduled', 'in-progress', 'completed', 'cancelled'
  const [facultyFilter, setFacultyFilter] = useState('all'); // For admin to filter by faculty
  const [allFaculty, setAllFaculty] = useState([]); // List of all faculty members
  const { userProfile, currentUser } = useAuth();
  const navigate = useNavigate();

  const fetchMySessions = useCallback(async () => {
      try {
        setLoading(true);
        const token = await currentUser.getIdToken();

        // Load faculty list if admin
        if (userProfile?.role === 'admin') {
          const facultyResponse = await fetch('http://localhost:4000/api/users/admin/users', {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (facultyResponse.ok) {
            const users = await facultyResponse.json();
            setAllFaculty(users.filter(u => u.role === 'faculty'));
          }
        }

        const [enrolledData, createdData] = await Promise.all([
          getMySessions(token),
          getMyTeachingSessions(token)
        ]);
        setSessions(enrolledData);
        setCreatedSessions(createdData);
      } catch (error) {
        console.error('Error fetching my sessions:', error);
        toast.error('Failed to load your sessions');
      } finally {
        setLoading(false);
      }
  }, [currentUser, userProfile]);

  useEffect(() => {
    if (currentUser) {
      fetchMySessions();
    }
  }, [currentUser, fetchMySessions, sessionType]);

  const handleUnenroll = async (enrollmentId, sessionTitle, sessionDetailId) => {
    const confirmed = window.confirm(`Are you sure you want to unenroll from "${sessionTitle}"?`);

    if (!confirmed) return;

    try {
      setUnenrolling(enrollmentId);
      const token = await currentUser.getIdToken();

      await unenrollFromSession(sessionDetailId, token);

      toast.success('Successfully unenrolled!');
      await fetchMySessions(); // Refresh list
    } catch (error) {
      console.error('Error unenrolling:', error);
      toast.error('Failed to unenroll from session');
    } finally {
      setUnenrolling(null);
    }
  };

  const handleFeedbackSubmit = () => {
    // Close modal and refresh sessions
    setFeedbackModal(null);
    fetchMySessions();
  };

  const handleSubmitFeedback = (enrollmentId, session) => {
    // Use session_date directly instead of parsing start_time
    setFeedbackModal({
      enrollmentId,
      sessionTitle: session.session_name,
      sessionDate: session.session_date || null,
      sessionTime: session.start_time || null,
      instructorName: session.instructor_name,
      sessionScenario: session.session_description
    });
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
      if (!timeString) return 'N/A';
      const [hours, minutes] = timeString.split(':');
      const hour = parseInt(hours, 10);
      const minute = parseInt(minutes, 10);
      if (isNaN(hour) || isNaN(minute)) return 'Invalid time';
      const period = hour >= 12 ? 'PM' : 'AM';
      const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
      return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
    } catch (error) {
      return 'N/A';
    }
  };

  const getUpcomingSessions = () => {
    // Only show scheduled sessions in "upcoming" tab, sorted by nearest date first
    return sessions
      .filter(session => session.status === 'scheduled')
      .sort((a, b) => {
        const dateA = new Date(a.session_date);
        const dateB = new Date(b.session_date);
        return dateA.getTime() - dateB.getTime();
      });
  };

  const getInProgressSessions = () => {
    // Only show in-progress sessions
    return sessions.filter(session => session.status === 'in-progress');
  };

  const getCompletedSessions = () => {
    // Only show sessions that faculty explicitly marked as completed
    return sessions.filter(session => session.status === 'completed');
  };

  const getCancelledSessions = () => {
    // Get cancelled sessions the student enrolled in
    return sessions.filter(session => session.status === 'cancelled');
  };

  const getCreatedCompletedSessions = () => {
    // Get completed sessions that the student created
    return createdSessions.filter(session => session.status === 'completed');
  };

  const getCreatedCancelledSessions = () => {
    // Get cancelled sessions that the student created
    return createdSessions.filter(session => session.status === 'cancelled');
  };

  const getCreatedScheduledSessions = () => {
    // Get scheduled sessions that the student created
    return createdSessions.filter(session => session.status === 'scheduled');
  };

  const getCreatedInProgressSessions = () => {
    // Get in-progress sessions that the student created
    return createdSessions.filter(session => session.status === 'in-progress');
  };

  const filterByFaculty = (sessionsArray) => {
    // If not admin or faculty filter is 'all', return all sessions
    if (userProfile?.role !== 'admin' || facultyFilter === 'all') {
      return sessionsArray;
    }
    // Filter by instructor name
    return sessionsArray.filter(session => session.instructor_name === facultyFilter);
  };

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading your sessions..." />
      </div>
    );
  }

  const upcomingSessions = getUpcomingSessions();
  const inProgressSessions = getInProgressSessions();
  const completedSessions = getCompletedSessions();
  const cancelledSessions = getCancelledSessions();
  const createdScheduledSessions = getCreatedScheduledSessions();
  const createdInProgressSessions = getCreatedInProgressSessions();
  const createdCompletedSessions = getCreatedCompletedSessions();
  const createdCancelledSessions = getCreatedCancelledSessions();

  return (
    <div className="page-container">
      {/* Page Header */}
      <header className="page-header">
        <h1>🎓 My Enrolled Sessions</h1>
        <p>View and manage your simulation session enrollments</p>
      </header>

      {/* Tab Navigation - Three Row Filter Layout */}
      <nav className="filters-box" role="tablist" aria-label="Session status tabs">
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
                    👤 {faculty.name}
                  </button>
                ))}
              </div>
            )}

            {/* First Row: Enrollment vs Created Sessions */}
            <div className="filter-row">
              <button
                className={`filter-btn ${sessionType === 'enrolled' ? 'active' : ''}`}
                onClick={() => {
                  setSessionType('enrolled');
                  setStatusFilter('all');
                }}
                role="tab"
                aria-controls="sessions-panel"
              >
                👨‍🏫 Faculty Sessions ({upcomingSessions.length + inProgressSessions.length + completedSessions.length + cancelledSessions.length})
              </button>
              <button
                className={`filter-btn ${sessionType === 'created' ? 'active' : ''}`}
                onClick={() => {
                  setSessionType('created');
                  setStatusFilter('created-all');
                }}
                role="tab"
                aria-controls="sessions-panel"
              >
                👤 My Sessions ({createdScheduledSessions.length + createdInProgressSessions.length + createdCompletedSessions.length + createdCancelledSessions.length})
              </button>
            </div>

            {/* Second Row: Status Filters */}
            {sessionType === 'enrolled' && (
              <div className="filter-row">
                <button
                  className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter('all');
                  console.log(`👁️ Student viewing: All enrolled sessions`);
                }}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  📊 All ({filterByFaculty(upcomingSessions).length + filterByFaculty(inProgressSessions).length + filterByFaculty(completedSessions).length + filterByFaculty(cancelledSessions).length})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'scheduled' ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter('scheduled');
                  console.log(`👁️ Student viewing: Scheduled sessions`);
                }}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  📝 Scheduled ({filterByFaculty(upcomingSessions).length})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'in-progress' ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter('in-progress');
                  console.log(`👁️ Student viewing: In-progress sessions`);
                }}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  🔄 In Progress ({filterByFaculty(inProgressSessions).length})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'completed' ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter('completed');
                  console.log(`👁️ Student viewing: Completed sessions`);
                }}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  ✅ Completed ({filterByFaculty(completedSessions).length})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'cancelled' ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter('cancelled');
                  console.log(`👁️ Student viewing: Cancelled sessions`);
                }}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  ❌ Cancelled ({filterByFaculty(cancelledSessions).length})
                </button>
              </div>
            )}

            {sessionType === 'created' && (
              <div className="filter-row">
                <button
                  className={`filter-btn ${statusFilter === 'created-all' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('created-all')}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  📊 All ({filterByFaculty(createdScheduledSessions).length + filterByFaculty(createdInProgressSessions).length + filterByFaculty(createdCompletedSessions).length + filterByFaculty(createdCancelledSessions).length})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'created-scheduled' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('created-scheduled')}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  📝 Scheduled ({filterByFaculty(createdScheduledSessions).length})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'created-in-progress' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('created-in-progress')}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  🔄 In Progress ({filterByFaculty(createdInProgressSessions).length})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'created-completed' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('created-completed')}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  ✅ Completed ({filterByFaculty(createdCompletedSessions).length})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'created-cancelled' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('created-cancelled')}
                  role="tab"
                  aria-controls="sessions-panel"
                >
                  ❌ Cancelled ({filterByFaculty(createdCancelledSessions).length})
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {sessions.length === 0 ? (
        <div className="empty-state">
          <p>You're not enrolled in any sessions yet.</p>
          <button onClick={() => navigate('/browse')} className="btn-primary">
            Browse Available Sessions
          </button>
        </div>
      ) : (
        <div className="sessions-section">
          {sessionType === 'enrolled' && (
            <div className="tab-content">
              <h2>
                {statusFilter === 'all' && '📋 All Enrolled Sessions'}
                {statusFilter === 'scheduled' && '📝 Scheduled Sessions'}
                {statusFilter === 'in-progress' && '🔄 In Progress Sessions'}
                {statusFilter === 'completed' && '✅ Completed Sessions'}
                {statusFilter === 'cancelled' && '❌ Cancelled Sessions'}
              </h2>
              <p className="tab-description">
                {statusFilter === 'all' && 'View your enrolled sessions organized by status.'}
                {statusFilter === 'scheduled' && 'Sessions you are scheduled to attend.'}
                {statusFilter === 'in-progress' && 'Sessions currently in progress.'}
                {statusFilter === 'completed' && 'Sessions you have completed.'}
                {statusFilter === 'cancelled' && 'Sessions that were cancelled.'}
              </p>
              {filterByFaculty(upcomingSessions).length === 0 && filterByFaculty(inProgressSessions).length === 0 && filterByFaculty(completedSessions).length === 0 && filterByFaculty(cancelledSessions).length === 0 ? (
                <div className="empty-tab">
                  <p>No sessions enrolled yet.</p>
                  <button onClick={() => navigate('/browse')} className="btn-primary">
                    Browse Available Sessions
                  </button>
                </div>
              ) : (
                <>
                  {(statusFilter === 'all' || statusFilter === 'scheduled') && filterByFaculty(upcomingSessions).length > 0 && (
                    <div className="status-section">
                      <h3>📝 Scheduled Sessions ({filterByFaculty(upcomingSessions).length})</h3>
                      <div className="sessions-list">
                        {filterByFaculty(upcomingSessions).map((session) => {
                          const rooms = Array.isArray(session.rooms) ? session.rooms : [];
                          const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
                          const location = rooms.length > 0 && rooms[0].location ? rooms[0].location : '';
                          return (
                            <div
                              key={session.enrollment_id}
                              className="session-item scheduled"
                            >
                              <div className="session-main">
                                <div className="session-header">
                                  <h3>{session.session_name}</h3>
                                  <span className="badge badge-info">📋 Scheduled</span>
                                </div>

                                <div className="session-details">
                                  <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                                  <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                                  <p><strong>👨‍🏫 Instructor:</strong> {session.instructor_name}</p>
                                  <p><strong>📍 Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                                  <p><strong>📝 Description:</strong> {session.session_description}</p>
                                </div>

                                <div className="enrollment-info">
                                  <small>Enrolled on: {new Date(session.enrolled_at).toLocaleDateString()}</small>
                                </div>
                              </div>

                              <div className="session-actions">
                                <button
                                  className={`btn-danger ${unenrolling === session.enrollment_id ? 'btn-loading' : ''}`}
                                  onClick={() => handleUnenroll(session.enrollment_id, session.session_name, session.session_detail_id)}
                                  disabled={unenrolling === session.enrollment_id}
                                  aria-label={`Unenroll from ${session.session_name}`}
                                  aria-busy={unenrolling === session.enrollment_id}
                                >
                                  {unenrolling === session.enrollment_id ? 'Unenrolling...' : '❌ Unenroll'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(statusFilter === 'all' || statusFilter === 'in-progress') && filterByFaculty(inProgressSessions).length > 0 && (
                    <div className="status-section">
                      <h3>🔄 In Progress Sessions ({filterByFaculty(inProgressSessions).length})</h3>
                      <div className="sessions-list">
                        {filterByFaculty(inProgressSessions).map((session) => {
                          const rooms = Array.isArray(session.rooms) ? session.rooms : [];
                          const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
                          const location = rooms.length > 0 && rooms[0].location ? rooms[0].location : '';
                          return (
                            <div
                              key={session.enrollment_id}
                              className="session-item in-progress"
                            >
                              <div className="session-main">
                                <div className="session-header">
                                  <h3>{session.session_name}</h3>
                                  <span className="badge badge-warning">🔄 In Progress</span>
                                </div>

                                <div className="session-details">
                                  <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                                  <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                                  <p><strong>👨‍🏫 Instructor:</strong> {session.instructor_name}</p>
                                  <p><strong>📍 Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                                  <p><strong>📝 Description:</strong> {session.session_description}</p>
                                </div>

                                <div className="enrollment-info">
                                  <small>Enrolled on: {new Date(session.enrolled_at).toLocaleDateString()}</small>
                                </div>
                              </div>

                              <div className="session-actions">
                                <span className="in-progress-text">🔄 Active Session</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(statusFilter === 'all' || statusFilter === 'completed') && filterByFaculty(completedSessions).length > 0 && (
                    <div className="status-section">
                      <h3>✅ Completed Sessions ({filterByFaculty(completedSessions).length})</h3>
                      <div className="sessions-list">
                        {filterByFaculty(completedSessions).map((session) => {
                          const rooms = Array.isArray(session.rooms) ? session.rooms : [];
                          const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
                          const location = rooms.length > 0 && rooms[0].location ? rooms[0].location : '';
                          return (
                            <div
                              key={session.enrollment_id}
                              className="session-item completed"
                            >
                              <div className="session-main">
                                <div className="session-header">
                                  <h3>{session.session_name}</h3>
                                  <span className="badge badge-success">✅ Completed</span>
                                </div>

                                <div className="session-details">
                                  <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                                  <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                                  <p><strong>👨‍🏫 Instructor:</strong> {session.instructor_name}</p>
                                  <p><strong>📍 Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                                  <p><strong>📝 Description:</strong> {session.session_description}</p>
                                </div>

                                <div className="enrollment-info">
                                  <small>Enrolled on: {new Date(session.enrolled_at).toLocaleDateString()}</small>
                                </div>
                              </div>

                              <div className="session-actions">
                                {!session.feedback_submitted ? (
                                  <button
                                    className="btn-primary btn-feedback"
                                    onClick={() => handleSubmitFeedback(session.enrollment_id, session)}
                                  >
                                    📝 Submit Feedback
                                  </button>
                                ) : (
                                  <span className="feedback-submitted">✅ Feedback Submitted</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(statusFilter === 'all' || statusFilter === 'cancelled') && filterByFaculty(cancelledSessions).length > 0 && (
                    <div className="status-section">
                      <h3>❌ Cancelled Sessions ({filterByFaculty(cancelledSessions).length})</h3>
                      <div className="sessions-list">
                        {filterByFaculty(cancelledSessions).map((session) => {
                          const rooms = Array.isArray(session.rooms) ? session.rooms : [];
                          const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
                          const location = rooms.length > 0 && rooms[0].location ? rooms[0].location : '';
                          return (
                            <div
                              key={session.enrollment_id}
                              className="session-item cancelled"
                            >
                              <div className="session-main">
                                <div className="session-header">
                                  <h3>{session.session_name}</h3>
                                  <span className="badge badge-danger">❌ Cancelled</span>
                                </div>

                                <div className="session-details">
                                  <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                                  <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                                  <p><strong>👨‍🏫 Instructor:</strong> {session.instructor_name}</p>
                                  <p><strong>📍 Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                                  <p><strong>📝 Description:</strong> {session.session_description}</p>
                                </div>

                                <div className="enrollment-info">
                                  <small>Enrolled on: {new Date(session.enrolled_at).toLocaleDateString()}</small>
                                </div>
                              </div>

                              <div className="session-actions">
                                <span className="cancelled-text">❌ Session Cancelled</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {sessionType === 'created' && (
            <div className="tab-content">
              <h2>
                {statusFilter === 'created-all' && '📊 All My Created Sessions'}
                {statusFilter === 'created-scheduled' && '📝 My Scheduled Sessions'}
                {statusFilter === 'created-in-progress' && '🔄 My In Progress Sessions'}
                {statusFilter === 'created-completed' && '✅ My Completed Sessions'}
                {statusFilter === 'created-cancelled' && '❌ My Cancelled Sessions'}
              </h2>
              <p className="tab-description">
                {statusFilter === 'created-all' && 'Sessions you created.'}
                {statusFilter === 'created-scheduled' && 'Sessions you created that are scheduled.'}
                {statusFilter === 'created-in-progress' && 'Sessions you created that are currently in progress.'}
                {statusFilter === 'created-completed' && 'Sessions you created that are now completed.'}
                {statusFilter === 'created-cancelled' && 'Sessions you created that were cancelled.'}
              </p>
              {filterByFaculty(createdCompletedSessions).length === 0 && filterByFaculty(createdCancelledSessions).length === 0 ? (
                <div className="empty-tab">
                  <p>You haven't created any sessions yet.</p>
                </div>
              ) : (
                <div className="sessions-list">
                  {(filterByFaculty(createdCompletedSessions).length > 0 || filterByFaculty(createdCancelledSessions).length > 0) && (
                    <>
                      {(statusFilter === 'created-all' || statusFilter === 'created-scheduled') && filterByFaculty(createdScheduledSessions).length > 0 && (
                        <>
                          <h3>📝 Scheduled Sessions</h3>
                          {filterByFaculty(createdScheduledSessions).map((session) => {
                            const rooms = Array.isArray(session.rooms) ? session.rooms : [];
                            const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
                            const location = rooms.length > 0 && rooms[0].location ? rooms[0].location : '';
                            return (
                              <div key={session.session_detail_id} className="session-item scheduled">
                                <div className="session-main">
                                  <div className="session-header">
                                    <h3>{session.session_name}</h3>
                                    <span className="badge badge-info">📋 Scheduled</span>
                                  </div>
                                  <div className="session-details">
                                    <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                                    <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                                    <p><strong>📍 Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                                    <p><strong>📝 Description:</strong> {session.session_description}</p>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </>
                      )}

                      {(statusFilter === 'created-all' || statusFilter === 'created-in-progress') && filterByFaculty(createdInProgressSessions).length > 0 && (
                        <>
                          <h3>🔄 In Progress Sessions</h3>
                          {filterByFaculty(createdInProgressSessions).map((session) => {
                            const rooms = Array.isArray(session.rooms) ? session.rooms : [];
                            const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
                            const location = rooms.length > 0 && rooms[0].location ? rooms[0].location : '';
                            return (
                              <div key={session.session_detail_id} className="session-item in-progress">
                                <div className="session-main">
                                  <div className="session-header">
                                    <h3>{session.session_name}</h3>
                                    <span className="badge badge-warning">🔄 In Progress</span>
                                  </div>
                                  <div className="session-details">
                                    <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                                    <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                                    <p><strong>📍 Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                                    <p><strong>📝 Description:</strong> {session.session_description}</p>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </>
                      )}

                      {(statusFilter === 'created-all' || statusFilter === 'created-completed') && filterByFaculty(createdCompletedSessions).length > 0 && (
                        <>
                          <h3>✅ Completed</h3>
                          {filterByFaculty(createdCompletedSessions).map((session) => {
                    const rooms = Array.isArray(session.rooms) ? session.rooms : [];
                    const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
                    const location = rooms.length > 0 && rooms[0].location ? rooms[0].location : '';
                    return (
                      <div key={session.session_detail_id} className="session-item">
                        <div className="session-main">
                          <div className="session-header">
                            <h3>{session.session_name}</h3>
                          </div>
                          <div className="session-details">
                            <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                            <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                            <p><strong>📍 Location:</strong> {roomNames}{location && ` - ${location}`}</p>
                            <p><strong>📝 Description:</strong> {session.session_description}</p>
                          </div>
                          <div className="session-completion">
                            <small>Completed on: {formatDate(session.session_date)}</small>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                        </>
                      )}
                      {(statusFilter === 'created-all' || statusFilter === 'created-cancelled') && filterByFaculty(createdCancelledSessions).length > 0 && (
                        <>
                          <h3>❌ Cancelled</h3>
                          {filterByFaculty(createdCancelledSessions).map((session) => (
                            <div key={session.session_detail_id} className="session-item">
                              <div className="session-main">
                                <div className="session-header">
                                  <h3>{session.session_name}</h3>
                                  <span className="badge badge-danger">Cancelled</span>
                                </div>
                                <div className="session-details">
                                  <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                                  <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                                  <p><strong>📍 Location:</strong> {session.location || 'N/A'}</p>
                                  <p><strong>📝 Description:</strong> {session.session_description}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Feedback Modal */}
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
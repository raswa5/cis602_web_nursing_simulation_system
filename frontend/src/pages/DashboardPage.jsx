// Dashboard with session statistics and management

import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getSessionDetails, getMySessions, getMyTeachingSessions, getSessionDetailEnrollments, updateSessionDetail, updateAttendance, enrollUsersInSessionBulk } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import './DashboardPage.css';

const getUsers = async (token) => {
  const response = await fetch('http://localhost:4000/api/users/admin/users', {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  if (!response.ok) throw new Error('Failed to fetch users');
  return response.json();
};

const getRooms = async (token) => {
  const response = await fetch('http://localhost:4000/api/rooms', {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  if (!response.ok) throw new Error('Failed to fetch rooms');
  return response.json();
};

function DashboardPage() {
  const { userProfile, currentUser } = useAuth();
  const [stats, setStats] = useState({
    inProgressSessions: 0,
    upcomingSessions: 0,
    myEnrollments: 0,
    totalTeachingSessions: 0,
    completedSessions: 0
  });
  const [adminStats, setAdminStats] = useState({
    totalUsers: 0,
    totalRooms: 0,
    students: 0,
    faculty: 0,
    admins: 0
  });
  const [loading, setLoading] = useState(true);
  const [scheduledSessions, setScheduledSessions] = useState([]);
  const [inProgressSessions, setInProgressSessions] = useState([]);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [attendanceSession, setAttendanceSession] = useState(null);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [studentOptions, setStudentOptions] = useState([]);

  // Close modal on Escape key press
  useEffect(() => {
    const handleEscapeKey = (event) => {
      if (event.key === 'Escape' && showAttendanceModal) {
        setShowAttendanceModal(false);
      }
    };

    if (showAttendanceModal) {
      document.addEventListener('keydown', handleEscapeKey);
      // Trap focus in modal
      const modalElement = document.querySelector('.modal-content-dashboard');
      if (modalElement) {
        const firstFocusable = modalElement.querySelector('button, [href], input, select, textarea');
        firstFocusable?.focus();
      }
    }

    return () => {
      document.removeEventListener('keydown', handleEscapeKey);
    };
  }, [showAttendanceModal]);

  const loadDashboardData = useCallback(async () => {
    try {
      // Guard: ensure user context is ready before loading data
      if (!currentUser || !userProfile) {
        return;
      }
      
      setLoading(true);
      
      const token = await currentUser.getIdToken();
      
      let allSessions = [];
      let upcoming = 0;
      let inProgress = 0;
      
      // Load different data based on user role
      if (userProfile?.role === 'faculty') {
        // Faculty sees only their teaching sessions
        allSessions = await getMyTeachingSessions(token);
        
        const scheduled = allSessions.filter(s => s.status === 'scheduled');
        const inProgressFaculty = allSessions.filter(s => s.status === 'in-progress');
        const completed = allSessions.filter(s => s.status === 'completed');
        
        // Store all sessions sorted by date (nearest first)
        const allActive = [...scheduled, ...inProgressFaculty].sort((a, b) => 
          new Date(a.session_date) - new Date(b.session_date)
        );
        setScheduledSessions(allActive);
        setInProgressSessions([]);
        
        // Update statistics for faculty
        setStats({
          inProgressSessions: inProgressFaculty.length,
          upcomingSessions: scheduled.length,
          myEnrollments: allSessions.length,
          totalTeachingSessions: allSessions.length,
          completedSessions: completed.length
        });
        setLoading(false);
        return;
      } else if (userProfile?.role === 'student') {
        // Students see their enrolled sessions AND sessions they created
        try {
          const [enrollments, createdSessions] = await Promise.all([
            getMySessions(token),
            getMyTeachingSessions(token) // Sessions student created
          ]);
          
          // Separate enrolled sessions by status
          const enrolledScheduled = enrollments.filter(e => e.status === 'scheduled');
          const enrolledInProgress = enrollments.filter(e => e.status === 'in-progress');
          const enrolledCompleted = enrollments.filter(e => e.status === 'completed');
          
          // Separate created sessions by status
          const createdScheduled = createdSessions.filter(s => s.status === 'scheduled');
          const createdInProgress = createdSessions.filter(s => s.status === 'in-progress');
          const createdCompleted = createdSessions.filter(s => s.status === 'completed');
          
          // Store all created sessions (scheduled + in-progress) sorted by date
          const allCreated = [...createdScheduled, ...createdInProgress].sort((a, b) => {
            const dateA = new Date(a.session_date);
            const dateB = new Date(b.session_date);
            return dateA.getTime() - dateB.getTime();
          });
          setScheduledSessions(allCreated);
          
          // Show enrolled in-progress sessions (created by faculty) sorted by date
          const sortedEnrolledInProgress = [...enrolledInProgress].sort((a, b) => {
            const dateA = new Date(a.session_date);
            const dateB = new Date(b.session_date);
            return dateA.getTime() - dateB.getTime();
          });
          setInProgressSessions(sortedEnrolledInProgress);
          
          // Calculate statistics - all counts include BOTH enrolled and created sessions for consistency
          const totalInProgress = enrolledInProgress.length + createdInProgress.length;
          const totalScheduled = enrolledScheduled.length + createdScheduled.length;
          const totalCompleted = enrolledCompleted.length + createdCompleted.length;
          
          setStats({
            inProgressSessions: totalInProgress,
            upcomingSessions: totalScheduled,
            myEnrollments: enrollments.length + createdSessions.length,
            totalTeachingSessions: createdSessions.length,
            completedSessions: totalCompleted
          });
          
          setLoading(false);
          return;
          
        } catch (error) {
          console.error('Error loading student data:', error);
          setLoading(false);
          return;
        }
      } else {
        // Admin sees all sessions
        allSessions = await getSessionDetails(token);
        upcoming = allSessions.filter(s => s.status === 'scheduled').length;
        inProgress = allSessions.filter(s => s.status === 'in-progress').length;
        const completed = allSessions.filter(s => s.status === 'completed').length;
        
        // Update statistics for admin
        setStats({
          inProgressSessions: inProgress,
          upcomingSessions: upcoming,
          myEnrollments: 0,
          totalTeachingSessions: 0,
          completedSessions: completed
        });
      }
      // Student and faculty stats are updated in their sections above

      // Load admin data if user is admin
      if (userProfile?.role === 'admin') {
        try {
          const adminToken = await currentUser.getIdToken();
          const [usersRes, roomsRes] = await Promise.all([
            getUsers(adminToken),
            getRooms(adminToken)
          ]);

          const users = Array.isArray(usersRes) ? usersRes : [];
          const rooms = Array.isArray(roomsRes) ? roomsRes : [];

          setAdminStats({
            totalUsers: users.length,
            totalRooms: rooms.length,
            students: users.filter(u => u.role === 'student').length,
            faculty: users.filter(u => u.role === 'faculty').length,
            admins: users.filter(u => u.role === 'admin').length
          });
        } catch (adminError) {
          console.error('Error loading admin data:', adminError);
        }
      }

    } catch (error) {
      console.error('Error loading dashboard:', error);
    } finally {
      setLoading(false);
    }
  }, [currentUser, userProfile]);

  // Load dashboard data when user context is ready
  useEffect(() => {
    if (currentUser && userProfile) {
      loadDashboardData();
    }
  }, [loadDashboardData, currentUser, userProfile]);

  const handleStartSession = async (session) => {
    try {
      const token = await currentUser.getIdToken();
      const enrollments = await getSessionDetailEnrollments(session.session_detail_id, token);
      
      // Always show attendance modal (even with 0 enrollments) so user can add students
      setAttendanceSession(session);
      setAttendanceRecords(enrollments.map(e => ({
        enrollment_id: e.enrollment_id,
        student_name: e.student_name,
        student_email: e.student_email,
        attendance: 'present'
      })));
      
      // Load student list for manual attendance additions
      try {
        const resp = await fetch('http://localhost:4000/api/users');
        if (resp.ok) {
          const users = await resp.json();
          setStudentOptions(Array.isArray(users) ? users.filter(u => u.role === 'student') : []);
        } else {
          setStudentOptions([]);
        }
      } catch (err) {
        setStudentOptions([]);
      }
      
      setShowAttendanceModal(true);
    } catch (error) {
      console.error('Error starting session:', error);
      toast.error('Failed to start session: ' + error.message);
    }
  };

  const handleConfirmStartSession = async () => {
    try {
      // Validate: must have at least one student
      if (attendanceRecords.length === 0) {
        toast.error('Cannot start session without any students. Please add at least one student.');
        return;
      }

      const token = await currentUser.getIdToken();
      // Split attendanceRecords into new user-based attendees and existing enrollments
      const newAttendees = attendanceRecords.filter(r => r.user_id && !r.enrollment_id).map(r => ({ user_id: r.user_id, attendance: r.attendance }));
      const existingAttendance = attendanceRecords.filter(r => r.enrollment_id).map(r => ({ enrollment_id: r.enrollment_id, attendance: r.attendance }));

      // Create enrollments for new attendees (and set attendance) if any
      if (newAttendees.length > 0) {
        await enrollUsersInSessionBulk({ session_detail_id: attendanceSession.session_detail_id, attendees: newAttendees }, token);
      }

      // Update attendance on existing enrollments
      if (existingAttendance.length > 0) {
        await updateAttendance(existingAttendance, token);
      }

      // Finally mark session as in-progress
      await updateSessionDetail(attendanceSession.session_detail_id, { status: 'in-progress' }, token);
      
      toast.success('Session started and attendance recorded');
      setShowAttendanceModal(false);
      setAttendanceSession(null);
      setAttendanceRecords([]);
      loadDashboardData();
    } catch (error) {
      console.error('Error starting session:', error);
      toast.error('Failed to start session: ' + error.message);
    }
  };

  const handleRevertToScheduled = async (session) => {
    const confirmRevert = window.confirm(
      `Revert "${session.session_name}" back to scheduled status?`
    );
    
    if (!confirmRevert) return;

    try {
      const token = await currentUser.getIdToken();
      await updateSessionDetail(session.session_detail_id, { status: 'scheduled' }, token);
      toast.success('Session reverted to scheduled');
      loadDashboardData();
    } catch (error) {
      console.error('Error reverting session:', error);
      toast.error('Failed to revert session: ' + error.message);
    }
  };

  const handleCompleteSession = async (session) => {
    const confirmComplete = window.confirm(
      `Mark "${session.session_name}" as completed?\n\nThis will finalize the session and allow students to submit feedback.`
    );
    
    if (!confirmComplete) return;

    try {
      const token = await currentUser.getIdToken();
      await updateSessionDetail(session.session_detail_id, { status: 'completed' }, token);
      toast.success('Session marked as completed');
      loadDashboardData();
    } catch (error) {
      console.error('Error completing session:', error);
      toast.error('Failed to complete session: ' + error.message);
    }
  };

  const handleCancelSession = async (session) => {
    const confirmCancel = window.confirm(
      `Are you sure you want to cancel "${session.session_name}"?\n\nThis action cannot be undone.`
    );
    
    if (!confirmCancel) return;

    try {
      const token = await currentUser.getIdToken();
      await updateSessionDetail(session.session_detail_id, { status: 'cancelled' }, token);
      toast.success('Session cancelled successfully');
      loadDashboardData();
    } catch (error) {
      console.error('Error cancelling session:', error);
      toast.error('Failed to cancel session: ' + error.message);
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
        day: 'numeric'
      });
    } catch (error) {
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

  // Show loading state
  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading dashboard..." />
      </div>
    );
  }

  // Get display name with fallback
  const displayName = userProfile?.name || userProfile?.email?.split('@')[0] || 'User';

  return (
    <div className="page-container">
      {/* Page Header */}
      <header className="page-header">
        <h1>👋 Welcome back, {displayName}!</h1>
        <p>Here's an overview of your simulation lab activities</p>
      </header>

      {/* Statistics Cards */}
      <section className="stats-grid" aria-label="Dashboard statistics">
        {/* Show total sessions count for students and faculty */}
        {(userProfile?.role === 'student' || userProfile?.role === 'faculty') && (
          <div className="stat-card">
            <div className="stat-icon">{userProfile?.role === 'faculty' ? '👨‍🏫' : '🎓'}</div>
            <div className="stat-content">
              <div className="stat-number">{stats.myEnrollments}</div>
              <div className="stat-label">
                {userProfile?.role === 'faculty' ? 'Total Sessions' : 'Total Sessions'}
              </div>
            </div>
          </div>
        )}

        {/* In Progress Sessions */}
        <div className="stat-card">
          <div className="stat-icon">🔄</div>
          <div className="stat-content">
            <div className="stat-number">{stats.inProgressSessions}</div>
            <div className="stat-label">In Progress</div>
          </div>
        </div>

        {/* Upcoming Sessions */}
        <div className="stat-card">
          <div className="stat-icon">📝</div>
          <div className="stat-content">
            <div className="stat-number">{stats.upcomingSessions}</div>
            <div className="stat-label">Scheduled</div>
          </div>
        </div>

        {/* Completed Sessions - for students and faculty */}
        {(userProfile?.role === 'student' || userProfile?.role === 'faculty') && (
          <div className="stat-card">
            <div className="stat-icon">✅</div>
            <div className="stat-content">
              <div className="stat-number">{stats.completedSessions}</div>
              <div className="stat-label">Completed</div>
            </div>
          </div>
        )}

        {/* Admin Statistics */}
        {userProfile?.role === 'admin' && (
          <>
            <div className="stat-card">
              <div className="stat-icon">👨‍🏫</div>
              <div className="stat-content">
                <div className="stat-number">{adminStats.faculty}</div>
                <div className="stat-label">Faculty Count</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">🏫</div>
              <div className="stat-content">
                <div className="stat-number">{adminStats.totalRooms}</div>
                <div className="stat-label">Total Rooms</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">🎓</div>
              <div className="stat-content">
                <div className="stat-number">{adminStats.students}</div>
                <div className="stat-label">Students</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-icon">⚙️</div>
              <div className="stat-content">
                <div className="stat-number">{adminStats.admins}</div>
                <div className="stat-label">Admins</div>
              </div>
            </div>
          </>
        )}

      </section>

      {/* In-Progress Sessions for Students */}
      {userProfile?.role === 'student' && inProgressSessions.length > 0 && (
        <div className="scheduled-sessions-section">
          <h2>🔄 In-Progress Sessions</h2>
          <div className="sessions-list">
            {inProgressSessions.map((session) => {
              const rooms = Array.isArray(session.rooms) ? session.rooms : [];
              const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
              return (
                <div key={session.enrollment_id} className="session-card">
                  <div className="session-header">
                    <h3>{session.session_name}</h3>
                    <span className="status-badge in-progress">🔄 In Progress</span>
                  </div>
                  <div className="session-details">
                    <p><strong>📅 Date:</strong> {formatDate(session.session_date)}</p>
                    <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                    <p><strong>👨‍🏫 Instructor:</strong> {session.instructor_name}</p>
                    <p><strong>📍 Room:</strong> {roomNames}</p>
                    <p><strong>📝 Description:</strong> {session.session_description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Your Scheduled Sessions for Faculty (includes both scheduled and in-progress) */}
      {userProfile?.role === 'faculty' && scheduledSessions.length > 0 && (
        <div className="scheduled-sessions-section">
          <h2>📋 Your Scheduled Sessions</h2>
          <div className="sessions-list">
            {scheduledSessions.map((session) => {
              const roomNames = session.rooms ? session.rooms.map(r => r.room_name).join(', ') : 'N/A';
              return (
                <div key={session.session_detail_id} className="session-card">
                  <div className="session-header">
                    <h3>{session.session_name}</h3>
                    <div className="session-status-group">
                      {session.status === 'in-progress' && (
                        <span className="status-badge in-progress">🔄 In Progress</span>
                      )}
                      {session.status === 'scheduled' && (
                        <span className="status-badge scheduled">📋 Scheduled</span>
                      )}
                      <span className="session-date">{formatDate(session.session_date)}</span>
                    </div>
                  </div>
                  <div className="session-details">
                    <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                    <p><strong>📍 Room:</strong> {roomNames}</p>
                    <p><strong>📝 Description:</strong> {session.session_description}</p>
                  </div>
                  {session.status === 'scheduled' && (
                    <button 
                      className="btn-start-session-dashboard"
                      onClick={() => handleStartSession(session)}
                      aria-label={`Start session: ${session.session_name}`}
                    >
                      ▶️ Start Session
                    </button>
                  )}
                  {session.status === 'in-progress' && (
                    <>
                      <button 
                        className="btn-secondary"
                        onClick={() => handleRevertToScheduled(session)}
                        aria-label={`Revert session to scheduled: ${session.session_name}`}
                        style={{ marginRight: '10px' }}
                      >
                        ← Go Back to Scheduled
                      </button>
                      <button 
                        className="btn-complete-session-dashboard"
                        onClick={() => handleCompleteSession(session)}
                        aria-label={`Complete session: ${session.session_name}`}
                      >
                        ✅ Complete Session
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Your Created Sessions for Students (includes both scheduled and in-progress) */}
      {userProfile?.role === 'student' && scheduledSessions.length > 0 && (
        <div className="scheduled-sessions-section">
          <h2>📝 Your Created Sessions</h2>
          <div className="sessions-list">
            {scheduledSessions.map((session) => {
              const roomNames = session.rooms ? session.rooms.map(r => r.room_name).join(', ') : 'N/A';
              return (
                <div key={session.session_detail_id} className="session-card">
                  <div className="session-header">
                    <h3>{session.session_name}</h3>
                    <div className="session-status-group">
                      {session.status === 'in-progress' && (
                        <span className="status-badge in-progress">🔄 In Progress</span>
                      )}
                      {session.status === 'scheduled' && (
                        <span className="status-badge scheduled">📋 Scheduled</span>
                      )}
                      <span className="session-date">{formatDate(session.session_date)}</span>
                    </div>
                  </div>
                  <div className="session-details">
                    <p><strong>⏰ Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                    <p><strong>📍 Room:</strong> {roomNames}</p>
                    <p><strong>📝 Description:</strong> {session.session_description}</p>
                  </div>
                  {session.status === 'scheduled' && (
                    <div className="session-actions">
                      <button 
                        className="btn-start-session-dashboard"
                        onClick={() => handleStartSession(session)}
                        aria-label={`Start session: ${session.session_name}`}
                      >
                        ▶️ Start
                      </button>
                      <button 
                        className="btn-danger-small"
                        onClick={() => handleCancelSession(session)}
                        aria-label={`Cancel session: ${session.session_name}`}
                      >
                        ❌ Cancel
                      </button>
                    </div>
                  )}
                  {session.status === 'in-progress' && (
                    <div className="session-actions">
                      <button 
                        className="btn-secondary"
                        onClick={() => handleRevertToScheduled(session)}
                        aria-label={`Revert session to scheduled: ${session.session_name}`}
                      >
                        ← Back
                      </button>
                      <button 
                        className="btn-complete-session-dashboard"
                        onClick={() => handleCompleteSession(session)}
                        aria-label={`Complete session: ${session.session_name}`}
                      >
                        ✅ Complete
                      </button>
                      <button 
                        className="btn-danger-small"
                        onClick={() => handleCancelSession(session)}
                        aria-label={`Cancel session: ${session.session_name}`}
                      >
                        ❌ Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Attendance Modal */}
      {showAttendanceModal && attendanceSession && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="attendance-modal-title">
          <div className="modal-content-dashboard">
            <div className="modal-header">
              <h3 id="attendance-modal-title">Start Session & Mark Attendance</h3>
              <button 
                className="modal-close"
                onClick={() => setShowAttendanceModal(false)}
                aria-label="Close attendance modal"
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <div className="session-info">
                <h4>{attendanceSession.session_name}</h4>
                <p>
                  {formatDate(attendanceSession.session_date)} • 
                  {formatTime(attendanceSession.start_time)} - 
                  {formatTime(attendanceSession.end_time)}
                </p>
                <p><strong>Room:</strong> {attendanceSession.rooms ? attendanceSession.rooms.map(r => r.room_name).join(', ') : 'N/A'}</p>
                <p><strong>Description:</strong> {attendanceSession.session_description}</p>
              </div>
              
              <div className="attendance-instructions">
                <p><strong>Mark attendance for students:</strong></p>
                {attendanceRecords.length === 0 && (
                  <p style={{ color: '#e74c3c', fontWeight: 'bold' }}>
                    ⚠️ No students enrolled. Please add at least one student to start the session.
                  </p>
                )}
              </div>

              <div className="attendance-add" style={{ marginBottom: '15px', display: 'flex', gap: '10px', alignItems: 'center' }}>
                <label htmlFor="add-student-select">Add attendee:</label>
                <select id="add-student-select" className="student-select" style={{ flex: 1, padding: '8px' }}>
                  <option value="">-- Select student --</option>
                  {studentOptions.map(s => (
                    <option key={s.user_id} value={s.user_id}>{s.name} ({s.email})</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    const sel = document.getElementById('add-student-select');
                    const userId = sel?.value;
                    if (!userId) return;
                    const existing = attendanceRecords.find(r => r.user_id === userId || (r.enrollment_id && String(r.enrollment_id) === String(userId)));
                    if (existing) {
                      toast.error('Student already in attendance list');
                      return;
                    }
                    const student = studentOptions.find(s => s.user_id === userId);
                    if (!student) return;
                    setAttendanceRecords(prev => [...prev, { user_id: student.user_id, student_name: student.name, student_email: student.email, attendance: 'present' }]);
                    sel.value = '';
                  }}
                >
                  + Add
                </button>
              </div>

              <div className="attendance-list">
                <table className="attendance-table">
                  <thead>
                    <tr>
                      <th>Student Name</th>
                      <th>Email</th>
                      <th>Attendance</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendanceRecords.map((record, idx) => {
                      const key = record.enrollment_id || record.user_id || `new-${idx}`;
                      const nameKey = `attendance-${key}`;
                      return (
                        <tr key={key}>
                          <td>{record.student_name}</td>
                          <td>{record.student_email}</td>
                          <td>
                            <div className="attendance-options">
                              <label className="attendance-radio">
                                <input
                                  type="radio"
                                  name={nameKey}
                                  value="present"
                                  checked={record.attendance === 'present'}
                                  onChange={() => setAttendanceRecords(prev => prev.map(r => r === record ? { ...r, attendance: 'present' } : r))}
                                  aria-label={`Mark ${record.student_name} as present`}
                                />
                                <span className="radio-label present">✓ Present</span>
                              </label>
                              <label className="attendance-radio">
                                <input
                                  type="radio"
                                  name={nameKey}
                                  value="absent"
                                  checked={record.attendance === 'absent'}
                                  onChange={() => setAttendanceRecords(prev => prev.map(r => r === record ? { ...r, attendance: 'absent' } : r))}
                                />
                                <span className="radio-label absent">✗ Absent</span>
                              </label>
                            </div>
                          </td>
                          <td>
                            <button
                              className="btn-link"
                              style={{ color: '#e74c3c', cursor: 'pointer', background: 'none', border: 'none', textDecoration: 'underline' }}
                              onClick={() => setAttendanceRecords(prev => prev.filter(p => p !== record))}
                              aria-label={`Remove ${record.student_name} from attendance`}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="modal-actions">
                <button 
                  className="btn-secondary" 
                  onClick={() => setShowAttendanceModal(false)}
                >
                  ← Go Back
                </button>
                <button 
                  className="btn-primary" 
                  onClick={handleConfirmStartSession}
                >
                  Confirm & Start Session
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default DashboardPage;
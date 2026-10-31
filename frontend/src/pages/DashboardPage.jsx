import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getAllUsers, getRooms, getStudentOptions, getSessionDetails, getMySessions, getMyTeachingSessions, getSessionDetailEnrollments, updateSessionDetail, updateAttendance, enrollUsersInSessionBulk } from '../services/api';
import LoadingSpinner from '../components/LoadingSpinner';
import LoadError from '../components/LoadError';
import './DashboardPage.css';
import { formatDate, formatTime } from '../utils/dateTime';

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
  const [loadFailed, setLoadFailed] = useState(false);
  const [scheduledSessions, setScheduledSessions] = useState([]);
  const [inProgressSessions, setInProgressSessions] = useState([]);
  const [upcomingEnrolled, setUpcomingEnrolled] = useState([]);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [attendanceSession, setAttendanceSession] = useState(null);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [studentOptions, setStudentOptions] = useState([]);

  useEffect(() => {
    const handleEscapeKey = (event) => {
      if (event.key === 'Escape' && showAttendanceModal) {
        setShowAttendanceModal(false);
      }
    };

    if (showAttendanceModal) {
      document.addEventListener('keydown', handleEscapeKey);
      // Move focus into the modal for keyboard users.
      const modalElement = document.querySelector('.attendance-modal');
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
      if (!currentUser || !userProfile) {
        return;
      }
      
      setLoading(true);
      setLoadFailed(false);
      
      const token = await currentUser.getIdToken();
      
      let allSessions = [];
      let upcoming = 0;
      let inProgress = 0;
      
      if (userProfile?.role === 'faculty') {
        allSessions = await getMyTeachingSessions(token);
        
        const scheduled = allSessions.filter(s => s.status === 'scheduled');
        const inProgressFaculty = allSessions.filter(s => s.status === 'in-progress');
        const completed = allSessions.filter(s => s.status === 'completed');
        
        const allActive = [...scheduled, ...inProgressFaculty].sort((a, b) => 
          new Date(a.session_date) - new Date(b.session_date)
        );
        setScheduledSessions(allActive);
        setInProgressSessions([]);
        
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
        // Students can both enroll in sessions and create their own.
        try {
          const [allEnrollments, createdSessions] = await Promise.all([
            getMySessions(token),
            getMyTeachingSessions(token)
          ]);
          // Students are enrolled in sessions they created; list those once, as created sessions.
          const createdIds = new Set(createdSessions.map(s => s.session_detail_id));
          const enrollments = allEnrollments.filter(e => !createdIds.has(e.session_detail_id));
          
          const enrolledScheduled = enrollments.filter(e => e.status === 'scheduled');
          const enrolledInProgress = enrollments.filter(e => e.status === 'in-progress');
          const enrolledCompleted = enrollments.filter(e => e.status === 'completed');
          
          const createdScheduled = createdSessions.filter(s => s.status === 'scheduled');
          const createdInProgress = createdSessions.filter(s => s.status === 'in-progress');
          const createdCompleted = createdSessions.filter(s => s.status === 'completed');
          
          const allCreated = [...createdScheduled, ...createdInProgress].sort((a, b) => {
            const dateA = new Date(a.session_date);
            const dateB = new Date(b.session_date);
            return dateA.getTime() - dateB.getTime();
          });
          setScheduledSessions(allCreated);
          
          const sortedEnrolledInProgress = [...enrolledInProgress].sort((a, b) => {
            const dateA = new Date(a.session_date);
            const dateB = new Date(b.session_date);
            return dateA.getTime() - dateB.getTime();
          });
          setInProgressSessions(sortedEnrolledInProgress);
          setUpcomingEnrolled(
            [...enrolledScheduled]
              .sort((a, b) => `${a.session_date} ${a.start_time}`.localeCompare(`${b.session_date} ${b.start_time}`))
              .slice(0, 3)
          );
          
          // Counts combine enrolled and self-created sessions.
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
          setLoadFailed(true);
          setLoading(false);
          return;
        }
      } else {
        allSessions = await getSessionDetails(token);
        upcoming = allSessions.filter(s => s.status === 'scheduled').length;
        inProgress = allSessions.filter(s => s.status === 'in-progress').length;
        const completed = allSessions.filter(s => s.status === 'completed').length;
        setScheduledSessions(allSessions.filter(s => s.status === 'scheduled' || s.status === 'in-progress'));
        setInProgressSessions([]);
        
        setStats({
          inProgressSessions: inProgress,
          upcomingSessions: upcoming,
          myEnrollments: 0,
          totalTeachingSessions: 0,
          completedSessions: completed
        });
      }

      if (userProfile?.role === 'admin') {
        try {
          const adminToken = await currentUser.getIdToken();
          const [usersRes, roomsRes] = await Promise.all([
            getAllUsers(adminToken),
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
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [currentUser, userProfile]);

  useEffect(() => {
    if (currentUser && userProfile) {
      loadDashboardData();
    }
  }, [loadDashboardData, currentUser, userProfile]);

  const handleStartSession = async (session) => {
    try {
      const token = await currentUser.getIdToken();
      const enrollments = await getSessionDetailEnrollments(session.session_detail_id, token);
      
      // Open the modal even with zero enrollments so walk-in students can be added.
      setAttendanceSession(session);
      setAttendanceRecords(enrollments.map(e => ({
        enrollment_id: e.enrollment_id,
        student_name: e.student_name,
        student_email: e.student_email,
        attendance: 'present'
      })));
      
      setStudentOptions(await getStudentOptions(token).catch(() => []));
      
      setShowAttendanceModal(true);
    } catch (error) {
      console.error('Error starting session:', error);
      toast.error('Failed to start session: ' + error.message);
    }
  };

  const handleConfirmStartSession = async () => {
    try {
      if (attendanceRecords.length === 0) {
        toast.error('Cannot start session without any students. Please add at least one student.');
        return;
      }

      const token = await currentUser.getIdToken();
      // Records with user_id but no enrollment_id were added manually in the modal.
      const newAttendees = attendanceRecords.filter(r => r.user_id && !r.enrollment_id).map(r => ({ user_id: r.user_id, attendance: r.attendance }));
      const existingAttendance = attendanceRecords.filter(r => r.enrollment_id).map(r => ({ enrollment_id: r.enrollment_id, attendance: r.attendance }));

      if (newAttendees.length > 0) {
        await enrollUsersInSessionBulk({ session_detail_id: attendanceSession.session_detail_id, attendees: newAttendees }, token);
      }

      if (existingAttendance.length > 0) {
        await updateAttendance(existingAttendance, token);
      }

      // Mark in-progress only after attendance has been saved.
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



  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading dashboard..." />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="page-container">
        <LoadError title="Could not load your dashboard" onRetry={loadDashboardData} />
      </div>
    );
  }

  const displayName = userProfile?.name || userProfile?.email?.split('@')[0] || 'User';

  return (
    <div className="page-container">
      <header className="page-header">
        <h1>Welcome back, {displayName}!</h1>
        <p>Here's an overview of your simulation lab activities</p>
      </header>

      <section className="stats-grid" aria-label="Dashboard statistics">
        {(userProfile?.role === 'student' || userProfile?.role === 'faculty') && (
          <div className="stat-card">
            <div className="stat-content">
              <div className="stat-number">{stats.myEnrollments}</div>
              <div className="stat-label">
                {userProfile?.role === 'faculty' ? 'Total Sessions' : 'Total Sessions'}
              </div>
            </div>
          </div>
        )}

        <div className="stat-card">
          <div className="stat-content">
            <div className="stat-number">{stats.inProgressSessions}</div>
            <div className="stat-label">In Progress</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-content">
            <div className="stat-number">{stats.upcomingSessions}</div>
            <div className="stat-label">Scheduled</div>
          </div>
        </div>

        {(userProfile?.role === 'student' || userProfile?.role === 'faculty') && (
          <div className="stat-card">
            <div className="stat-content">
              <div className="stat-number">{stats.completedSessions}</div>
              <div className="stat-label">Completed</div>
            </div>
          </div>
        )}

        {userProfile?.role === 'admin' && (
          <>
            <div className="stat-card">
              <div className="stat-content">
                <div className="stat-number">{adminStats.faculty}</div>
                <div className="stat-label">Faculty</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-content">
                <div className="stat-number">{adminStats.totalRooms}</div>
                <div className="stat-label">Total Rooms</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-content">
                <div className="stat-number">{adminStats.students}</div>
                <div className="stat-label">Students</div>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-content">
                <div className="stat-number">{adminStats.admins}</div>
                <div className="stat-label">Admins</div>
              </div>
            </div>
          </>
        )}

      </section>

      {userProfile?.role === 'student' && upcomingEnrolled.length > 0 && (
        <div className="scheduled-sessions-section">
          <div className="dashboard-section-header">
            <h2>Your Upcoming Sessions</h2>
            <Link to="/my-sessions">View all</Link>
          </div>
          <div className="sessions-list">
            {upcomingEnrolled.map((session) => {
              const rooms = Array.isArray(session.rooms) ? session.rooms : [];
              return (
                <div key={session.enrollment_id} className="session-card">
                  <div className="session-header">
                    <h3>{session.session_name}</h3>
                    <span className="session-date">{formatDate(session.session_date)}</span>
                  </div>
                  <div className="session-details">
                    <p><strong>Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                    <p><strong>Instructor:</strong> {session.instructor_name}</p>
                    <p><strong>Room:</strong> {rooms.map(r => r.room_name).join(', ') || 'Not assigned'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {userProfile?.role === 'student' && stats.myEnrollments === 0 && (
        <div className="empty-state">
          <p>You're not enrolled in any sessions yet.</p>
          <Link to="/browse" className="btn-primary">Browse Sessions</Link>
        </div>
      )}

      {userProfile?.role === 'student' && inProgressSessions.length > 0 && (
        <div className="scheduled-sessions-section">
          <h2>In-Progress Sessions</h2>
          <div className="sessions-list">
            {inProgressSessions.map((session) => {
              const rooms = Array.isArray(session.rooms) ? session.rooms : [];
              const roomNames = rooms.length > 0 ? rooms.map(r => r.room_name).join(', ') : 'N/A';
              return (
                <div key={session.enrollment_id} className="session-card">
                  <div className="session-header">
                    <h3>{session.session_name}</h3>
                    <span className="status-badge in-progress">In Progress</span>
                  </div>
                  <div className="session-details">
                    <p><strong>Date:</strong> {formatDate(session.session_date)}</p>
                    <p><strong>Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                    <p><strong>Instructor:</strong> {session.instructor_name}</p>
                    <p><strong>Room:</strong> {roomNames}</p>
                    <p><strong>Description:</strong> {session.session_description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(userProfile?.role === 'faculty' || userProfile?.role === 'admin') && scheduledSessions.length > 0 && (
        <div className="scheduled-sessions-section">
          <h2>{userProfile?.role === 'admin' ? 'Active Sessions' : 'Your Scheduled Sessions'}</h2>
          <div className="sessions-list">
            {scheduledSessions.map((session) => {
              const roomNames = session.rooms ? session.rooms.map(r => r.room_name).join(', ') : 'N/A';
              return (
                <div key={session.session_detail_id} className="session-card">
                  <div className="session-header">
                    <h3>{session.session_name}</h3>
                    <div className="session-status-group">
                      {session.status === 'in-progress' && (
                        <span className="status-badge in-progress">In Progress</span>
                      )}
                      {session.status === 'scheduled' && (
                        <span className="status-badge scheduled">Scheduled</span>
                      )}
                      <span className="session-date">{formatDate(session.session_date)}</span>
                    </div>
                  </div>
                  <div className="session-details">
                    <p><strong>Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                    {userProfile?.role === 'admin' && (
                      <p><strong>Instructor:</strong> {session.instructor_name || 'Unassigned'}</p>
                    )}
                    <p><strong>Room:</strong> {roomNames}</p>
                    <p><strong>Description:</strong> {session.session_description}</p>
                  </div>
                  {session.status === 'scheduled' && session.user_id === userProfile?.user_id && (
                    <button 
                      className="btn-start-session-dashboard"
                      onClick={() => handleStartSession(session)}
                      aria-label={`Start session: ${session.session_name}`}
                    >
                      Start Session
                    </button>
                  )}
                  {session.status === 'in-progress' && session.user_id === userProfile?.user_id && (
                    <>
                      <button 
                        className="btn-secondary"
                        onClick={() => handleRevertToScheduled(session)}
                        aria-label={`Revert session to scheduled: ${session.session_name}`}
                        style={{ marginRight: '10px' }}
                      >
                        Go Back to Scheduled
                      </button>
                      <button 
                        className="btn-complete-session-dashboard"
                        onClick={() => handleCompleteSession(session)}
                        aria-label={`Complete session: ${session.session_name}`}
                      >
                        Complete Session
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {userProfile?.role === 'student' && scheduledSessions.length > 0 && (
        <div className="scheduled-sessions-section">
          <h2>Your Created Sessions</h2>
          <div className="sessions-list">
            {scheduledSessions.map((session) => {
              const roomNames = session.rooms ? session.rooms.map(r => r.room_name).join(', ') : 'N/A';
              return (
                <div key={session.session_detail_id} className="session-card">
                  <div className="session-header">
                    <h3>{session.session_name}</h3>
                    <div className="session-status-group">
                      {session.status === 'in-progress' && (
                        <span className="status-badge in-progress">In Progress</span>
                      )}
                      {session.status === 'scheduled' && (
                        <span className="status-badge scheduled">Scheduled</span>
                      )}
                      <span className="session-date">{formatDate(session.session_date)}</span>
                    </div>
                  </div>
                  <div className="session-details">
                    <p><strong>Time:</strong> {formatTime(session.start_time)} - {formatTime(session.end_time)}</p>
                    <p><strong>Room:</strong> {roomNames}</p>
                    <p><strong>Description:</strong> {session.session_description}</p>
                  </div>
                  {session.status === 'scheduled' && (
                    <div className="session-actions">
                      <button 
                        className="btn-start-session-dashboard"
                        onClick={() => handleStartSession(session)}
                        aria-label={`Start session: ${session.session_name}`}
                      >
                        Start
                      </button>
                      <button 
                        className="btn-danger-small"
                        onClick={() => handleCancelSession(session)}
                        aria-label={`Cancel session: ${session.session_name}`}
                      >
                        Cancel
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
                        Back
                      </button>
                      <button 
                        className="btn-complete-session-dashboard"
                        onClick={() => handleCompleteSession(session)}
                        aria-label={`Complete session: ${session.session_name}`}
                      >
                        Complete
                      </button>
                      <button 
                        className="btn-danger-small"
                        onClick={() => handleCancelSession(session)}
                        aria-label={`Cancel session: ${session.session_name}`}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {showAttendanceModal && attendanceSession && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="attendance-modal-title">
          <div className="modal-content modal-wide attendance-modal">
            <div className="modal-header">
              <h3 id="attendance-modal-title">Start Session & Mark Attendance</h3>
              <button 
                className="modal-close"
                onClick={() => setShowAttendanceModal(false)}
                aria-label="Close attendance modal"
              >
                Close
              </button>
            </div>
            <div className="modal-body">
              <div className="session-info">
                <h4>{attendanceSession.session_name}</h4>
                <p>
                  {formatDate(attendanceSession.session_date)} • {formatTime(attendanceSession.start_time)} - {formatTime(attendanceSession.end_time)}
                </p>
                <p><strong>Room:</strong> {attendanceSession.rooms ? attendanceSession.rooms.map(r => r.room_name).join(', ') : 'N/A'}</p>
                <p><strong>Description:</strong> {attendanceSession.session_description}</p>
              </div>
              
              <div className="attendance-instructions">
                <p><strong>Mark attendance for students:</strong></p>
                {attendanceRecords.length === 0 && (
                  <p style={{ color: 'var(--danger)', fontWeight: 'bold' }}>
                    No students enrolled. Please add at least one student to start the session.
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
                                <span className="radio-label present">Present</span>
                              </label>
                              <label className="attendance-radio">
                                <input
                                  type="radio"
                                  name={nameKey}
                                  value="absent"
                                  checked={record.attendance === 'absent'}
                                  onChange={() => setAttendanceRecords(prev => prev.map(r => r === record ? { ...r, attendance: 'absent' } : r))}
                                />
                                <span className="radio-label absent">Absent</span>
                              </label>
                            </div>
                          </td>
                          <td>
                            <button
                              className="btn-link"
                              style={{ color: 'var(--danger)', cursor: 'pointer', background: 'none', border: 'none', textDecoration: 'underline' }}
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
                  Go Back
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
import React, { useState, useEffect, useCallback } from 'react';
import { getSessionDetails, deleteSessionDetail, getSessionDetailEnrollments, getSessionTemplates, createSessionDetail, updateSessionDetail, getRooms, getFaculty } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import toast from 'react-hot-toast';
import './SessionManagement.css';
import { formatDate, formatTime } from '../utils/dateTime';

function SessionManagement() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingSession, setEditingSession] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [ownershipFilter, setOwnershipFilter] = useState('all');
  const [showEnrollments, setShowEnrollments] = useState(false);
  const [selectedSessionEnrollments, setSelectedSessionEnrollments] = useState([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false);
  const { currentUser, isAuthenticated, userProfile } = useAuth();

  const [formData, setFormData] = useState({
    session_id: '',
    session_date: '',
    start_time: '',
    end_time: '',
    instructor_name: '',
    max_students: 12,
    status: 'scheduled'
  });
  const [selectedRooms, setSelectedRooms] = useState({
    sim_lab: '',
    debrief_room: '',
    med_room: '',
    control_room: ''
  });
  const [roomSelection, setRoomSelection] = useState({
    needDebrief: false,
    needMed: false,
    needControl: false
  });
  const [sessionTemplates, setSessionTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const loadSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!isAuthenticated) {
        setError('You must be logged in to view sessions');
        return;
      }

      const token = await currentUser.getIdToken();
      const data = await getSessionDetails(token);
      data.sort((a, b) => new Date(a.session_date) - new Date(b.session_date));
      setSessions(data);
    } catch (err) {
      console.error('Error loading sessions:', err);
      setError(err.message || 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [currentUser, isAuthenticated]);

  const loadSessionTemplates = useCallback(async () => {
    try {
      const token = await currentUser.getIdToken();
      const templates = await getSessionTemplates(token);
      setSessionTemplates(templates);
    } catch (err) {
      console.error('Error loading session templates:', err);
    }
  }, [currentUser]);

  const loadRooms = useCallback(async () => {
    try {
      const roomsData = await getRooms();
      setRooms(roomsData);
    } catch (err) {
      console.error('Error loading rooms:', err);
    }
  }, []);

  const loadFaculty = useCallback(async () => {
    try {
      const token = await currentUser.getIdToken();
      const facultyData = await getFaculty(token);
      setFaculty(facultyData);
    } catch (err) {
      console.error('Error loading faculty:', err);
    }
  }, [currentUser]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (showModal) {
      loadSessionTemplates();
      loadRooms();
      loadFaculty();
    }
  }, [showModal, loadSessionTemplates, loadRooms, loadFaculty]);

  const getMySessionsCount = () => {
    return sessions.filter(s => s.instructor_name === userProfile.name).length;
  };

  const getStudentSessionsCount = () => {
    return sessions.filter(s => s.instructor_role === 'student').length;
  };

  const getFacultySessionsCount = () => {
    return sessions.filter(s => s.instructor_role === 'faculty').length;
  };

  const getStatusCount = (status) => {
    let filteredSessions = sessions;
    if (userProfile?.role === 'faculty' && ownershipFilter === 'my-sessions') {
      filteredSessions = filteredSessions.filter(s => s.instructor_name === userProfile.name);
    } else if (ownershipFilter === 'student-sessions') {
      filteredSessions = filteredSessions.filter(s => s.instructor_role === 'student');
    } else if (ownershipFilter === 'faculty-sessions') {
      filteredSessions = filteredSessions.filter(s => s.instructor_role === 'faculty');
    }
    if (status === 'all') {
      return filteredSessions.length;
    }
    return filteredSessions.filter(s => s.status === status).length;
  };

  const getFilteredSessions = () => {
    let filtered = sessions;
    if (userProfile?.role === 'faculty' && ownershipFilter === 'my-sessions') {
      filtered = filtered.filter(session => session.instructor_name === userProfile.name);
    } else if (ownershipFilter === 'student-sessions') {
      filtered = filtered.filter(session => session.instructor_role === 'student');
    } else if (ownershipFilter === 'faculty-sessions') {
      filtered = filtered.filter(session => session.instructor_role === 'faculty');
    }
    if (statusFilter !== 'all') {
      filtered = filtered.filter(session => session.status === statusFilter);
    }
    return filtered;
  };

  const handleCreateNew = () => {
    setEditingSession(null);
    setFormError('');
    const currentInstructor = userProfile?.role === 'faculty' ? userProfile.name : '';
    setFormData({
      session_id: '',
      session_date: '',
      start_time: '',
      end_time: '',
      instructor_name: currentInstructor,
      max_students: 12,
      status: 'scheduled'
    });
    setSelectedRooms({
      sim_lab: '',
      debrief_room: '',
      med_room: '',
      control_room: ''
    });
    setRoomSelection({
      needDebrief: false,
      needMed: false,
      needControl: false
    });
    setSelectedTemplate(null);
    setShowModal(true);
  };

  const handleEdit = (session) => {
    setEditingSession(session);
    setFormError('');
    setFormData({
      session_id: session.session_id || '',
      session_date: session.session_date?.split('T')[0] || '',
      start_time: session.start_time || '',
      end_time: session.end_time || '',
      instructor_name: session.instructor_name || '',
      max_students: session.max_students || 12,
      status: session.status || 'scheduled'
    });

    if (session.rooms && Array.isArray(session.rooms)) {
      const roomsByPurpose = {};
      session.rooms.forEach(room => {
        roomsByPurpose[room.room_purpose] = room.room_id;
      });
      setSelectedRooms(roomsByPurpose);
      setRoomSelection({
        needDebrief: !!roomsByPurpose.debrief_room,
        needMed: !!roomsByPurpose.med_room,
        needControl: !!roomsByPurpose.control_room
      });
    }
    setShowModal(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value,
      ...(name === 'start_time' && endTimeFor(value, selectedTemplate) && { end_time: endTimeFor(value, selectedTemplate) })
    }));
  };

  const endTimeFor = (startTime, template) => {
    if (!startTime || !template?.typical_duration) return '';
    const [hours, minutes] = startTime.split(':').map(Number);
    const end = new Date(2000, 0, 1, hours, minutes + template.typical_duration);
    return `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`;
  };

  const handleTemplateChange = (e) => {
    const templateId = e.target.value;
    const template = sessionTemplates.find(t => t.session_id === parseInt(templateId));
    
    setFormData(prev => ({
      ...prev,
      session_id: templateId,
      max_students: template?.recommended_max_students || 12,
      ...(endTimeFor(prev.start_time, template) && { end_time: endTimeFor(prev.start_time, template) })
    }));
    
    setSelectedTemplate(template);
  };

  const handleRoomChange = (purpose, roomId) => {
    setSelectedRooms(prev => ({
      ...prev,
      [purpose]: roomId
    }));
  };

  const handleRoomSelectionChange = (type, value) => {
    setRoomSelection(prev => ({
      ...prev,
      [type]: value
    }));
    
    if (!value) {
      if (type === 'needDebrief') {
        setRoomSelection(prev => ({ ...prev, needMed: false, needControl: false }));
        setSelectedRooms(prev => ({ ...prev, debrief_room: '', med_room: '', control_room: '' }));
      } else if (type === 'needMed') {
        setRoomSelection(prev => ({ ...prev, needControl: false }));
        setSelectedRooms(prev => ({ ...prev, med_room: '', control_room: '' }));
      } else if (type === 'needControl') {
        setSelectedRooms(prev => ({ ...prev, control_room: '' }));
      }
    }
  };

  const getRoomsByType = (type) => {
    return rooms.filter(room => room.room_type === type);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormLoading(true);

    try {
      const token = await currentUser.getIdToken();

      if (!formData.session_id) {
        setFormError('Please select a session template');
        setFormLoading(false);
        return;
      }

      if (!formData.session_date || !formData.start_time || !formData.end_time) {
        setFormError('Date and time fields are required');
        setFormLoading(false);
        return;
      }

      if (!editingSession) {
        const selectedDate = new Date(formData.session_date + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (selectedDate < today) {
          setFormError('Session date cannot be in the past');
          setFormLoading(false);
          return;
        }
      }

      if (formData.end_time <= formData.start_time) {
        setFormError('End time must be after start time');
        setFormLoading(false);
        return;
      }

      if (formData.max_students < 1 || formData.max_students > 50) {
        setFormError('Max students must be between 1 and 50');
        setFormLoading(false);
        return;
      }

      if (!selectedRooms.sim_lab) {
        setFormError('Sim Lab room is required');
        setFormLoading(false);
        return;
      }

      const simLab = rooms.find(r => r.room_id === parseInt(selectedRooms.sim_lab));
      if (simLab && Number(formData.max_students) > simLab.capacity) {
        setFormError(`${simLab.room_name} holds ${simLab.capacity} students. Lower Max Students or choose a larger lab.`);
        setFormLoading(false);
        return;
      }

      if (roomSelection.needDebrief && !selectedRooms.debrief_room) {
        setFormError('Please select a Debrief Room or uncheck the option');
        setFormLoading(false);
        return;
      }

      if (roomSelection.needMed && !selectedRooms.med_room) {
        setFormError('Please select a Med Room or uncheck the option');
        setFormLoading(false);
        return;
      }

      if (roomSelection.needControl && !selectedRooms.control_room) {
        setFormError('Please select a Control Room or uncheck the option');
        setFormLoading(false);
        return;
      }

      const roomsArray = [
        { room_id: parseInt(selectedRooms.sim_lab), room_purpose: 'sim_lab' }
      ];

      if (roomSelection.needDebrief && selectedRooms.debrief_room) {
        roomsArray.push({ room_id: parseInt(selectedRooms.debrief_room), room_purpose: 'debrief_room' });
      }

      if (roomSelection.needMed && selectedRooms.med_room) {
        roomsArray.push({ room_id: parseInt(selectedRooms.med_room), room_purpose: 'med_room' });
      }

      if (roomSelection.needControl && selectedRooms.control_room) {
        roomsArray.push({ room_id: parseInt(selectedRooms.control_room), room_purpose: 'control_room' });
      }

      const submissionData = {
        ...formData,
        session_id: parseInt(formData.session_id),
        rooms: roomsArray
      };

      if (editingSession) {
        await updateSessionDetail(editingSession.session_detail_id, submissionData, token);
        toast.success('Session updated successfully!');
      } else {
        await createSessionDetail(submissionData, token);
        toast.success('Session created successfully!');
      }

      setShowModal(false);
      loadSessions();
    } catch (err) {
      console.error('Error saving session:', err);
      if (err.status === 409) {
        const errorData = err.data || {};
        setFormError(errorData.message || errorData.error || 'Scheduling conflict detected');
      } else {
        setFormError(err.message || 'Failed to save session');
      }
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (sessionDetailId) => {
    if (!window.confirm('Are you sure you want to delete this session?')) {
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      await deleteSessionDetail(sessionDetailId, token);
      toast.success('Session deleted successfully');
      loadSessions();
    } catch (err) {
      console.error('Error deleting session:', err);
      toast.error('Failed to delete session');
    }
  };

  const handleCancel = async (sessionDetailId) => {
    if (!window.confirm('Are you sure you want to cancel this session?')) {
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      await updateSessionDetail(sessionDetailId, { status: 'cancelled' }, token);
      toast.success('Session cancelled successfully');
      loadSessions();
    } catch (err) {
      console.error('Error cancelling session:', err);
      toast.error('Failed to cancel session');
    }
  };

  const handleViewEnrollments = async (session) => {
    setEnrollmentsLoading(true);
    try {
      const token = await currentUser.getIdToken();
      const enrollments = await getSessionDetailEnrollments(session.session_detail_id, token);
      setSelectedSessionEnrollments({
        session: session,
        enrollments: enrollments
      });
      setShowEnrollments(true);
    } catch (err) {
      console.error('Error fetching enrollments:', err);
      toast.error('Failed to fetch enrollments');
    } finally {
      setEnrollmentsLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading sessions..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <LoadError title="Could not load sessions" onRetry={loadSessions} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-content">
        <div className="page-header">
          <div className="header-info">
            <h1>Session Management</h1>
            <p>Manage simulation sessions and student enrollments</p>
          </div>
        </div>

        <div className="filters-box">
          <div className="filters-wrapper">
            <div className="filters-content">
              <div className="filter-row">
                <button
                  className={`filter-btn ${ownershipFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setOwnershipFilter('all')}
                >
                  All Sessions ({getStatusCount('all')})
                </button>
                {userProfile?.role === 'faculty' && (
                  <>
                    <button
                      className={`filter-btn ${ownershipFilter === 'my-sessions' ? 'active' : ''}`}
                      onClick={() => setOwnershipFilter('my-sessions')}
                    >
                      My Sessions ({getMySessionsCount()})
                    </button>
                    <button
                      className={`filter-btn ${ownershipFilter === 'student-sessions' ? 'active' : ''}`}
                      onClick={() => setOwnershipFilter('student-sessions')}
                    >
                      Student Sessions ({getStudentSessionsCount()})
                    </button>
                  </>
                )}
                {userProfile?.role === 'admin' && (
                  <>
                    <button
                      className={`filter-btn ${ownershipFilter === 'faculty-sessions' ? 'active' : ''}`}
                      onClick={() => setOwnershipFilter('faculty-sessions')}
                    >
                      Faculty Sessions ({getFacultySessionsCount()})
                    </button>
                    <button
                      className={`filter-btn ${ownershipFilter === 'student-sessions' ? 'active' : ''}`}
                      onClick={() => setOwnershipFilter('student-sessions')}
                    >
                      Student Sessions ({getStudentSessionsCount()})
                    </button>
                  </>
                )}
              </div>

              <div className="filter-row">
                <button
                  className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('all')}
                >
                  Any Status ({getStatusCount('all')})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'scheduled' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('scheduled')}
                >
                  Scheduled ({getStatusCount('scheduled')})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'in-progress' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('in-progress')}
                >
                  In Progress ({getStatusCount('in-progress')})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'completed' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('completed')}
                >
                  Completed ({getStatusCount('completed')})
                </button>
                <button
                  className={`filter-btn ${statusFilter === 'cancelled' ? 'active' : ''}`}
                  onClick={() => setStatusFilter('cancelled')}
                >
                  Cancelled ({getStatusCount('cancelled')})
                </button>
              </div>
            </div>

            <button className="btn-primary" onClick={handleCreateNew}>
              Create Session
            </button>
          </div>
        </div>

        {getFilteredSessions().length > 0 ? (
          <div className="content-card">
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Session</th>
                    <th>Date & Time</th>
                    <th>Instructor</th>
                    <th className="col-number">Capacity</th>
                    <th>Status</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {getFilteredSessions().map(session => {
                    return (
                      <tr key={session.session_detail_id}>
                        <td>{session.session_name}</td>
                        <td>
                          {formatDate(session.session_date)} • {formatTime(session.start_time)} - {formatTime(session.end_time)}
                        </td>
                        <td>{session.instructor_name}</td>
                        <td className="col-number">{session.max_students}</td>
                        <td>
                          <span className={`status-badge status-${session.status}`}>
                            {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                          </span>
                        </td>
                        <td className="col-actions">
                          <div className="row-actions">
                            {(userProfile?.role === 'admin' ||
                              (userProfile?.role === 'faculty' && session.instructor_name === userProfile.name) ||
                              (userProfile?.role === 'student' && session.instructor_name === userProfile.name)) && (
                              <button
                                className="btn-action-view"
                                onClick={() => handleViewEnrollments(session)}
                                title="View enrolled students"
                                disabled={enrollmentsLoading}
                              >
                                Students
                              </button>
                            )}
                            {(userProfile?.role === 'admin' ||
                              (userProfile?.role === 'faculty' && session.instructor_name === userProfile.name) ||
                              (userProfile?.role === 'student' && session.instructor_name === userProfile.name)) && (
                              <button
                                className="btn-action-edit"
                                onClick={() => handleEdit(session)}
                                title="Edit session"
                              >
                                Edit
                              </button>
                            )}
                            {(userProfile?.role === 'faculty' ||
                              userProfile?.role === 'student') &&
                              session.instructor_name === userProfile.name &&
                              (session.status === 'scheduled' || session.status === 'in-progress') && (
                              <button
                                className="btn-action-cancel"
                                onClick={() => handleCancel(session.session_detail_id)}
                                title="Cancel session"
                              >
                                Cancel
                              </button>
                            )}
                            {userProfile?.role === 'admin' && (
                              <button
                                className="btn-action-delete"
                                onClick={() => handleDelete(session.session_detail_id)}
                                title="Delete session"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <p>No sessions found. Create one to get started!</p>
          </div>
        )}

        {showModal && (
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>{editingSession ? 'Edit Session' : 'Create New Session'}</h3>
                <button
                  className="modal-close"
                  onClick={() => setShowModal(false)}
                >
                  Close
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="modal-body">
                {formError && <div className="error-message">{formError}</div>}

                <div className="form-group">
                  <label htmlFor="session_id">Session Template *</label>
                  <select
                    id="session_id"
                    name="session_id"
                    value={formData.session_id}
                    onChange={handleTemplateChange}
                    required
                    disabled={!!editingSession}
                  >
                    <option value="">Select a session type...</option>
                    {sessionTemplates.map(template => (
                      <option key={template.session_id} value={template.session_id}>
                        {template.name} ({template.category})
                      </option>
                    ))}
                  </select>
                  {selectedTemplate && (
                    <small>
                      {selectedTemplate.description}
                    </small>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="session_date">Date *</label>
                  <input
                    type="date"
                    id="session_date"
                    name="session_date"
                    value={formData.session_date}
                    onChange={handleFormChange}
                    required
                    min={new Date().toLocaleDateString('en-CA')}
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
                      onChange={handleFormChange}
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
                      onChange={handleFormChange}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="sim_lab">Simulation Lab *</label>
                  <select
                    id="sim_lab"
                    name="sim_lab"
                    value={selectedRooms.sim_lab}
                    onChange={(e) => handleRoomChange('sim_lab', e.target.value)}
                    required
                  >
                    <option value="">Select a Sim Lab...</option>
                    {getRoomsByType('sim_lab').map(room => (
                      <option key={room.room_id} value={room.room_id}>
                        {room.room_name} (Capacity: {room.capacity})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="checkbox-option">
                    <input
                      type="checkbox"
                      checked={roomSelection.needDebrief}
                      onChange={(e) => handleRoomSelectionChange('needDebrief', e.target.checked)}
                    />
                    <span>Needs a debrief room</span>
                  </label>
                  {roomSelection.needDebrief && (
                    <select
                      value={selectedRooms.debrief_room}
                      onChange={(e) => handleRoomChange('debrief_room', e.target.value)}
                      style={{ marginTop: '0.5rem' }}
                    >
                      <option value="">Select a Debrief Room...</option>
                      {getRoomsByType('debrief_room').map(room => (
                        <option key={room.room_id} value={room.room_id}>
                          {room.room_name} (Capacity: {room.capacity})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {roomSelection.needDebrief && (
                  <div className="form-group">
                    <label className="checkbox-option">
                      <input
                        type="checkbox"
                        checked={roomSelection.needMed}
                        onChange={(e) => handleRoomSelectionChange('needMed', e.target.checked)}
                      />
                      <span>Needs a medicine room</span>
                    </label>
                    {roomSelection.needMed && (
                      <select
                        value={selectedRooms.med_room}
                        onChange={(e) => handleRoomChange('med_room', e.target.value)}
                        style={{ marginTop: '0.5rem' }}
                      >
                        <option value="">Select a Med Room...</option>
                        {getRoomsByType('med_room').map(room => (
                          <option key={room.room_id} value={room.room_id}>
                            {room.room_name} (Capacity: {room.capacity})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                {roomSelection.needMed && (
                  <div className="form-group">
                    <label className="checkbox-option">
                      <input
                        type="checkbox"
                        checked={roomSelection.needControl}
                        onChange={(e) => handleRoomSelectionChange('needControl', e.target.checked)}
                      />
                      <span>Needs a control room</span>
                    </label>
                    {roomSelection.needControl && (
                      <select
                        value={selectedRooms.control_room}
                        onChange={(e) => handleRoomChange('control_room', e.target.value)}
                        style={{ marginTop: '0.5rem' }}
                      >
                        <option value="">Select a Control Room...</option>
                        {getRoomsByType('control_room').map(room => (
                          <option key={room.room_id} value={room.room_id}>
                            {room.room_name} (Capacity: {room.capacity})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}

                <div className="form-row">
                  {userProfile?.role === 'faculty' ? (
                    <div className="form-group">
                      <label htmlFor="instructor_name">Instructor</label>
                      <input
                        type="text"
                        id="instructor_name"
                        name="instructor_name"
                        value={formData.instructor_name}
                        readOnly
                        title="You are automatically assigned as the instructor"
                      />
                    </div>
                  ) : (
                    <div className="form-group">
                      <label htmlFor="instructor_name">Instructor/Faculty</label>
                      <select
                        id="instructor_name"
                        name="instructor_name"
                        value={formData.instructor_name}
                        onChange={handleFormChange}
                      >
                        <option value="">Select a faculty member...</option>
                        {faculty.map(facultyMember => (
                          <option key={facultyMember.user_id} value={facultyMember.name}>
                            {facultyMember.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="max_students">Max Students *</label>
                    <input
                      type="number"
                      id="max_students"
                      name="max_students"
                      value={formData.max_students}
                      onChange={handleFormChange}
                      min="1"
                      max="50"
                      required
                    />
                  </div>

                  {editingSession && (
                    <div className="form-group">
                      <label htmlFor="status">Status</label>
                      <select
                        id="status"
                        name="status"
                        value={formData.status}
                        onChange={handleFormChange}
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="in-progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={formLoading}
                  >
                    {formLoading ? 'Saving...' : editingSession ? 'Save Changes' : 'Create Session'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showEnrollments && (
          <div className="modal-overlay">
            <div className="modal-content">
              <div className="modal-header">
                <h3>Enrolled Students</h3>
                <button 
                  className="modal-close"
                  onClick={() => setShowEnrollments(false)}
                >
                  Close
                </button>
              </div>
              <div className="modal-body">
                {selectedSessionEnrollments.session && (
                  <div className="session-info">
                    <h4>{selectedSessionEnrollments.session.session_name}</h4>
                    <p>
                      {formatDate(selectedSessionEnrollments.session.session_date)} • 
                      {formatTime(selectedSessionEnrollments.session.start_time)} - 
                      {formatTime(selectedSessionEnrollments.session.end_time)}
                    </p>
                  </div>
                )}
                
                <div className="enrollments-list">
                  {selectedSessionEnrollments.enrollments && selectedSessionEnrollments.enrollments.length > 0 ? (
                    <div className="enrollment-students-table">
                      <table>
                        <thead>
                          <tr>
                            <th>Student Name</th>
                            <th>Email</th>
                            <th>Enrolled Date</th>
                            <th>Attendance</th>
                            <th>Feedback</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedSessionEnrollments.enrollments.map((enrollment) => (
                            <tr key={enrollment.enrollment_id}>
                              <td>{enrollment.student_name}</td>
                              <td>{enrollment.student_email}</td>
                              <td>{new Date(enrollment.registered_at).toLocaleDateString()}</td>
                              <td>
                                <span className={`attendance-badge ${enrollment.attendance || 'pending'}`}>
                                  {enrollment.attendance || 'Pending'}
                                </span>
                              </td>
                              <td>
                                {enrollment.feedback_submitted ? (
                                  <span className="feedback-submitted">Submitted</span>
                                ) : (
                                  <span className="feedback-pending">Pending</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="no-enrollments">
                      <p>No students enrolled in this session yet.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SessionManagement;

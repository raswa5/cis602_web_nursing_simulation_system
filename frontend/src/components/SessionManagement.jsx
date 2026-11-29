import React, { useState, useEffect, useCallback } from 'react';
import { getSessionDetails, deleteSessionDetail, getSessionDetailEnrollments, getSessionTemplates, createSessionDetail, updateSessionDetail, getRooms, getFaculty, getEquipment, getStandardizedPatients } from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import { Pencil, Trash, People, Ban } from './Icon';
import toast from 'react-hot-toast';
import './SessionManagement.css';
import { formatDate, formatTime } from '../utils/dateTime';
import { ROOM_TYPES, roomTypeLabel } from '../utils/roomTypes';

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
    instructor_id: '',
    max_students: 12,
    status: 'scheduled'
  });
  const [selectedRooms, setSelectedRooms] = useState({});
  const [extraRoomTypes, setExtraRoomTypes] = useState([]);
  const [sessionTemplates, setSessionTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [equipmentList, setEquipmentList] = useState([]);
  const [patientList, setPatientList] = useState([]);
  const [selectedEquipmentIds, setSelectedEquipmentIds] = useState([]);
  const [selectedPatientIds, setSelectedPatientIds] = useState([]);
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

  const loadEquipmentAndPatients = useCallback(async () => {
    try {
      const token = await currentUser.getIdToken();
      const [equipment, patients] = await Promise.all([getEquipment(token), getStandardizedPatients(token)]);
      setEquipmentList(equipment.filter(e => e.is_active));
      setPatientList(patients.filter(p => p.is_active));
    } catch (err) {
      console.error('Error loading equipment and patients:', err);
    }
  }, [currentUser]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (showModal) {
      loadSessionTemplates();
      loadRooms();
      // Only admins pick an instructor; faculty are always their own.
      if (userProfile?.role === 'admin') loadFaculty();
      if (userProfile?.role !== 'student') loadEquipmentAndPatients();
    }
  }, [showModal, loadSessionTemplates, loadRooms, loadFaculty, loadEquipmentAndPatients, userProfile]);

  const matchesStatusFilter = (s) => statusFilter === 'all' || s.status === statusFilter;

  const getAllSessionsCount = () => {
    return sessions.filter(matchesStatusFilter).length;
  };

  const getMySessionsCount = () => {
    return sessions.filter(s => s.user_id === userProfile.user_id && matchesStatusFilter(s)).length;
  };

  const getStudentSessionsCount = () => {
    return sessions.filter(s => s.instructor_role === 'student' && matchesStatusFilter(s)).length;
  };

  const getFacultySessionsCount = () => {
    return sessions.filter(s => s.instructor_role === 'faculty' && matchesStatusFilter(s)).length;
  };

  const getStatusCount = (status) => {
    let filteredSessions = sessions;
    if (userProfile?.role === 'faculty' && ownershipFilter === 'my-sessions') {
      filteredSessions = filteredSessions.filter(s => s.user_id === userProfile.user_id);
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
      filtered = filtered.filter(session => session.user_id === userProfile.user_id);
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
    setFormData({
      session_id: '',
      session_date: '',
      start_time: '',
      end_time: '',
      instructor_id: '',
      max_students: 12,
      status: 'scheduled'
    });
    setSelectedRooms({});
    setExtraRoomTypes([]);
    setSelectedEquipmentIds([]);
    setSelectedPatientIds([]);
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
      instructor_id: session.instructor_role === 'faculty' ? session.user_id : '',
      max_students: session.max_students || 12,
      status: session.status || 'scheduled'
    });

    const roomsByPurpose = {};
    (session.rooms || []).forEach(room => {
      roomsByPurpose[room.room_purpose] = room.room_id;
    });
    setSelectedRooms(roomsByPurpose);
    setExtraRoomTypes(Object.keys(roomsByPurpose));
    setSelectedEquipmentIds((session.equipment || []).map(e => e.equipment_id));
    setSelectedPatientIds((session.standardized_patients || []).map(p => p.sp_id));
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
    setSelectedRooms({});
    setExtraRoomTypes([]);
  };

  const handleRoomChange = (purpose, roomId) => {
    setSelectedRooms(prev => ({
      ...prev,
      [purpose]: roomId
    }));
  };

  const handleExtraRoomToggle = (type, checked) => {
    setExtraRoomTypes(prev => (checked ? [...prev, type] : prev.filter(t => t !== type)));
    if (!checked) {
      setSelectedRooms(({ [type]: _removed, ...rest }) => rest);
    }
  };

  const toggleId = (setIds, id, checked) => {
    setIds(prev => (checked ? [...prev, id] : prev.filter(x => x !== id)));
  };

  const getRoomsByType = (type) => {
    return rooms.filter(room => room.room_type === type);
  };

  // Derived from the form's template id (not selectedTemplate) so it also works when editing.
  const currentTemplate = sessionTemplates.find(t => t.session_id === Number(formData.session_id));
  const templateRoomTypes = (currentTemplate?.required_room_types || '').split(',').filter(Boolean);
  const requiredRoomTypes = templateRoomTypes.length ? templateRoomTypes : ['sim_lab'];
  const mainRoomType = requiredRoomTypes[0];
  const optionalRoomTypes = ROOM_TYPES.filter(t => t.value !== 'other' && !requiredRoomTypes.includes(t.value));
  const chosenExtraTypes = extraRoomTypes.filter(t => !requiredRoomTypes.includes(t));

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

      const missingRequired = requiredRoomTypes.find(type => !selectedRooms[type]);
      if (missingRequired) {
        setFormError(`Please select a ${roomTypeLabel(missingRequired)}`);
        setFormLoading(false);
        return;
      }

      const mainRoom = rooms.find(r => r.room_id === parseInt(selectedRooms[mainRoomType]));
      if (mainRoom && Number(formData.max_students) > mainRoom.capacity) {
        setFormError(`${mainRoom.room_name} holds ${mainRoom.capacity} students. Lower Max Students or choose a larger room.`);
        setFormLoading(false);
        return;
      }

      const missingExtra = chosenExtraTypes.find(type => !selectedRooms[type]);
      if (missingExtra) {
        setFormError(`Please select a ${roomTypeLabel(missingExtra)} or uncheck it`);
        setFormLoading(false);
        return;
      }

      const roomsArray = [...requiredRoomTypes, ...chosenExtraTypes].map(type => ({
        room_id: parseInt(selectedRooms[type]),
        room_purpose: type
      }));

      const submissionData = {
        ...formData,
        session_id: parseInt(formData.session_id),
        instructor_id: formData.instructor_id || undefined,
        rooms: roomsArray
      };
      if (userProfile?.role !== 'student') {
        submissionData.equipment = selectedEquipmentIds;
        submissionData.standardized_patients = selectedPatientIds;
      }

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
                  All Sessions ({getAllSessionsCount()})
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
                              (userProfile?.role === 'faculty' && session.user_id === userProfile.user_id) ||
                              (userProfile?.role === 'student' && session.user_id === userProfile.user_id)) && (
                              <button
                                className="icon-btn"
                                onClick={() => handleViewEnrollments(session)}
                                title="View enrolled students"
                                aria-label={`View students enrolled in ${session.session_name}`}
                                disabled={enrollmentsLoading}
                              >
                                <People />
                              </button>
                            )}
                            {(userProfile?.role === 'admin' ||
                              (userProfile?.role === 'faculty' && session.user_id === userProfile.user_id) ||
                              (userProfile?.role === 'student' && session.user_id === userProfile.user_id)) && (
                              <button
                                className="icon-btn icon-btn-edit"
                                onClick={() => handleEdit(session)}
                                title="Edit session"
                                aria-label={`Edit ${session.session_name}`}
                              >
                                <Pencil />
                              </button>
                            )}
                            {(userProfile?.role === 'faculty' ||
                              userProfile?.role === 'student') &&
                              session.user_id === userProfile.user_id &&
                              (session.status === 'scheduled' || session.status === 'in-progress') && (
                              <button
                                className="icon-btn icon-btn-warning"
                                onClick={() => handleCancel(session.session_detail_id)}
                                title="Cancel session"
                                aria-label={`Cancel ${session.session_name}`}
                              >
                                <Ban />
                              </button>
                            )}
                            {userProfile?.role === 'admin' && (
                              <button
                                className="icon-btn icon-btn-danger"
                                onClick={() => handleDelete(session.session_detail_id)}
                                title="Delete session"
                                aria-label={`Delete ${session.session_name}`}
                              >
                                <Trash />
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

                {[...requiredRoomTypes, ...chosenExtraTypes].map((type, index) => (
                  <div className="form-group" key={type}>
                    <label htmlFor={`room_${type}`}>
                      {roomTypeLabel(type)}{index < requiredRoomTypes.length ? ' *' : ''}
                    </label>
                    <select
                      id={`room_${type}`}
                      value={selectedRooms[type] || ''}
                      onChange={(e) => handleRoomChange(type, e.target.value)}
                      required={index < requiredRoomTypes.length}
                    >
                      <option value="">
                        {getRoomsByType(type).length ? `Select a ${roomTypeLabel(type)}...` : `No ${roomTypeLabel(type)} rooms exist yet`}
                      </option>
                      {getRoomsByType(type).map(room => (
                        <option key={room.room_id} value={room.room_id}>
                          {room.room_name} (Capacity: {room.capacity})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}

                <div className="form-group">
                  <label>Additional rooms</label>
                  <div className="checkbox-list">
                    {optionalRoomTypes.map(({ value, label }) => (
                      <label className="checkbox-option" key={value}>
                        <input
                          type="checkbox"
                          checked={chosenExtraTypes.includes(value)}
                          onChange={(e) => handleExtraRoomToggle(value, e.target.checked)}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {userProfile?.role !== 'student' && (
                  <>
                    <div className="form-group">
                      <label>Equipment</label>
                      <div className="checkbox-list">
                        {equipmentList.length === 0 && <span>No active equipment yet</span>}
                        {equipmentList.map(item => (
                          <label className="checkbox-option" key={item.equipment_id}>
                            <input
                              type="checkbox"
                              checked={selectedEquipmentIds.includes(item.equipment_id)}
                              onChange={(e) => toggleId(setSelectedEquipmentIds, item.equipment_id, e.target.checked)}
                            />
                            <span>{item.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Standardized patients</label>
                      <div className="checkbox-list">
                        {patientList.length === 0 && <span>No active standardized patients yet</span>}
                        {patientList.map(patient => (
                          <label className="checkbox-option" key={patient.sp_id}>
                            <input
                              type="checkbox"
                              checked={selectedPatientIds.includes(patient.sp_id)}
                              onChange={(e) => toggleId(setSelectedPatientIds, patient.sp_id, e.target.checked)}
                            />
                            <span>{patient.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div className="form-row">
                  {userProfile?.role === 'faculty' ? (
                    <div className="form-group">
                      <label htmlFor="instructor_id">Instructor</label>
                      <input
                        type="text"
                        id="instructor_id"
                        name="instructor_id"
                        value={userProfile?.name || ''}
                        readOnly
                        title="You are automatically assigned as the instructor"
                      />
                    </div>
                  ) : (
                    <div className="form-group">
                      <label htmlFor="instructor_id">Instructor/Faculty</label>
                      <select
                        id="instructor_id"
                        name="instructor_id"
                        value={formData.instructor_id}
                        onChange={handleFormChange}
                      >
                        <option value="">Select a faculty member...</option>
                        {faculty.map(facultyMember => (
                          <option key={facultyMember.user_id} value={facultyMember.user_id}>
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
            <div className="modal-content modal-wide">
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
                      {formatDate(selectedSessionEnrollments.session.session_date)} • {formatTime(selectedSessionEnrollments.session.start_time)} - {formatTime(selectedSessionEnrollments.session.end_time)}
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

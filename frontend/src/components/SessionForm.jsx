/**
 * Maverick Nursing Center - Session Form Component
 * Form for creating and editing simulation sessions
 * Faculty workflow: Select template → Sim Lab (required) → Conditional rooms (Debrief → Med → Control)
 */

import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { getSessionTemplates, createSessionDetail, updateSessionDetail, getRooms, getFaculty } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './SessionForm.css';

function SessionForm({ session, onSuccess, onCancel }) {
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { currentUser, userProfile} = useAuth();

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

  // Load data on component mount
  useEffect(() => {
    loadSessionTemplates();
    loadRooms();
    loadFaculty();
  }, [loadSessionTemplates, loadRooms, loadFaculty]);

  // Initialize form data when session or userProfile changes
  useEffect(() => {
    if (session) {
      // Editing existing session
      setFormData({
        session_id: session.session_id || '',
        session_date: session.session_date?.split('T')[0] || '',
        start_time: session.start_time || '',
        end_time: session.end_time || '',
        instructor_name: session.instructor_name || '',
        max_students: session.max_students || 12,
        status: session.status || 'scheduled'
      });

      // Load existing rooms if editing
      if (session.rooms && Array.isArray(session.rooms)) {
        const roomsByPurpose = {};
        session.rooms.forEach(room => {
          roomsByPurpose[room.room_purpose] = room.room_id;
        });
        setSelectedRooms(roomsByPurpose);
        
        // Set room selection flags
        setRoomSelection({
          needDebrief: !!roomsByPurpose.debrief_room,
          needMed: !!roomsByPurpose.med_room,
          needControl: !!roomsByPurpose.control_room
        });
      }
    } else {
      // Creating new session - auto-assign current user as instructor if faculty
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
    }
  }, [session, userProfile]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleTemplateChange = (e) => {
    const templateId = e.target.value;
    const template = sessionTemplates.find(t => t.session_id === parseInt(templateId));
    
    setFormData(prev => ({
      ...prev,
      session_id: templateId,
      max_students: template?.recommended_max_students || 12
    }));
    
    setSelectedTemplate(template);
    
    // Calculate typical end time
    if (formData.start_time && template?.typical_duration) {
      const [hours, minutes] = formData.start_time.split(':').map(Number);
      const durationMinutes = template.typical_duration;
      const endDate = new Date(2000, 0, 1, hours, minutes + durationMinutes);
      const endTimeStr = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
      setFormData(prev => ({ ...prev, end_time: endTimeStr }));
    }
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
    
    // Reset dependent selections when turning off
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const token = await currentUser.getIdToken();

      // Validate required fields
      if (!formData.session_id) {
        setError('Please select a session template');
        setLoading(false);
        return;
      }

      if (!formData.session_date || !formData.start_time || !formData.end_time) {
        setError('Date and time fields are required');
        setLoading(false);
        return;
      }

      // Validate date is not in the past (only for new sessions)
      if (!session) {
        const selectedDate = new Date(formData.session_date + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (selectedDate < today) {
          setError('Session date cannot be in the past');
          setLoading(false);
          return;
        }
      }

      // Validate times
      if (formData.end_time <= formData.start_time) {
        setError('End time must be after start time');
        setLoading(false);
        return;
      }

      // Validate max students
      if (formData.max_students < 1 || formData.max_students > 50) {
        setError('Max students must be between 1 and 50');
        setLoading(false);
        return;
      }

      // Validate rooms
      if (!selectedRooms.sim_lab) {
        setError('Sim Lab room is required');
        setLoading(false);
        return;
      }

      if (roomSelection.needDebrief && !selectedRooms.debrief_room) {
        setError('Please select a Debrief Room or uncheck the option');
        setLoading(false);
        return;
      }

      if (roomSelection.needMed && !selectedRooms.med_room) {
        setError('Please select a Med Room or uncheck the option');
        setLoading(false);
        return;
      }

      if (roomSelection.needControl && !selectedRooms.control_room) {
        setError('Please select a Control Room or uncheck the option');
        setLoading(false);
        return;
      }

      // Build rooms array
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

      // Prepare submission data
      const submissionData = {
        ...formData,
        session_id: parseInt(formData.session_id),
        rooms: roomsArray
      };

      if (session) {
        await updateSessionDetail(session.session_detail_id, submissionData, token);
        toast.success('Session updated successfully!');
      } else {
        await createSessionDetail(submissionData, token);
        toast.success('Session created successfully!');
      }

      onSuccess();
    } catch (err) {
      console.error('Error saving session:', err);
      
      // Handle conflict errors specially
      if (err.status === 409) {
        const errorData = err.data || {};
        setError(errorData.message || errorData.error || 'Scheduling conflict detected');
        toast.error(errorData.message || 'Scheduling conflict detected');
      } else {
        setError(err.message || 'Failed to save session');
        toast.error(err.message || 'Failed to save session');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="form-container">
        <div className="page-header">
          <h1>{session ? '✏️ Edit Session' : '➕ Schedule New Session'}</h1>
          <p>{session ? 'Update session details' : 'Select a session template and schedule it'}</p>
        </div>
        
        <form onSubmit={handleSubmit} className="form-content">
          {error && <div className="error-message">{error}</div>}

          {/* Session Template Selection */}
          <div className="form-group">
            <label htmlFor="session_id">Session Template *</label>
            <select
              id="session_id"
              name="session_id"
              value={formData.session_id}
              onChange={handleTemplateChange}
              required
              disabled={!!session}
            >
              <option value="">Select a session type...</option>
              {sessionTemplates.map(template => (
                <option key={template.session_id} value={template.session_id}>
                  {template.name} ({template.category})
                </option>
              ))}
            </select>
            {selectedTemplate && (
              <small style={{ color: '#666', marginTop: '0.25rem', display: 'block' }}>
                {selectedTemplate.description}
              </small>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="session_date">Date *</label>
              <input
                type="date"
                id="session_date"
                name="session_date"
                value={formData.session_date}
                onChange={handleChange}
                required
                min={new Date().toLocaleDateString('en-CA')}
              />
            </div>

            <div className="form-group">
              <label htmlFor="start_time">Start Time *</label>
              <input
                type="time"
                id="start_time"
                name="start_time"
                value={formData.start_time}
                onChange={handleChange}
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
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {/* Room Selection - Conditional Workflow */}
          <div className="form-group">
            <label htmlFor="sim_lab">Simulation Lab * (Required)</label>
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

          {/* Conditional: Debrief Room */}
          <div className="form-group">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>Does this session need a Debrief Room?</span>
              <input
                type="checkbox"
                checked={roomSelection.needDebrief}
                onChange={(e) => handleRoomSelectionChange('needDebrief', e.target.checked)}
              />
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

          {/* Conditional: Med Room (only if Debrief is selected) */}
          {roomSelection.needDebrief && (
            <div className="form-group">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <span>Does this session need a Medicine Room?</span>
                <input
                  type="checkbox"
                  checked={roomSelection.needMed}
                  onChange={(e) => handleRoomSelectionChange('needMed', e.target.checked)}
                />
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

          {/* Conditional: Control Room (only if Med is selected) */}
          {roomSelection.needMed && (
            <div className="form-group">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <span>Does this session need a Control Room?</span>
                <input
                  type="checkbox"
                  checked={roomSelection.needControl}
                  onChange={(e) => handleRoomSelectionChange('needControl', e.target.checked)}
                />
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

          {/* Instructor Selection */}
          <div className="form-row">

            {userProfile?.role === 'faculty' ? (
              // Faculty see their name as read-only
              <div className="form-group">
                <label htmlFor="instructor_name">Instructor</label>
                <input
                  type="text"
                  id="instructor_name"
                  name="instructor_name"
                  value={formData.instructor_name}
                  readOnly
                  style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
                  title="You are automatically assigned as the instructor"
                />
              </div>
            ) : (
              // Admins can select any faculty
              <div className="form-group">
                <label htmlFor="instructor_name">Instructor/Faculty</label>
                <select
                  id="instructor_name"
                  name="instructor_name"
                  value={formData.instructor_name}
                  onChange={handleChange}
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
                onChange={handleChange}
                min="1"
                max="50"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="status">Status</label>
              <select
                id="status"
                name="status"
                value={formData.status}
                onChange={handleChange}
              >
                <option value="scheduled">Scheduled</option>
                <option value="in-progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Saving...' : session ? 'Update Session' : 'Create Session'}
            </button>
            <button type="button" className="btn-secondary" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SessionForm;
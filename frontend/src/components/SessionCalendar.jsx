/**
 * Maverick Nursing Center - Session Calendar Component
 * Interactive calendar view of all simulation sessions
 */

import React, { useState, useEffect, useCallback } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { getCalendarSessions } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './SessionCalendar.css';

function SessionCalendar() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedSession, setSelectedSession] = useState(null);
  const { currentUser } = useAuth();

  const fetchSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const token = await currentUser.getIdToken();
      const sessions = await getCalendarSessions(token);
      
      // Transform sessions into FullCalendar events
      const calendarEvents = sessions.map(session => {
        return {
          id: session.session_detail_id,
          title: session.name,
          start: `${session.session_date.split('T')[0]}T${session.start_time}`,
          end: `${session.session_date.split('T')[0]}T${session.end_time}`,
          backgroundColor: getColorByStatus(session.status),
          borderColor: getColorByStatus(session.status),
          allDay: false,
          extendedProps: {
            instructor: session.instructor_name,
            status: session.status,
            description: session.description,
            maxStudents: session.max_students
          }
        };
      });

      setEvents(calendarEvents);
    } catch (err) {
      console.error('Error fetching sessions:', err);
      setError(err.message || 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Color code by session status
  const getColorByStatus = (status) => {
    const colors = {
      'scheduled': '#3788d8',
      'in-progress': '#f59e0b',
      'completed': '#10b981',
      'cancelled': '#ef4444'
    };
    return colors[status] || '#6b7280';
  };

  // Handle event click
  const handleEventClick = (info) => {
    const session = {
      id: info.event.id,
      title: info.event.title,
      start: info.event.start,
      end: info.event.end,
      ...info.event.extendedProps
    };
    setSelectedSession(session);
  };

  // Handle date click to navigate to day view
  const handleDateClick = (info) => {
    // Navigate to day view for the clicked date
    const calendarApi = info.view.calendar;
    calendarApi.changeView('timeGridDay', info.date);
  };

  // Close modal
  const closeModal = () => {
    setSelectedSession(null);
  };

  if (loading) {
    return (
      <div className="page-container">
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
          <div className="loading-spinner">Loading calendar...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <div className="page-header">
          <h1>📅 Simulation Lab Schedule</h1>
          <p>View all simulation sessions in calendar format</p>
        </div>
        <div className="error-message">
          Error loading calendar: {error}
          <br />
          <button className="btn-primary" onClick={fetchSessions} style={{ marginTop: '10px' }}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header">
        <h1>📅 Calendar View</h1>
        <p>View all simulation sessions in calendar format</p>
      </div>

      {/* Legend */}
      <div className="calendar-legend">
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#3788d8' }}></span>
          Scheduled
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#f59e0b' }}></span>
          In Progress
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#10b981' }}></span>
          Completed
        </span>
        <span className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: '#ef4444' }}></span>
          Cancelled
        </span>
      </div>

      {/* Calendar */}
      <div className="content-card">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,timeGridDay'
          }}
          events={events}
          eventClick={handleEventClick}
          dateClick={handleDateClick}
          height="auto"
          allDaySlot={false}
          eventTimeFormat={{
            hour: '2-digit',
            minute: '2-digit',
            meridiem: 'short'
          }}
        />
      </div>

      {/* Session Details Modal */}
      {selectedSession && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={closeModal}>×</button>
            
            <h2>{selectedSession.title}</h2>
            
            <div className="modal-details">
              <div className="detail-row">
                <strong>📅 Date:</strong>
                <span>{new Date(selectedSession.start).toLocaleDateString()}</span>
              </div>
              
              <div className="detail-row">
                <strong>⏰ Time:</strong>
                <span>
                  {new Date(selectedSession.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {' - '}
                  {new Date(selectedSession.end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              
              <div className="detail-row">
                <strong>🏫 Rooms:</strong>
                <span>{selectedSession.rooms || 'TBA'}</span>
              </div>
              
              <div className="detail-row">
                <strong>👨‍🏫 Instructor:</strong>
                <span>{selectedSession.instructor || 'TBA'}</span>
              </div>
              
              <div className="detail-row">
                <strong>📊 Status:</strong>
                <span className={`badge badge-status-${selectedSession.status}`}>
                  {selectedSession.status}
                </span>
              </div>
              
              <div className="detail-row">
                <strong>🏷️ Category:</strong>
                <span>{selectedSession.category}</span>
              </div>
              
              <div className="detail-row">
                <strong>👥 Max Students:</strong>
                <span>{selectedSession.maxStudents}</span>
              </div>
              
              {selectedSession.description && (
                <div className="detail-row scenario">
                  <strong>📝 Description:</strong>
                  <p>{selectedSession.description}</p>
                </div>
              )}
            </div>
            
            <div className="modal-actions">
              <button className="btn-secondary" onClick={closeModal}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SessionCalendar;
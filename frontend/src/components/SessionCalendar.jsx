import React, { useState, useEffect, useCallback } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { getCalendarSessions } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { formatDate, formatTime } from '../utils/dateTime';
import './SessionCalendar.css';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';

// The same variables drive event colors and the legend, so they cannot drift apart.
const STATUSES = {
  scheduled: { label: 'Scheduled', color: 'var(--status-scheduled)', bg: 'var(--info-bg)', text: 'var(--info-text)' },
  'in-progress': { label: 'In Progress', color: 'var(--status-in-progress)', bg: 'var(--warning-bg)', text: 'var(--warning-text)' },
  completed: { label: 'Completed', color: 'var(--status-completed)', bg: 'var(--success-bg)', text: 'var(--success-text)' },
  cancelled: { label: 'Cancelled', color: 'var(--status-cancelled)', bg: 'var(--error-bg)', text: 'var(--error-text)' }
};

const FALLBACK_STATUS = { label: '', color: 'var(--text-light)', bg: 'var(--bg-muted)', text: 'var(--text-medium)' };

const renderDayCell = (arg) => {
  if (arg.view.type !== 'dayGridMonth') return arg.dayNumberText;
  const firstCell = arg.date.getTime() === arg.view.activeStart.getTime();
  let label = null;
  if (arg.isToday) label = 'Today';
  else if (firstCell || arg.date.getDate() === 1) label = arg.date.toLocaleDateString('en-US', { month: 'short' });
  return (
    <>
      {label && <span className="calendar-day-label">{label}</span>}
      <span className="calendar-day-number">{arg.date.getDate()}</span>
    </>
  );
};

const renderEvent = (arg) => {
  const status = STATUSES[arg.event.extendedProps.status] || FALLBACK_STATUS;
  return (
    <div className="calendar-event">
      <div className="calendar-event-top">
        <span className="calendar-event-time">{arg.timeText}</span>
        <span className="calendar-event-status" style={{ color: status.text }}>{status.label}</span>
      </div>
      <div className="calendar-event-title">{arg.event.title}</div>
    </div>
  );
};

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
      
      const calendarEvents = sessions.map(session => {
        const status = STATUSES[session.status] || FALLBACK_STATUS;
        return {
          id: session.session_detail_id,
          title: session.name,
          start: `${session.session_date.split('T')[0]}T${session.start_time}`,
          end: `${session.session_date.split('T')[0]}T${session.end_time}`,
          backgroundColor: status.bg,
          borderColor: status.color,
          textColor: 'var(--text-dark)',
          allDay: false,
          extendedProps: {
            instructor: session.instructor_name,
            status: session.status,
            description: session.description,
            category: session.category,
            rooms: session.room_names,
            maxStudents: session.max_students,
            sessionDate: session.session_date,
            startTime: session.start_time,
            endTime: session.end_time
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

  const handleDateClick = (info) => {
    const calendarApi = info.view.calendar;
    calendarApi.changeView('timeGridDay', info.date);
  };

  const closeModal = () => {
    setSelectedSession(null);
  };

  if (loading) {
    return (
      <div className="page-container">
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
          <LoadingSpinner message="Loading calendar..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <LoadError title="Could not load the calendar" onRetry={fetchSessions} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="calendar-top">
        <div className="page-header">
          <h1>Calendar View</h1>
          <p>View all simulation sessions in calendar format</p>
        </div>

        <div className="calendar-legend">
          <p className="calendar-legend-title">Session status</p>
          <div className="calendar-legend-items">
            {Object.entries(STATUSES).map(([status, { label, color }]) => (
              <span className="calendar-legend-item" key={status}>
                <span className="calendar-legend-dot" style={{ backgroundColor: color }}></span>
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="content-card calendar-card">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          headerToolbar={{
            left: 'title prev,next today',
            center: '',
            right: 'dayGridMonth,timeGridWeek,timeGridDay'
          }}
          buttonText={{ today: 'Today', month: 'Month', week: 'Week', day: 'Day' }}
          dayCellContent={renderDayCell}
          eventContent={renderEvent}
          eventDisplay="block"
          dayMaxEvents={3}
          moreLinkContent={(arg) => `+${arg.num} more`}
          events={events}
          eventClick={handleEventClick}
          dateClick={handleDateClick}
          height="auto"
          allDaySlot={false}
          eventTimeFormat={({ date }) => formatTime(`${date.hour}:${String(date.minute).padStart(2, '0')}`)}
        />
      </div>

      {selectedSession && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedSession.title}</h2>
              <button className="modal-close" onClick={closeModal}>Close</button>
            </div>

            <div className="modal-body">
              <div className="detail-row">
                <span className="label">Date</span>
                <span className="value">{formatDate(selectedSession.sessionDate)}</span>
              </div>

              <div className="detail-row">
                <span className="label">Time</span>
                <span className="value">
                  {formatTime(selectedSession.startTime)} - {formatTime(selectedSession.endTime)}
                </span>
              </div>

              <div className="detail-row">
                <span className="label">Rooms</span>
                <span className="value">{selectedSession.rooms || <span className="text-muted">Not assigned</span>}</span>
              </div>

              <div className="detail-row">
                <span className="label">Instructor</span>
                <span className="value">{selectedSession.instructor || <span className="text-muted">Not assigned</span>}</span>
              </div>

              <div className="detail-row">
                <span className="label">Status</span>
                <span>
                  <span className={`status-badge status-${selectedSession.status}`}>
                    {STATUSES[selectedSession.status]?.label || selectedSession.status}
                  </span>
                </span>
              </div>

              {selectedSession.category && (
                <div className="detail-row">
                  <span className="label">Category</span>
                  <span className="value">{selectedSession.category}</span>
                </div>
              )}

              <div className="detail-row">
                <span className="label">Capacity</span>
                <span className="value">{selectedSession.maxStudents} students</span>
              </div>

              {selectedSession.description && (
                <div className="detail-row scenario">
                  <span className="label">Description</span>
                  <p>{selectedSession.description}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SessionCalendar;
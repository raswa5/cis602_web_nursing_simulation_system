/**
 * Maverick Nursing Center - Sessions List Component
 * Simple sessions list with enrollment functionality (test/demo component)
 */

import React, { useEffect, useState } from 'react';
import { getSessions, enrollInSession } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function SessionsList() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const { currentUser, isAuthenticated } = useAuth();

  useEffect(() => {
    (async () => {
      try {
        if (!isAuthenticated) {
          setMsg('You must be logged in to view sessions');
          setLoading(false);
          return;
        }

        const token = await currentUser.getIdToken();
        const data = await getSessions(token);
        setSessions(data || []);
      } catch (err) {
        console.error(err);
        setMsg(err.message || 'Failed to load sessions');
      } finally {
        setLoading(false);
      }
    })();
  }, [isAuthenticated, currentUser]);

  const handleEnroll = async (sessionId) => {
    setMsg('');
    try {
      const token = await currentUser.getIdToken();
      await enrollInSession(sessionId, token);
      setMsg('✅ Enrolled successfully!');
    } catch (err) {
      console.error(err);
      setMsg(err.message || 'Enrollment failed');
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-state">Loading sessions…</div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>📋 Available Sessions</h1>
        <p>Browse and enroll in simulation sessions</p>
      </div>

      {msg && (
        <div className={msg.includes('✅') ? 'success-message' : 'error-message'} 
             style={{ marginBottom: '20px', padding: '12px', borderRadius: '8px' }}>
          {msg}
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="empty-state">
          <p>No sessions found.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {sessions.map(s => (
            <div 
              key={s.session_id} 
              className="content-card"
              style={{ 
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '20px'
              }}
            >
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 10px 0', color: '#1f2937' }}>
                  {s.title}
                </h3>
                <div style={{ fontSize: '14px', color: '#6b7280', marginBottom: '5px' }}>
                  📝 {s.session_date?.split('T')[0] || s.session_date} • 
                  ⏰ {s.start_time}–{s.end_time}
                </div>
                <div style={{ fontSize: '14px', color: '#6b7280' }}>
                  📊 Status: <span className={`badge badge-status-${s.status}`}>
                    {s.status}
                  </span>
                </div>
                {s.room_name && (
                  <div style={{ fontSize: '14px', color: '#6b7280', marginTop: '5px' }}>
                    🏫 Room: {s.room_name}
                  </div>
                )}
              </div>
              <button 
                className="btn-primary"
                onClick={() => handleEnroll(s.session_id)}
              >
                Enroll
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
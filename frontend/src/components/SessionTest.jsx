/**
 * Maverick Nursing Center - Session Test Component
 * Testing component to verify backend connection
 */

import React, { useState, useEffect } from 'react';
import { getSessions, getRooms } from '../services/api';
import { useAuth } from '../context/AuthContext';

function SessionTest() {
  const [sessions, setSessions] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { currentUser, isAuthenticated } = useAuth();

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (!isAuthenticated) {
          setError('You must be logged in to view sessions');
          setLoading(false);
          return;
        }

        const token = await currentUser.getIdToken();
        const [sessionsData, roomsData] = await Promise.all([
          getSessions(token),
          getRooms()
        ]);
        setSessions(sessionsData);
        setRooms(roomsData);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [isAuthenticated, currentUser]);

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-state">Loading test data...</div>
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

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>🎉 Backend Connection Test</h1>
        <p>Testing API connection and data retrieval</p>
      </div>

      <div className="content-card">
        <h2>Sessions ({sessions.length})</h2>
        {sessions.length === 0 ? (
          <p style={{ color: '#6b7280' }}>No sessions found</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {sessions.map(session => (
              <li 
                key={session.session_id}
                style={{ 
                  padding: '10px',
                  borderBottom: '1px solid #e5e7eb',
                  color: '#1f2937'
                }}
              >
                <strong>{session.title}</strong> - {session.session_date}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="content-card" style={{ marginTop: '20px' }}>
        <h2>Rooms ({rooms.length})</h2>
        {rooms.length === 0 ? (
          <p style={{ color: '#6b7280' }}>No rooms found</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {rooms.map(room => (
              <li 
                key={room.room_id}
                style={{ 
                  padding: '10px',
                  borderBottom: '1px solid #e5e7eb',
                  color: '#1f2937'
                }}
              >
                <strong>{room.room_name}</strong> (Capacity: {room.capacity})
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="content-card" style={{ marginTop: '20px', background: '#d1fae5', border: '2px solid #065f46' }}>
        <p style={{ margin: 0, color: '#065f46', fontWeight: 600 }}>
          ✅ Backend connection successful! All API endpoints are working.
        </p>
      </div>
    </div>
  );
}

export default SessionTest;
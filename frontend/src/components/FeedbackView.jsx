/**
 * Maverick Nursing Center - Feedback View Component
 * Display feedback for instructors and admins
 */

import React, { useState, useEffect, useCallback } from 'react';
import { getSessionFeedback, getAllFeedback, markFeedbackViewed } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './FeedbackView.css';

function FeedbackView({ sessionId, showAll = false, onFeedbackViewed }) {
  const { currentUser, userProfile } = useAuth();
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sessionTitle, setSessionTitle] = useState('');

  const loadFeedback = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const token = await currentUser.getIdToken();

      let result;
      if (showAll && userProfile?.role === 'admin') {
        result = await getAllFeedback(token);
        setSessionTitle('All Sessions');
      } else if (sessionId) {
        result = await getSessionFeedback(sessionId, token);
        setSessionTitle(result.session_title || 'Session');
      } else {
        // For instructors, show feedback for their sessions
        // This would need to be implemented as a separate endpoint
        setFeedback([]);
        setSessionTitle('My Sessions');
        return;
      }

      const feedbackList = Array.isArray(result) ? result : result.feedback || [];
      setFeedback(feedbackList);
      
      // If faculty is viewing a specific session, automatically mark all unread feedback as viewed
      if (sessionId && userProfile?.role === 'faculty' && feedbackList.length > 0) {
        const unreadFeedback = feedbackList.filter(f => !f.viewed_at);
        if (unreadFeedback.length > 0) {
          // Mark all unread feedback as viewed
          for (const item of unreadFeedback) {
            try {
              await markFeedbackViewed(item.feedback_id, token);
            } catch (err) {
              console.error('Error marking feedback as viewed:', err);
            }
          }
          
          // Update local state to reflect viewed status
          const updatedFeedback = feedbackList.map(f => 
            unreadFeedback.some(u => u.feedback_id === f.feedback_id)
              ? { ...f, viewed_at: new Date().toISOString() }
              : f
          );
          setFeedback(updatedFeedback);
          
          // Notify parent to refresh session list
          if (onFeedbackViewed) {
            onFeedbackViewed();
          }
        }
      }
    } catch (err) {
      console.error('Error loading feedback:', err);
      setError(err.message || 'Failed to load feedback');
    } finally {
      setLoading(false);
    }
  }, [currentUser, userProfile, sessionId, showAll, onFeedbackViewed]);

  useEffect(() => {
    if (userProfile?.role) {
      loadFeedback();
    }
  }, [userProfile, sessionId, loadFeedback]);

  const renderStars = (rating) => {
    return '⭐'.repeat(rating) + '☆'.repeat(5 - rating);
  };

  const getAverageRating = () => {
    if (feedback.length === 0) return 0;
    const total = feedback.reduce((sum, item) => sum + (item.rating || 0), 0);
    return (total / feedback.length).toFixed(1);
  };

  if (loading) {
    return (
      <div className="feedback-loading">
        <p>Loading feedback...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="feedback-error">
        <p>❌ {error}</p>
      </div>
    );
  }

  return (
    <div className="feedback-container">
      <div className="feedback-header">
        <h3>📊 Feedback for {sessionTitle}</h3>
        {feedback.length > 0 && (
          <div className="feedback-summary">
            <span className="total-responses">
              {feedback.length} response{feedback.length !== 1 ? 's' : ''}
            </span>
            <span className="average-rating">
              Average: {renderStars(Math.round(getAverageRating()))} ({getAverageRating()})
            </span>
          </div>
        )}
      </div>

      {feedback.length === 0 ? (
        <div className="no-feedback">
          <p>📝 No feedback submitted yet</p>
        </div>
      ) : (
        <div className="feedback-list">
          {feedback.map((item) => {
            const isUnread = !item.viewed_at;

            return (
            <div 
              key={item.feedback_id || item.enrollment_id} 
              className={`feedback-item ${isUnread ? 'unread' : ''}`}
            >
              <div className="feedback-header-row">
                {isUnread && <span className="unread-badge">🔵 NEW</span>}
                <div className="student-info">
                  <strong>{item.student_name}</strong>
                  <div className="session-details">
                    <div className="session-info-row">
                      <span className="session-label">Session:</span>
                      <span className="session-value">{item.session_title}</span>
                    </div>
                    {item.session_date && (
                      <div className="session-info-row">
                        <span className="session-label">Date:</span>
                        <span className="session-value">
                          {new Date(item.session_date).toLocaleDateString('en-US', {
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                          })}
                          {item.start_time && ` at ${new Date(`2000-01-01T${item.start_time}`).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}`}
                        </span>
                      </div>
                    )}
                    {item.instructor_name && (
                      <div className="session-info-row">
                        <span className="session-label">Instructor:</span>
                        <span className="session-value">{item.instructor_name}</span>
                      </div>
                    )}
                    {item.scenario && (
                      <div className="session-info-row">
                        <span className="session-label">Description:</span>
                        <span className="session-value">{item.scenario}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="feedback-meta">
                  <div className="rating">
                    {renderStars(item.rating)}
                    <span className="rating-number">({item.rating}/5)</span>
                  </div>
                  <div className="submitted-date">
                    Feedback submitted: {new Date(item.submitted_at).toLocaleDateString()}
                  </div>
                </div>
              </div>

              {item.comments && (
                <div className="feedback-comments">
                  <p>{item.comments}</p>
                </div>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default FeedbackView;

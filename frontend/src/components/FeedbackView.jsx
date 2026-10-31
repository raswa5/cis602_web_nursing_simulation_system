import React, { useState, useEffect, useCallback } from 'react';
import { getSessionFeedback, markFeedbackViewed } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './FeedbackView.css';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';

const formatSubmitted = (value) =>
  new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

function FeedbackView({ sessionId, onFeedbackViewed }) {
  const { currentUser, userProfile } = useAuth();
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFeedback = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const token = await currentUser.getIdToken();
      const result = await getSessionFeedback(sessionId, token);
      const feedbackList = Array.isArray(result) ? result : result.feedback || [];
      setFeedback(feedbackList);
      
      // Faculty viewing a session implicitly marks its unread feedback as viewed.
      if (userProfile?.role === 'faculty' && feedbackList.length > 0) {
        const unreadFeedback = feedbackList.filter(f => !f.viewed_at);
        if (unreadFeedback.length > 0) {
          for (const item of unreadFeedback) {
            try {
              await markFeedbackViewed(item.feedback_id, token);
            } catch (err) {
              console.error('Error marking feedback as viewed:', err);
            }
          }
          
          const updatedFeedback = feedbackList.map(f => 
            unreadFeedback.some(u => u.feedback_id === f.feedback_id)
              ? { ...f, viewed_at: new Date().toISOString() }
              : f
          );
          setFeedback(updatedFeedback);
          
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
  }, [currentUser, userProfile, sessionId, onFeedbackViewed]);

  useEffect(() => {
    if (userProfile?.role) {
      loadFeedback();
    }
  }, [userProfile, sessionId, loadFeedback]);

  const getAverageRating = () => {
    if (feedback.length === 0) return 0;
    const total = feedback.reduce((sum, item) => sum + (item.rating || 0), 0);
    return (total / feedback.length).toFixed(1);
  };

  if (loading) {
    return <LoadingSpinner message="Loading feedback..." />;
  }

  if (error) {
    return <LoadError title="Could not load feedback" onRetry={loadFeedback} />;
  }

  return (
    <div className="content-card">
      <div className="feedback-view-summary">
        <span>{feedback.length} response{feedback.length !== 1 ? 's' : ''}</span>
        {feedback.length > 0 && <strong>Average {getAverageRating()} / 5</strong>}
      </div>

      {feedback.length === 0 ? (
        <div className="empty-state">
          <p>No feedback submitted yet.</p>
        </div>
      ) : (
        <ul className="feedback-view-list">
          {feedback.map((item) => (
            <li key={item.feedback_id || item.enrollment_id} className="feedback-view-item">
              <div className="feedback-view-row">
                <div className="feedback-view-student">
                  <strong>{item.student_name}</strong>
                  {!item.viewed_at && <span className="badge badge-warning">New</span>}
                </div>
                <div className="feedback-view-meta">
                  <span className="feedback-view-rating">{item.rating} / 5</span>
                  <span className="feedback-view-date">{formatSubmitted(item.submitted_at)}</span>
                </div>
              </div>
              {item.comments
                ? <p className="feedback-view-comment">{item.comments}</p>
                : <p className="feedback-view-comment text-muted">No comment</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default FeedbackView;

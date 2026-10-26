/**
 * Maverick Nursing Center - Feedback Form Component
 * Modal form for students to submit feedback on completed sessions
 */

import React, { useState } from 'react';
import { submitFeedback } from '../services/api';
import { useAuth } from '../context/AuthContext';
import './FeedbackForm.css';

function FeedbackForm({ enrollmentId, sessionTitle, sessionDate, sessionTime, instructorName, sessionScenario, onClose, onSuccess }) {
  const { currentUser } = useAuth();
  const [rating, setRating] = useState(0);
  const [comments, setComments] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (rating === 0) {
      setError('Please select a rating');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const token = await currentUser.getIdToken();
      await submitFeedback({
        enrollment_id: enrollmentId,
        rating: rating,
        comments: comments.trim() || null
      }, token);

      onSuccess();
      onClose();
    } catch (err) {
      console.error('Error submitting feedback:', err);
      setError(err.message || 'Failed to submit feedback');
    } finally {
      setLoading(false);
    }
  };

  const handleStarClick = (starValue) => {
    setRating(starValue);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content feedback-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>📝 Submit Feedback</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          <div className="feedback-session-info">
            <h4>{sessionTitle}</h4>
            <div className="session-details-grid">
              {sessionDate && (
                <div className="detail-item">
                  <span className="detail-label">📅 Date:</span>
                  <span className="detail-value">
                    {new Date(sessionDate).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </span>
                </div>
              )}
              {sessionTime && (
                <div className="detail-item">
                  <span className="detail-label">⏰ Time:</span>
                  <span className="detail-value">
                    {new Date(`2000-01-01T${sessionTime}`).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
              )}
              {instructorName && (
                <div className="detail-item">
                  <span className="detail-label">👨‍🏫 Instructor:</span>
                  <span className="detail-value">{instructorName}</span>
                </div>
              )}
              {sessionScenario && (
                <div className="detail-item">
                  <span className="detail-label">📋 Type:</span>
                  <span className="detail-value">{sessionScenario}</span>
                </div>
              )}
            </div>
            <p className="feedback-instruction">Share your experience with this simulation session</p>
          </div>

          <form onSubmit={handleSubmit}>
            {/* Rating Section */}
            <div className="form-group">
              <label>Rating *</label>
              <div className="rating-stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={`star ${star <= rating ? 'active' : ''}`}
                    onClick={() => handleStarClick(star)}
                  >
                    ⭐
                  </button>
                ))}
              </div>
              <small className="rating-label">
                {rating === 0 ? 'Select a rating' :
                 rating === 1 ? 'Poor' :
                 rating === 2 ? 'Fair' :
                 rating === 3 ? 'Good' :
                 rating === 4 ? 'Very Good' : 'Excellent'}
              </small>
            </div>

            {/* Comments Section */}
            <div className="form-group">
              <label htmlFor="comments">Comments (Optional)</label>
              <textarea
                id="comments"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share your thoughts about this session..."
                rows="4"
                maxLength="500"
              />
              <small className="char-count">
                {comments.length}/500 characters
              </small>
            </div>

            {error && (
              <div className="error-message">
                <p>❌ {error}</p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={onClose}
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={loading || rating === 0}
              >
                {loading ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default FeedbackForm;

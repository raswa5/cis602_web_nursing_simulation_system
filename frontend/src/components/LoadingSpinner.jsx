/**
 * Maverick Nursing Center - Loading Spinner Component
 * Reusable loading indicator for async operations
 */

import React from 'react';
import './LoadingSpinner.css';

function LoadingSpinner({ message = 'Loading...', size = 'medium' }) {
  return (
    <div className="loading-container">
      <div className={`spinner ${size}`}></div>
      <p className="loading-message">{message}</p>
    </div>
  );
}

export default LoadingSpinner;

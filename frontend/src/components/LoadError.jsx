import React from 'react';

// Shown when a page's data fails to load; failed actions use toast notifications instead.
function LoadError({ title = 'Could not load this page', onRetry }) {
  return (
    <div className="error-state" role="alert">
      <h3>{title}</h3>
      <p>Something went wrong while contacting the server. Please try again in a moment.</p>
      {onRetry && (
        <button type="button" className="btn-primary" onClick={onRetry}>
          Try Again
        </button>
      )}
    </div>
  );
}

export default LoadError;

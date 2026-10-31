// Route guard with optional role check. Client-side only; the API enforces authorization.

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';

function ProtectedRoute({ children, requireRole }) {
  const { isAuthenticated, userProfile } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!userProfile) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading user profile..." />
      </div>
    );
  }

  if (requireRole && !requireRole.includes(userProfile.role)) {
    return (
      <div className="page-container">
        <div className="error-message" style={{ 
          textAlign: 'center', 
          padding: '60px 20px',
          maxWidth: '600px',
          margin: '0 auto'
        }}>
          <h2 style={{ fontSize: '24px', marginBottom: '10px', color: 'var(--brand-purple)' }}>Access Denied</h2>
          <p style={{ fontSize: '16px', color: 'var(--text-light)' }}>
            This page is restricted to {requireRole.join(', ')} only.
          </p>
        </div>
      </div>
    );
  }

  return children;
}

export default ProtectedRoute;
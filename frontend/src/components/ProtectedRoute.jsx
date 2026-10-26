/**
 * Maverick Nursing Center - Protected Route Component
 * Handles authentication and role-based access control
 */

import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function ProtectedRoute({ children, requireRole }) {
  const { isAuthenticated, userProfile } = useAuth();

  // Not logged in - redirect to login
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Logged in but no profile yet - show loading
  if (!userProfile) {
    return (
      <div className="page-container">
        <div className="loading-state">Loading user profile...</div>
      </div>
    );
  }

  // Check role requirement
  if (requireRole && !requireRole.includes(userProfile.role)) {
    return (
      <div className="page-container">
        <div className="error-message" style={{ 
          textAlign: 'center', 
          padding: '60px 20px',
          maxWidth: '600px',
          margin: '0 auto'
        }}>
          <h2 style={{ fontSize: '24px', marginBottom: '10px' }}>❌ Access Denied</h2>
          <p style={{ fontSize: '16px', color: '#6b7280' }}>
            This page is restricted to {requireRole.join(', ')} only.
          </p>
        </div>
      </div>
    );
  }

  // All checks passed - render children
  return children;
}

export default ProtectedRoute;
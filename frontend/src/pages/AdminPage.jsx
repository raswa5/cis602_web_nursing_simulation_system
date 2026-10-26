/**
 * Maverick Nursing Center - Admin Panel
 * System administration dashboard for managing users, sessions, and rooms
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';

function AdminPage() {
  const navigate = useNavigate();

  // Redirect immediately to dashboard
  React.useEffect(() => {
    navigate('/');
  }, [navigate]);

  return (
    <div className="page-container">
      <div className="loading-state">Redirecting to dashboard...</div>
    </div>
  );
}

export default AdminPage;
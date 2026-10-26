import React from 'react';
import { useNavigate } from 'react-router-dom';

function AdminPage() {
  const navigate = useNavigate();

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
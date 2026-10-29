import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navigation.css';

function Navigation() {
  const { userProfile, logout, isStudent, isFaculty, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const isActive = (path) => {
    return location.pathname === path ? 'active' : '';
  };

  return (
    <nav className="navigation">
      <div className="nav-container">
        <Link to="/dashboard" className="nav-brand">
          <img src="/favicon.ico" alt="Nursing_simulation_system" style={{width: '20px', height: '20px', marginRight: '6px'}} /> Nursing_simulation_system
        </Link>

        <div className="nav-menu">
          <Link to="/calendar" className={`nav-link ${isActive('/calendar')}`}>
            📅 Calendar
          </Link>

          {isStudent && (
            <Link to="/my-sessions" className={`nav-link ${isActive('/my-sessions')}`}>
              🎓 My Sessions
            </Link>
          )}

          {isStudent && (
            <Link to="/browse" className={`nav-link ${isActive('/browse')}`}>
              🔍 Browse Sessions
            </Link>
          )}

          {(isFaculty || isAdmin) && (
            <Link to="/manage-sessions" className={`nav-link ${isActive('/manage-sessions')}`}>
              📝 Sessions
            </Link>
          )}

          {(isFaculty || isAdmin) && (
            <Link to="/manage-students" className={`nav-link ${isActive('/manage-students')}`}>
              🎓 Students
            </Link>
          )}

          {(isFaculty || isAdmin) && (
            <Link to="/session-templates" className={`nav-link ${isActive('/session-templates')}`}>
              📋 Templates
            </Link>
          )}

          {(isFaculty || isAdmin) && (
            <Link to="/feedback" className={`nav-link ${isActive('/feedback')}`}>
              📊 Feedback
            </Link>
          )}

          {isAdmin && (
            <Link to="/manage-users" className={`nav-link ${isActive('/manage-users')}`}>
              👥 Users
            </Link>
          )}

          {isAdmin && (
            <Link to="/manage-rooms" className={`nav-link ${isActive('/manage-rooms')}`}>
              🏫 Rooms
            </Link>
          )}

        </div>

        <div className="nav-user">
          <div className="user-info">
            <span className="user-name">{userProfile?.name}</span>
            <span className="user-role">{userProfile?.role}</span>
          </div>
          <Link to="/change-password" className="nav-link" title="Change password">
            🔒
          </Link>
          <button onClick={handleLogout} className="btn-logout">
            Logout
          </button>
        </div>
      </div>
    </nav>
  );
}

export default Navigation;
import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/mnsu-logo.png';
import './Navigation.css';

// Titles such as "Dr." or "Prof." are skipped so "Dr. Casey Patel" becomes "CP".
const getInitials = (name = '') => {
  const parts = name.trim().split(/\s+/).filter((part) => part && !part.endsWith('.'));
  if (parts.length === 0) return '?';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (parts[0][0] + last).toUpperCase();
};

function Navigation() {
  const { userProfile, logout, isStudent, isFaculty, isAdmin } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout().catch((error) => console.error('Logout error:', error));
  };

  const isActive = (path) => {
    return location.pathname === path ? 'active' : '';
  };

  return (
    <nav className="navigation">
      <div className="nav-container">
        <Link to="/dashboard" className="nav-brand">
          <img src={logo} alt="" className="nav-logo" />
          Nursing Simulation System
        </Link>

        <div className="nav-menu">
          <Link to="/calendar" className={`nav-link ${isActive('/calendar')}`}>
            Calendar
          </Link>

          {isStudent && (
            <Link to="/my-sessions" className={`nav-link ${isActive('/my-sessions')}`}>
              My Sessions
            </Link>
          )}

          {isStudent && (
            <Link to="/browse" className={`nav-link ${isActive('/browse')}`}>
              Browse Sessions
            </Link>
          )}

          {(isFaculty || isAdmin) && (
            <Link to="/manage-sessions" className={`nav-link ${isActive('/manage-sessions')}`}>
              Sessions
            </Link>
          )}

          {(isFaculty || isAdmin) && (
            <Link to="/manage-students" className={`nav-link ${isActive('/manage-students')}`}>
              Students
            </Link>
          )}

          {(isFaculty || isAdmin) && (
            <Link to="/session-templates" className={`nav-link ${isActive('/session-templates')}`}>
              Templates
            </Link>
          )}

          {(isFaculty || isAdmin) && (
            <Link to="/feedback" className={`nav-link ${isActive('/feedback')}`}>
              Feedback
            </Link>
          )}

          {isAdmin && (
            <Link to="/manage-users" className={`nav-link ${isActive('/manage-users')}`}>
              Users
            </Link>
          )}

          {isAdmin && (
            <Link to="/manage-rooms" className={`nav-link ${isActive('/manage-rooms')}`}>
              Rooms
            </Link>
          )}

          {isAdmin && (
            <Link to="/manage-equipment" className={`nav-link ${isActive('/manage-equipment')}`}>
              Equipment
            </Link>
          )}

        </div>

        <div className="nav-user" ref={menuRef}>
          <button
            type="button"
            className="user-avatar"
            onClick={() => setMenuOpen((open) => !open)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label={`Account menu for ${userProfile?.name || 'user'}`}
          >
            {getInitials(userProfile?.name)}
          </button>

          {menuOpen && (
            <div className="user-menu" role="menu">
              <div className="user-menu-header">
                <span className="user-avatar user-avatar-large" aria-hidden="true">
                  {getInitials(userProfile?.name)}
                </span>
                <div className="user-menu-identity">
                  <span className="user-menu-name">{userProfile?.name}</span>
                  <span className="user-menu-email">{userProfile?.email}</span>
                  <span className={`badge badge-${userProfile?.role}`}>{userProfile?.role}</span>
                </div>
              </div>

              <div className="user-menu-section">
                <Link to="/dashboard" className="user-menu-item" role="menuitem">
                  Dashboard
                </Link>
                <Link to="/change-password" className="user-menu-item" role="menuitem">
                  Change password
                </Link>
              </div>

              <div className="user-menu-section">
                <button type="button" className="user-menu-item" role="menuitem" onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navigation;
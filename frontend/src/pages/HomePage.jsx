import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/mnsu-logo.png';
import './HomePage.css';

function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="home-page">
      <header className="home-nav">
        <div className="home-brand">
          <img src={logo} alt="" className="home-logo" />
          Nursing Simulation System
        </div>
      </header>

      <div className="hero-section">
        <div className="hero-content">
          <h1>Conflict-free simulation scheduling</h1>
          <p className="hero-subtitle">
            Schedule nursing simulation rooms, faculty and students in one place, with every booking
            checked for conflicts automatically.
          </p>
          <div className="hero-buttons">
            <button onClick={() => navigate('/login')} className="btn-accent btn-lg">
              Login
            </button>
          </div>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <h3>Automatic conflict checks</h3>
            <p>Room and instructor double-bookings are caught before a session is saved.</p>
          </div>
          <div className="feature-card">
            <h3>Shared calendar</h3>
            <p>Every session, room and instructor on one schedule.</p>
          </div>
          <div className="feature-card">
            <h3>Attendance and feedback</h3>
            <p>Record who attended and collect student ratings after each session.</p>
          </div>
        </div>
      </div>

      <footer className="home-footer">
        <p>Nursing Simulation System</p>
        <p>Minnesota State University, Mankato</p>
      </footer>
    </div>
  );
}

export default HomePage;
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './HomePage.css';

function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const handleGetStarted = () => {
    if (isAuthenticated) {
      navigate('/dashboard');
    } else {
      navigate('/login', { state: { showSignup: true } });
    }
  };

  return (
    <div className="home-page">
      <nav className="home-nav">
        <div className="nav-brand"><img src="/favicon.ico" alt="Nursing_simulation_system" style={{width: '20px', height: '20px', marginRight: '6px'}} /> Nursing_simulation_system</div>
        <div className="nav-links">
          {isAuthenticated ? (
            <button onClick={() => navigate('/dashboard')} className="btn-nav-primary">
              Go to Dashboard
            </button>
          ) : (
            <>
              <button onClick={handleGetStarted} className="btn-nav-secondary">
                Get Started →
              </button>
              <button onClick={() => navigate('/login')} className="btn-nav-primary">
                Login
              </button>
            </>
          )}
        </div>
      </nav>

      <div className="hero-section">
        <div className="hero-content">
          <h1>Welcome to Nursing_simulation_system</h1>
          <p className="hero-subtitle">
            Healthcare Simulation Scheduling Platform for Nursing Students
          </p>
          <p className="hero-description">
            A comprehensive platform for nursing students and faculty to manage simulation sessions,
            track enrollments, and coordinate lab activities.
          </p>
          <div className="hero-buttons">
            {isAuthenticated ? (
              <button onClick={() => navigate('/dashboard')} className="btn-hero-primary">
                Go to Dashboard →
              </button>
            ) : (
              <>
                <button onClick={handleGetStarted} className="btn-hero-primary">
                  Get Started →
                </button>
                <button onClick={() => navigate('/login')} className="btn-hero-secondary">
                  Login
                </button>
              </>
            )}
          </div>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">📝</div>
            <h3>Easy Scheduling</h3>
            <p>View and manage all simulation sessions in an intuitive calendar interface</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🎓</div>
            <h3>Student Enrollment</h3>
            <p>Browse available sessions and enroll with just one click</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">👨‍🏫</div>
            <h3>Faculty Management</h3>
            <p>Create and manage simulation sessions, track attendance, and collect feedback</p>
          </div>
        </div>
      </div>

      <footer className="home-footer">
        <p>Nursing_simulation_system - Healthcare Simulation Scheduling Platform for Nursing Students</p>
        <p>CIS 583 Final Project - Minnesota State University, Mankato</p>
      </footer>
    </div>
  );
}

export default HomePage;
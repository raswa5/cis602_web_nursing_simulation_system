import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PublicHeader from '../components/PublicHeader';
import './HomePage.css';

// Inline SVG icons (Feather-style strokes) so the page needs no icon package.
const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const FEATURES = [
  {
    title: 'Automatic conflict checks',
    text: 'Room and instructor double-bookings are caught before a session is saved.',
    icon: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></>
  },
  {
    title: 'Shared calendar',
    text: 'Every session, room and instructor on one schedule.',
    icon: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>
  },
  {
    title: 'Attendance and feedback',
    text: 'Record who attended and collect student ratings after each session.',
    icon: <><rect x="6" y="4" width="12" height="18" rx="2" /><path d="M9 2h6v4H9zM9 14l2 2 4-4" /></>
  }
];

function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="home-page">
      <PublicHeader />

      <main className="hero-section">
        <div className="hero-content">
          <h1>Conflict-free<br />simulation scheduling</h1>
          <p className="hero-subtitle">
            Schedule nursing simulation rooms, faculty and students in one place, with every booking
            checked for conflicts automatically.
          </p>
          <button onClick={() => navigate('/login')} className="btn-accent btn-lg home-login">
            Login
            <Icon><path d="M5 12h14M13 6l6 6-6 6" /></Icon>
          </button>
          <p className="hero-hint">Access your simulation schedule</p>
        </div>

        <div className="features-grid">
          {FEATURES.map(({ title, text, icon }) => (
            <div className="feature-card" key={title}>
              <span className="feature-icon"><Icon>{icon}</Icon></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </main>

      <footer className="home-footer">
        <div className="home-footer-inner">
          <span className="home-footer-name">Nursing Simulation System</span>
          <span>Minnesota State University, Mankato</span>
        </div>
      </footer>
    </div>
  );
}

export default HomePage;
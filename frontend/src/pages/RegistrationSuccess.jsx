/**
 * Maverick Nursing Center - Registration Success Page
 * Shows confirmation message after successful signup
 * User must wait for admin approval before accessing the portal
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './RegistrationSuccess.css';

function RegistrationSuccess() {
  const navigate = useNavigate();
  const { logout, userProfile } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <div className="registration-success-page">
      <div className="success-container">
        <div className="success-icon">✅</div>
        
        <div className="page-header">
          <h1>Registration Successful!</h1>
          <p>Thank you for signing up for the Maverick Nursing Center</p>
        </div>
        
        <div className="success-content">
          <div className="info-card">
            <h3>📧 Check Your Email!</h3>
            <p>You should receive a welcome email shortly with login instructions and your portal access link.</p>
            <p>The email will be sent to: <strong>{userProfile?.email || 'your registered email'}</strong></p>
          </div>

          <div className="info-card">
            <h3>🚀 Ready to Login?</h3>
            <p>
              Once you receive the welcome email, you can immediately log in to the portal
            </p>
          </div>

          <div className="info-card">
            <h3>💬 Questions?</h3>
            <p>
              If you have any questions or need immediate assistance, 
              please contact our support team at:
            </p>
            <p className="contact-email">
              <strong>support@mavericknursing.edu</strong>
            </p>
          </div>
        </div>

        <div className="action-buttons">
          <button onClick={handleLogout} className="btn-primary-large">
            Return to Home
          </button>
        </div>

        <div className="footer-note">
          <p><strong>Welcome to Maverick Nursing Center!</strong> </p>
          <p>You can now access all the features of our simulation training portal.</p>
        </div>
      </div>
    </div>
  );
}

export default RegistrationSuccess;
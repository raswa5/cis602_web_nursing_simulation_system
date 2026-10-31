import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { changePassword } from '../services/api';
import PublicHeader from '../components/PublicHeader';
import PublicFooter from '../components/PublicFooter';
import './ChangePasswordPage.css';

// Mirrors SuperTokens' default password policy so most errors are caught before the request.
const passwordProblem = (password) => {
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[a-z]/i.test(password) || !/\d/.test(password)) return 'Password must contain a letter and a number';
  return null;
};

function ChangePasswordPage() {
  const { currentUser, userProfile, logout, markPasswordChanged } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [submitting, setSubmitting] = useState(false);
  const forced = Boolean(userProfile?.must_change_password);

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = passwordProblem(form.newPassword);
    if (problem) return toast.error(problem);
    if (form.newPassword !== form.confirmPassword) return toast.error('New passwords do not match');

    setSubmitting(true);
    try {
      const token = await currentUser.getIdToken();
      await changePassword(form.currentPassword, form.newPassword, token);
      markPasswordChanged();
      toast.success('Password changed');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Failed to change password');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout().catch((error) => console.error('Logout error:', error));
  };

  return (
    <div className="public-page">
      <PublicHeader />

      <main className="public-main">
        <form className="public-card change-password-card" onSubmit={handleSubmit}>
          <h1>{forced ? 'Set your password' : 'Change password'}</h1>
          {forced ? (
            <p className="change-password-note">
              You signed in with a temporary password. Choose a new password to continue.
            </p>
          ) : (
            <p className="change-password-intro">Enter your current password, then choose a new one.</p>
          )}

          <div className="form-group">
            <label htmlFor="currentPassword">{forced ? 'Temporary password' : 'Current password'}</label>
            <input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              value={form.currentPassword}
              onChange={update('currentPassword')}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="newPassword">New password</label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              value={form.newPassword}
              onChange={update('newPassword')}
              required
            />
            <small>At least 8 characters, including a letter and a number.</small>
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm new password</label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={update('confirmPassword')}
              required
            />
          </div>

          <div className="change-password-actions">
            <button type="submit" className="btn-accent" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save password'}
            </button>
            {forced ? (
              <button type="button" className="btn-secondary" onClick={handleLogout}>
                Log out
              </button>
            ) : (
              <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </main>

      <PublicFooter />
    </div>
  );
}

export default ChangePasswordPage;

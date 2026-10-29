import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';

import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import BrowseSessionsPage from './pages/BrowseSessionsPage';
import MySessionsPage from './pages/MySessionsPage';
import AdminPage from './pages/AdminPage';
import FeedbackPage from './pages/FeedbackPage';
import RegistrationSuccess from './pages/RegistrationSuccess';
import ChangePasswordPage from './pages/ChangePasswordPage';

import SessionCalendar from './components/SessionCalendar';
import StudentEnrollment from './components/StudentEnrollment';
import SessionManagement from './components/SessionManagement';
import UserManagement from './components/UserManagement';
import RoomManagement from './components/RoomManagement';
import StudentManagement from './components/StudentManagement';
import SessionTemplatesPage from './pages/SessionTemplatesPage';

import './pages/Globalstyles.css';
import './App.css';

// Checks authentication only; a requireRole prop is ignored, so roles must be enforced server-side.
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading, userProfile } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-state">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (userProfile?.must_change_password && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  return children;
}

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <Toaster 
          position="top-right"
          toastOptions={{
            duration: 3000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              duration: 3000,
              iconTheme: {
                primary: '#6f42c1',
                secondary: '#fff',
              },
            },
            error: {
              duration: 4000,
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registration-success" element={<RegistrationSuccess />} />

          <Route
            path="/change-password"
            element={
              <ProtectedRoute>
                <ChangePasswordPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Layout>
                  <DashboardPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/calendar"
            element={
              <ProtectedRoute>
                <Layout>
                  <SessionCalendar />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/browse"
            element={
              <ProtectedRoute>
                <Layout>
                  <BrowseSessionsPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-sessions"
            element={
              <ProtectedRoute>
                <Layout>
                  <MySessionsPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/feedback"
            element={
              <ProtectedRoute>
                <Layout>
                  <FeedbackPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/enrollments"
            element={
              <ProtectedRoute>
                <Layout>
                  <StudentEnrollment />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/manage-sessions"
            element={
              <ProtectedRoute>
                <Layout>
                  <SessionManagement />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/session-templates"
            element={
              <ProtectedRoute>
                <Layout>
                  <SessionTemplatesPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/manage-users"
            element={
              <ProtectedRoute>
                <Layout>
                  <UserManagement />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/manage-students"
            element={
              <ProtectedRoute requireRole={['admin', 'faculty']}>
                <Layout>
                  <StudentManagement />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/manage-rooms"
            element={
              <ProtectedRoute>
                <Layout>
                  <RoomManagement />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <Layout>
                  <AdminPage />
                </Layout>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
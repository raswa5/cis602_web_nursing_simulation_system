/**
 * Maverick Nursing Center - Main App Component
 * Application routing and authentication wrapper
 * 
 * Route Structure:
 * - Public: /, /login, /registration-success
 * - Protected: /dashboard, /calendar, /browse, /my-sessions, /enrollments, /manage-sessions, /admin
 */

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';

// Page Components
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import BrowseSessionsPage from './pages/BrowseSessionsPage';
import MySessionsPage from './pages/MySessionsPage';
import AdminPage from './pages/AdminPage';
import FeedbackPage from './pages/FeedbackPage';
import RegistrationSuccess from './pages/RegistrationSuccess';

// Feature Components
import SessionCalendar from './components/SessionCalendar';
import StudentEnrollment from './components/StudentEnrollment';
import SessionManagement from './components/SessionManagement';
import UserManagement from './components/UserManagement';
import RoomManagement from './components/RoomManagement';
import StudentManagement from './components/StudentManagement';
import SessionTemplatesPage from './pages/SessionTemplatesPage';

import './pages/Globalstyles.css';
import './App.css';

/**
 * Protected Route Component
 * Redirects to login if user is not authenticated
 */
function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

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

  return children;
}

/**
 * Main App Component
 */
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
          {/* ==================== PUBLIC ROUTES ==================== */}
          
          {/* Landing Page */}
          <Route path="/" element={<HomePage />} />
          
          {/* Authentication */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registration-success" element={<RegistrationSuccess />} />

          {/* ==================== PROTECTED ROUTES ==================== */}
          
          {/* Dashboard */}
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

          {/* Calendar View */}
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

          {/* Browse Sessions (Alternative Student View) */}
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

          {/* My Sessions (Student View) */}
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

          {/* Feedback Management (Faculty & Admin View) */}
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

          {/* Student Enrollment (Comprehensive Student View) */}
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

          {/* Session Management (Faculty/Admin) */}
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

          {/* Session Templates (Faculty/Admin) */}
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

          {/* User Management (Admin Only) */}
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

          {/* Student Management (Admin & Faculty) */}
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

          {/* Room Management (Admin Only) */}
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

          {/* Admin Panel (Admin Only) */}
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

          {/* ==================== CATCH ALL ==================== */}
          
          {/* Redirect any unknown routes to home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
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
import FeedbackPage from './pages/FeedbackPage';
import ChangePasswordPage from './pages/ChangePasswordPage';

import SessionCalendar from './components/SessionCalendar';
import SessionManagement from './components/SessionManagement';
import UserManagement from './components/UserManagement';
import RoomManagement from './components/RoomManagement';
import EquipmentManagement from './components/EquipmentManagement';
import StudentManagement from './components/StudentManagement';
import LoadingSpinner from './components/LoadingSpinner';
import SessionTemplatesPage from './pages/SessionTemplatesPage';

const STAFF = ['admin', 'faculty'];
const ADMIN = ['admin'];

// Hides pages a role cannot use; the API enforces the same roles independently.
function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, loading, userProfile } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (userProfile?.must_change_password && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  if (roles && !roles.includes(userProfile?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

const page = (element, roles) => (
  <ProtectedRoute roles={roles}>
    <Layout>{element}</Layout>
  </ProtectedRoute>
);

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
                primary: '#49306e',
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
          <Route path="/change-password" element={<ProtectedRoute><ChangePasswordPage /></ProtectedRoute>} />

          <Route path="/dashboard" element={page(<DashboardPage />)} />
          <Route path="/calendar" element={page(<SessionCalendar />)} />
          <Route path="/browse" element={page(<BrowseSessionsPage />)} />
          <Route path="/my-sessions" element={page(<MySessionsPage />)} />
          <Route path="/manage-sessions" element={page(<SessionManagement />, STAFF)} />
          <Route path="/manage-students" element={page(<StudentManagement />, STAFF)} />
          <Route path="/session-templates" element={page(<SessionTemplatesPage />, STAFF)} />
          <Route path="/feedback" element={page(<FeedbackPage />, STAFF)} />
          <Route path="/manage-users" element={page(<UserManagement />, ADMIN)} />
          <Route path="/manage-rooms" element={page(<RoomManagement />, ADMIN)} />
          <Route path="/manage-equipment" element={page(<EquipmentManagement />, ADMIN)} />

          <Route path="/admin" element={<Navigate to="/dashboard" replace />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
/**
 * Maverick Nursing Center - Student Management Component
 * Admin interface for monitoring student enrollments, attendance, and feedback
 */

import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import './StudentManagement.css';

function StudentManagement() {
  const { currentUser } = useAuth();
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'active', 'inactive'
  const [sortBy, setSortBy] = useState('name'); // 'name', 'enrollments', 'attendance', 'feedback'
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc' or 'desc'
  const [showDetails, setShowDetails] = useState(null);

  const loadStudents = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (!currentUser) {
        throw new Error('User not authenticated');
      }

      const token = await currentUser.getIdToken();
      const response = await fetch('http://localhost:4000/api/users/admin/students/statistics', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.error || errorData.message || `HTTP ${response.status}: ${response.statusText}`;
        throw new Error(errorMessage);
      }

      const data = await response.json();
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('❌ Load students error:', err);
      const errorMessage = err.message || 'Failed to load students';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  // Filter and sort students
  useEffect(() => {
    let filtered = [...students];

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(student => 
        student.name.toLowerCase().includes(query) ||
        student.email.toLowerCase().includes(query) ||
        student.user_id.toLowerCase().includes(query)
      );
    }

    // Apply status filter
    if (statusFilter === 'active') {
      filtered = filtered.filter(student => student.total_enrollments > 0);
    } else if (statusFilter === 'inactive') {
      filtered = filtered.filter(student => student.total_enrollments === 0);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let aVal, bVal;
      switch(sortBy) {
        case 'enrollments':
          aVal = a.total_enrollments;
          bVal = b.total_enrollments;
          break;
        case 'attendance':
          aVal = a.attendance_rate || 0;
          bVal = b.attendance_rate || 0;
          break;
        case 'feedback':
          aVal = a.feedback_count || 0;
          bVal = b.feedback_count || 0;
          break;
        case 'name':
        default:
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
      }

      if (sortOrder === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      } else {
        return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
      }
    });

    setFilteredStudents(filtered);
  }, [students, searchQuery, statusFilter, sortBy, sortOrder]);

  const handleExportCSV = () => {
    const headers = ['Name', 'Student ID', 'Email', 'Enrollments', 'Attendance Rate', 'Feedback Submitted'];
    const rows = filteredStudents.map(s => [
      s.name,
      s.user_id,
      s.email,
      s.total_enrollments,
      `${s.attendance_rate}%`,
      s.feedback_count || 0
    ]);

    let csv = headers.join(',') + '\n';
    csv += rows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `students_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    toast.success('Exported successfully!');
  };

  const handleSortChange = (column) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const getEngagementLevel = (enrollments) => {
    if (enrollments === 0) return { label: 'None', color: 'grey' };
    if (enrollments <= 3) return { label: 'Low', color: 'yellow' };
    if (enrollments <= 6) return { label: 'Medium', color: 'blue' };
    return { label: 'High', color: 'green' };
  };

  const getStats = () => {
    return {
      total: students.length,
      active: students.filter(s => s.total_enrollments > 0).length,
      inactive: students.filter(s => s.total_enrollments === 0).length,
      avgAttendance: students.length > 0 
        ? Math.round(students.reduce((sum, s) => sum + (s.attendance_rate || 0), 0) / students.length)
        : 0,
      avgFeedback: students.length > 0
        ? Math.round(students.reduce((sum, s) => sum + (s.feedback_count || 0), 0) / students.length)
        : 0
    };
  };

  const stats = getStats();
  const activeCount = students.filter(s => s.total_enrollments > 0).length;
  const inactiveCount = students.filter(s => s.total_enrollments === 0).length;

  if (loading) {
    return (
      <div className="student-management">
        <div className="loading-state">Loading students...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="student-management">
        <div className="error-state">
          <h3>Error Loading Students</h3>
          <p>{error}</p>
          <button onClick={loadStudents} className="btn-retry">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="student-management">
      {/* Header Section */}
      <div className="student-header">
        <div className="header-content">
          <h1>🏛️ Student Management</h1>
          <p>Monitor student enrollments, attendance, and feedback</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-content">
            <div className="stat-label">Total Students</div>
            <div className="stat-value">{stats.total}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">✔️</div>
          <div className="stat-content">
            <div className="stat-label">Active Students</div>
            <div className="stat-value">{stats.active}</div>
          </div>
        </div>
      </div>

      {/* Student Filters Section */}
      <div className="filters-card">
        <div className="filters-header">
          <h2>Student Filters</h2>
        </div>
        <div className="filters-content">
          <input
            type="text"
            className="search-input"
            placeholder="Search by name, email, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="filter-buttons">
            <button
              className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              👥 All ({students.length})
            </button>
            <button
              className={`filter-btn ${statusFilter === 'active' ? 'active' : ''}`}
              onClick={() => setStatusFilter('active')}
            >
              ✔ Active ({activeCount})
            </button>
            <button
              className={`filter-btn ${statusFilter === 'inactive' ? 'active' : ''}`}
              onClick={() => setStatusFilter('inactive')}
            >
              ✗ Inactive ({inactiveCount})
            </button>
          </div>
        </div>
      </div>

      {/* Student List - Table View */}
      <div className="table-card">
        <table className="students-table">
            <thead>
              <tr>
                <th onClick={() => handleSortChange('name')} className="sortable">
                  NAME {sortBy === 'name' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th>STUDENT ID</th>
                <th>EMAIL</th>
                <th onClick={() => handleSortChange('enrollments')} className="sortable">
                  ENROLLMENTS {sortBy === 'enrollments' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th onClick={() => handleSortChange('attendance')} className="sortable">
                  ATTENDANCE {sortBy === 'attendance' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th onClick={() => handleSortChange('feedback')} className="sortable">
                  FEEDBACK {sortBy === 'feedback' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th>ENGAGEMENT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map(student => {
                const engagement = getEngagementLevel(student.total_enrollments);
                return (
                  <tr key={student.user_id}>
                    <td>{student.name}</td>
                    <td>{student.user_id}</td>
                    <td>{student.email}</td>
                    <td>
                      <span className="badge badge-blue">
                        {student.total_enrollments}
                      </span>
                    </td>
                    <td>
                      <div className="progress-container">
                        <div className="progress-bar" style={{width: `${student.attendance_rate}%`}}></div>
                        <span className="progress-text">{student.attendance_rate}%</span>
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-green">
                        {student.feedback_count || 0}
                      </span>
                    </td>
                    <td>
                      <span className={`engagement-badge engagement-${engagement.color}`}>
                        {engagement.label}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn-view"
                        onClick={() => setShowDetails(student)}
                        title="View Student Details"
                      >
                        👁️
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredStudents.length === 0 && (
            <div className="empty-state">
              <p>No students found matching your criteria</p>
            </div>
          )}
      </div>

      {showDetails && (
        <div className="modal-overlay" onClick={() => setShowDetails(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowDetails(null)}>✕</button>
            <div className="modal-header">
              <h2>{showDetails.name}</h2>
              <span className="user-id">{showDetails.user_id}</span>
            </div>
            <div className="modal-body">
              <div className="detail-section">
                <h3>Contact Information</h3>
                <div className="detail-row">
                  <span className="label">Email:</span>
                  <span className="value">{showDetails.email}</span>
                </div>
              </div>
              <div className="detail-section">
                <h3>Academic Performance</h3>
                <div className="detail-row">
                  <span className="label">Total Enrollments:</span>
                  <span className="value">{showDetails.total_enrollments}</span>
                </div>
                <div className="detail-row">
                  <span className="label">Attendance Rate:</span>
                  <span className="value">{showDetails.attendance_rate}%</span>
                </div>
                <div className="attendance-progress">
                  <div className="progress-bar" style={{width: `${showDetails.attendance_rate}%`}}></div>
                </div>
                <div className="detail-row">
                  <span className="label">Feedback Submitted:</span>
                  <span className="value">{showDetails.feedback_count || 0}</span>
                </div>
              </div>
              <div className="detail-section">
                <h3>Engagement Level</h3>
                <span className={`engagement-badge engagement-${getEngagementLevel(showDetails.total_enrollments).color} large`}>
                  {getEngagementLevel(showDetails.total_enrollments).label}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StudentManagement;
import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getStudentStatistics } from '../services/api';
import './StudentManagement.css';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import { IdCard } from './Icon';

function StudentManagement() {
  const { currentUser } = useAuth();
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'active', 'inactive'
  const [semesterFilter, setSemesterFilter] = useState('all');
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
      const data = await getStudentStatistics(token);
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Load students error:', err);
      setError(err.message || 'Failed to load students');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  useEffect(() => {
    let filtered = [...students];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(student => 
        student.name.toLowerCase().includes(query) ||
        student.email.toLowerCase().includes(query)
      );
    }

    if (statusFilter === 'active') {
      filtered = filtered.filter(student => student.total_enrollments > 0);
    } else if (statusFilter === 'inactive') {
      filtered = filtered.filter(student => student.total_enrollments === 0);
    }

    if (semesterFilter === 'none') {
      filtered = filtered.filter(student => student.semester == null);
    } else if (semesterFilter !== 'all') {
      filtered = filtered.filter(student => String(student.semester) === semesterFilter);
    }

    filtered.sort((a, b) => {
      let aVal, bVal;
      switch(sortBy) {
        case 'semester':
          aVal = a.semester ?? 99;
          bVal = b.semester ?? 99;
          break;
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
  }, [students, searchQuery, statusFilter, semesterFilter, sortBy, sortOrder]);

  const handleExportCSV = () => {
    const headers = ['Name', 'Email', 'Semester', 'Enrollments', 'Attendance Rate', 'Feedback Submitted'];
    const rows = filteredStudents.map(s => [
      s.name,
      s.email,
      s.semester ?? '',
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
    if (enrollments === 0) return { label: 'None', badge: 'badge-secondary' };
    if (enrollments <= 3) return { label: 'Low', badge: 'badge-warning' };
    if (enrollments <= 6) return { label: 'Medium', badge: 'badge-info' };
    return { label: 'High', badge: 'badge-success' };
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
  const semesterStudents = students.filter(s => {
    if (semesterFilter === 'all') return true;
    if (semesterFilter === 'none') return s.semester == null;
    return String(s.semester) === semesterFilter;
  });
  const activeCount = semesterStudents.filter(s => s.total_enrollments > 0).length;
  const inactiveCount = semesterStudents.filter(s => s.total_enrollments === 0).length;

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading students..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <LoadError title="Could not load students" onRetry={loadStudents} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Student Management</h1>
        <p>Monitor student enrollments, attendance, and feedback</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-content">
            <div className="stat-number">{stats.total}</div>
            <div className="stat-label">Total Students</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-content">
            <div className="stat-number">{stats.active}</div>
            <div className="stat-label">Active Students</div>
          </div>
        </div>
      </div>

      <div className="filters-box">
        <div className="filters-content">
          <input
            type="text"
            className="search-input"
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="filter-row">
            <button
              className={`filter-btn ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
            >
              All ({semesterStudents.length})
            </button>
            <button
              className={`filter-btn ${statusFilter === 'active' ? 'active' : ''}`}
              onClick={() => setStatusFilter('active')}
            >
              Active ({activeCount})
            </button>
            <button
              className={`filter-btn ${statusFilter === 'inactive' ? 'active' : ''}`}
              onClick={() => setStatusFilter('inactive')}
            >
              Inactive ({inactiveCount})
            </button>
            <label className="filter-select students-semester-filter">
              <span>Semester</span>
              <select value={semesterFilter} onChange={(e) => setSemesterFilter(e.target.value)}>
                <option value="all">All semesters</option>
                {[1, 2, 3, 4].map(n => (
                  <option key={n} value={String(n)}>
                    Semester {n} ({students.filter(s => s.semester === n).length})
                  </option>
                ))}
                <option value="none">Not set ({students.filter(s => s.semester == null).length})</option>
              </select>
            </label>
          </div>
        </div>
      </div>

      <div className="content-card">
        <div className="table-container">
        <table className="data-table">
            <thead>
              <tr>
                <th onClick={() => handleSortChange('name')} className="sortable">
                  NAME {sortBy === 'name' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th>EMAIL</th>
                <th onClick={() => handleSortChange('semester')} className="sortable col-number">
                  SEMESTER {sortBy === 'semester' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th onClick={() => handleSortChange('enrollments')} className="sortable col-number">
                  ENROLLMENTS {sortBy === 'enrollments' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th onClick={() => handleSortChange('attendance')} className="sortable">
                  ATTENDANCE {sortBy === 'attendance' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th onClick={() => handleSortChange('feedback')} className="sortable col-number">
                  FEEDBACK {sortBy === 'feedback' && (sortOrder === 'asc' ? '▲' : '▼')}
                </th>
                <th>ENGAGEMENT</th>
                <th className="col-actions">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map(student => {
                const engagement = getEngagementLevel(student.total_enrollments);
                return (
                  <tr key={student.user_id}>
                    <td><strong>{student.name}</strong></td>
                    <td>{student.email}</td>
                    <td className="col-number">{student.semester ?? <span className="text-muted">Not set</span>}</td>
                    <td className="col-number">{student.total_enrollments}</td>
                    <td>
                      <div className="progress-container">
                        <div className="progress-track">
                          <div className="progress-fill" style={{width: `${student.attendance_rate}%`}}></div>
                        </div>
                        <span className="progress-text">{student.attendance_rate}%</span>
                      </div>
                    </td>
                    <td className="col-number">{student.feedback_count || 0}</td>
                    <td>
                      <span className={`badge ${engagement.badge}`}>
                        {engagement.label}
                      </span>
                    </td>
                    <td className="col-actions">
                      <button
                        className="icon-btn"
                        onClick={() => setShowDetails(student)}
                        title="View student details"
                        aria-label={`View details for ${student.name}`}
                      >
                        <IdCard />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>

          {filteredStudents.length === 0 && (
            <div className="empty-state">
              <p>No students found matching your criteria</p>
            </div>
          )}
      </div>

      {showDetails && (
        <div className="modal-overlay" onClick={() => setShowDetails(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{showDetails.name}</h2>
              <button className="modal-close" onClick={() => setShowDetails(null)}>Close</button>
            </div>
            <div className="modal-body">
              <div className="detail-section">
                <h3>Contact Information</h3>
                <div className="detail-row">
                  <span className="label">Email</span>
                  <span className="value">{showDetails.email}</span>
                </div>
                <div className="detail-row">
                  <span className="label">Semester</span>
                  <span className="value">{showDetails.semester ?? <span className="text-muted">Not set</span>}</span>
                </div>
              </div>
              <div className="detail-section">
                <h3>Academic Performance</h3>
                <div className="detail-row">
                  <span className="label">Enrollments</span>
                  <span className="value">{showDetails.total_enrollments}</span>
                </div>
                <div className="detail-row">
                  <span className="label">Attendance</span>
                  <div className="progress-container">
                    <div className="progress-track">
                      <div className="progress-fill" style={{width: `${showDetails.attendance_rate}%`}}></div>
                    </div>
                    <span className="progress-text">{showDetails.attendance_rate}%</span>
                  </div>
                </div>
                <div className="detail-row">
                  <span className="label">Feedback submitted</span>
                  <span className="value">{showDetails.feedback_count || 0}</span>
                </div>
                <div className="detail-row">
                  <span className="label">Engagement</span>
                  <span>
                    <span className={`badge ${getEngagementLevel(showDetails.total_enrollments).badge}`}>
                      {getEngagementLevel(showDetails.total_enrollments).label}
                    </span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StudentManagement;
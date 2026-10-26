/**
 * Maverick Nursing Center - User Management Component
 * Admin interface for managing user accounts
 */

import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import './UserManagement.css';

function UserManagement() {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [roleFilter, setRoleFilter] = useState('all'); // 'all', 'student', 'faculty', 'admin'
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    role: 'student',
    department: 'Nursing'
  });

  // Filter users based on selected role
  const getFilteredUsers = () => {
    if (roleFilter === 'all') return users;
    return users.filter(user => user.role === roleFilter);
  };


  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const token = await currentUser.getIdToken();
      const response = await fetch('http://localhost:4000/api/users/admin/users', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to load users');
      }

      const data = await response.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error loading users:', err);
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleEdit = (user) => {
    setEditingUser(user);
    setUserForm({
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department || 'Nursing'
    });
    setShowModal(true);
  };

  const handleDelete = async (userId, userName) => {
    if (!window.confirm(`Are you sure you want to delete "${userName}"?\n\n⚠️ This action will:\n• Remove the user from the database\n• Remove all their session enrollments\n\n    The user's SuperTokens identity will also be deleted.\n\nThis action cannot be undone.`)) {
      return;
    }

    try {
      const token = await currentUser.getIdToken();

      const response = await fetch(`http://localhost:4000/api/users/admin/users/${userId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        toast.success('User deleted successfully! ');
        loadUsers();
      } else {
        const error = await response.json();
        toast.error('Failed to delete user: ' + (error.message || error.error));
      }
    } catch (error) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();

    if (!userForm.name.trim() || !userForm.email.trim()) {
      toast.error('Please fill in name and email');
      return;
    }

    if (!userForm.email.includes('@')) {
      toast.error('Please enter a valid email address');
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      const isEditing = !!editingUser;

      const url = isEditing
        ? `http://localhost:4000/api/users/admin/users/${editingUser.user_id}`
        : 'http://localhost:4000/api/users/admin/users';

      const method = isEditing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: userForm.name.trim(),
          email: userForm.email.trim().toLowerCase(),
          role: userForm.role,
          department: userForm.department.trim()
        })
      });

      if (response.ok) {
        toast.success(`User ${isEditing ? 'updated' : 'created'} successfully`);
        setShowModal(false);
        setUserForm({
          name: '',
          email: '',
          role: 'student',
          department: 'Nursing'
        });
        loadUsers();
      } else {
        const error = await response.json();
        toast.error(`Failed to ${isEditing ? 'update' : 'create'} user: ${error.message || error.error}`);
      }
    } catch (error) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleFormChange = (field, value) => {
    setUserForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="loading-state">Loading users...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <div className="error-state">
          <h3>Error Loading Users</h3>
          <p>{error}</p>
          <button onClick={loadUsers} className="btn-primary">
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header">
        <h1>👥 User Management</h1>
        <p>Edit and manage existing user accounts</p>
      </div>

      {/* Role Filter Box */}
      <div className="filters-box">
        <div className="filters-wrapper">
          <div className="filters-content">
            <div className="filter-row">
              <button
                className={`filter-btn ${roleFilter === 'all' ? 'active' : ''}`}
                onClick={() => setRoleFilter('all')}
              >
                👥 All ({users.length})
              </button>
              <button
                className={`filter-btn ${roleFilter === 'student' ? 'active' : ''}`}
                onClick={() => setRoleFilter('student')}
              >
                🎓 Students ({users.filter(u => u.role === 'student').length})
              </button>
              <button
                className={`filter-btn ${roleFilter === 'faculty' ? 'active' : ''}`}
                onClick={() => setRoleFilter('faculty')}
              >
                👨‍🏫 Faculty ({users.filter(u => u.role === 'faculty').length})
              </button>
              <button
                className={`filter-btn ${roleFilter === 'admin' ? 'active' : ''}`}
                onClick={() => setRoleFilter('admin')}
              >
                ⚙️ Admins ({users.filter(u => u.role === 'admin').length})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="content-card">
        <div className="table-container">
            <table className="data-table" style={{ tableLayout: 'fixed' }}>
              <thead>
                <tr>
                  <th className="col-name">Name</th>
                  <th className="col-email">Email</th>
                  <th className="col-role">Role</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
                <tbody>
                  {getFilteredUsers().map(user => (
                <tr key={user.user_id}>
                  <td className="col-name"><strong>{user.name}</strong></td>
                  <td className="col-email">{user.email}</td>
                  <td className="col-role">
                    <span className={`badge badge-${user.role}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="col-actions">
                    <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                      <button
                        className="btn-action-edit"
                        onClick={() => handleEdit(user)}
                        title="Edit User"
                      >
                        ✏️
                      </button>
                      <button
                        className="btn-action-delete"
                        onClick={() => handleDelete(user.user_id, user.name)}
                        title="Delete User"
                      >
                        🗑️
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>✏️ Edit User</h3>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="modal-body">
              <div className="form-group">
                <label htmlFor="user_name">Full Name *</label>
                <input
                  type="text"
                  id="user_name"
                  value={userForm.name}
                  onChange={(e) => handleFormChange('name', e.target.value)}
                  placeholder="John Doe"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="user_email">Email Address *</label>
                <input
                  type="email"
                  id="user_email"
                  value={userForm.email}
                  onChange={(e) => handleFormChange('email', e.target.value)}
                  placeholder="john.doe@example.com"
                  required
                  disabled={editingUser} // Can't change email when editing
                />
                {editingUser && (
                  <small style={{color: '#666'}}>Email cannot be changed after account creation</small>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="user_role">Role *</label>
                <select
                  id="user_role"
                  value={userForm.role}
                  onChange={(e) => handleFormChange('role', e.target.value)}
                  required
                >
                  <option value="student">Student</option>
                  <option value="faculty">Faculty</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="user_department">Department</label>
                <input
                  type="text"
                  id="user_department"
                  value={userForm.department}
                  onChange={(e) => handleFormChange('department', e.target.value)}
                  placeholder="Nursing"
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                >
                  💾 Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserManagement;

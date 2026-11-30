import React, { useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getAllUsers, saveUser, deleteUser, bulkCreateUsers, resetUserPassword } from '../services/api';
import './UserManagement.css';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import { Pencil, Trash, Key } from './Icon';

const MAX_BULK_USERS = 500;
const BULK_ROLES = ['student', 'faculty'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SEMESTERS = [1, 2, 3, 4];
const SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8];
const TEMPLATE = {
  students: [
    { name: 'Jane Doe', email: 'jane.doe@cis602.edu', department: 'Nursing', semester: 1, section: 2 },
    { name: 'Sam Lee', email: 'sam.lee@cis602.edu', department: 'Nursing', semester: 3, section: 5 }
  ],
  faculty: [
    { name: 'Dr. John Smith', email: 'john.smith@cis602.edu', department: 'Nursing' }
  ]
};

// Accepts { students: [...], faculty: [...] } (role taken from the section) or a flat array with a role per row.
const rowsFromUpload = (parsed) => {
  if (Array.isArray(parsed)) return parsed;
  if (Array.isArray(parsed?.users)) return parsed.users;
  const section = (list, role) => (Array.isArray(list) ? list.map((row) => ({ ...row, role })) : []);
  return [...section(parsed?.students, 'student'), ...section(parsed?.faculty, 'faculty')];
};

// Same rules as the server; the server remains the source of truth.
const validateRow = (row) => {
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  if (!str(row?.name)) return 'Missing name';
  if (!EMAIL_RE.test(str(row?.email))) return 'Invalid email';
  if (!BULK_ROLES.includes(str(row?.role).toLowerCase())) return 'Role must be student or faculty';
  const semester = row?.semester;
  if (semester !== undefined && semester !== null && semester !== '' && !SEMESTERS.includes(Number(semester))) {
    return 'Semester must be 1, 2, 3 or 4';
  }
  const section = row?.section;
  if (section !== undefined && section !== null && section !== '' && !SECTIONS.includes(Number(section))) {
    return 'Section must be 1 to 8';
  }
  return null;
};

function UserManagement() {
  const { currentUser } = useAuth();
  const fileInputRef = useRef(null);
  const [uploadPreview, setUploadPreview] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [issuedPassword, setIssuedPassword] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [roleFilter, setRoleFilter] = useState('all'); // 'all', 'student', 'faculty', 'admin'
  const [searchQuery, setSearchQuery] = useState('');
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    role: 'student',
    department: 'Nursing',
    semester: ''
  });

  const getFilteredUsers = () => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter(user =>
      (roleFilter === 'all' || user.role === roleFilter) &&
      (!query || user.name.toLowerCase().includes(query) || user.email.toLowerCase().includes(query))
    );
  };


  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const token = await currentUser.getIdToken();
      const data = await getAllUsers(token);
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
      department: user.department || 'Nursing',
      semester: user.semester ?? ''
    });
    setShowModal(true);
  };

  const handleDelete = async (userId, userName) => {
    if (!window.confirm(`Are you sure you want to delete "${userName}"?\n\nThis action will:\n• Remove the user from the database\n• Remove all their session enrollments\n\n    The user's SuperTokens identity will also be deleted.\n\nThis action cannot be undone.`)) {
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      await deleteUser(userId, token);
      toast.success('User deleted');
      loadUsers();
    } catch (error) {
      toast.error('Failed to delete user: ' + error.message);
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

    const isEditing = !!editingUser;
    try {
      const token = await currentUser.getIdToken();
      await saveUser({
        name: userForm.name.trim(),
        email: userForm.email.trim().toLowerCase(),
        role: userForm.role,
        department: userForm.department.trim(),
        semester: userForm.role === 'student' && userForm.semester !== '' ? Number(userForm.semester) : null
      }, token, editingUser?.user_id);

      toast.success(`User ${isEditing ? 'updated' : 'created'}`);
      setShowModal(false);
      loadUsers();
    } catch (error) {
      toast.error(`Failed to ${isEditing ? 'update' : 'create'} user: ${error.message}`);
    }
  };

  const handleFormChange = (field, value) => {
    setUserForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const downloadTemplate = () => {
    const blob = new Blob([JSON.stringify(TEMPLATE, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'users-template.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text());
      const rows = rowsFromUpload(parsed);
      if (rows.length === 0) {
        throw new Error('File must contain "students" and/or "faculty" lists (see Download template)');
      }
      if (rows.length > MAX_BULK_USERS) {
        throw new Error(`At most ${MAX_BULK_USERS} users per upload`);
      }
      setUploadPreview({ fileName: file.name, rows: rows.map((row) => ({ row, error: validateRow(row) })) });
    } catch (err) {
      toast.error(err instanceof SyntaxError ? 'Invalid JSON file' : err.message);
    }
  };

  const handleConfirmUpload = async () => {
    setUploading(true);
    try {
      const token = await currentUser.getIdToken();
      const result = await bulkCreateUsers(uploadPreview.rows.map((r) => r.row), token);
      setUploadPreview(null);
      setUploadResult(result);
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleResetPassword = async (user) => {
    if (!window.confirm(`Issue a new temporary password for ${user.name}? Their current password will stop working.`)) {
      return;
    }
    try {
      const token = await currentUser.getIdToken();
      const result = await resetUserPassword(user.user_id, token);
      if (result.emailSent) {
        toast.success(`Temporary password emailed to ${user.email}`);
      } else {
        setIssuedPassword({ email: user.email, tempPassword: result.tempPassword });
      }
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Failed to reset password');
    }
  };

  const copy = (text) => {
    navigator.clipboard?.writeText(text).then(() => toast.success('Copied'));
  };

  const validCount = uploadPreview ? uploadPreview.rows.filter((r) => !r.error).length : 0;
  const invalidCount = uploadPreview ? uploadPreview.rows.length - validCount : 0;
  const countRole = (role) => uploadPreview
    ? uploadPreview.rows.filter((r) => !r.error && String(r.row?.role).toLowerCase() === role).length
    : 0;
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const unsentPasswords = uploadResult ? uploadResult.created.filter((u) => !u.emailSent) : [];

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading users..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <LoadError title="Could not load users" onRetry={loadUsers} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>User Management</h1>
        <p>Edit and manage existing user accounts</p>
      </div>

      <div className="filters-box">
        <div className="filters-wrapper">
          <div className="filters-content">
            <input
              type="search"
              className="search-input"
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div className="filter-row">
              <button
                className={`filter-btn ${roleFilter === 'all' ? 'active' : ''}`}
                onClick={() => setRoleFilter('all')}
              >
                All ({users.length})
              </button>
              <button
                className={`filter-btn ${roleFilter === 'student' ? 'active' : ''}`}
                onClick={() => setRoleFilter('student')}
              >
                Students ({users.filter(u => u.role === 'student').length})
              </button>
              <button
                className={`filter-btn ${roleFilter === 'faculty' ? 'active' : ''}`}
                onClick={() => setRoleFilter('faculty')}
              >
                Faculty ({users.filter(u => u.role === 'faculty').length})
              </button>
              <button
                className={`filter-btn ${roleFilter === 'admin' ? 'active' : ''}`}
                onClick={() => setRoleFilter('admin')}
              >
                Admins ({users.filter(u => u.role === 'admin').length})
              </button>
            </div>
          </div>
          <div className="row-actions">
            <button type="button" className="btn-secondary" onClick={downloadTemplate}>
              Download template
            </button>
            <button type="button" className="btn-primary" onClick={() => fileInputRef.current?.click()}>
              Upload Users (JSON)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              hidden
            />
          </div>
        </div>
      </div>

      <div className="content-card">
        <div className="table-container">
            <table className="data-table users-table">
              <thead>
                <tr>
                  <th className="col-name">Name</th>
                  <th className="col-email">Email</th>
                  <th className="col-role">Role</th>
                  <th>Semester</th>
                  <th>Section</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
                <tbody>
                  {getFilteredUsers().map(user => (
                <tr key={user.user_id}>
                  <td className="col-name"><strong>{user.name}</strong></td>
                  <td className="col-email">{user.email}</td>
                  <td className="col-role">
                    <div className="row-actions">
                      <span className={`badge badge-${user.role}`}>
                        {user.role}
                      </span>
                      {Boolean(user.must_change_password) && (
                        <span className="badge badge-pending" title="Has not set a password yet">pending</span>
                      )}
                    </div>
                  </td>
                  <td>
                    {user.role === 'student'
                      ? (user.semester ?? <span className="text-muted">Not set</span>)
                      : ''}
                  </td>
                  <td>
                    {user.role === 'student'
                      ? (user.section ?? <span className="text-muted">Not set</span>)
                      : ''}
                  </td>
                  <td className="col-actions">
                    <div className="row-actions">
                      <button
                        className="icon-btn icon-btn-edit"
                        onClick={() => handleEdit(user)}
                        title="Edit user"
                        aria-label={`Edit ${user.name}`}
                      >
                        <Pencil />
                      </button>
                      <button
                        className="icon-btn icon-btn-key"
                        onClick={() => handleResetPassword(user)}
                        title="Send new temporary password"
                        aria-label={`Reset password for ${user.name}`}
                      >
                        <Key />
                      </button>
                      <button
                        className="icon-btn icon-btn-danger"
                        onClick={() => handleDelete(user.user_id, user.name)}
                        title="Delete user"
                        aria-label={`Delete ${user.name}`}
                      >
                        <Trash />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {getFilteredUsers().length === 0 && (
          <div className="empty-state">
            <p>No users match your search.</p>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit User</h3>
              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
              >
                Close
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
                  placeholder="john.doe@cis602.edu"
                  required
                  disabled={editingUser} // email is the login identifier and is immutable
                />
                {editingUser && (
                  <small>Email cannot be changed after account creation</small>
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

              {userForm.role === 'student' && (
                <div className="form-group">
                  <label htmlFor="user_semester">Semester</label>
                  <select
                    id="user_semester"
                    value={userForm.semester}
                    onChange={(e) => handleFormChange('semester', e.target.value)}
                  >
                    <option value="">Not set</option>
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>Semester {s}</option>
                    ))}
                  </select>
                </div>
              )}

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
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {uploadPreview && (
        <div className="modal-overlay">
          <div className="modal-content modal-wide">
            <div className="modal-header">
              <h3>Review upload: {uploadPreview.fileName}</h3>
              <button className="modal-close" onClick={() => setUploadPreview(null)}>Close</button>
            </div>
            <div className="modal-body">
              <p className="upload-summary">
                <strong>
                  Ready to add {plural(countRole('student'), 'student', 'students')} and{' '}
                  {plural(countRole('faculty'), 'faculty member', 'faculty members')}.
                </strong>
                {invalidCount > 0 && (
                  <> {plural(invalidCount, 'row has a problem', 'rows have problems')} and will be skipped; see the Status column.</>
                )}
              </p>
              <p className="upload-summary">
                Everyone gets a temporary password by email and picks their own password the first time they sign in.
              </p>
              <div className="table-container upload-table">
                <table className="data-table">
                  <thead>
                    <tr><th>#</th><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Semester</th><th>Section</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {uploadPreview.rows.map(({ row, error }, i) => (
                      <tr key={i} className={error ? 'row-error' : ''}>
                        <td>{i + 1}</td>
                        <td>{String(row?.name ?? '')}</td>
                        <td>{String(row?.email ?? '')}</td>
                        <td>{String(row?.role ?? '')}</td>
                        <td>{String(row?.department ?? 'Nursing')}</td>
                        <td>{String(row?.semester ?? '')}</td>
                        <td>{String(row?.section ?? '')}</td>
                        <td>{error || 'OK'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setUploadPreview(null)}>Cancel</button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={uploading || validCount === 0}
                  onClick={handleConfirmUpload}
                >
                  {uploading ? 'Adding users...' : `Add ${plural(validCount, 'user', 'users')}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {uploadResult && (
        <div className="modal-overlay">
          <div className="modal-content modal-wide">
            <div className="modal-header">
              <h3>Upload complete</h3>
              <button className="modal-close" onClick={() => setUploadResult(null)}>Close</button>
            </div>
            <div className="modal-body">
              <p className="upload-summary">
                {uploadResult.created.length} created · {uploadResult.skipped.length} skipped · {uploadResult.failed.length} failed
              </p>

              {unsentPasswords.length > 0 && (
                <div className="temp-password-warning">
                  <strong>{unsentPasswords.length} email(s) could not be sent.</strong> Give these temporary passwords
                  to the users securely. They are shown only once.
                  <table className="data-table">
                    <thead><tr><th>Email</th><th>Temporary password</th><th></th></tr></thead>
                    <tbody>
                      {unsentPasswords.map((u) => (
                        <tr key={u.email}>
                          <td>{u.email}</td>
                          <td><code>{u.tempPassword}</code></td>
                          <td><button type="button" className="btn-secondary" onClick={() => copy(u.tempPassword)}>Copy</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {[...uploadResult.skipped, ...uploadResult.failed].length > 0 && (
                <table className="data-table">
                  <thead><tr><th>Row</th><th>Email</th><th>Reason</th></tr></thead>
                  <tbody>
                    {[...uploadResult.skipped, ...uploadResult.failed]
                      .sort((a, b) => a.row - b.row)
                      .map((r) => (
                        <tr key={r.row}><td>{r.row}</td><td>{r.email || '—'}</td><td>{r.reason}</td></tr>
                      ))}
                  </tbody>
                </table>
              )}

              <div className="modal-actions">
                <button type="button" className="btn-primary" onClick={() => setUploadResult(null)}>Done</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {issuedPassword && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Temporary password issued</h3>
              <button className="modal-close" onClick={() => setIssuedPassword(null)}>Close</button>
            </div>
            <div className="modal-body">
              <div className="temp-password-warning">
                The email to <strong>{issuedPassword.email}</strong> could not be sent. Give the user this temporary
                password securely. It is shown only once.
              </div>
              <p><code className="temp-password">{issuedPassword.tempPassword}</code></p>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => copy(issuedPassword.tempPassword)}>Copy</button>
                <button type="button" className="btn-primary" onClick={() => setIssuedPassword(null)}>Done</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserManagement;

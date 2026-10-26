/**
 * Maverick Nursing Center - Session Templates Management Page
 * Manage session templates/scenarios (admin and faculty)
 */

import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getSessionTemplates, createSessionTemplate, updateSessionTemplate, deleteSessionTemplate } from '../services/api';
import './SessionTemplatesPage.css';

function SessionTemplatesPage() {
  const { userProfile, currentUser } = useAuth();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterSchedulable, setFilterSchedulable] = useState('all');
  const [schedulableType, setSchedulableType] = useState('all'); // 'all', 'student', 'faculty'
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'Clinical Simulation',
    color: '#3b82f6',
    typical_duration: 120,
    recommended_max_students: 12,
    student_schedulable: false,
    faculty_schedulable: false,
    required_room_types: 'sim_lab'
  });

  const loadTemplates = async () => {
    try {
      setLoading(true);
      const token = await currentUser.getIdToken();
      const data = await getSessionTemplates(token);
      setTemplates(data);
    } catch (error) {
      console.error('Error loading templates:', error);
      toast.error('Failed to load session templates');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const token = await currentUser.getIdToken();
      
      if (editingTemplate) {
        await updateSessionTemplate(editingTemplate.session_id, formData, token);
        toast.success('Session template updated successfully');
      } else {
        await createSessionTemplate(formData, token);
        toast.success('Session template created successfully');
      }
      
      setShowModal(false);
      resetForm();
      loadTemplates();
    } catch (error) {
      console.error('Error saving template:', error);
      toast.error(error.message || 'Failed to save session template');
    }
  };

  const handleEdit = (template) => {
    setEditingTemplate(template);
    setFormData({
      name: template.name,
      description: template.description || '',
      category: template.category || 'Clinical Simulation',
      color: template.color || '#3b82f6',
      typical_duration: template.typical_duration || 120,
      recommended_max_students: template.recommended_max_students || 12,
      student_schedulable: template.student_schedulable || false,
      faculty_schedulable: template.faculty_schedulable || false,
      required_room_types: template.required_room_types || 'sim_lab'
    });
    setShowModal(true);
  };

  const handleDelete = async (template) => {
    if (!window.confirm(`Are you sure you want to delete "${template.name}"? This will not delete scheduled sessions using this template.`)) {
      return;
    }

    try {
      const token = await currentUser.getIdToken();
      await deleteSessionTemplate(template.session_id, token);
      toast.success('Session template deleted successfully');
      loadTemplates();
    } catch (error) {
      console.error('Error deleting template:', error);
      toast.error('Failed to delete session template');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      category: 'Clinical Simulation',
      color: '#3b82f6',
      typical_duration: 120,
      recommended_max_students: 12,
      student_schedulable: false,
      faculty_schedulable: false,
      required_room_types: 'sim_lab'
    });
    setEditingTemplate(null);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    resetForm();
  };

  // Filter templates
  const filteredTemplates = templates.filter(template => {
    // Filter by category
    if (filterCategory !== 'all' && template.category !== filterCategory) {
      return false;
    }
    // Filter by schedulable type
    if (filterSchedulable === 'schedulable') {
      if (schedulableType === 'student' && !template.student_schedulable) return false;
      if (schedulableType === 'faculty' && !template.faculty_schedulable) return false;
    }
    return true;
  });

  // Get category counts based on primary filter only (not category selection)
  const templatesByPrimaryFilter = templates.filter(template => {
    if (filterSchedulable === 'schedulable') {
      if (schedulableType === 'student' && !template.student_schedulable) return false;
      if (schedulableType === 'faculty' && !template.faculty_schedulable) return false;
    }
    return true;
  });

  // Get unique categories with counts
  const categories = [...new Set(templates.map(t => t.category))];
  const getCategoryCount = (category) => templatesByPrimaryFilter.filter(t => t.category === category).length;
  const studentSchedulableCount = templates.filter(t => t.student_schedulable).length;
  const facultySchedulableCount = templates.filter(t => t.faculty_schedulable).length;

  if (loading) {
    return <div className="page-container"><p>Loading...</p></div>;
  }

  return (
    <div className="page-container">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>📋 Session Templates</h1>
          <p>Manage reusable session types and scenarios</p>
        </div>
      </div>

      {/* Create Template & Filters Box - Merged */}
      {templates.length > 0 && (
        <div className="filters-box">
          <div className="filters-wrapper">
            <div className="filters-content">
              {/* First Filter Row - All & Schedulable */}
              <div className="filter-row">
                <button 
                  className={`filter-btn ${filterSchedulable === 'all' ? 'active' : ''}`}
                  onClick={() => { setFilterCategory('all'); setFilterSchedulable('all'); setSchedulableType('all'); }}
                >
                  📋 All ({templates.length})
                </button>
                <button 
                  className={`filter-btn ${filterSchedulable === 'schedulable' && schedulableType === 'student' ? 'active' : ''}`}
                  onClick={() => { setFilterCategory('all'); setFilterSchedulable('schedulable'); setSchedulableType('student'); }}
                >
                  🎓 Student Schedulable ({studentSchedulableCount})
                </button>
                <button 
                  className={`filter-btn ${filterSchedulable === 'schedulable' && schedulableType === 'faculty' ? 'active' : ''}`}
                  onClick={() => { setFilterCategory('all'); setFilterSchedulable('schedulable'); setSchedulableType('faculty'); }}
                >
                  👨‍🏫 Faculty Schedulable ({facultySchedulableCount})
                </button>
              </div>
            </div>

            <button className="btn-primary" onClick={() => setShowModal(true)}>
              ➕ Create New Template
            </button>
          </div>

          {/* Second Filter Row - Categories - Separate */}
          <div className="filter-row">
            {categories.map(category => (
              <button 
                key={category}
                className={`filter-btn ${filterCategory === category ? 'active' : ''}`}
                onClick={() => setFilterCategory(category)}
              >
                📝 {category} ({getCategoryCount(category)})
              </button>
            ))}
          </div>
        </div>
      )}

      {templates.length === 0 ? (
        <div className="empty-state">
          <p>No session templates yet. Create one to get started!</p>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="empty-state">
          <p>No templates match the selected filter.</p>
        </div>
      ) : (
        <div className="templates-grid">
          {filteredTemplates.map((template) => (
            <div key={template.session_id} className="template-card" style={{ borderLeftColor: template.color }}>
              <div className="template-header">
                <h3>{template.name}</h3>
                <div className="template-badges">
                  {template.student_schedulable && (
                    <span className="badge badge-info">🎓 Student Schedulable</span>
                  )}
                  {template.faculty_schedulable && (
                    <span className="badge badge-success">👨‍🏫 Faculty Schedulable</span>
                  )}
                  <span className="badge" style={{ backgroundColor: template.color }}>
                    {template.category}
                  </span>
                </div>
              </div>
              
              <div className="template-details">
                <p><strong>Description:</strong> {template.description || 'No description'}</p>
                <p><strong>Duration:</strong> {template.typical_duration} minutes</p>
                <p><strong>Max Students:</strong> {template.recommended_max_students}</p>
                <p><strong>Required Rooms:</strong> {template.required_room_types || 'N/A'}</p>
              </div>

              <div className="template-actions">
                <button className="btn-secondary" onClick={() => handleEdit(template)}>
                  ✏️ Edit
                </button>
                {userProfile?.role === 'admin' && (
                  <button className="btn-danger" onClick={() => handleDelete(template)}>
                    🗑️ Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal for Create/Edit */}
      {showModal && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{editingTemplate ? 'Edit Template' : 'Create New Template'}</h2>
              <button className="modal-close" onClick={handleCloseModal}>×</button>
            </div>

            <form onSubmit={handleSubmit} className="template-form">
              <div className="form-group">
                <label htmlFor="name">Template Name *</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  placeholder="e.g., Cardiac Emergency Response"
                />
              </div>

              <div className="form-group">
                <label htmlFor="description">Description</label>
                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows="3"
                  placeholder="Describe the session scenario..."
                />
              </div>

              <div className="form-group">
                <label htmlFor="category">Category</label>
                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                >
                  <option value="Clinical Simulation">Clinical Simulation</option>
                  <option value="VR Training">VR Training</option>
                  <option value="Skills Lab">Skills Lab</option>
                  <option value="Exam">Exam</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="form-group">
                <label>Color</label>
                <div className="color-picker-grid">
                  <label className={`color-option ${formData.color === '#ef4444' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#ef4444" checked={formData.color === '#ef4444'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#ef4444'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#f97316' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#f97316" checked={formData.color === '#f97316'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#f97316'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#f59e0b' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#f59e0b" checked={formData.color === '#f59e0b'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#f59e0b'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#eab308' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#eab308" checked={formData.color === '#eab308'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#eab308'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#84cc16' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#84cc16" checked={formData.color === '#84cc16'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#84cc16'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#22c55e' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#22c55e" checked={formData.color === '#22c55e'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#22c55e'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#10b981' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#10b981" checked={formData.color === '#10b981'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#10b981'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#14b8a6' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#14b8a6" checked={formData.color === '#14b8a6'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#14b8a6'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#06b6d4' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#06b6d4" checked={formData.color === '#06b6d4'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#06b6d4'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#3b82f6' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#3b82f6" checked={formData.color === '#3b82f6'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#3b82f6'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#6366f1' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#6366f1" checked={formData.color === '#6366f1'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#6366f1'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#8b5cf6' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#8b5cf6" checked={formData.color === '#8b5cf6'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#8b5cf6'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#a855f7' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#a855f7" checked={formData.color === '#a855f7'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#a855f7'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#d946ef' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#d946ef" checked={formData.color === '#d946ef'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#d946ef'}}></span>
                  </label>
                  <label className={`color-option ${formData.color === '#ec4899' ? 'selected' : ''}`}>
                    <input type="radio" name="color" value="#ec4899" checked={formData.color === '#ec4899'} onChange={handleInputChange} />
                    <span className="color-swatch" style={{backgroundColor: '#ec4899'}}></span>
                  </label>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="typical_duration">Duration (minutes)</label>
                  <input
                    type="number"
                    id="typical_duration"
                    name="typical_duration"
                    value={formData.typical_duration}
                    onChange={handleInputChange}
                    min="15"
                    step="15"
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="recommended_max_students">Max Students</label>
                  <input
                    type="number"
                    id="recommended_max_students"
                    name="recommended_max_students"
                    value={formData.recommended_max_students}
                    onChange={handleInputChange}
                    min="1"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Required Room Types</label>
                <div className="checkbox-options">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      value="sim_lab"
                      checked={formData.required_room_types.includes('sim_lab')}
                      onChange={(e) => {
                        const value = e.target.value;
                        const current = formData.required_room_types.split(',').filter(r => r);
                        if (e.target.checked) {
                          setFormData(prev => ({ ...prev, required_room_types: [...current, value].join(',') }));
                        } else {
                          setFormData(prev => ({ ...prev, required_room_types: current.filter(r => r !== value).join(',') }));
                        }
                      }}
                    />
                    <span>Sim Lab</span>
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      value="debrief_room"
                      checked={formData.required_room_types.includes('debrief_room')}
                      onChange={(e) => {
                        const value = e.target.value;
                        const current = formData.required_room_types.split(',').filter(r => r);
                        if (e.target.checked) {
                          setFormData(prev => ({ ...prev, required_room_types: [...current, value].join(',') }));
                        } else {
                          setFormData(prev => ({ ...prev, required_room_types: current.filter(r => r !== value).join(',') }));
                        }
                      }}
                    />
                    <span>Debrief Room</span>
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      value="med_room"
                      checked={formData.required_room_types.includes('med_room')}
                      onChange={(e) => {
                        const value = e.target.value;
                        const current = formData.required_room_types.split(',').filter(r => r);
                        if (e.target.checked) {
                          setFormData(prev => ({ ...prev, required_room_types: [...current, value].join(',') }));
                        } else {
                          setFormData(prev => ({ ...prev, required_room_types: current.filter(r => r !== value).join(',') }));
                        }
                      }}
                    />
                    <span>Med Room</span>
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      value="control_room"
                      checked={formData.required_room_types.includes('control_room')}
                      onChange={(e) => {
                        const value = e.target.value;
                        const current = formData.required_room_types.split(',').filter(r => r);
                        if (e.target.checked) {
                          setFormData(prev => ({ ...prev, required_room_types: [...current, value].join(',') }));
                        } else {
                          setFormData(prev => ({ ...prev, required_room_types: current.filter(r => r !== value).join(',') }));
                        }
                      }}
                    />
                    <span>Control Room</span>
                  </label>
                </div>
                <small>Select all room types needed for this session</small>
              </div>

              <div className="form-group checkbox-group">
                <label>
                  <input
                    type="checkbox"
                    name="student_schedulable"
                    checked={formData.student_schedulable}
                    onChange={handleInputChange}
                  />
                  <span>Allow students to schedule this session type</span>
                </label>
                <label>
                  <input
                    type="checkbox"
                    name="faculty_schedulable"
                    checked={formData.faculty_schedulable}
                    onChange={handleInputChange}
                  />
                  <span>Allow faculty to schedule this session type</span>
                </label>
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={handleCloseModal}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingTemplate ? 'Update Template' : 'Create Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default SessionTemplatesPage;

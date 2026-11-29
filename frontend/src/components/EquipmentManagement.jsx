import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import {
  getEquipment, saveEquipment, deleteEquipment,
  getEquipmentMaintenance, addEquipmentMaintenance, deleteEquipmentMaintenance,
  getStandardizedPatients, saveStandardizedPatient, deleteStandardizedPatient
} from '../services/api';
import './RoomManagement.css';
import LoadingSpinner from './LoadingSpinner';
import LoadError from './LoadError';
import { Pencil, Trash } from './Icon';
import { formatDate, formatTime } from '../utils/dateTime';

const EQUIPMENT_TYPES = [
  { value: 'manikin', label: 'Manikin' },
  { value: 'iv_pump', label: 'IV pump' },
  { value: 'other', label: 'Other' }
];
const equipmentTypeLabel = (value) => EQUIPMENT_TYPES.find((t) => t.value === value)?.label || 'Other';

const EMPTY_EQUIPMENT_FORM = { name: '', equipment_type: 'manikin', location: '', notes: '', is_active: true };
const EMPTY_PATIENT_FORM = { name: '', notes: '', is_active: true };
const EMPTY_MAINTENANCE_FORM = { start_at: '', end_at: '', reason: '' };

// MySQL DATETIME 'YYYY-MM-DD HH:MM:SS' to '9:00 AM' on a readable date.
const formatWindow = (value) => `${formatDate(value.slice(0, 10))}, ${formatTime(value.slice(11))}`;

function EquipmentManagement() {
  const { currentUser } = useAuth();
  const [equipment, setEquipment] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [equipmentFilter, setEquipmentFilter] = useState('all');
  const [patientFilter, setPatientFilter] = useState('all');

  const [equipmentModal, setEquipmentModal] = useState(null); // null, or { item } where item may be null for create
  const [equipmentForm, setEquipmentForm] = useState(EMPTY_EQUIPMENT_FORM);
  const [patientModal, setPatientModal] = useState(null);
  const [patientForm, setPatientForm] = useState(EMPTY_PATIENT_FORM);

  const [maintenanceItem, setMaintenanceItem] = useState(null);
  const [maintenanceWindows, setMaintenanceWindows] = useState([]);
  const [maintenanceForm, setMaintenanceForm] = useState(EMPTY_MAINTENANCE_FORM);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const token = await currentUser.getIdToken();
      const [equipmentData, patientData] = await Promise.all([getEquipment(token), getStandardizedPatients(token)]);
      setEquipment(Array.isArray(equipmentData) ? equipmentData : []);
      setPatients(Array.isArray(patientData) ? patientData : []);
    } catch (err) {
      console.error('Error loading equipment:', err);
      setError(err.message || 'Failed to load equipment');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const visibleEquipment = equipment.filter((item) => equipmentFilter === 'all' || item.equipment_type === equipmentFilter);
  const visiblePatients = patients.filter((p) => {
    if (patientFilter === 'active') return p.is_active;
    if (patientFilter === 'inactive') return !p.is_active;
    return true;
  });

  const openEquipmentModal = (item = null) => {
    setEquipmentForm(item
      ? { name: item.name, equipment_type: item.equipment_type, location: item.location || '', notes: item.notes || '', is_active: Boolean(item.is_active) }
      : EMPTY_EQUIPMENT_FORM);
    setEquipmentModal({ item });
  };

  const openPatientModal = (patient = null) => {
    setPatientForm(patient
      ? { name: patient.name, notes: patient.notes || '', is_active: Boolean(patient.is_active) }
      : EMPTY_PATIENT_FORM);
    setPatientModal({ patient });
  };

  const handleEquipmentSubmit = async (e) => {
    e.preventDefault();
    if (!equipmentForm.name.trim()) {
      toast.error('Please enter a name');
      return;
    }
    const editing = equipmentModal.item;
    try {
      const token = await currentUser.getIdToken();
      const payload = {
        name: equipmentForm.name.trim(),
        equipment_type: equipmentForm.equipment_type,
        location: equipmentForm.location.trim() || null,
        notes: equipmentForm.notes.trim() || null
      };
      if (editing) payload.is_active = equipmentForm.is_active;
      await saveEquipment(payload, token, editing?.equipment_id);
      toast.success(`Equipment ${editing ? 'updated' : 'created'}`);
      setEquipmentModal(null);
      loadAll();
    } catch (err) {
      toast.error(`Failed to ${editing ? 'update' : 'create'} equipment: ${err.message}`);
    }
  };

  const handleEquipmentDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return;
    try {
      const token = await currentUser.getIdToken();
      await deleteEquipment(item.equipment_id, token);
      toast.success('Equipment deleted');
      loadAll();
    } catch (err) {
      toast.error(`Failed to delete equipment: ${err.message}`);
    }
  };

  const handlePatientSubmit = async (e) => {
    e.preventDefault();
    if (!patientForm.name.trim()) {
      toast.error('Please enter a name');
      return;
    }
    const editing = patientModal.patient;
    try {
      const token = await currentUser.getIdToken();
      const payload = { name: patientForm.name.trim(), notes: patientForm.notes.trim() || null };
      if (editing) payload.is_active = patientForm.is_active;
      await saveStandardizedPatient(payload, token, editing?.sp_id);
      toast.success(`Standardized patient ${editing ? 'updated' : 'created'}`);
      setPatientModal(null);
      loadAll();
    } catch (err) {
      toast.error(`Failed to ${editing ? 'update' : 'create'} standardized patient: ${err.message}`);
    }
  };

  const handlePatientDelete = async (patient) => {
    if (!window.confirm(`Delete "${patient.name}"? This cannot be undone.`)) return;
    try {
      const token = await currentUser.getIdToken();
      await deleteStandardizedPatient(patient.sp_id, token);
      toast.success('Standardized patient deleted');
      loadAll();
    } catch (err) {
      toast.error(`Failed to delete standardized patient: ${err.message}`);
    }
  };

  const openMaintenance = async (item) => {
    setMaintenanceItem(item);
    setMaintenanceForm(EMPTY_MAINTENANCE_FORM);
    try {
      const token = await currentUser.getIdToken();
      setMaintenanceWindows(await getEquipmentMaintenance(item.equipment_id, token));
    } catch (err) {
      toast.error(`Failed to load maintenance: ${err.message}`);
    }
  };

  const handleAddMaintenance = async (e) => {
    e.preventDefault();
    if (!maintenanceForm.start_at || !maintenanceForm.end_at) {
      toast.error('Please enter a start and end');
      return;
    }
    if (maintenanceForm.end_at <= maintenanceForm.start_at) {
      toast.error('The end must be after the start');
      return;
    }
    try {
      const token = await currentUser.getIdToken();
      await addEquipmentMaintenance(maintenanceItem.equipment_id, maintenanceForm, token);
      toast.success('Maintenance window added');
      setMaintenanceForm(EMPTY_MAINTENANCE_FORM);
      setMaintenanceWindows(await getEquipmentMaintenance(maintenanceItem.equipment_id, token));
    } catch (err) {
      toast.error(`Failed to add maintenance window: ${err.message}`);
    }
  };

  const handleRemoveMaintenance = async (windowItem) => {
    try {
      const token = await currentUser.getIdToken();
      await deleteEquipmentMaintenance(maintenanceItem.equipment_id, windowItem.maintenance_id, token);
      setMaintenanceWindows(await getEquipmentMaintenance(maintenanceItem.equipment_id, token));
    } catch (err) {
      toast.error(`Failed to remove maintenance window: ${err.message}`);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <LoadingSpinner message="Loading equipment..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <LoadError title="Could not load equipment" onRetry={loadAll} />
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Equipment and Standardized Patients</h1>
        <p>Manage bookable equipment and standardized patients for simulation sessions</p>
      </div>

      <div className="filters-box">
        <div className="filters-wrapper">
          <div className="filters-content">
            <div className="filter-row">
              <button className={`filter-btn ${equipmentFilter === 'all' ? 'active' : ''}`} onClick={() => setEquipmentFilter('all')}>
                All ({equipment.length})
              </button>
              {EQUIPMENT_TYPES.filter(({ value }) => equipment.some((e) => e.equipment_type === value)).map(({ value, label }) => (
                <button
                  key={value}
                  className={`filter-btn ${equipmentFilter === value ? 'active' : ''}`}
                  onClick={() => setEquipmentFilter(value)}
                >
                  {label} ({equipment.filter((e) => e.equipment_type === value).length})
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary" onClick={() => openEquipmentModal()}>
            Create Equipment
          </button>
        </div>
      </div>

      <div className="content-card">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Location</th>
                <th>Notes</th>
                <th>Status</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleEquipment.map((item) => (
                <tr key={item.equipment_id}>
                  <td><strong>{item.name}</strong></td>
                  <td>{equipmentTypeLabel(item.equipment_type)}</td>
                  <td>{item.location || <span className="text-muted">Not set</span>}</td>
                  <td>{item.notes || <span className="text-muted">None</span>}</td>
                  <td>{item.is_active ? 'Active' : 'Inactive'}</td>
                  <td className="col-actions">
                    <div className="row-actions">
                      <button className="btn-secondary" onClick={() => openMaintenance(item)} aria-label={`Maintenance for ${item.name}`}>
                        Maintenance
                      </button>
                      <button className="icon-btn icon-btn-edit" onClick={() => openEquipmentModal(item)} title="Edit equipment" aria-label={`Edit ${item.name}`}>
                        <Pencil />
                      </button>
                      <button className="icon-btn icon-btn-danger" onClick={() => handleEquipmentDelete(item)} title="Delete equipment" aria-label={`Delete ${item.name}`}>
                        <Trash />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="page-header">
        <h2>Standardized Patients</h2>
        <p>Patients who are assigned to sessions. They do not sign in.</p>
      </div>

      <div className="filters-box">
        <div className="filters-wrapper">
          <div className="filters-content">
            <div className="filter-row">
              {[
                { value: 'all', label: 'All', count: patients.length },
                { value: 'active', label: 'Active', count: patients.filter((p) => p.is_active).length },
                { value: 'inactive', label: 'Inactive', count: patients.filter((p) => !p.is_active).length }
              ].map(({ value, label, count }) => (
                <button key={value} className={`filter-btn ${patientFilter === value ? 'active' : ''}`} onClick={() => setPatientFilter(value)}>
                  {label} ({count})
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary" onClick={() => openPatientModal()}>
            Create Standardized Patient
          </button>
        </div>
      </div>

      <div className="content-card">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Notes</th>
                <th>Status</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visiblePatients.map((patient) => (
                <tr key={patient.sp_id}>
                  <td><strong>{patient.name}</strong></td>
                  <td>{patient.notes || <span className="text-muted">None</span>}</td>
                  <td>{patient.is_active ? 'Active' : 'Inactive'}</td>
                  <td className="col-actions">
                    <div className="row-actions">
                      <button className="icon-btn icon-btn-edit" onClick={() => openPatientModal(patient)} title="Edit standardized patient" aria-label={`Edit ${patient.name}`}>
                        <Pencil />
                      </button>
                      <button className="icon-btn icon-btn-danger" onClick={() => handlePatientDelete(patient)} title="Delete standardized patient" aria-label={`Delete ${patient.name}`}>
                        <Trash />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {equipmentModal && (
        <div className="modal-overlay" onClick={() => setEquipmentModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{equipmentModal.item ? 'Edit Equipment' : 'Create Equipment'}</h3>
              <button className="modal-close" onClick={() => setEquipmentModal(null)}>Close</button>
            </div>
            <form onSubmit={handleEquipmentSubmit} className="modal-body">
              <div className="form-group">
                <label htmlFor="equipment_name">Name *</label>
                <input
                  type="text"
                  id="equipment_name"
                  value={equipmentForm.name}
                  onChange={(e) => setEquipmentForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g., Manikin 1"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="equipment_type">Type *</label>
                <select
                  id="equipment_type"
                  value={equipmentForm.equipment_type}
                  onChange={(e) => setEquipmentForm((f) => ({ ...f, equipment_type: e.target.value }))}
                >
                  {EQUIPMENT_TYPES.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="equipment_location">Location</label>
                <input
                  type="text"
                  id="equipment_location"
                  value={equipmentForm.location}
                  onChange={(e) => setEquipmentForm((f) => ({ ...f, location: e.target.value }))}
                  placeholder="e.g., Sim Lab A cabinet"
                />
              </div>
              <div className="form-group">
                <label htmlFor="equipment_notes">Notes</label>
                <textarea
                  id="equipment_notes"
                  value={equipmentForm.notes}
                  onChange={(e) => setEquipmentForm((f) => ({ ...f, notes: e.target.value }))}
                  rows="3"
                />
              </div>
              {equipmentModal.item && (
                <label className="checkbox-option">
                  <input
                    type="checkbox"
                    checked={equipmentForm.is_active}
                    onChange={(e) => setEquipmentForm((f) => ({ ...f, is_active: e.target.checked }))}
                  />
                  Active (inactive items cannot be booked)
                </label>
              )}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setEquipmentModal(null)}>Cancel</button>
                <button type="submit" className="btn-primary">{equipmentModal.item ? 'Save Changes' : 'Create Equipment'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {maintenanceItem && (
        <div className="modal-overlay" onClick={() => setMaintenanceItem(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Maintenance: {maintenanceItem.name}</h3>
              <button className="modal-close" onClick={() => setMaintenanceItem(null)}>Close</button>
            </div>
            <div className="modal-body">
              <p>Sessions that overlap a maintenance window cannot book this equipment.</p>
              {maintenanceWindows.length === 0 ? (
                <p className="text-muted">No maintenance windows scheduled.</p>
              ) : (
                <ul>
                  {maintenanceWindows.map((w) => (
                    <li key={w.maintenance_id}>
                      {formatWindow(w.start_at)} to {formatWindow(w.end_at)}{w.reason ? ` (${w.reason})` : ''}{' '}
                      <button className="icon-btn icon-btn-danger" onClick={() => handleRemoveMaintenance(w)} title="Remove window" aria-label="Remove maintenance window">
                        <Trash />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={handleAddMaintenance}>
                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="maintenance_start">Start *</label>
                    <input
                      type="datetime-local"
                      id="maintenance_start"
                      value={maintenanceForm.start_at}
                      onChange={(e) => setMaintenanceForm((f) => ({ ...f, start_at: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="maintenance_end">End *</label>
                    <input
                      type="datetime-local"
                      id="maintenance_end"
                      value={maintenanceForm.end_at}
                      onChange={(e) => setMaintenanceForm((f) => ({ ...f, end_at: e.target.value }))}
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="maintenance_reason">Reason</label>
                  <input
                    type="text"
                    id="maintenance_reason"
                    value={maintenanceForm.reason}
                    onChange={(e) => setMaintenanceForm((f) => ({ ...f, reason: e.target.value }))}
                    maxLength={200}
                    placeholder="e.g., Annual calibration"
                  />
                </div>
                <div className="modal-actions">
                  <button type="submit" className="btn-primary">Add Window</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {patientModal && (
        <div className="modal-overlay" onClick={() => setPatientModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{patientModal.patient ? 'Edit Standardized Patient' : 'Create Standardized Patient'}</h3>
              <button className="modal-close" onClick={() => setPatientModal(null)}>Close</button>
            </div>
            <form onSubmit={handlePatientSubmit} className="modal-body">
              <div className="form-group">
                <label htmlFor="patient_name">Name *</label>
                <input
                  type="text"
                  id="patient_name"
                  value={patientForm.name}
                  onChange={(e) => setPatientForm((f) => ({ ...f, name: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="patient_notes">Notes</label>
                <textarea
                  id="patient_notes"
                  value={patientForm.notes}
                  onChange={(e) => setPatientForm((f) => ({ ...f, notes: e.target.value }))}
                  rows="3"
                />
              </div>
              {patientModal.patient && (
                <label className="checkbox-option">
                  <input
                    type="checkbox"
                    checked={patientForm.is_active}
                    onChange={(e) => setPatientForm((f) => ({ ...f, is_active: e.target.checked }))}
                  />
                  Active (inactive patients cannot be booked)
                </label>
              )}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setPatientModal(null)}>Cancel</button>
                <button type="submit" className="btn-primary">{patientModal.patient ? 'Save Changes' : 'Create Standardized Patient'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default EquipmentManagement;

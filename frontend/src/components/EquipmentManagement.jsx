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
import { Pencil, Trash, Wrench } from './Icon';
import { formatDate, formatTime } from '../utils/dateTime';

const EQUIPMENT_TYPES = [
  { value: 'manikin', label: 'Manikins' },
  { value: 'task_trainer', label: 'Task trainers' },
  { value: 'screen_simulator', label: 'Screen-based simulators' },
  { value: 'patient_monitor_ehr', label: 'Simulated patient monitors and EHR systems' },
  { value: 'medical_emergency', label: 'Medical devices and emergency equipment' },
  { value: 'other', label: 'Other' }
];
const equipmentTypeLabel = (value) => EQUIPMENT_TYPES.find((t) => t.value === value)?.label || 'Other';

const EMPTY_ITEM_FORM = { kind: 'equipment', name: '', equipment_type: 'manikin', location: '', notes: '', is_active: true };
const EMPTY_MAINTENANCE_FORM = { start_at: '', end_at: '', reason: '' };

// MySQL DATETIME 'YYYY-MM-DD HH:MM:SS' to '9:00 AM' on a readable date.
const formatWindow = (value) => `${formatDate(value.slice(0, 10))}, ${formatTime(value.slice(11))}`;

function EquipmentManagement() {
  const { currentUser } = useAuth();
  const [equipment, setEquipment] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all'); // 'all' | 'equipment' | 'patient'

  const [itemModal, setItemModal] = useState(null); // null, or { row } where row is null for Add
  const [itemForm, setItemForm] = useState(EMPTY_ITEM_FORM);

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

  const rows = [
    ...equipment.map((e) => ({
      kind: 'equipment', id: e.equipment_id, name: e.name, typeLabel: equipmentTypeLabel(e.equipment_type),
      location: e.location, notes: e.notes, is_active: Boolean(e.is_active), source: e
    })),
    ...patients.map((p) => ({
      kind: 'patient', id: p.sp_id, name: p.name, typeLabel: 'Standardized patient',
      location: null, notes: p.notes, is_active: Boolean(p.is_active), source: p
    }))
  ].sort((a, b) => a.typeLabel.localeCompare(b.typeLabel) || a.name.localeCompare(b.name));
  const visibleRows = rows.filter((r) => filter === 'all' || r.kind === filter);

  const openItemModal = (row = null) => {
    setItemForm(row
      ? {
        kind: row.kind,
        name: row.name,
        equipment_type: row.kind === 'equipment' ? row.source.equipment_type : 'manikin',
        location: row.location || '',
        notes: row.notes || '',
        is_active: row.is_active
      }
      : { ...EMPTY_ITEM_FORM, kind: filter === 'patient' ? 'patient' : 'equipment' });
    setItemModal({ row });
  };

  const handleItemSubmit = async (e) => {
    e.preventDefault();
    if (!itemForm.name.trim()) {
      toast.error('Please enter a name');
      return;
    }
    const editing = itemModal.row;
    const isEquipment = itemForm.kind === 'equipment';
    const label = isEquipment ? 'Equipment' : 'Standardized patient';
    try {
      const token = await currentUser.getIdToken();
      if (isEquipment) {
        const payload = {
          name: itemForm.name.trim(),
          equipment_type: itemForm.equipment_type,
          location: itemForm.location.trim() || null,
          notes: itemForm.notes.trim() || null
        };
        if (editing) payload.is_active = itemForm.is_active;
        await saveEquipment(payload, token, editing?.id);
      } else {
        const payload = { name: itemForm.name.trim(), notes: itemForm.notes.trim() || null };
        if (editing) payload.is_active = itemForm.is_active;
        await saveStandardizedPatient(payload, token, editing?.id);
      }
      toast.success(`${label} ${editing ? 'updated' : 'added'}`);
      setItemModal(null);
      loadAll();
    } catch (err) {
      toast.error(`Failed to ${editing ? 'update' : 'add'} ${label.toLowerCase()}: ${err.message}`);
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Delete "${row.name}"? This cannot be undone.`)) return;
    const isEquipment = row.kind === 'equipment';
    try {
      const token = await currentUser.getIdToken();
      if (isEquipment) await deleteEquipment(row.id, token);
      else await deleteStandardizedPatient(row.id, token);
      toast.success(`${isEquipment ? 'Equipment' : 'Standardized patient'} deleted`);
      loadAll();
    } catch (err) {
      toast.error(`Failed to delete ${row.name}: ${err.message}`);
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
              {[
                { value: 'all', label: 'All', count: rows.length },
                { value: 'equipment', label: 'Equipment', count: equipment.length },
                { value: 'patient', label: 'Standardized patients', count: patients.length }
              ].map(({ value, label, count }) => (
                <button key={value} className={`filter-btn ${filter === value ? 'active' : ''}`} onClick={() => setFilter(value)}>
                  {label} ({count})
                </button>
              ))}
            </div>
          </div>
          <button className="btn-primary" onClick={() => openItemModal()}>
            Add
          </button>
        </div>
      </div>

      <div className="content-card">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Kind</th>
                <th>Location</th>
                <th>Notes</th>
                <th>Status</th>
                <th className="col-actions">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={`${row.kind}-${row.id}`}>
                  <td><strong>{row.name}</strong></td>
                  <td>{row.typeLabel}</td>
                  <td>
                    {row.kind === 'equipment'
                      ? (row.location || <span className="text-muted">Not set</span>)
                      : <span className="text-muted">Not applicable</span>}
                  </td>
                  <td>{row.notes || <span className="text-muted">None</span>}</td>
                  <td>{row.is_active ? 'Active' : 'Inactive'}</td>
                  <td className="col-actions">
                    <div className="row-actions">
                      {row.kind === 'equipment' && (
                        <button className="icon-btn" onClick={() => openMaintenance(row.source)} title="Maintenance" aria-label={`Maintenance for ${row.name}`}>
                          <Wrench />
                        </button>
                      )}
                      <button className="icon-btn icon-btn-edit" onClick={() => openItemModal(row)} title="Edit" aria-label={`Edit ${row.name}`}>
                        <Pencil />
                      </button>
                      <button className="icon-btn icon-btn-danger" onClick={() => handleDelete(row)} title="Delete" aria-label={`Delete ${row.name}`}>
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

      {itemModal && (
        <div className="modal-overlay" onClick={() => setItemModal(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{itemModal.row ? 'Edit Item' : 'Add Equipment or Standardized Patient'}</h3>
              <button className="modal-close" onClick={() => setItemModal(null)}>Close</button>
            </div>
            <form onSubmit={handleItemSubmit} className="modal-body">
              <div className="form-group">
                <label htmlFor="item_kind">What to add *</label>
                <select
                  id="item_kind"
                  value={itemForm.kind}
                  disabled={Boolean(itemModal.row)}
                  onChange={(e) => setItemForm((f) => ({ ...f, kind: e.target.value }))}
                >
                  <option value="equipment">Equipment (manikin, IV pump, other)</option>
                  <option value="patient">Standardized patient</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="item_name">Name *</label>
                <input
                  type="text"
                  id="item_name"
                  value={itemForm.name}
                  onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder={itemForm.kind === 'equipment' ? 'e.g., SimMan 3G' : 'e.g., Maria Lopez'}
                  required
                />
              </div>
              {itemForm.kind === 'equipment' && (
                <>
                  <div className="form-group">
                    <label htmlFor="item_type">Type *</label>
                    <select
                      id="item_type"
                      value={itemForm.equipment_type}
                      onChange={(e) => setItemForm((f) => ({ ...f, equipment_type: e.target.value }))}
                    >
                      {EQUIPMENT_TYPES.map(({ value, label }) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="item_location">Location</label>
                    <input
                      type="text"
                      id="item_location"
                      value={itemForm.location}
                      onChange={(e) => setItemForm((f) => ({ ...f, location: e.target.value }))}
                      placeholder="e.g., Sim Lab A cabinet"
                    />
                  </div>
                </>
              )}
              <div className="form-group">
                <label htmlFor="item_notes">Notes</label>
                <textarea
                  id="item_notes"
                  value={itemForm.notes}
                  onChange={(e) => setItemForm((f) => ({ ...f, notes: e.target.value }))}
                  rows="3"
                />
              </div>
              {itemModal.row && (
                <label className="checkbox-option">
                  <input
                    type="checkbox"
                    checked={itemForm.is_active}
                    onChange={(e) => setItemForm((f) => ({ ...f, is_active: e.target.checked }))}
                  />
                  Active (inactive items cannot be booked)
                </label>
              )}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setItemModal(null)}>Cancel</button>
                <button type="submit" className="btn-primary">{itemModal.row ? 'Save Changes' : 'Add'}</button>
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
    </div>
  );
}

export default EquipmentManagement;

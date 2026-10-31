// Must match the rooms.room_type ENUM in database/create.sql and ROOM_TYPES in backend/routes/rooms.js.
export const ROOM_TYPES = [
  { value: 'sim_lab', label: 'Sim Lab' },
  { value: 'debrief_room', label: 'Debrief Room' },
  { value: 'med_room', label: 'Medication Room' },
  { value: 'control_room', label: 'Control Room' },
  { value: 'vr_lab', label: 'VR Lab' },
  { value: 'skills_lab', label: 'Skills Lab' },
  { value: 'rec_room', label: 'Recording Room' },
  { value: 'other', label: 'Other' }
];

export const roomTypeLabel = (value) => ROOM_TYPES.find((t) => t.value === value)?.label || value;

// Template requirements are stored as a comma-separated list, e.g. "sim_lab,debrief_room".
export const roomTypeLabels = (csv) =>
  (csv || '').split(',').filter(Boolean).map(roomTypeLabel).join(', ');

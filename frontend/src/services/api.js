export const API_BASE_URL = `${process.env.REACT_APP_API_URL || 'http://localhost:4000'}/api`;

// Throws on non-2xx responses, with the status and body attached.
async function apiCall(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const hasBody = options.body !== undefined && options.body !== null;

  let response;
  try {
    response = await fetch(url, {
      method: options.method || (hasBody ? 'POST' : 'GET'),
      headers: {
        Accept: 'application/json',
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {})
      },
      body: options.body,
      credentials: 'include'
    });
  } catch (networkErr) {
    console.error('Network error calling', url, networkErr);
    throw new Error('Network error: backend unreachable or CORS blocked.');
  }

  const isJSON = (response.headers.get('content-type') || '').includes('application/json');
  const data = isJSON ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const err = new Error((data && (data.message || data.error)) || `HTTP ${response.status} ${response.statusText}`);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

const auth = (token) => (token ? { Authorization: `Bearer ${token}` } : {});
const get = (endpoint, token) => apiCall(endpoint, { headers: auth(token) });
const send = (method, endpoint, body, token) =>
  apiCall(endpoint, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: auth(token) });
const withQuery = (endpoint, filters = {}) => {
  const params = new URLSearchParams(filters).toString();
  return params ? `${endpoint}?${params}` : endpoint;
};

export const getUserProfile = (token) => get('/users/profile', token);
export const getAllUsers = (token) => get('/users/admin/users', token);
export const getStudentOptions = (token) => get('/users/students', token);
export const getFaculty = (token) => get('/users/admin/faculty', token);
export const getStudentStatistics = (token) => get('/users/admin/students/statistics', token);
export const saveUser = (user, token, userId) =>
  userId ? send('PUT', `/users/admin/users/${encodeURIComponent(userId)}`, user, token) : send('POST', '/users/admin/users', user, token);
export const deleteUser = (userId, token) => send('DELETE', `/users/admin/users/${encodeURIComponent(userId)}`, undefined, token);
export const bulkCreateUsers = (users, token) => send('POST', '/users/admin/users/bulk', { users }, token);
export const resetUserPassword = (userId, token) =>
  send('POST', `/users/admin/users/${encodeURIComponent(userId)}/reset-password`, undefined, token);
export const changePassword = (currentPassword, newPassword, token) =>
  send('POST', '/users/change-password', { currentPassword, newPassword }, token);

export const getRooms = (token) => get('/rooms', token);
export const saveRoom = (room, token, roomId) => (roomId ? send('PUT', `/rooms/${roomId}`, room, token) : send('POST', '/rooms', room, token));
export const deleteRoom = (roomId, token) => send('DELETE', `/rooms/${roomId}`, undefined, token);

export const getEquipment = (token) => get('/equipment', token);
export const saveEquipment = (item, token, equipmentId) =>
  equipmentId ? send('PUT', `/equipment/${equipmentId}`, item, token) : send('POST', '/equipment', item, token);
export const deleteEquipment = (equipmentId, token) => send('DELETE', `/equipment/${equipmentId}`, undefined, token);
export const getEquipmentMaintenance = (equipmentId, token) => get(`/equipment/${equipmentId}/maintenance`, token);
export const addEquipmentMaintenance = (equipmentId, window, token) => send('POST', `/equipment/${equipmentId}/maintenance`, window, token);
export const deleteEquipmentMaintenance = (equipmentId, maintenanceId, token) =>
  send('DELETE', `/equipment/${equipmentId}/maintenance/${maintenanceId}`, undefined, token);

export const getStandardizedPatients = (token) => get('/standardized-patients', token);
export const saveStandardizedPatient = (patient, token, spId) =>
  spId ? send('PUT', `/standardized-patients/${spId}`, patient, token) : send('POST', '/standardized-patients', patient, token);
export const deleteStandardizedPatient = (spId, token) => send('DELETE', `/standardized-patients/${spId}`, undefined, token);

export const getSessionTemplates = (token) => get('/session-templates', token);
export const createSessionTemplate = (template, token) => send('POST', '/session-templates', template, token);
export const updateSessionTemplate = (id, template, token) => send('PUT', `/session-templates/${id}`, template, token);
export const deleteSessionTemplate = (id, token) => send('DELETE', `/session-templates/${id}`, undefined, token);

export const getSessionDetails = (token, filters) => get(withQuery('/session-details', filters), token);
export const createSessionDetail = (session, token) => send('POST', '/session-details', session, token);
export const updateSessionDetail = (id, session, token) => send('PUT', `/session-details/${id}`, session, token);
export const deleteSessionDetail = (id, token) => send('DELETE', `/session-details/${id}`, undefined, token);
export const getSessionDetailEnrollments = (id, token) => get(`/session-details/${id}/enrollments`, token);
export const getCalendarSessions = (token, filters) => get(withQuery('/sessions/calendar', filters), token);
export const getMyTeachingSessions = (token) => get('/sessions/my-teaching-sessions', token);
export const getAllTeachingSessions = (token) => get('/sessions/all-teaching-sessions', token);

export const getMySessions = (token) => get('/enrollments/my-enrollments', token);
export const getAvailableSessions = (token) => get('/enrollments/available', token);
export const enrollInSession = (sessionDetailId, token) => send('POST', '/enrollments', { session_detail_id: sessionDetailId }, token);
export const unenrollFromSession = (sessionDetailId, token) => send('DELETE', `/enrollments/${sessionDetailId}`, undefined, token);
export const updateAttendance = (attendanceRecords, token) => send('PUT', '/enrollments/attendance', { attendanceRecords }, token);
// payload: { session_detail_id, attendees: [{ user_id, attendance }] }
export const enrollUsersInSessionBulk = (payload, token) => send('POST', '/enrollments/bulk', payload, token);

export const submitFeedback = (feedback, token) => send('POST', '/feedback', feedback, token);
export const getSessionFeedback = (sessionId, token) => get(`/feedback/session/${sessionId}`, token);
export const markFeedbackViewed = (feedbackId, token) => send('PUT', `/feedback/${feedbackId}/mark-viewed`, undefined, token);

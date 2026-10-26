// API service for backend communication

const API_BASE_URL = `${process.env.REACT_APP_API_URL || 'http://localhost:4000'}/api`;

// Centralized API caller
async function apiCall(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  // Determine if this request carries a body
  const hasBody = options.body !== undefined && options.body !== null;

  // Build headers safely
  const defaultHeaders = {
    'Accept': 'application/json',
    ...(hasBody ? { 'Content-Type': 'application/json' } : {})
  };

  const mergedHeaders = {
    ...defaultHeaders,
    ...(options.headers || {})
  };

  // Prepare final fetch options
  const fetchOptions = {
    method: options.method || (hasBody ? 'POST' : 'GET'),
    headers: mergedHeaders,
    body: options.body,
    credentials: 'include',
  };

  let response;
  try {
    response = await fetch(url, fetchOptions);
  } catch (networkErr) {
    console.error('❌ Network error calling', url, networkErr);
    throw new Error('Network error: backend unreachable or CORS blocked.');
  }

  // Try to parse JSON response if Content-Type indicates JSON
  const contentType = response.headers.get('content-type') || '';
  const isJSON = contentType.includes('application/json');

  let data = null;
  if (isJSON) {
    try {
      data = await response.json();
    } catch {
      // Server sent empty body or invalid JSON
      data = null;
    }
  }

  if (!response.ok) {
    // Prefer server-provided error message if available
    const message =
      (data && (data.error || data.message)) ||
      `HTTP ${response.status} ${response.statusText}`;

    const err = new Error(message);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

// Session Templates

export const getSessionTemplates = (token) => 
  apiCall('/session-templates', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Get a specific session template by ID
 * @param {string|number} id - Session template ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Session template object
 */
export const getSessionTemplateById = (id, token) => 
  apiCall(`/session-templates/${id}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Create a new session template (admin/faculty only)
 * @param {Object} templateData - Session template details
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Created session template
 */
export const createSessionTemplate = (templateData, token) => {
  return apiCall('/session-templates', {
    method: 'POST',
    body: JSON.stringify(templateData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Update session template (admin/faculty only)
 * @param {string|number} id - Session template ID
 * @param {Object} templateData - Updated template details
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Updated session template
 */
export const updateSessionTemplate = (id, templateData, token) => {
  return apiCall(`/session-templates/${id}`, {
    method: 'PUT',
    body: JSON.stringify(templateData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Delete session template (admin only)
 * @param {string|number} id - Session template ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Deletion confirmation
 */
export const deleteSessionTemplate = (id, token) =>
  apiCall(`/session-templates/${id}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

// Session Details

export const getSessionDetails = (token, filters = {}) => {
  const params = new URLSearchParams(filters).toString();
  const endpoint = `/session-details${params ? `?${params}` : ''}`;
  return apiCall(endpoint, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Get a specific session detail by ID
 * @param {string|number} id - Session detail ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Session detail object with rooms
 */
export const getSessionDetailById = (id, token) => 
  apiCall(`/session-details/${id}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Create a new session detail (scheduled instance)
 * @param {Object} sessionData - Session detail data including rooms array
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Created session detail
 */
export const createSessionDetail = (sessionData, token) => {
  return apiCall('/session-details', {
    method: 'POST',
    body: JSON.stringify(sessionData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Update session detail
 * @param {string|number} id - Session detail ID
 * @param {Object} sessionData - Updated session detail data
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Updated session detail
 */
export const updateSessionDetail = (id, sessionData, token) => {
  return apiCall(`/session-details/${id}`, {
    method: 'PUT',
    body: JSON.stringify(sessionData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Delete session detail
 * @param {string|number} id - Session detail ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Deletion confirmation
 */
export const deleteSessionDetail = (id, token) =>
  apiCall(`/session-details/${id}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Get enrollments for a session detail
 * @param {string|number} sessionDetailId - Session detail ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Array>} Array of enrolled students
 */
export const getSessionDetailEnrollments = (sessionDetailId, token) =>
  apiCall(`/session-details/${sessionDetailId}/enrollments`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Mark session as complete (for students)
 * @param {string|number} sessionDetailId - Session detail ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Success message
 */
export const completeSession = (sessionDetailId, token) =>
  apiCall(`/session-details/${sessionDetailId}/complete`, {
    method: 'PATCH',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

// Legacy Sessions

export const getSessions = (token) => 
  apiCall('/sessions', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Get calendar view sessions with optional date range
 * @param {string} token - SuperTokens access token
 * @param {Object} filters - Optional date_from and date_to filters
 * @returns {Promise<Array>} Array of sessions for calendar
 */
export const getCalendarSessions = (token, filters = {}) => {
  const params = new URLSearchParams(filters).toString();
  const endpoint = `/sessions/calendar${params ? `?${params}` : ''}`;
  return apiCall(endpoint, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Get a specific session by ID
 * @param {string|number} id - Session ID
 * @returns {Promise<Object>} Session object
 */
export const getSessionById = (id) => apiCall(`/sessions/${id}`);

/**
 * Create a new session
 * @param {Object} sessionData - Session details
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Created session
 */
export const createSession = (sessionData, token) => {
  return apiCall('/sessions', {
    method: 'POST',
    body: JSON.stringify(sessionData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Update an existing session
 * @param {string|number} id - Session ID
 * @param {Object} sessionData - Updated session details
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Updated session
 */
export const updateSession = (id, sessionData, token) => {
  return apiCall(`/sessions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(sessionData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Get sessions where current user is the instructor (faculty only)
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Array>} Array of teaching sessions
 */
export const getMyTeachingSessions = (token) =>
  apiCall('/sessions/my-teaching-sessions', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Get enrolled students for a specific session
 * @param {string|number} sessionId - Session ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Array>} Array of enrolled students
 */
export const getSessionEnrollments = (sessionId, token) =>
  apiCall(`/sessions/${sessionId}/enrollments`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Delete a session
 * @param {string|number} id - Session ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Deletion confirmation
 */
export const deleteSession = (id, token) =>
  apiCall(`/sessions/${id}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

// Rooms

export const getRooms = () => apiCall('/rooms');

export const getFaculty = (token) => {
  const response = fetch(`${API_BASE_URL}/users/admin/users`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json'
    }
  });

  return response.then(res => {
    if (!res.ok) {
      throw new Error(`API call failed: ${res.status} ${res.statusText}`);
    }
    return res.json().then(data => {
      // Filter for faculty only
      return Array.isArray(data) ? data.filter(user => user.role === 'faculty') : [];
    });
  });
};

// Users

/**
 * Get current user's profile
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} User profile
 */
export const getUserProfile = (token) =>
  apiCall('/users/profile', {
    headers: { Authorization: `Bearer ${token}` },
  });

// Enrollments

export const getMySessions = (token) =>
  apiCall('/enrollments/my-enrollments', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Enroll in a session
 * @param {string|number} sessionId - Session ID to enroll in
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Enrollment confirmation
 */
export const enrollInSession = (sessionId, token) =>
  apiCall('/enrollments', {
    method: 'POST',
    body: JSON.stringify({ session_id: sessionId }),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Unenroll from a session
 * @param {string|number} sessionId - Session ID to unenroll from
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Unenrollment confirmation
 */
export const unenrollFromSession = (sessionId, token) =>
  apiCall(`/enrollments/${sessionId}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Update attendance for multiple students
 * @param {Array} attendanceRecords - Array of {enrollment_id, attendance} objects
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Update confirmation
 */
export const updateAttendance = (attendanceRecords, token) =>
  apiCall('/enrollments/attendance', {
    method: 'PUT',
    body: JSON.stringify({ attendanceRecords }),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

/**
 * Bulk enroll users into a session_detail and set attendance where provided
 * Body: { session_detail_id, attendees: [{ user_id, attendance }] }
 */
export const enrollUsersInSessionBulk = (payload, token) =>
  apiCall('/enrollments/bulk', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

// Feedback

export const submitFeedback = (feedbackData, token) => {
  return apiCall('/feedback', {
    method: 'POST',
    body: JSON.stringify(feedbackData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Get feedback for a specific session
 * @param {string|number} sessionId - Session ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Feedback data
 */
export const getSessionFeedback = (sessionId, token) => {
  return apiCall(`/feedback/session/${sessionId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Get feedback submitted by current user
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Array>} User's feedback
 */
export const getMyFeedback = (token) => {
  return apiCall('/feedback/my-feedback', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Get all feedback (admin only)
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Array>} All feedback
 */
export const getAllFeedback = (token) => {
  return apiCall('/feedback/all', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Check if feedback has been submitted for an enrollment
 * @param {string|number} enrollmentId - Enrollment ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Feedback status
 */
export const checkFeedbackStatus = (enrollmentId, token) => {
  return apiCall(`/feedback/status/${enrollmentId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

/**
 * Mark feedback as viewed by instructor/admin
 * @param {string|number} feedbackId - Feedback ID
 * @param {string} token - SuperTokens access token
 * @returns {Promise<Object>} Success message
 */
export const markFeedbackViewed = (feedbackId, token) => {
  return apiCall(`/feedback/${feedbackId}/mark-viewed`, {
    method: 'PUT',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

// Utilities

export const getApiBaseUrl = () => API_BASE_URL;
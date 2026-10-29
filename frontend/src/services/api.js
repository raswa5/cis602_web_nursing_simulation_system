export const API_BASE_URL = `${process.env.REACT_APP_API_URL || 'http://localhost:4000'}/api`;

// Throws an Error carrying status and parsed body on non-2xx responses.
async function apiCall(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;

  const hasBody = options.body !== undefined && options.body !== null;

  const defaultHeaders = {
    'Accept': 'application/json',
    ...(hasBody ? { 'Content-Type': 'application/json' } : {})
  };

  const mergedHeaders = {
    ...defaultHeaders,
    ...(options.headers || {})
  };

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

  const contentType = response.headers.get('content-type') || '';
  const isJSON = contentType.includes('application/json');

  let data = null;
  if (isJSON) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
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

export const getSessionTemplates = (token) => 
  apiCall('/session-templates', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const getSessionTemplateById = (id, token) => 
  apiCall(`/session-templates/${id}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const createSessionTemplate = (templateData, token) => {
  return apiCall('/session-templates', {
    method: 'POST',
    body: JSON.stringify(templateData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const updateSessionTemplate = (id, templateData, token) => {
  return apiCall(`/session-templates/${id}`, {
    method: 'PUT',
    body: JSON.stringify(templateData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const deleteSessionTemplate = (id, token) =>
  apiCall(`/session-templates/${id}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const getSessionDetails = (token, filters = {}) => {
  const params = new URLSearchParams(filters).toString();
  const endpoint = `/session-details${params ? `?${params}` : ''}`;
  return apiCall(endpoint, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const getSessionDetailById = (id, token) => 
  apiCall(`/session-details/${id}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const createSessionDetail = (sessionData, token) => {
  return apiCall('/session-details', {
    method: 'POST',
    body: JSON.stringify(sessionData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const updateSessionDetail = (id, sessionData, token) => {
  return apiCall(`/session-details/${id}`, {
    method: 'PUT',
    body: JSON.stringify(sessionData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const deleteSessionDetail = (id, token) =>
  apiCall(`/session-details/${id}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const getSessionDetailEnrollments = (sessionDetailId, token) =>
  apiCall(`/session-details/${sessionDetailId}/enrollments`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const completeSession = (sessionDetailId, token) =>
  apiCall(`/session-details/${sessionDetailId}/complete`, {
    method: 'PATCH',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const getCalendarSessions = (token, filters = {}) => {
  const params = new URLSearchParams(filters).toString();
  const endpoint = `/sessions/calendar${params ? `?${params}` : ''}`;
  return apiCall(endpoint, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const getMyTeachingSessions = (token) =>
  apiCall('/sessions/my-teaching-sessions', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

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
      return Array.isArray(data) ? data.filter(user => user.role === 'faculty') : [];
    });
  });
};

export const getUserProfile = (token) =>
  apiCall('/users/profile', {
    headers: { Authorization: `Bearer ${token}` },
  });

export const changePassword = (currentPassword, newPassword, token) =>
  apiCall('/users/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
    headers: { Authorization: `Bearer ${token}` }
  });

export const bulkCreateUsers = (users, token) =>
  apiCall('/users/admin/users/bulk', {
    method: 'POST',
    body: JSON.stringify({ users }),
    headers: { Authorization: `Bearer ${token}` }
  });

export const resetUserPassword = (userId, token) =>
  apiCall(`/users/admin/users/${encodeURIComponent(userId)}/reset-password`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }
  });

export const getMySessions = (token) =>
  apiCall('/enrollments/my-enrollments', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const enrollInSession = (sessionDetailId, token) =>
  apiCall('/enrollments', {
    method: 'POST',
    body: JSON.stringify({ session_detail_id: sessionDetailId }),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const unenrollFromSession = (sessionId, token) =>
  apiCall(`/enrollments/${sessionId}`, {
    method: 'DELETE',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const updateAttendance = (attendanceRecords, token) =>
  apiCall('/enrollments/attendance', {
    method: 'PUT',
    body: JSON.stringify({ attendanceRecords }),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

// payload: { session_detail_id, attendees: [{ user_id, attendance }] }
export const enrollUsersInSessionBulk = (payload, token) =>
  apiCall('/enrollments/bulk', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

export const submitFeedback = (feedbackData, token) => {
  return apiCall('/feedback', {
    method: 'POST',
    body: JSON.stringify(feedbackData),
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const getSessionFeedback = (sessionId, token) => {
  return apiCall(`/feedback/session/${sessionId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const getMyFeedback = (token) => {
  return apiCall('/feedback/my-feedback', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const getAllFeedback = (token) => {
  return apiCall('/feedback/all', {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const checkFeedbackStatus = (enrollmentId, token) => {
  return apiCall(`/feedback/status/${enrollmentId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const markFeedbackViewed = (feedbackId, token) => {
  return apiCall(`/feedback/${feedbackId}/mark-viewed`, {
    method: 'PUT',
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });
};

export const getApiBaseUrl = () => API_BASE_URL;
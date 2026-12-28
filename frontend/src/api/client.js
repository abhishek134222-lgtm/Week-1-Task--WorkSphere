const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

const TOKEN_KEY = 'worksphere_token';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && path !== '/api/auth/login') {
      setStoredToken(null);
      if (unauthorizedHandler) {
        unauthorizedHandler();
      } else if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    const fieldError = data?.errors ? Object.values(data.errors)[0] : null;
    const message = fieldError || data?.message || `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const healthApi = {
  check: async (signal) => {
    const res = await fetch(`${API_BASE_URL}/api/health`, { signal });
    if (!res.ok) throw new Error('Health check failed');
    return res.json();
  },
};

export const authApi = {
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/api/auth/me'),
  updateProfile: (payload) => request('/api/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),
};

export const joinRequestsApi = {
  submit: (payload) => request('/api/join-requests', { method: 'POST', body: JSON.stringify(payload) }),
  list: () => request('/api/join-requests'),
  pendingCount: () => request('/api/join-requests/pending-count'),
  approve: (id, currentPassword) =>
    request(`/api/join-requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(currentPassword ? { currentPassword } : {}),
    }),
  reject: (id) => request(`/api/join-requests/${id}/reject`, { method: 'POST' }),
};

export const dashboardApi = {
  summary: () => request('/api/dashboard/summary'),
};

export const usersApi = {
  list: () => request('/api/users'),
  assignees: () => request('/api/users/assignees'),
  workload: () => request('/api/users/workload'),
  create: (payload) => request('/api/users', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) => request(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateStatus: (id, active) =>
    request(`/api/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ active }) }),
  remove: (id, currentPassword) =>
    request(`/api/users/${id}`, { method: 'DELETE', body: JSON.stringify({ currentPassword }) }),
};

export const teamsApi = {
  list: () => request('/api/teams'),
  create: (payload) => request('/api/teams', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) => request(`/api/teams/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  members: (id) => request(`/api/teams/${id}/members`),
  addMember: (teamId, userId) => request(`/api/teams/${teamId}/members/${userId}`, { method: 'POST' }),
  removeMember: (teamId, userId) => request(`/api/teams/${teamId}/members/${userId}`, { method: 'DELETE' }),
};

export const projectsApi = {
  list: () => request('/api/projects'),
  get: (id) => request(`/api/projects/${id}`),
  create: (payload) => request('/api/projects', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) => request(`/api/projects/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  remove: (id) => request(`/api/projects/${id}`, { method: 'DELETE' }),
};

export const tasksApi = {
  list: (projectId) => request(projectId ? `/api/tasks?projectId=${projectId}` : '/api/tasks'),
  history: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        query.set(k, String(v));
      }
    });
    const qs = query.toString();
    return request(qs ? `/api/tasks/history?${qs}` : '/api/tasks/history');
  },
  create: (payload) => request('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) => request(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  updateStatus: (id, status) =>
    request(`/api/tasks/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  remove: (id) => request(`/api/tasks/${id}`, { method: 'DELETE' }),
};

export const kudosApi = {
  send: (payload) => request('/api/kudos', { method: 'POST', body: JSON.stringify(payload) }),
  received: () => request('/api/kudos/received'),
  sent: () => request('/api/kudos/sent'),
};


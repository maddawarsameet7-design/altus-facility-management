import axios from 'axios';

/**
 * Normalizes any API URL string so it consistently ends with `/api/`.
 * Supports both root host format ('https://api.altsan.com')
 * and full path format ('https://api.altsan.com/api' or 'https://api.altsan.com/api/').
 */
export function normalizeApiUrl(rawUrl) {
  if (!rawUrl) return '';
  let url = rawUrl.trim().replace(/\/+$/, '');
  if (!url.endsWith('/api')) {
    url = `${url}/api`;
  }
  return `${url}/`;
}

/**
 * Resolves the backend API base URL strictly adhering to environment rules:
 * - If VITE_API_URL is configured (via .env, .env.production, or build environment), normalizes and uses it.
 * - In Development (DEV mode) without env var, falls back to http://<hostname>:8000/api/.
 * - In Production without env var, falls back safely to 'https://api.altsan.com/api/' so the application never crashes.
 */
export function resolveApiBaseUrl() {
  if (typeof window !== 'undefined' && window.location?.hostname && window.location.hostname.endsWith('vercel.app')) {
    return '/api/';
  }
  const env = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : {};
  const envUrl = env.VITE_API_URL || (typeof process !== 'undefined' ? process.env?.VITE_API_URL : undefined);

  if (envUrl) {
    return normalizeApiUrl(envUrl);
  }

  const isDev = env.DEV !== undefined ? env.DEV : (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production');
  if (isDev) {
    const hostname = (typeof window !== 'undefined' && window.location?.hostname) 
      ? window.location.hostname 
      : 'localhost';
    return `http://${hostname}:8000/api/`;
  }

  // Production fallback: safe default to the Altsan production API host
  return 'https://api.altsan.com/api/';
}

export const API_URL = resolveApiBaseUrl();

const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
});

// Add a request interceptor to include JWT token and active Tenant Society ID
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('altsan_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const societyId = localStorage.getItem('altsan_society_id') || (() => {
      try {
        const stored = localStorage.getItem('altsan_current_society');
        return stored ? JSON.parse(stored)?.id : null;
      } catch {
        return null;
      }
    })();
    if (societyId) {
      config.headers['X-Society-ID'] = societyId;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Add a response interceptor to handle token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const statusCode = error.response?.status;
    if (statusCode === 401 || statusCode === 403) {
      if (statusCode === 401) {
        localStorage.removeItem('altsan_token');
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('altsan-auth-context-refresh', { detail: { status: statusCode } }));
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (credentials) => api.post('auth/login/', credentials),
  refresh: (refresh) => api.post('auth/refresh/', { refresh }),
  register: (data) => api.post('auth/register/', data),
  getContext: () => api.get('auth/context/'),
  selectClient: (client_id) => api.post('auth/context/select/', { client_id }),
};

export const userApi = {
  me: () => api.get('user/me/'),
};

export const dashboardApi = {
  stats: () => api.get('dashboard/stats/'),
};

export const requestApi = {
  getAll: () => api.get('requests/'),
  getById: (id) => api.get(`requests/${id}/`),
  create: (data) => api.post('requests/', data),
  updateStatus: (id, status) => api.post(`requests/${id}/update_status/`, { status }),
  assignWorker: (id, workerId) => api.post(`requests/${id}/assign_worker/`, { worker_id: workerId }),
  sendMessage: (id, content) => api.post(`requests/${id}/send_message/`, { content }),
  processPayment: (id, amount) => api.post(`requests/${id}/process_payment/`, { amount }),
};

export const reviewApi = {
  getByRequest: (requestId) => api.get(`reviews/?request=${requestId}`),
  create: (data) => api.post('reviews/', data),
};

export const workerApi = {
  getAll: () => api.get('workers/'),
  getById: (id) => api.get(`workers/${id}/`),
  updateLocation: (id, lat, lng) => api.patch(`workers/${id}/`, { current_lat: lat, current_lng: lng }),
  pending: () => api.get('workers/pending/'),
  verify: (id, action) => api.post(`workers/${id}/verify/`, { action }),
};

export const serviceApi = {
  list: () => api.get('services/'),
};

export const categoryApi = serviceApi;

export const paymentApi = {
  createOrder: (data) => api.post('payments/create-order/', data),
  verify: (data) => api.post('payments/verify/', data),
};

export const societyApi = {
  list: () => api.get('societies/'),
  getById: (id) => api.get(`societies/${id}/`),
  create: (data) => api.post('societies/', data),
  update: (id, data) => api.put(`societies/${id}/`, data),
  delete: (id) => api.delete(`societies/${id}/`),
  createInvite: (societyId, data) => api.post(`societies/${societyId}/invite/`, data),
  getMembers: (societyId, pendingOnly = false) => api.get(`societies/${societyId}/members/${pendingOnly ? '?pending=true' : ''}`),
  approveMember: (societyId, userId) => api.post(`societies/${societyId}/members/${userId}/approve/`),
  rejectMember: (societyId, userId) => api.post(`societies/${societyId}/members/${userId}/reject/`),
  addSupervisor: (societyId, userId) => api.post(`societies/${societyId}/supervisors/`, { user_id: userId }),
  removeSupervisor: (societyId, userId) => api.delete(`societies/${societyId}/supervisors/${userId}/`),
  join: (code) => api.post('societies/join/', { code }),

  // Sites
  getSites: () => api.get('sites/'),
  createSite: (data) => api.post('sites/', data),
  updateSite: (id, data) => api.put(`sites/${id}/`, data),
  deleteSite: (id) => api.delete(`sites/${id}/`),

  // Settings
  getSettings: (societyId) => api.get(`society-settings/${societyId}/`),
  updateSettings: (societyId, data) => api.put(`society-settings/${societyId}/`, data),
  inviteAdmin: (societyId, data) => api.post(`societies/${societyId}/invite-admin/`, data),
};

export const rosterApi = {
  getDaily: () => api.get('roster/daily/'),
  getToday: (siteId) => api.get(`roster/today/?site=${siteId}`),
  getShifts: () => api.get('roster/shifts/'),
  generate24x7: (postId) => api.post('roster/shifts/generate-24x7/', { post: postId }),
  getPosts: () => api.get('roster/posts/'),
  getReplacements: () => api.get('roster/replacements/'),
  createShift: (data) => api.post('roster/shifts/', data),
};

export const attendanceApi = {
  getAll: () => api.get('attendance/'),
  clockIn: (data) => api.post('attendance/clock-in/', data),
  clockOut: (data) => api.post('attendance/clock-out/', data),
};

export const housekeepingApi = {
  getAreas: () => api.get('housekeeping/areas/'),
  getTasks: () => api.get('housekeeping/tasks/'),
  signOffTask: (taskId, comment = '') => api.post(`housekeeping/tasks/${taskId}/signoff/`, { comment }),
  generateRounds: (templateId, dateStr) => api.post(`housekeeping/templates/${templateId}/generate-rounds/`, { date: dateStr }),
  getInspections: () => api.get('housekeeping/inspections/'),
  getComplaints: () => api.get('housekeeping/complaints/'),
  createComplaint: (data) => api.post('housekeeping/complaints/', data),
  getQualityScore: () => api.get('housekeeping/quality-score/'),
};

export const costCentreApi = {
  list: () => api.get('cost-centres/'),
  create: (data) => api.post('cost-centres/', data),
};

export const invoiceApi = {
  list: () => api.get('invoices/'),
};

export const clientGroupApi = {
  getRollup: () => api.get('client-groups/rollup/'),
};

export const reportApi = {
  getMonthly: (societyId, month = '') =>
    api.get(`reports/monthly/?${societyId ? `society=${societyId}&` : ''}${month ? `month=${month}` : ''}`),
  pdfUrl: (societyId, month = '') =>
    `${API_URL}reports/monthly/?format=pdf${societyId ? `&society=${societyId}` : ''}${month ? `&month=${month}` : ''}`,
};

export const terminologyApi = {
  get: (clientType, lang = 'en') => api.get(`terminology/?client_type=${clientType}&lang=${lang}`),
};

export default api;

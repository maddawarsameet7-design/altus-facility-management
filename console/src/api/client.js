import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('altsan_console_access');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      const url = err.config?.url || '';
      if (!url.includes('/staff/auth/')) {
        sessionStorage.removeItem('altsan_console_access');
        sessionStorage.removeItem('altsan_console_user');
        window.dispatchEvent(new Event('console-session-expired'));
      }
    }
    return Promise.reject(err);
  }
);

export default api;


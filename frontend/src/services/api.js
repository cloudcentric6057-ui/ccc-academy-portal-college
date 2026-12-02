import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = getCookie('ccc_csrf_token');
    if (csrf) config.headers['X-CSRF-Token'] = csrf;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (!error.response) {
      return Promise.reject(
        new Error(`Cannot reach API server at ${baseURL}. Verify the backend server is running.`),
      );
    }
    const msg = error.response?.data?.message;
    const formatted = Array.isArray(msg) ? msg.join(', ') : msg || error.message || 'Request failed';
    return Promise.reject(new Error(formatted));
  },
);

export function downloadBlobUrl(path) {
  return `${baseURL}${path.startsWith('/') ? '' : '/'}${path}`;
}

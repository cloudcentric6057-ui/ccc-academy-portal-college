import axios from 'axios';

export function resolveApiBaseUrl() {
  const configured = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api').replace(/\/+$/, '');
  if (
    typeof window !== 'undefined' &&
    import.meta.env.DEV &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configured) &&
    !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname)
  ) {
    return '/api';
  }
  return configured;
}

const baseURL = resolveApiBaseUrl();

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
    const data = error.response?.data;
    const msg = data?.message;
    const formatted = Array.isArray(msg) ? msg.join(', ') : msg || error.message || 'Request failed';
    const err = new Error(formatted);
    err.statusCode = error.response?.status;
    err.code = data?.error;
    err.field = data?.field;
    err.fieldErrors = data?.fieldErrors;
    err.parentEntity = data?.parentEntity;
    err.totalChildren = data?.totalChildren;
    err.childSummary = data?.childSummary;
    err.childRecords = data?.childRecords;
    return Promise.reject(err);
  },
);

export function downloadBlobUrl(path) {
  return `${baseURL}${path.startsWith('/') ? '' : '/'}${path}`;
}

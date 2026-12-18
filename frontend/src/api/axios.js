import axios from 'axios';

const resolveApiBaseUrl = () => {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw}`;
};

const API_BASE_URL = resolveApiBaseUrl();

const attachToken = (config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
};

const handleResponseError = (error) => {
  const isAuthRequest = error.config?.url?.includes('/auth/');
  if (error.response?.status === 401 && !isAuthRequest) {
    localStorage.removeItem('token');
    localStorage.removeItem('auth_user');
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }
  return Promise.reject(error.response?.data || error);
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

axios.defaults.baseURL = API_BASE_URL;

api.interceptors.request.use(
  attachToken,
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response.data,
  handleResponseError
);

// Some legacy pages import Axios directly. Keep their response shape intact,
// but ensure protected API calls still carry the active JWT.
axios.interceptors.request.use(attachToken, (error) => Promise.reject(error));
axios.interceptors.response.use((response) => response, handleResponseError);

export const get = (url, config = {}) => api.get(url, config);
export const post = (url, data, config = {}) => api.post(url, data, config);
export const put = (url, data, config = {}) => api.put(url, data, config);
export const del = (url, config = {}) => api.delete(url, config);

export default api;

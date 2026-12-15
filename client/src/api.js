import axios from 'axios';

export const TOKEN_KEY = 'acme_token';

// Students use shared lab computers, so their login is kept only until the
// browser closes (sessionStorage). Staff stay logged in (localStorage).
export const getToken = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
export const setToken = (token, kind) => {
  clearToken();
  (kind === 'student' ? sessionStorage : localStorage).setItem(TOKEN_KEY, token);
};
export const clearToken = () => {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
};

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If a saved session has expired, send the person back to the login page
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && getToken() && !url.includes('/login')) {
      clearToken();
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    return Promise.reject(err);
  }
);

export const errMsg = (err) => err?.response?.data?.message || 'Something went wrong. Please try again.';

export default api;

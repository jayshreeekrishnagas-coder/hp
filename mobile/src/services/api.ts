import axios from 'axios';
import { useAuthStore } from '../store/useAuthStore';

const PRODUCTION_API_URL = 'https://hp-kappa-three.vercel.app/api';

const normalizeApiUrl = (rawUrl?: string): string => {
  const cleaned = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!cleaned) return PRODUCTION_API_URL;
  return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
};

const DEFAULT_API_URL = normalizeApiUrl(process.env.EXPO_PUBLIC_API_URL);

export const apiClient = axios.create({
  baseURL: DEFAULT_API_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Authorization Bearer token to all outgoing requests
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle transient 503 reconnects and 401 session expiration cleanly
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as any;

    if (
      error.response &&
      error.response.status === 503 &&
      originalRequest &&
      !originalRequest._retried503
    ) {
      originalRequest._retried503 = true;
      await new Promise((resolve) => setTimeout(resolve, 800));
      return apiClient(originalRequest);
    }

    if (error.response && error.response.status === 401) {
      // Token expired or invalid
      console.warn('[API] Session expired or unauthorized (401). Logging out...');
      await useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

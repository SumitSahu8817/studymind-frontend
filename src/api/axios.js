import axios from 'axios';

export function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || '/api').trim().replace(/\/+$/, '');
  if (raw === '/api' || raw.endsWith('/api')) return raw;
  return `${raw}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();
const MAX_TRANSIENT_RETRIES = 3;

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('studymind-token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Automatically retry transient network / cold-start / DB-connecting errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error?.config;
    if (!config || config.url?.includes('/health') || config._skipRetry) {
      return Promise.reject(error);
    }

    const status = error?.response?.status;
    const isTransient =
      !error.response ||
      error.code === 'ERR_NETWORK' ||
      error.code === 'ECONNABORTED' ||
      status === 502 ||
      status === 503 ||
      status === 504;

    config._retryCount = config._retryCount || 0;
    if (!isTransient || config._retryCount >= MAX_TRANSIENT_RETRIES) {
      return Promise.reject(error);
    }

    config._retryCount += 1;
    const delayMs = 1500 * config._retryCount;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    return api(config);
  }
);

export async function checkHealth() {
  const { data } = await api.get('/health', { timeout: 15000 });
  return data;
}

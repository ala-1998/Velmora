import axios, { type AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

let inMemoryToken: string | null = null;
let onUnauthorizedHandler: (() => void) | null = null;

export function setApiToken(token: string | null): void {
  inMemoryToken = token;
  if (typeof window !== 'undefined') {
    if (token) window.localStorage.setItem('cafe_pos_token', token);
    else window.localStorage.removeItem('cafe_pos_token');
  }
}

export function getApiToken(): string | null {
  if (!inMemoryToken && typeof window !== 'undefined') {
    inMemoryToken = window.localStorage.getItem('cafe_pos_token');
  }
  return inMemoryToken;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorizedHandler = handler;
}

export const api = axios.create({
  baseURL: (
    import.meta.env.VITE_API_URL?.trim() ||
    'http://localhost:5000/api'
  ).replace(/\/+$/, ''),
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (inMemoryToken) {
    config.headers.Authorization = `Bearer ${inMemoryToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError<{ error?: string }>) => {
    if (error.response?.status === 401 && onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

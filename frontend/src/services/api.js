import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

// Routes API
export const routesAPI = {
  getAll: () => api.get('/routes'),
  getById: (id) => api.get(`/routes/${id}`),
};

// Buses API
export const busesAPI = {
  getAll: () => api.get('/buses'),
  getByRoute: (routeId) => api.get(`/buses/route/${routeId}`),
  getPositions: (busId, limit = 50) => api.get(`/buses/${busId}/positions?limit=${limit}`),
};

// ETA API
export const etaAPI = {
  getStopETA: (stopId) => api.get(`/eta/stop/${stopId}`),
};

// Health check
export const healthAPI = {
  check: () => api.get('/health'),
};

export default api;

import axios from 'axios';
import { showToast } from '../utils/toast';

// API Base Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const CHATBOT_BASE_URL = import.meta.env.VITE_CHATBOT_API_URL
  || API_BASE_URL.replace(/\/api\/?$/, '')
  || 'http://localhost:5000';

console.log('\n' + '='.repeat(70));
console.log('API SERVICE INITIALIZED');
console.log('='.repeat(70));
console.log('API Base URL:', API_BASE_URL);
console.log('Chatbot Base URL:', CHATBOT_BASE_URL);
console.log('API Host:', new URL(API_BASE_URL).hostname);
console.log('API Port:', new URL(API_BASE_URL).port || 'default');
console.log('='.repeat(70) + '\n');

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 second timeout
});

// Add JWT token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  const fullUrl = config.baseURL + config.url;
  
  console.log('\n' + '→'.repeat(35));
  console.log('📤 OUTGOING REQUEST');
  console.log('→'.repeat(35));
  console.log('Full URL:', fullUrl);
  console.log('Method:', config.method.toUpperCase());
  console.log('Timeout:', config.timeout + 'ms');
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    console.log('✓ Authorization Token:', 'Present (' + token.substring(0, 20) + '...)');
  } else {
    console.warn('⚠ Authorization Token:', 'NOT FOUND - Request will fail if auth is required');
  }
  
  console.log('Headers:', config.headers);
  console.log('→'.repeat(35) + '\n');
  
  return config;
}, (error) => {
  console.error('❌ Request Interceptor Error:', error);
  return Promise.reject(error);
});

// Handle response errors
api.interceptors.response.use(
  (response) => {
    console.log('\n' + '←'.repeat(35));
    console.log('📥 RESPONSE SUCCESS');
    console.log('←'.repeat(35));
    console.log('URL:', response.config.url);
    console.log('Status:', response.status);
    console.log('Data:', response.data);
    console.log('←'.repeat(35) + '\n');
    return response;
  },
  (error) => {
    console.error('\n' + '❌'.repeat(35));
    console.error('RESPONSE ERROR');
    console.error('❌'.repeat(35));
    
    if (error.code === 'ERR_NETWORK') {
      console.error('🔴 NETWORK ERROR - Cannot connect to API server');
      console.error('URL:', error.config?.url);
      console.error('Possible causes:');
      console.error('  1. Backend is not running (python app.py)');
      console.error('  2. Port 5000 is blocked or in use');
      console.error('  3. Wrong API URL in .env.local');
      console.error('  4. Firewall is blocking localhost connection');
    } else if (error.response) {
      console.error('HTTP Error:');
      console.error('  URL:', error.response.config?.url);
      console.error('  Status:', error.response?.status);
      console.error('  Data:', error.response?.data);
    } else if (error.request) {
      console.error('Request Error (no response):');
      console.error('  URL:', error.config?.url);
      console.error('  Message:', error.message);
    } else {
      console.error('Unexpected Error:', error.message);
    }
    
    console.error('❌'.repeat(35) + '\n');
    
    if (!error.response) {
      showToast.error('No connection', 'Check your internet and try again.');
    } else if (error.response?.status === 401) {
      showToast.error('Session expired', 'Please sign in again.');
      ['authToken', 'userRole', 'userName', 'userEmail', 'userId', 'token', 'user'].forEach(
        (k) => localStorage.removeItem(k)
      );
      window.dispatchEvent(new Event('app-logout'));
    } else if (error.response?.status === 500) {
      showToast.error('Server error', 'Something went wrong on our end.');
    }
    return Promise.reject(error);
  }
);

// Authentication endpoints
export const authAPI = {
  signup: (userData) => api.post('/auth/signup', userData),
  login: (credentials) => api.post('/auth/login', credentials),
  logout: () => api.post('/auth/logout'),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (userData) => api.put('/auth/profile', userData),
  getSiteSettings: () => api.get('/auth/site-settings'),
  // Forgot Password endpoints
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  verifyResetOTP: (data) => api.post('/auth/verify-reset-otp', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
};

// Report endpoints
export const reportAPI = {
  uploadReport: (formData) => api.post('/reports/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  getReports: () => {
    const token = localStorage.getItem('authToken');
    return api.get('/reports/', {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  getReportById: (reportId) => api.get(`/reports/${reportId}`),
  getReportResults: (reportId) => api.get(`/reports/${reportId}/results`),
  deleteReport: (reportId) => api.delete(`/reports/${reportId}`),
  checkDBStatus: () => {
    const token = localStorage.getItem('authToken');
    return api.get('/reports/check-db', {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
  saveAssessment: (reportId, riskPredictions, extractedData) => {
    const token = localStorage.getItem('authToken');
    return api.post('/reports/assessment/save', {
      report_id: reportId,
      risk_predictions: riskPredictions,
      extracted_data: extractedData,
      assessment_date: new Date().toISOString()
    }, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },
};

// Risk prediction endpoints
export const riskAPI = {
  predictRisk: (parameters, disease = null) => {
    const payload = { parameters };
    if (disease) {
      payload.disease = disease;
    }
    return api.post('/risk/predict', payload);
  },
  getRiskHistory: () => api.get('/risk/history'),
  getPreventiveSuggestions: (reportId) => api.get(`/risk/suggestions/${reportId}`),
};

// Analytics endpoints
export const analyticsAPI = {
  getHealthTrends: () => api.get('/analytics/trends'),
  getParameterTrends: (parameter) => api.get(`/analytics/parameter/${parameter}`),
  getComparisonData: (reportId1, reportId2) => 
    api.get(`/analytics/compare/${reportId1}/${reportId2}`),
  getDashboardSummary: () => api.get('/analytics/summary'),
};

// Notifications endpoints (user)
export const notificationsAPI = {
  getNotifications: (params = {}) => api.get('/auth/notifications', { params }),
  markAsRead: (notificationId) => api.put(`/auth/notifications/${notificationId}/read`),
  markAllAsRead: () => api.put('/auth/notifications/read-all'),
  deleteNotification: (notificationId) => api.delete(`/auth/notifications/${notificationId}`),
  deleteAllNotifications: () => api.delete('/auth/notifications/delete-all'),
};

const chatbotClient = axios.create({
  baseURL: CHATBOT_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

export const chatbotAPI = {
  sendQuery: (query) => chatbotClient.post('/chatbot/elita', { query }),
  sendMedoraQuery: (query) => chatbotClient.post('/chatbot/medora', { query }),
};

export default api;

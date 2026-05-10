/**
 * Admin API Service
 * =================
 * This module provides API functions for the admin dashboard.
 * All functions require admin authentication via JWT token.
 * 
 * Features:
 * - Dashboard metrics and overview
 * - User management (list, view, status update)
 * - Report monitoring
 * - Prediction monitoring
 * - System monitoring (model info, extraction stats)
 * - Audit logs
 * 
 * Security:
 * - All endpoints require admin role
 * - Sensitive data is masked server-side
 */

import axios from 'axios';

// API Base Configuration
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance for admin API
const adminApi = axios.create({
  baseURL: `${API_BASE_URL}/admin`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Add JWT token to requests
adminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  
  console.log(`[Admin API] ${config.method?.toUpperCase()} ${config.url}`);
  return config;
}, (error) => {
  console.error('[Admin API] Request error:', error);
  return Promise.reject(error);
});

// Handle response errors
adminApi.interceptors.response.use(
  (response) => {
    console.log(`[Admin API] Response: ${response.status} for ${response.config.url}`);
    return response;
  },
  (error) => {
    console.error('[Admin API] Error:', error.response?.status, error.response?.data);
    
    if (error.response?.status === 401) {
      // Unauthorized – clear session and let React Router redirect
      ['authToken', 'userRole', 'userName', 'userEmail', 'userId', 'token', 'user'].forEach(
        (k) => localStorage.removeItem(k)
      );
      window.dispatchEvent(new Event('app-logout'));
    } else if (error.response?.status === 403) {
      // Forbidden – user is authenticated but not an admin
      console.error('[Admin API] Admin access required');
      window.dispatchEvent(new Event('admin-access-denied'));
    }
    
    return Promise.reject(error);
  }
);

// =============================================================================
// DASHBOARD ENDPOINTS
// =============================================================================

/**
 * Get admin dashboard overview data
 * @returns {Promise} Dashboard metrics, activities, trends
 */
export const getDashboard = () => adminApi.get('/dashboard');

/**
 * Force refresh dashboard metrics
 * @returns {Promise} Updated metrics
 */
export const refreshDashboard = () => adminApi.post('/dashboard/refresh');

// =============================================================================
// USER MANAGEMENT ENDPOINTS
// =============================================================================

/**
 * Get paginated list of users
 * @param {Object} params - Query parameters
 * @param {number} params.page - Page number (default: 1)
 * @param {number} params.limit - Items per page (default: 20)
 * @param {string} params.status - Filter by status
 * @param {string} params.search - Search by name/email
 * @param {string} params.sort - Sort field
 * @param {string} params.order - Sort order (asc/desc)
 * @returns {Promise} List of users with pagination info
 */
export const getUsers = (params = {}) => 
  adminApi.get('/users', { params });

/**
 * Get detailed information about a specific user
 * @param {string} userId - User's MongoDB ObjectId
 * @returns {Promise} User details with report summary
 */
export const getUserDetails = (userId) => 
  adminApi.get(`/users/${userId}`);

/**
 * Update a user's account status
 * @param {string} userId - User's MongoDB ObjectId
 * @param {string} status - New status (active, inactive, suspended, deactivated)
 * @param {string} reason - Reason for status change (optional)
 * @returns {Promise} Updated status confirmation
 */
export const updateUserStatus = (userId, status, reason = '') =>
  adminApi.put(`/users/${userId}/status`, { status, reason });

/**
 * Create a new user account
 * @param {Object} userData - New user payload
 * @returns {Promise} Created user details
 */
export const createUser = (userData) =>
  adminApi.post('/users', userData);

/**
 * Update an existing user account
 * @param {string} userId - User ObjectId
 * @param {Object} userData - Fields to update
 * @returns {Promise} Updated user details
 */
export const updateUser = (userId, userData) =>
  adminApi.put(`/users/${userId}`, userData);

/**
 * Delete a user account
 * @param {string} userId - User ObjectId
 * @param {boolean} hardDelete - Permanently delete user (default true)
 * @returns {Promise} Delete response
 */
export const deleteUser = (userId, hardDelete = true) =>
  adminApi.delete(`/users/${userId}`, { params: { hard: hardDelete } });

// =============================================================================
// REPORT MONITORING ENDPOINTS
// =============================================================================

/**
 * Get summary of all uploaded reports
 * @param {Object} params - Query parameters
 * @param {number} params.page - Page number
 * @param {number} params.limit - Items per page
 * @param {string} params.user_id - Filter by user
 * @param {string} params.disease_type - Filter by disease type
 * @param {string} params.date_from - Start date filter
 * @param {string} params.date_to - End date filter
 * @returns {Promise} Report summaries (no sensitive data)
 */
export const getReportsSummary = (params = {}) =>
  adminApi.get('/reports', { params });

/**
 * Get statistical overview of reports
 * @returns {Promise} Report statistics and distributions
 */
export const getReportStatistics = () =>
  adminApi.get('/reports/stats');

// =============================================================================
// PREDICTION MONITORING ENDPOINTS
// =============================================================================

/**
 * Get summary of risk predictions
 * @param {Object} params - Query parameters
 * @param {number} params.page - Page number
 * @param {number} params.limit - Items per page
 * @param {string} params.risk_level - Filter by risk level
 * @returns {Promise} Prediction summaries (risk levels only)
 */
export const getPredictionsSummary = (params = {}) =>
  adminApi.get('/predictions', { params });

/**
 * Get distribution of risk levels
 * @returns {Promise} Risk level distribution data
 */
export const getRiskDistribution = () =>
  adminApi.get('/predictions/distribution');

// =============================================================================
// SYSTEM MONITORING ENDPOINTS
// =============================================================================

/**
 * Get ML model information
 * @returns {Promise} Model version, training date, supported diseases
 */
export const getModelInfo = () =>
  adminApi.get('/system/model-info');

/**
 * Get NLP extraction statistics
 * @param {number} days - Number of days to look back (default: 7)
 * @returns {Promise} Extraction success/failure rates
 */
export const getExtractionStats = (days = 7) =>
  adminApi.get('/system/extraction-stats', { params: { days } });

/**
 * Get prediction error logs
 * @param {Object} params - Query parameters
 * @param {number} params.days - Days to look back (default: 7)
 * @param {number} params.limit - Max errors to return
 * @returns {Promise} Prediction error summary and logs
 */
export const getPredictionErrors = (params = {}) =>
  adminApi.get('/system/prediction-errors', { params });

/**
 * Alias for getPredictionErrors (used by SystemMonitoring)
 * @param {Object} params - Query parameters
 * @returns {Promise} Prediction error summary and logs
 */
export const getPredictionStats = (params = {}) =>
  adminApi.get('/system/prediction-stats', { params });

// =============================================================================
// AUDIT LOG ENDPOINTS
// =============================================================================

/**
 * Get admin audit logs
 * @param {Object} params - Query parameters
 * @param {number} params.page - Page number
 * @param {number} params.limit - Items per page
 * @param {string} params.admin_id - Filter by admin
 * @param {string} params.action - Filter by action type
 * @param {string} params.date_from - Start date
 * @param {string} params.date_to - End date
 * @returns {Promise} Audit logs with pagination
 */
export const getAuditLogs = (params = {}) =>
  adminApi.get('/audit-logs', { params });

// =============================================================================
// ACTIVITY FEED ENDPOINTS
// =============================================================================

/**
 * Get recent user activities
 * @param {Object} params - Query parameters
 * @param {number} params.limit - Number of activities
 * @param {string} params.type - Filter by activity type
 * @returns {Promise} Recent activities
 */
export const getActivities = (params = {}) =>
  adminApi.get('/activities', { params });

// =============================================================================
// ADMIN MANAGEMENT ENDPOINTS
// =============================================================================

/**
 * Create a new admin user
 * @param {Object} adminData - New admin data
 * @param {string} adminData.name - Admin's name
 * @param {string} adminData.email - Admin's email
 * @param {string} adminData.password - Initial password
 * @returns {Promise} Created admin confirmation
 */
export const createAdmin = (adminData) =>
  adminApi.post('/create-admin', adminData);

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Check if current user is an admin
 * @returns {boolean} True if user has admin role
 */
export const isAdmin = () => {
  try {
    const userStr = localStorage.getItem('user');
    if (!userStr) return false;
    const user = JSON.parse(userStr);
    return user.role === 'admin';
  } catch {
    return false;
  }
};

/**
 * Get current user's role
 * @returns {string} User role ('admin' or 'user')
 */
export const getUserRole = () => {
  try {
    const userStr = localStorage.getItem('user');
    if (!userStr) return 'user';
    const user = JSON.parse(userStr);
    return user.role || 'user';
  } catch {
    return 'user';
  }
};

// =============================================================================
// SETTINGS ENDPOINTS
// =============================================================================

/**
 * Get system settings
 * @returns {Promise} System settings object
 */
export const getSettings = () =>
  adminApi.get('/settings');

/**
 * Update system settings
 * @param {Object} settings - Settings object to update
 * @returns {Promise} Updated settings confirmation
 */
export const updateSettings = (settings) =>
  adminApi.put('/settings', settings);

/**
 * Test email configuration
 * @param {Object} emailConfig - Email configuration to test
 * @returns {Promise} Test result
 */
export const testEmailConfig = (emailConfig) =>
  adminApi.post('/settings/test-email', emailConfig);

/**
 * Create system backup
 * @returns {Promise} Backup result
 */
export const createBackup = () =>
  adminApi.post('/settings/backup');

// =============================================================================
// ANALYTICS ENDPOINTS
// =============================================================================

/**
 * Get advanced analytics data
 * @param {Object} params - Query parameters (days, etc.)
 * @returns {Promise} Analytics data
 */
export const getAnalytics = (params = {}) =>
  adminApi.get('/analytics', { params });

/**
 * Export analytics data
 * @param {Object} params - Export parameters (format, days)
 * @returns {Promise} Export result
 */
export const exportAnalytics = (params = {}) =>
  adminApi.post('/analytics/export', params);

// =============================================================================
// HEALTH ALERTS ENDPOINTS
// =============================================================================

/**
 * Get health alerts
 * @param {Object} params - Query parameters (status, priority)
 * @returns {Promise} Health alerts list
 */
export const getHealthAlerts = (params = {}) =>
  adminApi.get('/health-alerts', { params });

/**
 * Acknowledge a health alert
 * @param {string} alertId - Alert ID
 * @returns {Promise} Acknowledgement confirmation
 */
export const acknowledgeAlert = (alertId) =>
  adminApi.put(`/health-alerts/${alertId}/acknowledge`);

/**
 * Resolve a health alert
 * @param {string} alertId - Alert ID
 * @returns {Promise} Resolution confirmation
 */
export const resolveAlert = (alertId) =>
  adminApi.put(`/health-alerts/${alertId}/resolve`);

/**
 * Escalate a health alert
 * @param {string} alertId - Alert ID
 * @returns {Promise} Escalation confirmation
 */
export const escalateAlert = (alertId) =>
  adminApi.put(`/health-alerts/${alertId}/escalate`);

// =============================================================================
// NOTIFICATION ENDPOINTS
// =============================================================================

/**
 * Get admin notifications
 * @param {Object} params - Query parameters (status, category)
 * @returns {Promise} Notifications list
 */
export const getNotifications = (params = {}) =>
  adminApi.get('/notifications', { params });

/**
 * Mark notification as read
 * @param {string} notificationId - Notification ID
 * @returns {Promise} Update confirmation
 */
export const markNotificationRead = (notificationId) =>
  adminApi.put(`/notifications/${notificationId}/read`);

/**
 * Mark all notifications as read
 * @returns {Promise} Update confirmation
 */
export const markAllRead = () =>
  adminApi.put('/notifications/read-all');

/**
 * Delete a notification
 * @param {string} notificationId - Notification ID
 * @returns {Promise} Deletion confirmation
 */
export const deleteNotification = (notificationId) =>
  adminApi.delete(`/notifications/${notificationId}`);

// =============================================================================
// BULK OPERATIONS ENDPOINTS
// =============================================================================

/**
 * Bulk update user statuses
 * @param {Object} data - { userIds: string[], status: string, reason: string }
 * @returns {Promise} Bulk update result
 */
export const bulkUpdateUserStatus = (data) =>
  adminApi.post('/users/bulk-status', data);

/**
 * Bulk send notifications to users
 * @param {Object} data - { userIds: string[], title: string, message: string, type: string, priority: string }
 * @returns {Promise} Send result
 */
export const bulkSendNotifications = (data) =>
  adminApi.post('/users/bulk-notify', data);

/**
 * Export users data
 * @param {Object} params - Export parameters (format, filters)
 * @returns {Promise} Export result
 */
export const exportUsers = (params = {}) =>
  adminApi.post('/users/export', params);

/**
 * Export reports data
 * @param {Object} params - Export parameters (format, filters)
 * @returns {Promise} Export result
 */
export const exportReports = (params = {}) =>
  adminApi.post('/reports/export', params);

// Export the admin API instance for custom requests
export default adminApi;

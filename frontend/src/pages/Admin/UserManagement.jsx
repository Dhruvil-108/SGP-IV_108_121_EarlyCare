/**
 * User Management Page
 * ====================
 * Admin page for managing user accounts.
 * 
 * Features:
 * - Paginated user list
 * - Search and filter functionality
 * - User status management (activate, suspend, deactivate)
 * - User details modal
 * - Audit trail for status changes
 * - Bulk operations (select multiple users)
 * - Export functionality
 * 
 * Privacy:
 * - Only displays limited user info
 * - Sensitive data is masked
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  MagnifyingGlassIcon,
  FunnelIcon,
  ArrowPathIcon,
  XMarkIcon,
  UserIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  ArrowDownTrayIcon,
  TrashIcon,
  PauseCircleIcon,
  PlayCircleIcon,
  EnvelopeIcon
} from '@heroicons/react/24/outline';

// Import admin components and layout
import AdminLayout from '../../components/Admin/AdminLayout';
import UserTable from '../../components/Admin/UserTable';

// Import admin API
import { getUsers, getUserDetails, updateUserStatus, bulkUpdateUserStatus, bulkSendNotifications, exportUsers } from '../../services/adminApi';

const UserManagement = () => {
  // State management
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 1
  });

  // Filter and search state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Modal state for user details
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [userLoading, setUserLoading] = useState(false);

  // Status change confirmation state
  const [statusChangeModal, setStatusChangeModal] = useState({
    show: false,
    userId: null,
    newStatus: null,
    reason: ''
  });
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Toast notification state
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Bulk selection state
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [bulkActionModal, setBulkActionModal] = useState({
    show: false,
    action: null,
    reason: '',
    message: { title: '', message: '', type: 'info', priority: 'normal' }
  });

  /**
   * Fetch users from API
   */
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        page: pagination.page,
        limit: pagination.limit,
        ...(searchTerm && { search: searchTerm }),
        ...(statusFilter && { status: statusFilter })
      };

      const response = await getUsers(params);
      setUsers(response.data.users);
      setPagination(response.data.pagination);
      setSelectedUsers([]); // Clear selection on fetch

      console.log('Users loaded:', response.data.users.length);
    } catch (err) {
      console.error('Failed to load users:', err);
      setError(err.response?.data?.error || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, searchTerm, statusFilter]);

  // Fetch users on mount and when filters change
  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  /**
   * Handle page change
   */
  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  /**
   * Handle search with debounce
   */
  const handleSearch = (value) => {
    setSearchTerm(value);
    setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page
  };

  /**
   * Handle status filter change
   */
  const handleStatusFilterChange = (status) => {
    setStatusFilter(status);
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  /**
   * View user details
   */
  const handleViewUser = async (userId) => {
    try {
      setUserLoading(true);
      setShowUserModal(true);

      const response = await getUserDetails(userId);
      setSelectedUser(response.data.user);
    } catch (err) {
      console.error('Failed to load user details:', err);
      showToast('Failed to load user details', 'error');
    } finally {
      setUserLoading(false);
    }
  };

  /**
   * Initiate status change
   */
  const handleStatusChangeInit = (userId, newStatus) => {
    const user = users.find(u => u.id === userId);
    if (user?.status === newStatus) return;

    setStatusChangeModal({
      show: true,
      userId,
      newStatus,
      reason: ''
    });
  };

  /**
   * Confirm and execute status change
   */
  const handleStatusChangeConfirm = async () => {
    try {
      setStatusUpdating(true);

      await updateUserStatus(
        statusChangeModal.userId,
        statusChangeModal.newStatus,
        statusChangeModal.reason
      );

      // Update local state
      setUsers(prev =>
        prev.map(user =>
          user.id === statusChangeModal.userId
            ? { ...user, status: statusChangeModal.newStatus }
            : user
        )
      );

      showToast(`User status updated to ${statusChangeModal.newStatus}`, 'success');
      setStatusChangeModal({ show: false, userId: null, newStatus: null, reason: '' });
    } catch (err) {
      console.error('Failed to update status:', err);
      showToast(err.response?.data?.error || 'Failed to update status', 'error');
    } finally {
      setStatusUpdating(false);
    }
  };

  /**
   * Show toast notification
   */
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  /**
   * Clear all filters
   */
  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter('');
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  /**
   * Toggle user selection for bulk actions
   */
  const handleToggleUserSelection = (userId) => {
    setSelectedUsers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  /**
   * Select/Deselect all users
   */
  const handleSelectAll = () => {
    if (selectedUsers.length === users.length) {
      setSelectedUsers([]);
    } else {
      setSelectedUsers(users.map(u => u.id));
    }
  };

  /**
   * Open bulk action modal
   */
  const openBulkActionModal = (action) => {
    setBulkActionModal({
      show: true,
      action,
      reason: '',
      message: { title: '', message: '', type: 'info', priority: 'normal' }
    });
  };

  /**
   * Execute bulk action
   */
  const handleBulkActionConfirm = async () => {
    try {
      setStatusUpdating(true);
      
      const { action, reason, message } = bulkActionModal;

      if (action === 'notify') {
        // Send notification to selected users
        await bulkSendNotifications({
          userIds: selectedUsers,
          title: message.title || 'Admin Notification',
          message: message.message,
          type: message.type || 'info',
          priority: message.priority || 'normal'
        });
        showToast(`Notification sent to ${selectedUsers.length} users`, 'success');
      } else {
        // Bulk status change
        const newStatus = action === 'activate' ? 'active' : action === 'suspend' ? 'suspended' : 'deactivated';
        await bulkUpdateUserStatus({
          userIds: selectedUsers,
          status: newStatus,
          reason: reason
        });
        
        // Update local state
        setUsers(prev =>
          prev.map(user =>
            selectedUsers.includes(user.id)
              ? { ...user, status: newStatus }
              : user
          )
        );
        showToast(`${selectedUsers.length} users updated to ${newStatus}`, 'success');
      }

      setSelectedUsers([]);
      setBulkActionModal({ 
        show: false, 
        action: null, 
        reason: '', 
        message: { title: '', message: '', type: 'info', priority: 'normal' }
      });
    } catch (err) {
      console.error('Bulk action failed:', err);
      showToast(err.response?.data?.error || 'Bulk action failed', 'error');
    } finally {
      setStatusUpdating(false);
    }
  };

  /**
   * Handle export users
   */
  const handleExportUsers = async (format) => {
    try {
      showToast(`Exporting users as ${format.toUpperCase()}...`, 'success');
      const response = await exportUsers({ format, filters: { status: statusFilter, search: searchTerm } });
      
      // Create download link
      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `users_export_${new Date().toISOString().split('T')[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      showToast(`Users exported successfully`, 'success');
    } catch (err) {
      console.error('Export failed:', err);
      showToast('Export failed', 'error');
    }
  };

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">User Management</h1>
        <p className="text-sm text-gray-500 mt-1">
          View and manage registered user accounts
        </p>
      </div>

      {/* Search and Filters Bar */}
      <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search Input */}
          <div className="flex-1 relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-emerald-500 focus:border-emerald-500"
            />
          </div>

          {/* Filter Toggle */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`inline-flex items-center px-4 py-2 border rounded-md text-sm font-medium ${
              showFilters || statusFilter
                ? 'border-emerald-500 text-emerald-600 bg-emerald-50'
                : 'border-gray-300 text-gray-700 bg-white hover:bg-gray-50'
            }`}
          >
            <FunnelIcon className="h-5 w-5 mr-2" />
            Filters {statusFilter && '(1)'}
          </button>

          {/* Export Dropdown */}
          <div className="relative group">
            <button className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
              <ArrowDownTrayIcon className="h-5 w-5 mr-2" />
              Export
            </button>
            <div className="absolute right-0 mt-2 w-40 bg-white rounded-md shadow-lg border border-gray-200 hidden group-hover:block z-10">
              <button
                onClick={() => handleExportUsers('csv')}
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Export as CSV
              </button>
              <button
                onClick={() => handleExportUsers('json')}
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Export as JSON
              </button>
              <button
                onClick={() => handleExportUsers('excel')}
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Export as Excel
              </button>
            </div>
          </div>

          {/* Refresh Button */}
          <button
            onClick={fetchUsers}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            <ArrowPathIcon className={`h-5 w-5 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {/* Expanded Filters */}
        {showFilters && (
          <div className="mt-4 pt-4 border-t border-gray-200 flex flex-wrap gap-4">
            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => handleStatusFilterChange(e.target.value)}
                className="border border-gray-300 rounded-md px-3 py-2 focus:ring-emerald-500 focus:border-emerald-500"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
                <option value="deactivated">Deactivated</option>
              </select>
            </div>

            {/* Clear Filters */}
            {(searchTerm || statusFilter) && (
              <button
                onClick={clearFilters}
                className="self-end text-sm text-emerald-600 hover:text-emerald-800"
              >
                Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bulk Actions Bar */}
      {selectedUsers.length > 0 && (
        <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedUsers.length === users.length}
                onChange={handleSelectAll}
                className="h-4 w-4 text-emerald-600 rounded border-gray-300 focus:ring-emerald-500"
              />
              <span className="text-sm font-medium text-emerald-800">
                {selectedUsers.length} user{selectedUsers.length > 1 ? 's' : ''} selected
              </span>
              <button
                onClick={() => setSelectedUsers([])}
                className="text-sm text-emerald-600 hover:text-emerald-800 underline ml-2"
              >
                Clear selection
              </button>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={() => openBulkActionModal('activate')}
                className="inline-flex items-center px-3 py-1.5 bg-green-600 text-white text-sm rounded-md hover:bg-green-700"
              >
                <PlayCircleIcon className="h-4 w-4 mr-1" />
                Activate
              </button>
              <button
                onClick={() => openBulkActionModal('suspend')}
                className="inline-flex items-center px-3 py-1.5 bg-yellow-600 text-white text-sm rounded-md hover:bg-yellow-700"
              >
                <PauseCircleIcon className="h-4 w-4 mr-1" />
                Suspend
              </button>
              <button
                onClick={() => openBulkActionModal('deactivate')}
                className="inline-flex items-center px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700"
              >
                <TrashIcon className="h-4 w-4 mr-1" />
                Deactivate
              </button>
              <button
                onClick={() => openBulkActionModal('notify')}
                className="inline-flex items-center px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700"
              >
                <EnvelopeIcon className="h-4 w-4 mr-1" />
                Send Notification
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
            <p className="ml-3 text-sm text-red-700">{error}</p>
          </div>
        </div>
      )}

      {/* Users Table */}
      <UserTable
        users={users}
        loading={loading}
        onViewUser={handleViewUser}
        onStatusChange={handleStatusChangeInit}
        pagination={pagination}
        onPageChange={handlePageChange}
        selectedUsers={selectedUsers}
        onToggleSelection={handleToggleUserSelection}
        onSelectAll={handleSelectAll}
      />

      {/* User Details Modal */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75"
              onClick={() => setShowUserModal(false)}
            />

            {/* Modal Content */}
            <div className="relative bg-white rounded-lg shadow-xl max-w-lg w-full p-6">
              {/* Close Button */}
              <button
                onClick={() => setShowUserModal(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>

              {userLoading ? (
                <div className="text-center py-8">
                  <ArrowPathIcon className="h-8 w-8 mx-auto text-indigo-500 animate-spin" />
                  <p className="mt-2 text-gray-600">Loading user details...</p>
                </div>
              ) : selectedUser ? (
                <>
                  {/* User Header */}
                  <div className="flex items-center mb-6">
                    <div className="h-16 w-16 rounded-full bg-indigo-100 flex items-center justify-center">
                      <UserIcon className="h-8 w-8 text-indigo-600" />
                    </div>
                    <div className="ml-4">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {selectedUser.name}
                      </h3>
                      <p className="text-sm text-gray-500">{selectedUser.email}</p>
                    </div>
                  </div>

                  {/* User Details */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm font-medium text-gray-500">Role</p>
                        <p className="text-sm text-gray-900 capitalize">{selectedUser.role}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-500">Status</p>
                        <p className="text-sm text-gray-900 capitalize">{selectedUser.status}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-500">Reports</p>
                        <p className="text-sm text-gray-900">{selectedUser.reports_count || 0}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-500">Joined</p>
                        <p className="text-sm text-gray-900">
                          {selectedUser.created_at
                            ? new Date(selectedUser.created_at).toLocaleDateString()
                            : 'N/A'}
                        </p>
                      </div>
                    </div>

                    {/* Report Summary */}
                    {selectedUser.report_summary?.length > 0 && (
                      <div className="pt-4 border-t border-gray-200">
                        <p className="text-sm font-medium text-gray-500 mb-2">Report Summary</p>
                        <div className="space-y-2">
                          {selectedUser.report_summary.map((item, index) => (
                            <div
                              key={index}
                              className="flex justify-between text-sm bg-gray-50 px-3 py-2 rounded"
                            >
                              <span className="text-gray-600">{item.disease_type}</span>
                              <span className="text-gray-900 font-medium">{item.count} reports</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Privacy Notice */}
                    <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                      <p className="text-xs text-yellow-800">
                        <strong>Privacy Notice:</strong> Sensitive personal and medical data is not
                        displayed to protect user privacy.
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-center text-gray-500">User not found</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Status Change Confirmation Modal */}
      {statusChangeModal.show && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75"
              onClick={() => setStatusChangeModal({ ...statusChangeModal, show: false })}
            />

            <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Confirm Status Change
              </h3>

              <p className="text-sm text-gray-600 mb-4">
                Are you sure you want to change this user's status to{' '}
                <span className="font-medium">{statusChangeModal.newStatus}</span>?
              </p>

              {/* Reason input for audit */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reason (for audit log)
                </label>
                <textarea
                  value={statusChangeModal.reason}
                  onChange={(e) =>
                    setStatusChangeModal({ ...statusChangeModal, reason: e.target.value })
                  }
                  placeholder="Optional: Enter reason for status change..."
                  rows={3}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() =>
                    setStatusChangeModal({ show: false, userId: null, newStatus: null, reason: '' })
                  }
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleStatusChangeConfirm}
                  disabled={statusUpdating}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-md text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
                >
                  {statusUpdating ? 'Updating...' : 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Action Modal */}
      {bulkActionModal.show && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div
              className="fixed inset-0 bg-gray-500 bg-opacity-75"
              onClick={() => setBulkActionModal({ show: false, action: null, reason: '', message: '' })}
            />

            <div className="relative bg-white rounded-lg shadow-xl max-w-md w-full p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                {bulkActionModal.action === 'notify' 
                  ? `Send Notification to ${selectedUsers.length} User${selectedUsers.length > 1 ? 's' : ''}`
                  : `${bulkActionModal.action?.charAt(0).toUpperCase()}${bulkActionModal.action?.slice(1)} ${selectedUsers.length} User${selectedUsers.length > 1 ? 's' : ''}`
                }
              </h3>

              {bulkActionModal.action === 'notify' ? (
                <div className="space-y-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Notification Title *
                    </label>
                    <input
                      type="text"
                      value={bulkActionModal.message?.title || ''}
                      onChange={(e) =>
                        setBulkActionModal({ 
                          ...bulkActionModal, 
                          message: { ...bulkActionModal.message, title: e.target.value }
                        })
                      }
                      placeholder="Enter notification title..."
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Message *
                    </label>
                    <textarea
                      value={bulkActionModal.message?.message || ''}
                      onChange={(e) =>
                        setBulkActionModal({ 
                          ...bulkActionModal, 
                          message: { ...bulkActionModal.message, message: e.target.value }
                        })
                      }
                      placeholder="Enter notification message..."
                      rows={4}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Type
                      </label>
                      <select
                        value={bulkActionModal.message?.type || 'info'}
                        onChange={(e) =>
                          setBulkActionModal({ 
                            ...bulkActionModal, 
                            message: { ...bulkActionModal.message, type: e.target.value }
                          })
                        }
                        className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-emerald-500 focus:border-emerald-500"
                      >
                        <option value="info">Info</option>
                        <option value="success">Success</option>
                        <option value="warning">Warning</option>
                        <option value="error">Error</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Priority
                      </label>
                      <select
                        value={bulkActionModal.message?.priority || 'normal'}
                        onChange={(e) =>
                          setBulkActionModal({ 
                            ...bulkActionModal, 
                            message: { ...bulkActionModal.message, priority: e.target.value }
                          })
                        }
                        className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-emerald-500 focus:border-emerald-500"
                      >
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-600 mb-4">
                    Are you sure you want to {bulkActionModal.action} {selectedUsers.length} selected user{selectedUsers.length > 1 ? 's' : ''}?
                    {bulkActionModal.action === 'deactivate' && (
                      <span className="block mt-2 text-red-600 font-medium">
                        ⚠️ This action will prevent users from accessing their accounts.
                      </span>
                    )}
                  </p>

                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Reason (for audit log)
                    </label>
                    <textarea
                      value={bulkActionModal.reason}
                      onChange={(e) =>
                        setBulkActionModal({ ...bulkActionModal, reason: e.target.value })
                      }
                      placeholder="Enter reason for this action..."
                      rows={3}
                      className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-emerald-500 focus:border-emerald-500"
                    />
                  </div>
                </>
              )}

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() =>
                    setBulkActionModal({ 
                      show: false, 
                      action: null, 
                      reason: '', 
                      message: { title: '', message: '', type: 'info', priority: 'normal' }
                    })
                  }
                  className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkActionConfirm}
                  disabled={statusUpdating || (bulkActionModal.action === 'notify' && (!bulkActionModal.message?.title || !bulkActionModal.message?.message))}
                  className={`px-4 py-2 text-white rounded-md text-sm font-medium disabled:opacity-50 ${
                    bulkActionModal.action === 'activate' ? 'bg-green-600 hover:bg-green-700' :
                    bulkActionModal.action === 'suspend' ? 'bg-yellow-600 hover:bg-yellow-700' :
                    bulkActionModal.action === 'deactivate' ? 'bg-red-600 hover:bg-red-700' :
                    'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {statusUpdating ? 'Processing...' : 'Confirm'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast.show && (
        <div className="fixed bottom-4 right-4 z-50">
          <div
            className={`flex items-center px-4 py-3 rounded-lg shadow-lg ${
              toast.type === 'success'
                ? 'bg-green-500 text-white'
                : 'bg-red-500 text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircleIcon className="h-5 w-5 mr-2" />
            ) : (
              <ExclamationTriangleIcon className="h-5 w-5 mr-2" />
            )}
            {toast.message}
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default UserManagement;

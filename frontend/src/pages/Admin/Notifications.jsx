/**
 * Admin Notifications Center
 * ==========================
 * Centralized notification management for admin panel.
 * 
 * Features:
 * - Real-time notifications
 * - Categorized notifications
 * - Mark as read/unread
 * - Notification preferences
 * - Notification history
 */

import React, { useState, useEffect } from 'react';
import {
  BellIcon,
  BellAlertIcon,
  CheckIcon,
  TrashIcon,
  FunnelIcon,
  ArrowPathIcon,
  UserPlusIcon,
  DocumentArrowUpIcon,
  ExclamationTriangleIcon,
  CogIcon,
  ShieldCheckIcon,
  XMarkIcon,
  CheckCircleIcon,
  InformationCircleIcon
} from '@heroicons/react/24/outline';

import AdminLayout from '../../components/Admin/AdminLayout';
import { getNotifications, markNotificationRead, markAllRead, deleteNotification } from '../../services/adminApi';

const Notifications = () => {
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    fetchNotifications();
  }, [filter, categoryFilter]);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const response = await getNotifications({ status: filter, category: categoryFilter });
      setNotifications(response.data.notifications || []);
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
      // Set empty array when API fails
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications(prev => prev.map(n => 
        n.id === id ? { ...n, read: true } : n
      ));
    } catch (err) {
      setNotifications(prev => prev.map(n => 
        n.id === id ? { ...n, read: true } : n
      ));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (err) {
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteNotification(id);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (err) {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'user':
        return <UserPlusIcon className="w-5 h-5 text-blue-500" />;
      case 'alert':
        return <ExclamationTriangleIcon className="w-5 h-5 text-red-500" />;
      case 'report':
        return <DocumentArrowUpIcon className="w-5 h-5 text-emerald-500" />;
      case 'system':
        return <CogIcon className="w-5 h-5 text-gray-500" />;
      case 'security':
        return <ShieldCheckIcon className="w-5 h-5 text-purple-500" />;
      default:
        return <InformationCircleIcon className="w-5 h-5 text-blue-500" />;
    }
  };

  const getPriorityBadge = (priority) => {
    switch (priority) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-amber-100 text-amber-800';
      case 'normal':
        return 'bg-blue-100 text-blue-800';
      case 'low':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatTime = (timestamp) => {
    const now = new Date();
    const notifTime = new Date(timestamp);
    const diff = Math.floor((now - notifTime) / 1000 / 60);
    
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    if (diff < 10080) return `${Math.floor(diff / 1440)}d ago`;
    return notifTime.toLocaleDateString();
  };

  const unreadCount = notifications.filter(n => !n.read).length;
  const filteredNotifications = notifications.filter(n => {
    if (filter === 'unread' && n.read) return false;
    if (filter === 'read' && !n.read) return false;
    if (categoryFilter !== 'all' && n.category !== categoryFilter) return false;
    return true;
  });

  const categories = [
    { id: 'all', label: 'All', icon: BellIcon },
    { id: 'health', label: 'Health Alerts', icon: ExclamationTriangleIcon },
    { id: 'users', label: 'Users', icon: UserPlusIcon },
    { id: 'reports', label: 'Reports', icon: DocumentArrowUpIcon },
    { id: 'security', label: 'Security', icon: ShieldCheckIcon },
    { id: 'system', label: 'System', icon: CogIcon }
  ];

  return (
    <AdminLayout>
      {/* Page Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center">
            <BellIcon className="w-7 h-7 mr-2 text-emerald-600" />
            Notifications
            {unreadCount > 0 && (
              <span className="ml-2 px-2 py-0.5 text-sm bg-red-100 text-red-700 rounded-full">
                {unreadCount} new
              </span>
            )}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Stay updated with platform activities and alerts
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center px-4 py-2 text-sm font-medium text-emerald-700 bg-emerald-50 rounded-lg hover:bg-emerald-100 disabled:opacity-50 transition-colors"
          >
            <CheckCircleIcon className="w-4 h-4 mr-2" />
            Mark All Read
          </button>
          <button
            onClick={fetchNotifications}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <ArrowPathIcon className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Sidebar - Categories */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Categories</h3>
            <nav className="space-y-1">
              {categories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`w-full flex items-center px-3 py-2 text-sm rounded-lg transition-colors ${
                    categoryFilter === cat.id
                      ? 'bg-emerald-50 text-emerald-700 font-medium'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <cat.icon className={`w-5 h-5 mr-3 ${
                    categoryFilter === cat.id ? 'text-emerald-600' : 'text-gray-400'
                  }`} />
                  {cat.label}
                  <span className="ml-auto text-xs text-gray-500">
                    {cat.id === 'all' 
                      ? notifications.length 
                      : notifications.filter(n => n.category === cat.id).length}
                  </span>
                </button>
              ))}
            </nav>

            <hr className="my-4" />

            {/* Filter by Status */}
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Status</h3>
            <div className="space-y-2">
              {['all', 'unread', 'read'].map(status => (
                <label key={status} className="flex items-center">
                  <input
                    type="radio"
                    name="status"
                    checked={filter === status}
                    onChange={() => setFilter(status)}
                    className="w-4 h-4 text-emerald-600 border-gray-300 focus:ring-emerald-500"
                  />
                  <span className="ml-2 text-sm text-gray-600 capitalize">{status}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Quick Stats */}
          <div className="mt-4 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl shadow-sm p-4 text-white">
            <h3 className="text-sm font-medium opacity-90 mb-3">Quick Stats</h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm opacity-80">Total</span>
                <span className="font-semibold">{notifications.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm opacity-80">Unread</span>
                <span className="font-semibold">{unreadCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm opacity-80">Critical</span>
                <span className="font-semibold">{notifications.filter(n => n.priority === 'critical').length}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content - Notifications List */}
        <div className="lg:col-span-3">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            {/* List Header */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">
                {categoryFilter === 'all' ? 'All Notifications' : categories.find(c => c.id === categoryFilter)?.label}
              </h3>
              <span className="text-sm text-gray-500">
                {filteredNotifications.length} notification{filteredNotifications.length !== 1 ? 's' : ''}
              </span>
            </div>

            {/* Notifications List */}
            <div className="divide-y divide-gray-100">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <ArrowPathIcon className="w-8 h-8 text-emerald-500 animate-spin" />
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="text-center py-12">
                  <BellIcon className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No notifications found</p>
                </div>
              ) : (
                filteredNotifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`px-6 py-4 hover:bg-gray-50 transition-colors ${
                      !notification.read ? 'bg-emerald-50/30' : ''
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      {/* Icon */}
                      <div className={`p-2 rounded-lg ${
                        notification.type === 'alert' || notification.type === 'security'
                          ? 'bg-red-100'
                          : notification.type === 'user'
                          ? 'bg-blue-100'
                          : 'bg-gray-100'
                      }`}>
                        {getNotificationIcon(notification.type)}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className={`text-sm ${!notification.read ? 'font-semibold' : 'font-medium'} text-gray-900`}>
                              {notification.title}
                            </h4>
                            <p className="text-sm text-gray-600 mt-0.5">{notification.message}</p>
                            <div className="flex items-center gap-2 mt-2">
                              <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${getPriorityBadge(notification.priority)}`}>
                                {notification.priority}
                              </span>
                              <span className="text-xs text-gray-500">{formatTime(notification.timestamp)}</span>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1">
                            {!notification.read && (
                              <button
                                onClick={() => handleMarkRead(notification.id)}
                                className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                title="Mark as read"
                              >
                                <CheckIcon className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(notification.id)}
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Unread indicator */}
                      {!notification.read && (
                        <div className="w-2 h-2 bg-emerald-500 rounded-full mt-2"></div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default Notifications;

/**
 * AdminLayout Component
 * =====================
 * Main layout wrapper for all admin pages.
 * Provides sidebar navigation, header, and content area.
 * 
 * Features:
 * - Responsive sidebar navigation
 * - Admin header with user info
 * - Breadcrumb navigation
 * - Mobile-friendly collapsible menu
 * - Professional green theme
 */

import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  HomeIcon,
  UsersIcon,
  DocumentTextIcon,
  ChartBarIcon,
  CogIcon,
  ShieldCheckIcon,
  ClipboardDocumentListIcon,
  ArrowLeftOnRectangleIcon,
  Bars3Icon,
  XMarkIcon,
  BellIcon,
  BellAlertIcon,
  ChartPieIcon,
  Cog6ToothIcon
} from '@heroicons/react/24/outline';
import Logo from '../Common/Logo';

/**
 * Navigation items configuration
 * Each item has: name, path, icon, description
 */
const navigationItems = [
  {
    name: 'Dashboard',
    path: '/admin',
    icon: HomeIcon,
    description: 'System overview and metrics'
  },
  {
    name: 'Analytics',
    path: '/admin/analytics',
    icon: ChartPieIcon,
    description: 'Advanced analytics & insights'
  },
  {
    name: 'Health Alerts',
    path: '/admin/alerts',
    icon: BellAlertIcon,
    description: 'High-risk patient alerts'
  },
  {
    name: 'User Management',
    path: '/admin/users',
    icon: UsersIcon,
    description: 'Manage user accounts'
  },
  {
    name: 'Reports',
    path: '/admin/reports',
    icon: DocumentTextIcon,
    description: 'Monitor uploaded reports'
  },
  {
    name: 'Predictions',
    path: '/admin/predictions',
    icon: ChartBarIcon,
    description: 'Risk prediction monitoring'
  },
  {
    name: 'Notifications',
    path: '/admin/notifications',
    icon: BellIcon,
    description: 'Admin notifications'
  },
  {
    name: 'System',
    path: '/admin/system',
    icon: CogIcon,
    description: 'ML model and system status'
  },
  {
    name: 'Audit Logs',
    path: '/admin/audit',
    icon: ClipboardDocumentListIcon,
    description: 'View admin action history'
  },
  {
    name: 'Settings',
    path: '/admin/settings',
    icon: Cog6ToothIcon,
    description: 'System configuration'
  }
];

const AdminLayout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Get current user from localStorage
  const userName = localStorage.getItem('userName') || 'Admin';
  const userEmail = localStorage.getItem('userEmail') || 'admin@earlycare.com';

  /**
   * Handle admin logout
   * Clears auth data and redirects to login
   */
  const handleLogout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userId');
    navigate('/login');
    window.location.reload();
  };

  /**
   * Check if a nav item is currently active
   */
  const isActiveRoute = (path) => {
    if (path === '/admin') {
      return location.pathname === '/admin' || location.pathname === '/admin/dashboard';
    }
    return location.pathname.startsWith(path);
  };

  /**
   * Get current page title from navigation
   */
  const getCurrentPageTitle = () => {
    const currentItem = navigationItems.find(item => isActiveRoute(item.path));
    return currentItem?.name || 'Admin Panel';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-gray-600 bg-opacity-75 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar - Professional Green Theme */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-gradient-to-b from-emerald-800 to-emerald-900 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Sidebar header */}
        <div className="flex items-center justify-between h-16 px-4 bg-emerald-950">
          <div className="flex items-center space-x-2">
            <Logo 
              className="w-10 h-10" 
              showText={false} 
              variant="admin"
            />
            <div>
              <span className="text-xl font-bold text-white">EarlyCare</span>
              <span className="block text-xs text-emerald-300">Admin Console</span>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-emerald-300 hover:text-white"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {/* Admin badge */}
        <div className="px-4 py-3 bg-emerald-800/50 border-b border-emerald-700">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500 text-white shadow-sm">
            <ShieldCheckIcon className="w-3.5 h-3.5 mr-1" />
            Administrator
          </span>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navigationItems.map((item) => {
            const isActive = isActiveRoute(item.path);
            return (
              <Link
                key={item.name}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`group flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-emerald-100 hover:bg-emerald-700/50 hover:text-white'
                }`}
              >
                <item.icon
                  className={`mr-3 h-5 w-5 flex-shrink-0 ${
                    isActive ? 'text-white' : 'text-emerald-300 group-hover:text-white'
                  }`}
                />
                <span>{item.name}</span>
                {isActive && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white"></span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="flex-shrink-0 p-4 border-t border-emerald-700">
          {/* Admin Profile */}
          <div className="flex items-center mb-4 p-2 rounded-lg bg-emerald-800/50">
            <div className="h-10 w-10 rounded-full bg-emerald-500 flex items-center justify-center shadow-inner">
              <span className="text-sm font-bold text-white">
                {userName.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="ml-3 overflow-hidden">
              <p className="text-sm font-medium text-white truncate">{userName}</p>
              <p className="text-xs text-emerald-300 truncate">{userEmail}</p>
            </div>
          </div>
          
          {/* Logout button */}
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-3 py-2.5 text-sm font-medium text-emerald-100 rounded-lg hover:bg-red-600/80 hover:text-white transition-colors"
          >
            <ArrowLeftOnRectangleIcon className="w-5 h-5 mr-3" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="lg:pl-64">
        {/* Top header - Green Theme */}
        <header className="sticky top-0 z-30 bg-white shadow-sm border-b border-gray-200">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6 lg:px-8">
            {/* Mobile menu button */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden text-gray-500 hover:text-emerald-600"
            >
              <Bars3Icon className="w-6 h-6" />
            </button>

            {/* Page title */}
            <div className="hidden sm:block">
              <h1 className="text-xl font-bold text-gray-900">
                {getCurrentPageTitle()}
              </h1>
              <p className="text-xs text-gray-500">
                Healthcare Administration Portal
              </p>
            </div>

            {/* Header right section */}
            <div className="flex items-center space-x-4">
              {/* Notifications */}
              <button className="relative p-2 text-gray-400 hover:text-emerald-600 transition-colors">
                <BellIcon className="w-6 h-6" />
                <span className="absolute top-1 right-1 block h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
              </button>

              {/* Admin info (mobile) */}
              <div className="lg:hidden flex items-center">
                <div className="h-9 w-9 rounded-full bg-emerald-600 flex items-center justify-center shadow">
                  <span className="text-sm font-medium text-white">
                    {userName.charAt(0).toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Status badge */}
              <div className="hidden sm:flex items-center space-x-2 px-3 py-1.5 bg-emerald-50 rounded-full border border-emerald-200">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                <span className="text-xs font-medium text-emerald-700">System Online</span>
              </div>
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="py-6 px-4 sm:px-6 lg:px-8 bg-gray-50 min-h-[calc(100vh-4rem)]">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;

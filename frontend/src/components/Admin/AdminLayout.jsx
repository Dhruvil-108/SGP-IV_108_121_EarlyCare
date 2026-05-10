/**
 * Admin Layout — Unified Slate Dark Theme
 * ========================================
 * Clean, modern dark admin panel shell.
 * Consistent slate-900 palette throughout.
 */

import React, { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Users, FileBarChart, BrainCircuit, Server,
  Shield, Bell, Settings, AlertTriangle, BarChart3, ChevronLeft,
  ChevronRight, LogOut, Stethoscope, Menu, X
} from 'lucide-react';

const navItems = [
  { path: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/admin/users', label: 'Users', icon: Users },
  { path: '/admin/reports', label: 'Reports', icon: FileBarChart },
  { path: '/admin/predictions', label: 'Predictions', icon: BrainCircuit },
  { path: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { path: '/admin/health-alerts', label: 'Health Alerts', icon: AlertTriangle },
  { path: '/admin/system', label: 'System', icon: Server },
  { path: '/admin/audit-logs', label: 'Audit Logs', icon: Shield },
  { path: '/admin/notifications', label: 'Notifications', icon: Bell },
  { path: '/admin/settings', label: 'Settings', icon: Settings },
];

const AdminLayout = ({ children, setIsAuthenticated, setIsAdmin }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Proper logout: clear ALL localStorage keys + reset React state
  const handleLogout = () => {
    ['authToken', 'userRole', 'userName', 'userEmail', 'userId', 'token', 'user'].forEach(
      (k) => localStorage.removeItem(k)
    );
    if (setIsAuthenticated) setIsAuthenticated(false);
    if (setIsAdmin) setIsAdmin(false);
    window.dispatchEvent(new Event('app-logout'));
    navigate('/login', { replace: true });
  };

  // Check if a nav item is active (also handle /admin exact path)
  const isItemActive = (itemPath) => {
    if (location.pathname === itemPath) return true;
    if (itemPath === '/admin/dashboard' && location.pathname === '/admin') return true;
    return false;
  };

  const sidebarW = collapsed ? 'w-20' : 'w-64';

  /* ─── Sidebar link renderer ─── */
  const renderNavLink = (item, onClick) => {
    const active = isItemActive(item.path);
    return (
      <NavLink
        key={item.path}
        to={item.path}
        onClick={onClick}
        className={() =>
          `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200
           ${active
            ? 'bg-[#DFF7E8] text-[#1F8F5E] border-l-[3px] border-[#2CB97D]'
            : 'text-white hover:bg-[#2CB97D]/15 hover:text-white border-l-[3px] border-transparent'
          }`
        }
      >
        <item.icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#1F8F5E]' : 'text-white'}`} />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </NavLink>
    );
  };

  return (
    <div className="admin-theme flex h-screen bg-[#F4FDF7] text-[#1A2E22] overflow-hidden">
      {/* ── Desktop Sidebar ── */}
      <aside
        className={`hidden lg:flex flex-col ${sidebarW} transition-all duration-300 ease-in-out
                     admin-sidebar bg-[#1F3D2C] border-r border-[#DFF7E8] relative z-30`}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5 border-b border-[#DFF7E8]">
          <div className="w-9 h-9 rounded-xl bg-[#DFF7E8] flex items-center justify-center shrink-0">
            <Stethoscope className="w-5 h-5 text-[#1F8F5E]" />
          </div>
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: 'auto' }}
              exit={{ opacity: 0, width: 0 }}
              className="text-lg font-display font-bold text-white whitespace-nowrap"
            >
              EarlyCare
            </motion.span>
          )}
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto scrollbar-thin">
          {navItems.map((item) => renderNavLink(item))}
        </nav>

        {/* Collapse + Logout */}
        <div className="px-3 py-3 border-t border-[#DFF7E8] space-y-1">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium
                       text-white hover:bg-[#E05C5C]/10 hover:text-[#E05C5C] transition-all duration-200"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            {!collapsed && <span>Logout</span>}
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex items-center justify-center w-full py-2 rounded-xl
                       text-white hover:bg-[#2CB97D]/15 hover:text-white transition-colors"
          >
            {collapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            {!collapsed && <span className="ml-2 text-sm">Collapse</span>}
          </button>
        </div>
      </aside>

      {/* ── Mobile Sidebar ── */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 z-40 lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }} animate={{ x: 0 }} exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 25, stiffness: 250 }}
              className="fixed left-0 top-0 bottom-0 w-[280px] admin-sidebar bg-[#1F3D2C] border-r border-[#DFF7E8] z-50 lg:hidden flex flex-col"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#DFF7E8]">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#DFF7E8] flex items-center justify-center">
                    <Stethoscope className="w-5 h-5 text-[#1F8F5E]" />
                  </div>
                  <span className="text-lg font-display font-bold text-white">EarlyCare</span>
                </div>
                <button onClick={() => setMobileOpen(false)} className="p-2 text-white hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => renderNavLink(item, () => setMobileOpen(false)))}
              </nav>
              <div className="px-3 py-3 border-t border-[#DFF7E8]">
                <button onClick={handleLogout}
                  className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium text-white hover:bg-[#E05C5C]/10 hover:text-[#E05C5C] transition-all">
                  <LogOut className="w-5 h-5" /> Logout
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* ── Main Content Area ── */}
      <div className="admin-content flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="h-14 bg-[#FFFFFF] backdrop-blur-lg border-b border-[#DFF7E8] flex items-center justify-between px-6 shrink-0 z-20">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 text-[#7AA98A] hover:text-[#1A2E22] hover:bg-[#DFF7E8] rounded-xl transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-base font-display font-semibold text-[#1A2E22]">Admin Panel</h2>
              <p className="text-xs text-[#7AA98A]">EarlyCare Healthcare Platform</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#DFF7E8] border border-[#DFF7E8]">
              <span className="w-2 h-2 rounded-full bg-[#2CB97D] animate-pulse" />
              <span className="text-xs text-[#2CB97D] font-medium">Online</span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium
                         text-[#7AA98A] hover:text-[#E05C5C] hover:bg-[#E05C5C]/10 transition-all duration-200"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6 bg-[#F4FDF7]">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;

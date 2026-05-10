import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  LogOut,
  User,
  Menu,
  X,
  LayoutDashboard,
  ShieldAlert,
  Activity,
  FileSearch,
  History,
  GitCompare,
  Stethoscope,
  FlaskConical,
  Hospital,
  Shield,
  Zap,
} from 'lucide-react';
import { authAPI } from '../../services/api';
import Logo from './Logo';
import NotificationBell from './NotificationBell';

function Sidebar({ setIsAuthenticated, setIsAdmin }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const menuRef = useRef(null);

  useEffect(() => {
    fetchUserProfile();
  }, []);

  useEffect(() => {
    const handler = () => fetchUserProfile();
    window.addEventListener('userProfileUpdated', handler);
    return () => window.removeEventListener('userProfileUpdated', handler);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowProfileMenu(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const fetchUserProfile = async () => {
    try {
      const response = await authAPI.getProfile();
      setUser(response.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    ['authToken', 'userRole', 'userName', 'userEmail', 'userId', 'token', 'user'].forEach((k) => localStorage.removeItem(k));
    setIsAuthenticated(false);
    if (setIsAdmin) setIsAdmin(false);
    window.dispatchEvent(new Event('app-logout'));
    navigate('/', { replace: true });
  };

  const navLinks = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/risk-assessment', label: 'Risk Assessment', icon: ShieldAlert },
    { path: '/results', label: 'Results', icon: Activity },
    { path: '/report-catalogue', label: 'Report Catalogue', icon: FileSearch },
    { path: '/report-history', label: 'History', icon: History },
    { path: '/comparison', label: 'Comparison', icon: GitCompare },
    { path: '/symptom-checker', label: 'Symptom Checker', icon: Stethoscope },
    { path: '/lab-report-analyzer', label: 'Lab Report Analyzer', icon: FlaskConical },
    { path: '/doctor-finder', label: 'Doctor Finder', icon: Hospital },
    { path: '/medora', label: 'Medora Agent', icon: Zap },
    { path: '/precaution-advisor', label: 'Precaution Advisor', icon: Shield },
  ];

  const isActive = (path) => location.pathname === path;

  const renderLinks = (onClick) => (
    <div className="space-y-1">
      {navLinks.map((link) => {
        const active = isActive(link.path);
        return (
          <button
            key={link.path}
            onClick={() => {
              navigate(link.path);
              if (onClick) onClick();
            }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${active
              ? 'bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
          >
            <link.icon className="w-4 h-4" />
            <span>{link.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="lg:hidden sticky top-0 z-40 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-700/50 px-4 h-16 flex items-center justify-between">
        <button
          onClick={() => setShowMobileMenu(true)}
          className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Open sidebar"
        >
          <Menu className="w-5 h-5 text-slate-600 dark:text-slate-300" />
        </button>
        <button onClick={() => navigate('/dashboard')} className="hover:opacity-90 transition-opacity">
          <Logo />
        </button>
        <NotificationBell />
      </div>

      {showMobileMenu && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowMobileMenu(false)} />
          <aside className="absolute left-0 top-0 h-full w-80 max-w-[85vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <button onClick={() => navigate('/dashboard')} className="hover:opacity-90 transition-opacity">
                <Logo />
              </button>
              <button onClick={() => setShowMobileMenu(false)} className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close sidebar">
                <X className="w-5 h-5 text-slate-600 dark:text-slate-300" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderLinks(() => setShowMobileMenu(false))}</div>
            <button
              onClick={handleLogout}
              className="mt-4 w-full text-left px-3 py-2.5 rounded-xl text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2.5"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </aside>
        </div>
      )}

      <aside className="hidden lg:flex fixed left-0 top-0 h-screen w-72 z-40 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-r border-slate-200/60 dark:border-slate-700/60 flex-col">
        <div className="h-16 px-5 border-b border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
          <button onClick={() => navigate('/dashboard')} className="hover:opacity-90 transition-opacity">
            <Logo />
          </button>
          <NotificationBell />
        </div>

        <div className="p-4 flex-1 overflow-y-auto">{renderLinks()}</div>

        <div className="p-4 border-t border-slate-200/60 dark:border-slate-700/60">
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-full bg-brand-gradient flex items-center justify-center text-white text-sm font-bold overflow-hidden shadow-sm">
                  {loading ? (
                    <span className="w-4 h-4 border-2 border-white/50 border-t-white rounded-full animate-spin" />
                  ) : user?.profile_photo ? (
                    <img src={user.profile_photo} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span>{user?.name?.charAt(0) || 'U'}</span>
                  )}
                </span>
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300 max-w-[150px] truncate">{user?.name || 'User'}</span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showProfileMenu && (
              <div className="absolute bottom-12 left-0 right-0 glass-card shadow-lg py-2 z-50">
                <div className="px-4 py-3 border-b border-slate-200/50 dark:border-slate-700/50">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user?.name}</p>
                  <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                </div>
                <button
                  onClick={() => {
                    navigate('/profile');
                    setShowProfileMenu(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 transition"
                >
                  <User className="w-4 h-4" /> View Profile
                </button>
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/5 flex items-center gap-2.5 transition"
                >
                  <LogOut className="w-4 h-4" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;

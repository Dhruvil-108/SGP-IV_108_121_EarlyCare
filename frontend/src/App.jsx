import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Sidebar from './components/Common/Sidebar';
import Footer from './components/Common/Footer';
import AdminLayout from './components/Admin/AdminLayout';
import ElitaChatbot from './components/Common/ElitaChatbot';

// Pages
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import HealthAnal from './pages/HealthAnal';
import Profile from './pages/Profile';
import RiskAssessment from './pages/RiskAssessment';
import Results from './pages/Results';
import ReportCatalogue from './pages/ReportCatalogue';
import ReportHistory from './pages/ReportHistory';
import Comparison from './pages/Comparison';
import UploadReportPage from './pages/UploadReportPage';
import NotificationsPage from './pages/NotificationsPage';
import SymptomChecker from './pages/SymptomChecker';
import LabReportAnalyzer from './pages/LabReportAnalyzer';
import DoctorFinder from './pages/DoctorFinder';
import MedoraPage from './pages/MedoraPage';
import PrecautionAdvisorPage from './pages/PrecautionAdvisorPage';

// Admin Pages
import AdminDashboard from './pages/Admin/AdminDashboard';
import UserManagement from './pages/Admin/UserManagement';
import ReportsMonitoring from './pages/Admin/ReportsMonitoring';
import PredictionsMonitoring from './pages/Admin/PredictionsMonitoring';
import SystemMonitoring from './pages/Admin/SystemMonitoring';
import AuditLogs from './pages/Admin/AuditLogs';
import Settings from './pages/Admin/Settings';
import Analytics from './pages/Admin/Analytics';
import HealthAlerts from './pages/Admin/HealthAlerts';
import Notifications from './pages/Admin/Notifications';

// Auth Components
import Login from './components/Auth/Login';
import Signup from './components/Auth/Signup';
import ForgotPassword from './components/Auth/ForgotPassword';

// Loading Component
const LoadingSpinner = () => (
  <div className="flex items-center justify-center min-h-screen bg-surface-light dark:bg-surface-dark">
    <div className="text-center">
      <Loader2 className="w-10 h-10 text-blue-500 animate-spin mx-auto mb-3" />
      <p className="text-sm text-slate-500 font-medium">Loading...</p>
    </div>
  </div>
);

// Protected Route — redirects to login if not authenticated
const ProtectedRoute = ({ children, isAuthenticated }) => {
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
};

// Admin Protected Route — checks BOTH auth + admin role
const AdminProtectedRoute = ({ children, isAuthenticated, isAdmin, setIsAuthenticated, setIsAdmin }) => {
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return (
    <AdminLayout setIsAuthenticated={setIsAuthenticated} setIsAdmin={setIsAdmin}>
      {children}
    </AdminLayout>
  );
};

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  // Check auth state from localStorage
  const checkAuth = useCallback(() => {
    try {
      const token = localStorage.getItem('authToken');
      const userRole = localStorage.getItem('userRole');
      setIsAuthenticated(!!token);
      setIsAdmin(userRole === 'admin');
    } catch (err) {
      console.error('Auth check error:', err);
      setIsAuthenticated(false);
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
    setLoading(false);
  }, [checkAuth]);

  // Listen for storage changes (logout from another tab, or custom event)
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'authToken' || e.key === 'userRole' || e.key === null) {
        checkAuth();
      }
    };
    const onLogout = () => {
      setIsAuthenticated(false);
      setIsAdmin(false);
      // Navigate to login without a full page reload
      // (React Router's <Navigate> on ProtectedRoute handles protected pages;
      //  this fallback handles public pages like Home)
      if (!window.location.pathname.startsWith('/login')) {
        window.location.replace('/login');
      }
    };
    const onAdminDenied = () => {
      // Authenticated but not admin – go back to user dashboard
      window.location.replace('/dashboard');
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('app-logout', onLogout);
    window.addEventListener('admin-access-denied', onAdminDenied);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('app-logout', onLogout);
      window.removeEventListener('admin-access-denied', onAdminDenied);
    };
  }, [checkAuth]);

  if (loading) return <LoadingSpinner />;

  // Shared props for admin routes
  const adminProps = { isAuthenticated, isAdmin, setIsAuthenticated, setIsAdmin };

  return (
    <Router>
      <ToastContainer
        position="top-right"
        autoClose={4000}
        hideProgressBar={false}
        newestOnTop={true}
        closeOnClick
        pauseOnFocusLoss
        pauseOnHover
        draggable
        draggablePercent={60}
        theme="dark"
        icon={false}
        closeButton={({ closeToast }) => (
          <button onClick={closeToast} className="toast-close-btn">✕</button>
        )}
      />
      {isAuthenticated && !isAdmin && <ElitaChatbot />}
      <div className={`flex flex-col min-h-screen ${isAdmin ? 'bg-[#0f172a]' : 'bg-surface-light dark:bg-surface-dark'}`}>
        {/* Show Sidebar only for non-admin authenticated users */}
        {isAuthenticated && !isAdmin && <Sidebar setIsAuthenticated={setIsAuthenticated} setIsAdmin={setIsAdmin} />}

        <div className={isAuthenticated && !isAdmin ? 'lg:pl-72 flex flex-col min-h-screen' : 'flex flex-col min-h-screen'}>
        <main className="flex-grow">
          <Suspense fallback={<LoadingSpinner />}>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login setIsAuthenticated={setIsAuthenticated} setIsAdmin={setIsAdmin} />} />
              <Route path="/signup" element={<Signup setIsAuthenticated={setIsAuthenticated} />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />

              {/* User Protected Routes */}
              <Route path="/dashboard" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Dashboard /></ProtectedRoute>} />
              <Route path="/anl" element={<ProtectedRoute isAuthenticated={isAuthenticated}><HealthAnal /></ProtectedRoute>} />
              <Route path="/risk-assessment" element={<ProtectedRoute isAuthenticated={isAuthenticated}><RiskAssessment /></ProtectedRoute>} />
              <Route path="/upload-report" element={<ProtectedRoute isAuthenticated={isAuthenticated}><UploadReportPage /></ProtectedRoute>} />
              <Route path="/results" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Results /></ProtectedRoute>} />
              <Route path="/report-catalogue" element={<ProtectedRoute isAuthenticated={isAuthenticated}><ReportCatalogue /></ProtectedRoute>} />
              <Route path="/report-catalogue/:reportId" element={<ProtectedRoute isAuthenticated={isAuthenticated}><ReportCatalogue /></ProtectedRoute>} />
              <Route path="/report-history" element={<ProtectedRoute isAuthenticated={isAuthenticated}><ReportHistory /></ProtectedRoute>} />
              <Route path="/comparison" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Comparison /></ProtectedRoute>} />
              <Route path="/notifications" element={<ProtectedRoute isAuthenticated={isAuthenticated}><NotificationsPage /></ProtectedRoute>} />
              <Route path="/profile" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Profile /></ProtectedRoute>} />
              <Route path="/symptom-checker" element={<ProtectedRoute isAuthenticated={isAuthenticated}><SymptomChecker /></ProtectedRoute>} />
              <Route path="/lab-report-analyzer" element={<ProtectedRoute isAuthenticated={isAuthenticated}><LabReportAnalyzer /></ProtectedRoute>} />
              <Route path="/doctor-finder" element={<ProtectedRoute isAuthenticated={isAuthenticated}><DoctorFinder /></ProtectedRoute>} />
              <Route path="/medora" element={<ProtectedRoute isAuthenticated={isAuthenticated}><MedoraPage /></ProtectedRoute>} />
              <Route path="/precaution-advisor" element={<ProtectedRoute isAuthenticated={isAuthenticated}><PrecautionAdvisorPage /></ProtectedRoute>} />

              {/* Admin Routes */}
              <Route path="/admin" element={<AdminProtectedRoute {...adminProps}><AdminDashboard /></AdminProtectedRoute>} />
              <Route path="/admin/dashboard" element={<AdminProtectedRoute {...adminProps}><AdminDashboard /></AdminProtectedRoute>} />
              <Route path="/admin/users" element={<AdminProtectedRoute {...adminProps}><UserManagement /></AdminProtectedRoute>} />
              <Route path="/admin/reports" element={<AdminProtectedRoute {...adminProps}><ReportsMonitoring /></AdminProtectedRoute>} />
              <Route path="/admin/predictions" element={<AdminProtectedRoute {...adminProps}><PredictionsMonitoring /></AdminProtectedRoute>} />
              <Route path="/admin/system" element={<AdminProtectedRoute {...adminProps}><SystemMonitoring /></AdminProtectedRoute>} />
              <Route path="/admin/audit-logs" element={<AdminProtectedRoute {...adminProps}><AuditLogs /></AdminProtectedRoute>} />
              <Route path="/admin/settings" element={<AdminProtectedRoute {...adminProps}><Settings /></AdminProtectedRoute>} />
              <Route path="/admin/analytics" element={<AdminProtectedRoute {...adminProps}><Analytics /></AdminProtectedRoute>} />
              <Route path="/admin/health-alerts" element={<AdminProtectedRoute {...adminProps}><HealthAlerts /></AdminProtectedRoute>} />
              <Route path="/admin/notifications" element={<AdminProtectedRoute {...adminProps}><Notifications /></AdminProtectedRoute>} />

              {/* 404 */}
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </Suspense>
        </main>

        {/* Footer for non-admin users */}
        {isAuthenticated && !isAdmin && <Footer />}
        </div>
      </div>
    </Router>
  );
}

export default App;

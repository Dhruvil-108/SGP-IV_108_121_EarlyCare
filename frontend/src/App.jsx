import React, { useState, useEffect, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Common/Navbar';
import Footer from './components/Common/Footer';

// Pages
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import HealthAnal from './pages/HealthAnal';
import Profile from './pages/Profile';
import RiskAssessment from './pages/RiskAssessment';
import Results from './pages/Results';
import ReportHistory from './pages/ReportHistory';
import Comparison from './pages/Comparison';
import UploadReportPage from './pages/UploadReportPage';
import NotificationsPage from './pages/NotificationsPage';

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
  <div className="flex items-center justify-center min-h-screen">
    <div className="text-center">
      <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      <p className="mt-4 text-gray-600">Loading...</p>
    </div>
  </div>
);

// Protected Route Component
const ProtectedRoute = ({ children, isAuthenticated }) => {
  return isAuthenticated ? children : <Navigate to="/login" />;
};

// Admin Protected Route Component
const AdminProtectedRoute = ({ children, isAuthenticated, isAdmin }) => {
  if (!isAuthenticated) {
    return <Navigate to="/login" />;
  }
  if (!isAdmin) {
    return <Navigate to="/dashboard" />;
  }
  return children;
};

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    try {
      // Check if user is logged in (check token and role)
      const token = localStorage.getItem('authToken');
      const userRole = localStorage.getItem('userRole');
      setIsAuthenticated(!!token);
      setIsAdmin(userRole === 'admin');
      console.log('Auth check: token present =', !!token, 'role =', userRole);
    } catch (err) {
      console.error('Error checking authentication:', err);
      setError('Authentication error');
    } finally {
      setLoading(false);
    }
  }, []);

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <Router>
      <div className="flex flex-col min-h-screen bg-gray-50">
        {/* Show Navbar only for non-admin authenticated users on non-admin routes */}
        {isAuthenticated && !isAdmin && <Navbar setIsAuthenticated={setIsAuthenticated} />}
        
        <main className="flex-grow">
          <Suspense fallback={<LoadingSpinner />}>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route 
                path="/login" 
                element={<Login setIsAuthenticated={setIsAuthenticated} setIsAdmin={setIsAdmin} />} 
              />
              <Route 
                path="/signup" 
                element={<Signup setIsAuthenticated={setIsAuthenticated} />} 
              />
              <Route 
                path="/forgot-password" 
                element={<ForgotPassword />} 
              />

              {/* Protected Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/anl"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <HealthAnal />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/risk-assessment"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <RiskAssessment />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/upload-report"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <UploadReportPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/results"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <Results />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/results/:reportId"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <Results />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/report-history"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <ReportHistory />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/comparison"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <Comparison />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute isAuthenticated={isAuthenticated}>
                    <Profile />
                  </ProtectedRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <AdminDashboard />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/dashboard"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <AdminDashboard />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <UserManagement />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <ReportsMonitoring />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/predictions"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <PredictionsMonitoring />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/system"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <SystemMonitoring />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/audit"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <AuditLogs />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <Settings />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/analytics"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <Analytics />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/alerts"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <HealthAlerts />
                  </AdminProtectedRoute>
                }
              />
              <Route
                path="/admin/notifications"
                element={
                  <AdminProtectedRoute isAuthenticated={isAuthenticated} isAdmin={isAdmin}>
                    <Notifications />
                  </AdminProtectedRoute>
                }
              />

              {/* 404 Route */}
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </Suspense>
        </main>

        {/* Show Footer only for non-admin authenticated users */}
        {isAuthenticated && !isAdmin && <Footer />}
      </div>
    </Router>
  );
}

export default App;

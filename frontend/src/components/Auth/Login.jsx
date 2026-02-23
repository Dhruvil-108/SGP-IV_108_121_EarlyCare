import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../../services/api';
import Logo from '../Common/Logo';

// Alphanumeric CAPTCHA Component
function AlphanumericCaptcha({ captchaCode, userInput, onInputChange, onRefresh }) {
  return (
    <div className="bg-gradient-to-r from-sky-50 to-blue-50 p-4 rounded-lg border border-sky-200">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-gray-700 flex items-center gap-2">
          <svg className="w-4 h-4 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          Security Verification
        </span>
        <button
          type="button"
          onClick={onRefresh}
          className="text-sky-600 hover:text-sky-700 text-sm font-medium flex items-center gap-1"
          title="Generate new CAPTCHA"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>
      
      <div className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-2">
            Enter the characters below (case-sensitive):
          </label>
          <div className="flex items-center gap-3">
            {/* CAPTCHA Display */}
            <div className="flex-shrink-0">
              <div 
                className="bg-white px-6 py-4 rounded-lg border-2 border-sky-300 shadow-inner font-mono text-2xl font-bold tracking-widest"
                style={{
                  letterSpacing: '0.3em',
                  textShadow: '2px 2px 4px rgba(0,0,0,0.1)',
                  transform: 'skewX(-5deg)',
                  color: '#0c4a6e'
                }}
              >
                {captchaCode}
              </div>
            </div>
            
            {/* CAPTCHA Input */}
            <input
              type="text"
              value={userInput}
              onChange={onInputChange}
              placeholder="Enter"
              maxLength={6}
              className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent bg-white text-center text-base font-mono tracking-widest"
              autoComplete="off"
            />
          </div>
        </div>
        
        <div className="flex gap-2 text-xs text-gray-500">
          <svg className="w-4 h-4 flex-shrink-0 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Letters can be uppercase or lowercase. Use the refresh button if CAPTCHA is unclear.</span>
        </div>
      </div>
    </div>
  );
}

function Login({ setIsAuthenticated, setIsAdmin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [captchaCode, setCaptchaCode] = useState('');
  const [userCaptchaInput, setUserCaptchaInput] = useState('');
  const navigate = useNavigate();

  // Generate new alphanumeric CAPTCHA code
  const generateCaptchaCode = useCallback(() => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCaptchaCode(code);
    setUserCaptchaInput('');
    setError('');
  }, []);

  // Initialize CAPTCHA on component mount
  useEffect(() => {
    generateCaptchaCode();
  }, [generateCaptchaCode]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    // Validate CAPTCHA first
    if (userCaptchaInput !== captchaCode) {
      const errorMsg = '❌ CAPTCHA incorrect. Please try again and enter the correct characters.';
      setError(errorMsg);
      setUserCaptchaInput('');
      generateCaptchaCode();
      alert('CAPTCHA Incorrect!\n\nPlease enter the correct characters from the image.');
      return;
    }

    if (!email || !password) {
      setError('Please enter both email and password');
      return;
    }

    setLoading(true);

    try {
      const response = await authAPI.login({ email, password });
      
      if (response.data.token) {
        // Store auth token
        localStorage.setItem('authToken', response.data.token);
        
        // Store user info
        const user = response.data.user || {};
        const userRole = user.role || 'user';
        localStorage.setItem('userRole', userRole);
        localStorage.setItem('userName', user.name || 'User');
        localStorage.setItem('userEmail', user.email || email);
        localStorage.setItem('userId', user.id || '');
        
        // Update auth state
        setIsAuthenticated(true);
        
        // Check if admin and redirect accordingly
        if (userRole === 'admin') {
          if (setIsAdmin) setIsAdmin(true);
          navigate('/admin');
        } else {
          if (setIsAdmin) setIsAdmin(false);
          navigate('/dashboard');
        }
      }
    } catch (err) {
      // Handle different types of errors
      if (err.code === 'ERR_NETWORK') {
        setError('Network Error: Cannot connect to the server. Please ensure the backend is running on http://localhost:5000');
      } else {
        setError(err.response?.data?.error || 'Login failed. Please try again.');
      }
      // Reset CAPTCHA on error
      setUserCaptchaInput('');
      generateCaptchaCode();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50 flex items-center justify-center px-4 py-8 relative overflow-hidden">
      {/* Animated Background Gradients */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-gradient-to-br from-sky-400/30 to-blue-500/30 rounded-full blur-3xl animate-pulse"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-gradient-to-tl from-cyan-400/30 to-sky-500/30 rounded-full blur-3xl animate-pulse" style={{animationDelay: '1s'}}></div>
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-blue-300/20 to-sky-300/20 rounded-full blur-3xl animate-pulse" style={{animationDelay: '2s'}}></div>
      
      {/* Geometric Patterns */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-20 left-20 w-32 h-32 border-4 border-sky-400 rounded-3xl rotate-12 animate-spin" style={{animationDuration: '20s'}}></div>
        <div className="absolute bottom-32 right-40 w-24 h-24 border-4 border-blue-400 rounded-2xl -rotate-12 animate-spin" style={{animationDuration: '15s', animationDirection: 'reverse'}}></div>
        <div className="absolute top-1/3 right-20 w-40 h-40 border-4 border-cyan-400 rounded-full animate-bounce" style={{animationDuration: '3s'}}></div>
      </div>
      
      {/* Floating Medical Icons */}
      <div className="absolute top-28 left-32 text-sky-400/20 text-6xl animate-bounce" style={{animationDuration: '4s'}}>🏥</div>
      <div className="absolute bottom-40 left-20 text-blue-400/20 text-5xl animate-bounce" style={{animationDuration: '5s', animationDelay: '1s'}}>⚕️</div>
      <div className="absolute top-40 right-40 text-cyan-400/20 text-6xl animate-bounce" style={{animationDuration: '4.5s', animationDelay: '0.5s'}}>💊</div>
      <div className="absolute bottom-28 right-32 text-sky-400/20 text-5xl animate-bounce" style={{animationDuration: '5.5s', animationDelay: '1.5s'}}>🩺</div>
      
      {/* Grid Pattern Background */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml,%3Csvg%20width%3D%2260%22%20height%3D%2260%22%20viewBox%3D%220%200%2060%2060%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Cg%20fill%3D%22none%22%20fill-rule%3D%22evenodd%22%3E%3Cg%20fill%3D%22%230ea5e9%22%20fill-opacity%3D%220.08%22%3E%3Cpath%20d%3D%22M36%2034v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6%2034v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6%204V0H4v4H0v2h4v4h2V6h4V4H6z%22%2F%3E%3C%2Fg%3E%3C%2Fg%3E%3C%2Fsvg%3E')] opacity-40"></div>
      
      {/* Glowing Dots */}
      <div className="absolute top-1/4 left-1/4 w-3 h-3 bg-sky-400 rounded-full animate-ping"></div>
      <div className="absolute bottom-1/3 right-1/3 w-3 h-3 bg-blue-400 rounded-full animate-ping" style={{animationDelay: '1s'}}></div>
      <div className="absolute top-1/2 right-1/4 w-3 h-3 bg-cyan-400 rounded-full animate-ping" style={{animationDelay: '2s'}}></div>
      
      <div className="bg-white/90 backdrop-blur-xl rounded-2xl shadow-2xl p-8 w-full max-w-md border border-sky-200/50 relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-4">
            <Logo 
              className="w-16 h-16" 
              showText={true} 
              textClassName="text-3xl font-bold text-gray-900"
            />
          </div>
          <p className="text-gray-500">
            Preventive Healthcare Platform
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
              placeholder="Enter your email"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
              placeholder="Enter your password"
              required
            />
            <div className="flex justify-end mt-1">
              <a 
                href="/forgot-password" 
                className="text-sm text-sky-600 hover:text-sky-700 hover:underline"
              >
                Forgot Password?
              </a>
            </div>
          </div>

          {/* Alphanumeric CAPTCHA Component */}
          <AlphanumericCaptcha 
            captchaCode={captchaCode}
            userInput={userCaptchaInput}
            onInputChange={(e) => setUserCaptchaInput(e.target.value)}
            onRefresh={generateCaptchaCode}
          />

          {error && (
            <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm border border-red-200 flex items-start gap-2">
              <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-sky-600 text-white py-3 rounded-lg font-semibold hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-md hover:shadow-lg"
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Logging in...
              </span>
            ) : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-gray-600 mt-6 text-sm">
          Don't have an account?{' '}
          <a href="/signup" className="text-sky-600 font-semibold hover:text-sky-700 hover:underline">
            Sign up
          </a>
        </p>
      </div>
    </div>
  );
}

export default Login;

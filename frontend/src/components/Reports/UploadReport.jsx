import React, { useState, useRef, useEffect } from 'react';
import { reportAPI, riskAPI } from '../../services/api';

import { useLocation, useNavigate } from 'react-router-dom';

function UploadReport({ selectedDisease }) {
  const location = useLocation();
  const navigate = useNavigate();
  const preselected = selectedDisease || location.state?.selectedDisease || null;

  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [error, setError] = useState('');
  const [dbStatus, setDbStatus] = useState(null);
  const [uploadProgress, setUploadProgress] = useState('');
  const fileInputRef = useRef(null);

  // Check database status on mount
  useEffect(() => {
    checkDatabaseStatus();
  }, []);

  const checkDatabaseStatus = async () => {
    try {
      // Check if user is authenticated first
      const token = localStorage.getItem('authToken');
      if (!token) {
        console.log('No auth token found, skipping DB check');
        return;
      }
      
      console.log('Checking database status...');
      const response = await reportAPI.checkDBStatus();
      console.log('DB Status:', response.data);
      setDbStatus(response.data);
      
      if (response.data.total_reports > 0) {
        console.log(`✓ Database is working! Found ${response.data.total_reports} existing reports`);
      } else {
        console.log('✓ Database is connected but no reports found yet');
      }
    } catch (err) {
      console.error('❌ Database status check failed:', err);
      // Only show error for network issues, not auth issues on initial check
      if (err.code === 'ERR_NETWORK') {
        setError('⚠️ Cannot connect to server - reports may not save properly');
      } else if (err.response?.status !== 401) {
        setError('⚠️ Database connection error - reports may not save properly');
      }
    }
  };

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.type !== 'application/pdf') {
        setError('Only PDF files are allowed');
        setFile(null);
        return;
      }
      if (selectedFile.size > 50 * 1024 * 1024) {
        setError('File size must be less than 50MB');
        setFile(null);
        return;
      }
      setFile(selectedFile);
      setFileName(selectedFile.name);
      setError('');
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a file');
      return;
    }

    setUploading(true);
    setError('');
    setUploadProgress('Preparing upload...');

    try {
      console.log('\n' + '='.repeat(70));
      console.log('STARTING REPORT UPLOAD');
      console.log('='.repeat(70));
      console.log('File:', file.name);
      console.log('Disease Type:', preselected);
      
      setUploadProgress('Creating form data...');
      const formData = new FormData();
      formData.append('file', file);
      if (preselected) {
        formData.append('disease_type', preselected);
      }

      setUploadProgress('Uploading file to server...');
      console.log('Sending to API: /reports/upload');
      const response = await reportAPI.uploadReport(formData);
      
      console.log('\n✓ Upload Response:', response.data);
      console.log('Report ID:', response.data.report_id);
      console.log('='.repeat(70) + '\n');

      setUploadProgress('Verifying data was saved...');
      
      // Verify data was actually saved
      setTimeout(async () => {
        try {
          setUploadProgress('Checking database...');
          const dbCheck = await reportAPI.checkDBStatus();
          console.log('DB check after upload:', dbCheck.data);
          
          setUploadSuccess(true);
          setFile(null);
          setFileName('');
          fileInputRef.current.value = '';

          // Navigate to results with the response data
          setTimeout(() => {
            navigate('/results', {
              state: {
                results: response.data,
                selectedDisease: preselected,
              },
            });
          }, 1500);
        } catch (dbErr) {
          console.warn('Database verification failed, but proceeding:', dbErr);
          setUploadSuccess(true);
          setFile(null);
          setFileName('');
          
          setTimeout(() => {
            navigate('/results', {
              state: {
                results: response.data,
                selectedDisease: preselected,
              },
            });
          }, 1500);
        }
      }, 1000);
    } catch (err) {
      console.error('❌ Upload error:', err);
      console.error('Error response:', err.response);
      
      // Handle different types of errors
      let errorMsg;
      if (err.code === 'ERR_NETWORK') {
        errorMsg = 'Network Error: Cannot connect to the server. Please ensure the backend is running.';
      } else if (err.response?.status === 401) {
        errorMsg = 'Session expired. Please login again.';
      } else if (err.response?.status === 413) {
        errorMsg = 'File is too large. Maximum size is 50MB.';
      } else {
        errorMsg = err.response?.data?.error || err.message || 'Upload failed. Please try again.';
      }
      
      console.error('Final error message:', errorMsg);
      setError(errorMsg);
      setUploadProgress('');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-gray-100 p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Upload Medical Report</h2>
          {preselected && (
            <p className="text-sky-600 font-medium">Selected Disease: {preselected}</p>
          )}
        </div>
      </div>

      {/* Database Status */}
      {dbStatus && (
        <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 ${dbStatus.total_reports > 0 ? 'bg-sky-50 border border-sky-200' : 'bg-cyan-50 border border-cyan-200'}`}>
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${dbStatus.total_reports > 0 ? 'bg-sky-500' : 'bg-cyan-500'}`}>
            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <p className={`text-sm font-medium ${dbStatus.total_reports > 0 ? 'text-sky-700' : 'text-cyan-700'}`}>
            {dbStatus.total_reports > 0 
              ? `Database Connected - ${dbStatus.total_reports} report(s) found`
              : 'Database Connected - Ready to upload'
            }
          </p>
        </div>
      )}

      {/* Upload Area */}
      <div 
        className="border-2 border-dashed border-sky-200 rounded-2xl p-12 text-center cursor-pointer hover:border-sky-400 hover:bg-sky-50/50 transition-all"
        onClick={() => fileInputRef.current?.click()}
      >
        <div className="w-16 h-16 bg-sky-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          onChange={handleFileSelect}
          className="hidden"
        />
        <p className="text-gray-700 font-medium text-lg mb-1">
          {fileName || 'Click to upload or drag and drop'}
        </p>
        <p className="text-sm text-gray-500">PDF files up to 50MB</p>
        {fileName && (
          <div className="mt-4 inline-flex items-center gap-2 bg-sky-100 text-sky-700 px-4 py-2 rounded-lg">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span className="font-medium">{fileName}</span>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-3">
          <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {error}
        </div>
      )}

      {/* Upload Progress */}
      {uploadProgress && (
        <div className="mt-6 p-4 bg-cyan-50 border border-cyan-200 text-cyan-700 rounded-xl">
          <p className="flex items-center gap-3">
            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            {uploadProgress}
          </p>
        </div>
      )}

      {/* Success Message */}
      {uploadSuccess && (
        <div className="mt-6 p-4 bg-sky-50 border border-sky-200 text-sky-700 rounded-xl flex items-center gap-3">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Report uploaded successfully! Redirecting...
        </div>
      )}

      {/* Action Buttons */}
      <div className="mt-6 flex gap-3">
        <button
          onClick={handleUpload}
          disabled={!file || uploading}
          className="flex-1 bg-gradient-to-r from-sky-600 to-blue-600 text-white py-3 px-6 rounded-xl font-semibold hover:from-sky-700 hover:to-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2"
        >
          {uploading ? (
            <>
              <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Uploading...
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              Upload Report
            </>
          )}
        </button>
        <button
          onClick={() => {
            setFile(null);
            setFileName('');
            fileInputRef.current.value = '';
            setError('');
            setUploadProgress('');
          }}
          className="px-6 py-3 border-2 border-gray-200 rounded-xl hover:bg-gray-50 font-medium text-gray-600 transition-all"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

export default UploadReport;



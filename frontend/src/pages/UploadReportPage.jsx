import React from 'react';
import UploadReport from '../components/Reports/UploadReport';

function UploadReportPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-sky-50/30">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <button
          onClick={() => window.history.back()}
          className="inline-flex items-center gap-2 text-sky-600 font-semibold mb-6 hover:text-sky-700 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </button>
        <UploadReport />
      </div>
    </div>
  );
}

export default UploadReportPage;

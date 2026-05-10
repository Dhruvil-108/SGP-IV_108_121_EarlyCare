import React from 'react';
import { ArrowLeft } from 'lucide-react';
import UploadReport from '../components/Reports/UploadReport';

function UploadReportPage() {
  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <button
          onClick={() => window.history.back()}
          className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400 font-semibold mb-6 hover:text-blue-700 transition-colors text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <UploadReport />
      </div>
    </div>
  );
}

export default UploadReportPage;

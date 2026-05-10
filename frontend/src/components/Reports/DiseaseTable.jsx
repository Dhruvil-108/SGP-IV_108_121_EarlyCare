import React from 'react';
import { Eye, Trash2 } from 'lucide-react';

const getRiskLevel = (score) => {
  const s = Number(score);
  if (isNaN(s)) return 'Unknown';
  if (s < 30) return 'Low';
  if (s < 50) return 'Mild';
  if (s < 70) return 'Moderate';
  if (s < 85) return 'High';
  return 'Critical';
};

const formatDate = (d) => {
  if (!d) return 'N/A';
  try { return new Date(d).toLocaleDateString(); } catch { return 'N/A'; }
};

export default function DiseaseTable({ title, data = [], diseaseKey, onView, onDelete }) {
  return (
    <div className="bg-white rounded-2xl shadow p-4">
      <h2 className="text-lg font-semibold mb-4">{title}</h2>

      {data.length === 0 ? (
        <p className="text-gray-400">No reports available</p>
      ) : (
        <table className="w-full text-sm">
          <thead className="border-b text-gray-500">
            <tr>
              <th className="py-2 text-left">Report</th>
              <th className="py-2">Date</th>
              <th className="py-2">Risk</th>
              <th className="py-2">Level</th>
              <th className="py-2">View</th>
              <th className="py-2">Delete</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => {
              const id = r._id || r.id;
              const fileName = r.test_name || r.filename || r.file_name || id;
              const date = r.created_at || r.upload_date || r.report_date;
              let score = 0;
              try {
                const preds = r.report_data?.risk_predictions || r.risk_predictions || {};
                const entry = preds[diseaseKey] || preds[diseaseKey?.replace('-', '_')] || {};
                score = entry?.score ?? entry?.risk_score ?? 0;
                if (score <= 1) score = Number(score) * 100;
              } catch (e) { score = 0; }

              return (
                <tr key={id} className="border-b hover:bg-gray-50">
                  <td className="py-3">{fileName}</td>
                  <td className="py-3 text-center">{formatDate(date)}</td>
                  <td className="py-3 text-center">{Math.round(score)}%</td>
                  <td className="py-3 text-center">
                    <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-700">
                      {getRiskLevel(score)}
                    </span>
                  </td>
                  <td className="py-3 text-center">
                    <button onClick={() => onView && onView(r)} className="p-2 rounded hover:bg-slate-100">
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                  <td className="py-3 text-center">
                    <button onClick={() => onDelete && onDelete(id)} className="p-2 rounded hover:bg-red-50">
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

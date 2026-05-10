import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

function DiseaseCard({ disease, icon, description, color }) {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => navigate('/upload-report', { state: { selectedDisease: disease } })}
      className="glass-card-hover p-6 cursor-pointer group"
    >
      <div className="text-4xl mb-4">{icon}</div>
      <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-2">{disease}</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-4">{description}</p>
      <span className="text-sm font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 group-hover:gap-2 transition-all">
        Start Assessment <ArrowRight className="w-4 h-4" />
      </span>
    </div>
  );
}

export default DiseaseCard;

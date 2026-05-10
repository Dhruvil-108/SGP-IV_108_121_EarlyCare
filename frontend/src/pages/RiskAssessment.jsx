import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Stethoscope, Heart, Droplets, FlaskConical, ArrowRight, ChevronRight, Upload, Brain, TrendingUp } from 'lucide-react';

const DiseaseCard = ({ disease, icon: Icon, description, color, delay }) => {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.4 }}
      onClick={() => navigate('/upload-report', { state: { selectedDisease: disease } })}
      className="glass-card-hover p-6 cursor-pointer group"
    >
      <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${color} flex items-center justify-center shadow-lg mb-5 group-hover:shadow-xl transition-shadow`}>
        <Icon className="w-7 h-7 text-white" />
      </div>
      <h3 className="text-lg font-display font-bold text-slate-900 dark:text-white mb-2">{disease}</h3>
      <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-4">{description}</p>
      <span className="text-sm font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 group-hover:gap-2 transition-all">
        Start Assessment <ArrowRight className="w-4 h-4" />
      </span>
    </motion.div>
  );
};

function RiskAssessment() {
  const diseases = [
    { disease: 'Diabetes', icon: Stethoscope, description: 'Assess your risk for Type 2 Diabetes based on glucose, HbA1c, and insulin levels.', color: 'from-sky-500 to-cyan-500' },
    { disease: 'Heart Disease', icon: Heart, description: 'Evaluate cardiovascular risk using cholesterol, blood pressure, and lipid data.', color: 'from-red-500 to-rose-500' },
    { disease: 'Hypertension', icon: Droplets, description: 'Check your blood pressure risk factors and hypertension indicators.', color: 'from-violet-500 to-purple-500' },
    { disease: 'Cholesterol', icon: FlaskConical, description: 'Analyze cholesterol levels and lipid profile for dyslipidemia risk.', color: 'from-amber-500 to-orange-500' },
  ];

  const steps = [
    { num: 1, icon: ChevronRight, label: 'Select a disease', desc: 'Choose the condition you want to assess' },
    { num: 2, icon: Upload, label: 'Upload your report', desc: 'Drop your medical PDF for NLP extraction' },
    { num: 3, icon: Brain, label: 'AI analysis', desc: 'ML models predict your risk score' },
    { num: 4, icon: Shield, label: 'Get insights', desc: 'Preventive recommendations tailored to you' },
    { num: 5, icon: TrendingUp, label: 'Track progress', desc: 'Monitor health trends over time' },
  ];

  return (
    <div className="min-h-screen bg-surface-light dark:bg-surface-dark">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-10">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-2xl bg-brand-gradient flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Shield className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-display font-extrabold text-slate-900 dark:text-white">Risk Assessment</h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm">AI-powered health risk analysis</p>
            </div>
          </div>
          <p className="text-slate-600 dark:text-slate-400 text-lg max-w-2xl mt-3">
            Select a disease category to upload your medical report and get a personalized risk assessment powered by machine learning.
          </p>
        </motion.div>

        {/* Disease Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-14">
          {diseases.map((d, i) => (
            <DiseaseCard key={i} {...d} delay={0.1 + i * 0.08} />
          ))}
        </div>

        {/* How It Works */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="glass-card p-8 bg-brand-gradient text-white relative overflow-hidden"
        >
          <div className="bg-blob w-[300px] h-[300px] bg-white/10 -top-16 -right-16" />
          <div className="relative z-10">
            <h3 className="text-xl font-display font-bold !text-white mb-6 flex items-center gap-2">
              <Brain className="w-5 h-5" />
              How it works
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {steps.map((step, i) => (
                <div key={i} className="bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center border border-white/10 hover:bg-white/20 transition">
                  <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-3">
                    <span className="text-white font-bold text-sm">{step.num}</span>
                  </div>
                  <step.icon className="w-5 h-5 text-white/80 mx-auto mb-2" />
                  <p className="text-white/90 text-sm font-semibold mb-1">{step.label}</p>
                  <p className="text-white/60 text-[11px] leading-tight">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default RiskAssessment;

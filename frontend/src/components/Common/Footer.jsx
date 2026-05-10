import React from 'react';
import { Shield } from 'lucide-react';

function Footer() {
  return (
    <footer className="py-8 border-t border-slate-200/60 dark:border-slate-700/30 bg-white/30 dark:bg-slate-900/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-brand-gradient flex items-center justify-center">
              <Shield className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-display font-bold text-slate-900 dark:text-white text-sm">
              Early<span className="gradient-text">Care</span>
            </span>
          </div>
          <p className="text-xs text-slate-400">
            © 2026 EarlyCare. All rights reserved. Made with ♥ for better health.
          </p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;

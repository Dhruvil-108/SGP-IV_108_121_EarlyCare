import { toast } from 'react-toastify';

// ── Inject @keyframes for spinner icon once ──────────────────────────────────
if (typeof document !== 'undefined' && !document.getElementById('__toast_spin__')) {
  const s = document.createElement('style');
  s.id = '__toast_spin__';
  s.textContent = '@keyframes _toast_spin { to { transform: rotate(360deg); } }';
  document.head.appendChild(s);
}

// ── Inline SVG icons ─────────────────────────────────────────────────────────
const icons = {
  success: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="#22c55e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6L9 17l-5-5"/>
    </svg>
  ),
  error: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="#ef4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <path d="M15 9l-6 6M9 9l6 6"/>
    </svg>
  ),
  warning: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
      <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  ),
  info: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>
    </svg>
  ),
  loading: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="#818cf8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
      style={{ animation: '_toast_spin 0.8s linear infinite', display: 'block' }}>
      <path d="M21 12a9 9 0 11-6.219-8.56"/>
    </svg>
  ),
};

// ── 2-line content renderer ──────────────────────────────────────────────────
const msg = (title, subtitle) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
    <span style={{ fontWeight: 600, fontSize: '0.875rem', lineHeight: 1.4, color: '#f1f5f9' }}>
      {title}
    </span>
    {subtitle && (
      <span style={{ fontSize: '0.75rem', lineHeight: 1.4, color: '#94a3b8' }}>
        {subtitle}
      </span>
    )}
  </div>
);

const base = { autoClose: 4000 };

// ── Public API ───────────────────────────────────────────────────────────────
export const showToast = {
  success: (title, subtitle) => toast.success(msg(title, subtitle), { ...base, icon: icons.success }),
  error:   (title, subtitle) => toast.error(msg(title, subtitle),   { ...base, icon: icons.error }),
  warning: (title, subtitle) => toast.warning(msg(title, subtitle), { ...base, icon: icons.warning }),
  info:    (title, subtitle) => toast.info(msg(title, subtitle),    { ...base, icon: icons.info }),
  loading: (title, subtitle) => toast.loading(msg(title, subtitle), { autoClose: false, icon: icons.loading }),
  dismiss: (id) => toast.dismiss(id),
  update:  (id, title, type, subtitle) =>
    toast.update(id, {
      render: msg(title, subtitle),
      type,
      isLoading: false,
      ...base,
      icon: icons[type] || icons.info,
    }),
};

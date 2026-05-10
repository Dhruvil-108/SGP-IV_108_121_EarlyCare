/**
 * Settings — Unified Slate Dark
 */
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings as SettingsIcon, Shield, Bell, Server, RefreshCw, CheckCircle, AlertTriangle, Save, RotateCcw } from 'lucide-react';
import { getSettings, updateSettings } from '../../services/adminApi';
import { showToast } from '../../utils/toast';
import FancySelect from '../../components/Common/FancySelect';

const tabs = [
  { id: 'general', label: 'General', icon: SettingsIcon },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'system', label: 'System', icon: Server },
];

const Settings = () => {
  const [activeTab, setActiveTab] = useState('general');
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [hasChanges, setHasChanges] = useState(false);

  const fetchSettings = async () => {
    try {
      setLoading(true); setError(null);
      const res = await getSettings();
      const raw = res.data.settings || res.data || {};
      // Flatten nested structure from backend defaults if present
      if (raw.general || raw.security || raw.notifications || raw.backup || raw.email) {
        setSettings({
          siteName: raw.general?.siteName || '',
          description: raw.general?.siteDescription || '',
          maintenanceMode: raw.general?.maintenanceMode || false,
          allowRegistrations: raw.general?.allowRegistration !== false,
          defaultRole: raw.general?.defaultRole || 'user',
          maxReportsPerUser: raw.general?.maxReportsPerUser || 100,
          dataRetentionDays: raw.backup?.retentionDays || 365,
          twoFactorEnabled: raw.security?.enableTwoFactor || false,
          sessionTimeout: raw.security?.sessionExpiry || raw.general?.sessionTimeout || 30,
          maxLoginAttempts: raw.security?.maxLoginAttempts || 5,
          ipWhitelistEnabled: raw.security?.ipWhitelistEnabled || false,
          emailNotifications: raw.email?.enableNotifications !== false,
          highRiskAlerts: raw.notifications?.emailOnHighRisk !== false,
          dailySummary: raw.notifications?.dailyDigest || false,
          adminEmail: raw.email?.senderEmail || '',
          autoBackup: raw.backup?.autoBackup !== false,
          apiRateLimit: 100,
          debugMode: false,
          autoRetrain: false,
        });
      } else {
        setSettings(raw);
      }
      setHasChanges(false);
    } catch (err) { setError(err.response?.data?.error || 'Failed to load settings'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchSettings(); }, []);

  const handleSave = async () => {
    try {
      setSaving(true); await updateSettings(settings); showToast.success('Settings saved', 'Platform settings have been saved.'); setHasChanges(false);
    } catch (err) { showToast.error('Save failed', err.response?.data?.error || 'Please try again.'); }
    finally { setSaving(false); }
  };

  const handleReset = async () => {
    try {
      setSaving(true); await fetchSettings(); showToast.success('Settings reset', 'Settings have been reset successfully.'); setHasChanges(false);
    } catch (err) { showToast.error('Reset failed', 'Could not reset settings.'); }
    finally { setSaving(false); }
  };

  const updateField = (key, val) => { setSettings(prev => ({ ...prev, [key]: val })); setHasChanges(true); };

  const Toggle = ({ checked, onChange }) => (
    <button onClick={() => onChange(!checked)} className={`relative w-11 h-6 rounded-full transition-colors ${checked ? 'bg-[#2CB97D]' : 'bg-slate-700'}`}>
      <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${checked ? 'left-6' : 'left-1'}`} />
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div><h1 className="text-2xl font-display font-bold text-white">Settings</h1><p className="text-sm text-slate-400 mt-1">Platform configuration</p></div>
        <div className="flex gap-3">
          <button onClick={handleReset} disabled={saving || !hasChanges} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 border border-slate-700 hover:bg-slate-800 disabled:opacity-40 transition-all"><RotateCcw className="w-4 h-4" />Reset</button>
          <button onClick={handleSave} disabled={saving || !hasChanges} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-[#2CB97D] text-white hover:bg-[#1F8F5E] disabled:opacity-40 shadow-md shadow-[#2CB97D]/20 transition-all"><Save className="w-4 h-4" />{saving ? 'Saving...' : 'Save Changes'}</button>
        </div>
      </div>

      {error && <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4"><p className="text-sm text-red-400">{error}</p></div>}

      {loading ? (
        <div className="flex items-center justify-center min-h-[50vh]"><RefreshCw className="w-10 h-10 text-[#2CB97D] animate-spin" /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Tab Navigation */}
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-2xl p-3 space-y-1 h-fit">
            {tabs.map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-3 w-full px-4 py-3 rounded-xl text-sm font-medium transition-all ${activeTab === t.id ? 'bg-[#DFF7E8] text-[#1F8F5E]' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
                <t.icon className="w-4 h-4" />{t.label}
              </button>
            ))}
          </div>

          {/* Settings Content */}
          <div className="lg:col-span-3 bg-slate-800/50 border border-slate-700/50 rounded-2xl p-6">
            {activeTab === 'general' && (
              <div className="space-y-6">
                <div><label className="block text-sm font-medium text-slate-400 mb-2">Site Name</label><input type="text" value={settings.siteName || ''} onChange={e => updateField('siteName', e.target.value)} className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 focus:ring-2 focus:ring-[#2CB97D]/40 focus:border-[#2CB97D]" /></div>
                <div><label className="block text-sm font-medium text-slate-400 mb-2">Description</label><textarea value={settings.description || ''} onChange={e => updateField('description', e.target.value)} rows={3} className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 focus:ring-2 focus:ring-[#2CB97D]/40 resize-y" /></div>
                <div className="flex items-center justify-between py-3 border-t border-slate-700"><div><p className="text-sm font-medium text-white">Maintenance Mode</p><p className="text-xs text-slate-500">Disables access for non-admin users</p></div><Toggle checked={settings.maintenanceMode || false} onChange={v => updateField('maintenanceMode', v)} /></div>
                <div className="flex items-center justify-between py-3 border-t border-slate-700"><div><p className="text-sm font-medium text-white">Allow Registrations</p><p className="text-xs text-slate-500">Allow new user sign-ups</p></div><Toggle checked={settings.allowRegistrations !== false} onChange={v => updateField('allowRegistrations', v)} /></div>
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-sm font-medium text-slate-400 mb-2">Default Role</label><FancySelect value={settings.defaultRole || 'user'} onChange={e => updateField('defaultRole', e.target.value)}><option value="user">User</option><option value="admin">Admin</option></FancySelect></div>
                  <div><label className="block text-sm font-medium text-slate-400 mb-2">Max Reports/User</label><input type="number" value={settings.maxReportsPerUser || 100} onChange={e => updateField('maxReportsPerUser', parseInt(e.target.value) || 0)} className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 focus:ring-2 focus:ring-[#2CB97D]/40" /></div>
                </div>
                <div><label className="block text-sm font-medium text-slate-400 mb-2">Data Retention (days)</label><input type="number" value={settings.dataRetentionDays || 365} onChange={e => updateField('dataRetentionDays', parseInt(e.target.value) || 365)} className="w-full max-w-xs px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 focus:ring-2 focus:ring-[#2CB97D]/40" /></div>
              </div>
            )}

            {activeTab === 'security' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between py-3"><div><p className="text-sm font-medium text-white">Two-Factor Authentication</p><p className="text-xs text-slate-500">Require 2FA for all admin accounts</p></div><Toggle checked={settings.twoFactorEnabled || false} onChange={v => updateField('twoFactorEnabled', v)} /></div>
                <div className="border-t border-slate-700 pt-4"><label className="block text-sm font-medium text-slate-400 mb-2">Session Timeout (minutes)</label><input type="number" value={settings.sessionTimeout || 30} onChange={e => updateField('sessionTimeout', parseInt(e.target.value) || 30)} className="w-full max-w-xs px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 focus:ring-2 focus:ring-[#2CB97D]/40" /></div>
                <div className="border-t border-slate-700 pt-4"><label className="block text-sm font-medium text-slate-400 mb-2">Max Login Attempts</label><input type="number" value={settings.maxLoginAttempts || 5} onChange={e => updateField('maxLoginAttempts', parseInt(e.target.value) || 5)} className="w-full max-w-xs px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 focus:ring-2 focus:ring-[#2CB97D]/40" /></div>
                <div className="flex items-center justify-between py-3 border-t border-slate-700"><div><p className="text-sm font-medium text-white">IP Whitelist</p><p className="text-xs text-slate-500">Restrict admin access to specific IPs</p></div><Toggle checked={settings.ipWhitelistEnabled || false} onChange={v => updateField('ipWhitelistEnabled', v)} /></div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between py-3"><div><p className="text-sm font-medium text-white">Email Notifications</p><p className="text-xs text-slate-500">Send email alerts for system events</p></div><Toggle checked={settings.emailNotifications !== false} onChange={v => updateField('emailNotifications', v)} /></div>
                <div className="flex items-center justify-between py-3 border-t border-slate-700"><div><p className="text-sm font-medium text-white">High Risk Alerts</p><p className="text-xs text-slate-500">Instant notification for high-risk predictions</p></div><Toggle checked={settings.highRiskAlerts !== false} onChange={v => updateField('highRiskAlerts', v)} /></div>
                <div className="flex items-center justify-between py-3 border-t border-slate-700"><div><p className="text-sm font-medium text-white">Daily Summary</p><p className="text-xs text-slate-500">Send daily activity summary</p></div><Toggle checked={settings.dailySummary || false} onChange={v => updateField('dailySummary', v)} /></div>
                <div className="border-t border-slate-700 pt-4"><label className="block text-sm font-medium text-slate-400 mb-2">Admin Email</label><input type="email" value={settings.adminEmail || ''} onChange={e => updateField('adminEmail', e.target.value)} className="w-full px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 focus:ring-2 focus:ring-[#2CB97D]/40" /></div>
              </div>
            )}

            {activeTab === 'system' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between py-3"><div><p className="text-sm font-medium text-white">Auto-Backup</p><p className="text-xs text-slate-500">Automatically backup database daily</p></div><Toggle checked={settings.autoBackup !== false} onChange={v => updateField('autoBackup', v)} /></div>
                <div className="border-t border-slate-700 pt-4"><label className="block text-sm font-medium text-slate-400 mb-2">API Rate Limit (req/min)</label><input type="number" value={settings.apiRateLimit || 100} onChange={e => updateField('apiRateLimit', parseInt(e.target.value) || 100)} className="w-full max-w-xs px-4 py-3 bg-slate-900 border border-slate-700 rounded-xl text-sm text-slate-300 focus:ring-2 focus:ring-[#2CB97D]/40" /></div>
                <div className="flex items-center justify-between py-3 border-t border-slate-700"><div><p className="text-sm font-medium text-white">Debug Mode</p><p className="text-xs text-slate-500">Enable verbose logging</p></div><Toggle checked={settings.debugMode || false} onChange={v => updateField('debugMode', v)} /></div>
                <div className="flex items-center justify-between py-3 border-t border-slate-700"><div><p className="text-sm font-medium text-white">ML Auto-Retrain</p><p className="text-xs text-slate-500">Automatically retrain models weekly</p></div><Toggle checked={settings.autoRetrain || false} onChange={v => updateField('autoRetrain', v)} /></div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
export default Settings;

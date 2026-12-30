import React, { useState } from 'react';
import { Sun, Moon, Lock, Bell, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../utils/format';

export const SettingsPage: React.FC = () => {
  const { user, updateUser } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [prefs, setPrefs] = useState({
    taskAssigned: user?.notificationPreferences?.taskAssigned ?? true,
    comments: user?.notificationPreferences?.comments ?? true,
    statusUpdates: user?.notificationPreferences?.statusUpdates ?? true,
    projectActivity: user?.notificationPreferences?.projectActivity ?? true,
    emailDigest: user?.notificationPreferences?.emailDigest ?? false,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      const { data } = await api.put('/users/me', {
        notificationPreferences: prefs,
        themePreference: theme,
      });
      updateUser(data.data.user);
      showToast('Preferences saved.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save preferences.'), 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }
    setChangingPass(true);
    try {
      const { data } = await api.put('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      if (data.data?.token) {
        localStorage.setItem('taskflow_token', data.data.token);
      }
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not change password.'), 'error');
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Customize your workspace appearance, notifications, and account security.
        </p>
      </div>

      {/* Theme */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-card">
        <h2 className="text-base font-semibold mb-1">Appearance</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Choose your preferred interface theme.
        </p>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <button
            onClick={() => setTheme('light')}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition-all ${
              theme === 'light'
                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Sun className="w-4 h-4" /> Light
          </button>
          <button
            onClick={() => setTheme('dark')}
            className={`flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-medium transition-all ${
              theme === 'dark'
                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Moon className="w-4 h-4" /> Dark
          </button>
        </div>
      </div>

      {/* Notifications */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-card">
        <h2 className="text-base font-semibold flex items-center gap-2 mb-1">
          <Bell className="w-4 h-4 text-indigo-500" /> Notification Preferences
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Control which real-time events trigger notifications.
        </p>
        <div className="space-y-3">
          {[
            { key: 'taskAssigned', label: 'New task assignments' },
            { key: 'comments', label: 'New comments on my tasks' },
            { key: 'statusUpdates', label: 'Task status updates' },
            { key: 'projectActivity', label: 'Project activity updates' },
            { key: 'emailDigest', label: 'Daily email summary (preview)' },
          ].map((item) => {
            const k = item.key as keyof typeof prefs;
            return (
              <label
                key={item.key}
                className="flex items-center justify-between gap-4 py-1.5 cursor-pointer"
              >
                <span className="text-sm text-slate-700 dark:text-slate-300">{item.label}</span>
                <input
                  type="checkbox"
                  checked={prefs[k]}
                  onChange={(e) => setPrefs((p) => ({ ...p, [k]: e.target.checked }))}
                  className="w-4 h-4 rounded accent-indigo-600"
                />
              </label>
            );
          })}
        </div>
        <div className="flex justify-end mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={handleSavePrefs}
            disabled={savingPrefs}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium disabled:opacity-60"
          >
            {savingPrefs && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Preferences
          </button>
        </div>
      </div>

      {/* Password */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-card">
        <h2 className="text-base font-semibold flex items-center gap-2 mb-1">
          <Lock className="w-4 h-4 text-indigo-500" /> Security
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Update your account password.
        </p>
        <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              New Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>
          <button
            type="submit"
            disabled={changingPass}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white text-sm font-medium disabled:opacity-60"
          >
            {changingPass && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
};

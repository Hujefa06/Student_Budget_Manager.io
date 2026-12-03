import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Cloud,
  CloudCheck,
  Database,
  Download,
  HardDrive,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  Upload,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { CURRENCIES } from '../constants/finance';
import { useFinance } from '../context/useFinance';
import { usePwaInstall } from '../hooks/usePwaInstall';
import type { BackupPayload, CurrencyCode, ThemeMode } from '../types/finance';
import { exportTransactionsToCSV, parseAndValidateCSV } from '../utils/csv';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    transactions,
    budgets,
    savingsGoals,
    pendingSyncCount,
    guestRecordsCount,
    isOnline,
    isSupabaseConfigured,
    user,
    profile,
    syncStatus,
    lastSyncAt,
    syncError,
    openAuthModal,
    signOut,
    updateProfileName,
    triggerSync,
    migrateGuestDataToAccount,
    importTransactions,
    resetAllData,
    restoreBackup,
    pushToast,
  } = useFinance();

  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  const [studentName, setStudentName] = useState(
    profile?.fullName || settings.studentName
  );
  const [institution, setInstitution] = useState(settings.institution);
  const [warningThreshold, setWarningThreshold] = useState(String(settings.warningThreshold));
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const thresholdNum = Math.min(99, Math.max(50, Number(warningThreshold) || 80));
    const trimmedName = studentName.trim() || 'Student';
    await updateSettings({
      studentName: trimmedName,
      institution: institution.trim() || 'University Campus',
      warningThreshold: thresholdNum,
    });
    if (user && isSupabaseConfigured && isOnline) {
      const res = await updateProfileName(trimmedName);
      if (res.error) {
        pushToast({
          title: 'Local preferences saved; cloud profile update failed',
          description: res.error,
          variant: 'warning',
        });
        return;
      }
    }
    setWarningThreshold(String(thresholdNum));
    pushToast({
      title: 'Profile & preferences saved',
      description: user
        ? 'Updated locally and synced to your Supabase profile.'
        : 'Saved locally in IndexedDB.',
      variant: 'success',
    });
  };

  const handleThemeChange = async (theme: ThemeMode) => {
    await updateSettings({ theme });
    pushToast({
      title: `Theme set to ${theme === 'dark' ? 'Dark Navy' : 'Frost Light'}`,
      variant: 'info',
    });
  };

  const handleCurrencyChange = async (currency: CurrencyCode) => {
    await updateSettings({ currency });
    pushToast({
      title: `Currency updated to ${currency} (${CURRENCIES[currency].symbol})`,
      variant: 'success',
    });
  };

  const handleExportCSV = () => {
    if (transactions.length === 0) {
      pushToast({ title: 'No transactions to export', variant: 'warning' });
      return;
    }
    const csv = exportTransactionsToCSV(transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spendwise-all-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'CSV exported', variant: 'success' });
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const parsed = parseAndValidateCSV(text);
    if (parsed.validTransactions.length === 0) {
      pushToast({
        title: 'CSV import failed',
        description: parsed.errors[0] ?? 'No valid rows found.',
        variant: 'error',
      });
      return;
    }
    const imported = await importTransactions(parsed.validTransactions);
    pushToast({
      title: `Imported ${imported} transaction(s)`,
      description:
        parsed.errors.length > 0
          ? `${parsed.errors.length} invalid row(s) skipped.`
          : 'All rows validated cleanly.',
      variant: 'success',
    });
  };

  const handleExportBackupJSON = () => {
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      transactions,
      budgets,
      savingsGoals,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spendwise-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: 'Full JSON backup exported',
      description: 'Includes transactions, budgets, goals, and settings.',
      variant: 'success',
    });
  };

  const handleImportBackupJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      if (
        !parsed ||
        !Array.isArray(parsed.transactions) ||
        !Array.isArray(parsed.budgets) ||
        !Array.isArray(parsed.savingsGoals)
      ) {
        throw new Error('Invalid backup structure.');
      }
      await restoreBackup(parsed);
      pushToast({
        title: 'Backup restored',
        description: `Loaded ${parsed.transactions.length} transactions and ${parsed.savingsGoals.length} goals.`,
        variant: 'success',
      });
    } catch {
      pushToast({
        title: 'Invalid backup file',
        description: 'Select a valid Spend Wise JSON backup file.',
        variant: 'error',
      });
    }
  };

  const handleConfirmClear = async () => {
    await resetAllData();
    setConfirmClearOpen(false);
    pushToast({
      title: 'Local workspace cleared',
      description: 'Local IndexedDB records for the active workspace were cleared.',
      variant: 'info',
    });
  };

  const syncLabelMap = {
    online: 'Online (Local Mode)',
    offline: 'Offline (Queued Locally)',
    syncing: 'Syncing with Supabase...',
    synced: 'Synced with Supabase',
    sync_failed: 'Sync Failed',
  } as const;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight sm:text-3xl">
          Settings, Account & Sync Vault
        </h1>
        <p className="text-muted-theme mt-1 text-sm">
          Manage your Supabase cloud account, offline synchronization, theme, currency, and backups.
        </p>
      </div>

      {/* Cloud Account & Sync Status Card */}
      <div className="glass-panel rounded-2xl p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
              {user ? <CloudCheck className="h-5 w-5" /> : <User className="h-5 w-5" />}
            </span>
            <div>
              <h2 className="text-primary-theme text-base font-bold">
                {user
                  ? `Signed in as ${profile?.fullName || user.email}`
                  : 'Student Cloud Account (Supabase)'}
              </h2>
              <p className="text-muted-theme mt-0.5 text-xs">
                {user
                  ? `${user.email} • Status: ${syncLabelMap[syncStatus]}${
                      lastSyncAt ? ` • Last synced ${new Date(lastSyncAt).toLocaleTimeString()}` : ''
                    }`
                  : isSupabaseConfigured
                  ? 'Sign in or register to back up and synchronize your data across devices.'
                  : 'Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to enable cloud sync.'}
              </p>
              {syncError && (
                <p className="mt-1 inline-flex items-center gap-1 text-xs text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {syncError}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user ? (
              <>
                <button
                  type="button"
                  disabled={!isOnline || syncStatus === 'syncing'}
                  onClick={() => void triggerSync()}
                  className="glass-panel text-primary-theme inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition hover:border-cyan-400/45 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-cyan-400 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                  Sync Now ({pendingSyncCount} pending)
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('update-password')}
                  className="glass-panel text-secondary-theme rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  Change Password
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="btn-primary-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In / Register
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('reset')}
                  className="glass-panel text-secondary-theme rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  Reset Password
                </button>
              </>
            )}
          </div>
        </div>

        {user && guestRecordsCount > 0 && (
          <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3.5 sm:flex-row sm:items-center">
            <p className="text-secondary-theme text-xs">
              Found <strong className="text-primary-theme">{guestRecordsCount}</strong> offline
              guest record(s) on this device. Move them into your cloud account?
            </p>
            <button
              type="button"
              onClick={() => void migrateGuestDataToAccount()}
              className="btn-primary-gradient shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-bold"
            >
              Move & Sync Local Records
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Appearance & Currency */}
        <div className="glass-panel space-y-6 rounded-2xl p-6 lg:col-span-6">
          <div>
            <h2 className="text-primary-theme text-base font-bold">Theme & Currency</h2>
            <p className="text-muted-theme text-xs">
              Changes apply instantly across all pages and charts.
            </p>
          </div>

          <div>
            <span className="text-secondary-theme mb-2 block text-xs font-semibold">
              Interface Theme
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleThemeChange('dark')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold transition ${
                  settings.theme === 'dark'
                    ? 'border-cyan-400/60 bg-blue-600/20 text-white'
                    : 'border-slate-500/25 text-secondary-theme'
                }`}
              >
                <Moon className="h-4 w-4 text-cyan-400" />
                Deep Navy Dark
              </button>
              <button
                type="button"
                onClick={() => handleThemeChange('light')}
                className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold transition ${
                  settings.theme === 'light'
                    ? 'border-blue-500/60 bg-blue-500/15 text-slate-900'
                    : 'border-slate-500/25 text-secondary-theme'
                }`}
              >
                <Sun className="h-4 w-4 text-amber-400" />
                Frost Light
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="currency-select"
              className="text-secondary-theme mb-1.5 block text-xs font-semibold"
            >
              Display Currency (Default: INR ₹)
            </label>
            <select
              id="currency-select"
              value={settings.currency}
              onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
              className="sw-input"
            >
              {Object.values(CURRENCIES).map((curr) => (
                <option key={curr.code} value={curr.code}>
                  {curr.symbol} — {curr.code} ({curr.name})
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4 border-t border-slate-500/15 pt-4">
            <h3 className="text-primary-theme text-sm font-bold">Student Profile & Alerts</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="student-name"
                  className="text-secondary-theme mb-1 block text-xs font-semibold"
                >
                  Full Name
                </label>
                <input
                  id="student-name"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="sw-input"
                />
              </div>
              <div>
                <label
                  htmlFor="institution-name"
                  className="text-secondary-theme mb-1 block text-xs font-semibold"
                >
                  College / University
                </label>
                <input
                  id="institution-name"
                  type="text"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  className="sw-input"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="warn-threshold"
                className="text-secondary-theme mb-1 block text-xs font-semibold"
              >
                Budget Warning Alert Threshold (%)
              </label>
              <input
                id="warn-threshold"
                type="number"
                min="50"
                max="99"
                value={warningThreshold}
                onChange={(e) => setWarningThreshold(e.target.value)}
                className="sw-input"
              />
            </div>

            <button
              type="submit"
              className="btn-primary-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold"
            >
              <Save className="h-4 w-4" />
              Save Profile Preferences
            </button>
          </form>
        </div>

        {/* Offline Storage & Data Tools */}
        <div className="space-y-6 lg:col-span-6">
          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <HardDrive className="h-5 w-5 text-cyan-400" />
                <div>
                  <h2 className="text-primary-theme text-base font-bold">
                    Offline Storage & PWA Status
                  </h2>
                  <p className="text-muted-theme text-xs">
                    IndexedDB (`spendwise_db`) + Service Worker cache
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                  isOnline
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-amber-500/15 text-amber-400'
                }`}
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                {isOnline ? 'Online' : 'Offline Mode'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-slate-500/20 bg-slate-500/5 p-3">
                <p className="text-muted-theme text-[11px]">Transactions</p>
                <p className="text-primary-theme mt-1 text-lg font-extrabold">{transactions.length}</p>
              </div>
              <div className="rounded-xl border border-slate-500/20 bg-slate-500/5 p-3">
                <p className="text-muted-theme text-[11px]">Budgets</p>
                <p className="text-primary-theme mt-1 text-lg font-extrabold">{budgets.length}</p>
              </div>
              <div className="rounded-xl border border-slate-500/20 bg-slate-500/5 p-3">
                <p className="text-muted-theme text-[11px]">Goals</p>
                <p className="text-primary-theme mt-1 text-lg font-extrabold">{savingsGoals.length}</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-cyan-300">
                <Cloud className="h-4 w-4" />
                <span>
                  {syncLabelMap[syncStatus]} • {pendingSyncCount} queued mutation(s)
                </span>
              </div>
              <p className="text-muted-theme mt-1 leading-relaxed">
                Offline additions, edits, and deletions are queued in IndexedDB and synced
                automatically with Supabase when your connection returns.
              </p>
            </div>

            {canInstall && (
              <button
                type="button"
                onClick={promptInstall}
                className="btn-primary-gradient mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold"
              >
                <Download className="h-4 w-4" />
                Install Spend Wise as Desktop / Mobile App
              </button>
            )}
            {isInstalled && (
              <p className="mt-3 text-center text-xs font-semibold text-emerald-400">
                Installed as Progressive Web App
              </p>
            )}
          </div>

          {/* Data Import / Export / Reset */}
          <div className="glass-panel space-y-4 rounded-2xl p-6">
            <div>
              <h2 className="text-primary-theme text-base font-bold">Data Management</h2>
              <p className="text-muted-theme text-xs">
                Export CSV spreadsheets, create full JSON vault backups, or load sample data.
              </p>
            </div>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleImportCSV}
              className="hidden"
            />
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportBackupJSON}
              className="hidden"
            />

            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleExportCSV}
                className="glass-panel text-primary-theme inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition hover:border-cyan-400/45"
              >
                <Download className="h-4 w-4 text-cyan-400" />
                Export All CSV
              </button>
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="glass-panel text-primary-theme inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition hover:border-cyan-400/45"
              >
                <Upload className="h-4 w-4 text-purple-400" />
                Import CSV
              </button>
              <button
                type="button"
                onClick={handleExportBackupJSON}
                className="glass-panel text-primary-theme inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition hover:border-cyan-400/45"
              >
                <Database className="h-4 w-4 text-emerald-400" />
                Export JSON Backup
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="glass-panel text-primary-theme inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition hover:border-cyan-400/45"
              >
                <RefreshCw className="h-4 w-4 text-blue-400" />
                Restore JSON Backup
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-500/15 pt-4">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Local Workspace
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear Local Workspace"
        description="This removes locally stored transactions, budgets, and goals for the current workspace on this device. Cloud records already saved in Supabase remain untouched."
        confirmLabel="Clear Local Data"
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};

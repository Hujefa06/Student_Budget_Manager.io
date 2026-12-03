import React, { useRef, useState } from 'react';
import {
  Cloud,
  Database,
  Download,
  HardDrive,
  Moon,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  Upload,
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
    isOnline,
    importTransactions,
    loadSampleData,
    resetAllData,
    restoreBackup,
    pushToast,
  } = useFinance();

  const { canInstall, isInstalled, promptInstall } = usePwaInstall();

  const [studentName, setStudentName] = useState(settings.studentName);
  const [institution, setInstitution] = useState(settings.institution);
  const [warningThreshold, setWarningThreshold] = useState(String(settings.warningThreshold));
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const csvInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const thresholdNum = Math.min(99, Math.max(50, Number(warningThreshold) || 80));
    await updateSettings({
      studentName: studentName.trim() || 'Student',
      institution: institution.trim() || 'University Campus',
      warningThreshold: thresholdNum,
    });
    setWarningThreshold(String(thresholdNum));
    pushToast({
      title: 'Settings saved locally',
      description: 'Preferences persisted in IndexedDB.',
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
      pushToast({
        title: 'No transactions to export',
        variant: 'warning',
      });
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

  const handleLoadSample = async () => {
    await loadSampleData();
    pushToast({
      title: 'Sample student dataset loaded',
      description: 'Sample transactions, budgets, and goals added locally.',
      variant: 'success',
    });
  };

  const handleConfirmClear = async () => {
    await resetAllData();
    setConfirmClearOpen(false);
    pushToast({
      title: 'All local data cleared',
      description: 'Transactions, budgets, and savings goals have been wiped from IndexedDB.',
      variant: 'info',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight sm:text-3xl">
          Settings & Offline Vault
        </h1>
        <p className="text-muted-theme mt-1 text-sm">
          Customize theme, currency, alerts, CSV/JSON backups, and PWA offline storage.
        </p>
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
                  Student Name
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
                <span>Future Supabase Sync Ready ({pendingSyncCount} local mutations queued)</span>
              </div>
              <p className="text-muted-theme mt-1 leading-relaxed">
                Every record stores `createdAt`, `updatedAt`, and `syncStatus` metadata so cloud
                sync can connect cleanly in Part 3 without changing your offline experience.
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-500/15 pt-4">
              <button
                type="button"
                onClick={handleLoadSample}
                className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
              >
                Load Student Sample Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear All Local Data
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear All Local Data"
        description="This will permanently erase all transactions, monthly budgets, and savings goals stored in IndexedDB on this device. Export a backup first if needed."
        confirmLabel="Erase Everything"
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};

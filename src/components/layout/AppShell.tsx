import React, { useState } from 'react';
import {
  BarChart3,
  Calendar,
  Download,
  History,
  Home,
  LayoutDashboard,
  Menu,
  Moon,
  PieChart,
  PlusCircle,
  Settings,
  Sun,
  Target,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { CURRENCIES, NAV_ITEMS } from '../../constants/finance';
import { useFinance } from '../../context/useFinance';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import type { AppPage } from '../../types/finance';
import { formatMonthLabel } from '../../utils/format';

const PAGE_ICONS: Record<AppPage, React.ComponentType<{ className?: string }>> = {
  landing: Home,
  dashboard: LayoutDashboard,
  'add-expense': PlusCircle,
  history: History,
  budget: PieChart,
  goals: Target,
  analytics: BarChart3,
  settings: Settings,
};

const MOBILE_BAR_PAGES: AppPage[] = ['dashboard', 'history', 'add-expense', 'budget', 'goals'];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activePage,
    navigate,
    isOnline,
    selectedMonth,
    setSelectedMonth,
    settings,
    updateSettings,
    setEditingTransaction,
    pushToast,
  } = useFinance();
  const { canInstall, promptInstall } = usePwaInstall();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (page: AppPage) => {
    if (page === 'add-expense') {
      setEditingTransaction(null);
    }
    navigate(page);
    setMobileMenuOpen(false);
  };

  const handleToggleTheme = async () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    await updateSettings({ theme: nextTheme });
    pushToast({
      title: `Switched to ${nextTheme === 'dark' ? 'Deep Navy Dark' : 'Frost Light'} theme`,
      variant: 'info',
    });
  };

  const handleInstallClick = async () => {
    const accepted = await promptInstall();
    if (accepted) {
      pushToast({
        title: 'Spend Wise installed',
        description: 'App is now available offline from your home screen or desktop.',
        variant: 'success',
      });
    }
  };

  const currencyMeta = CURRENCIES[settings.currency];

  return (
    <div className="relative flex min-h-screen flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="glass-panel-strong no-print hidden w-68 shrink-0 flex-col border-r border-slate-500/20 p-4 lg:sticky lg:top-0 lg:flex lg:h-screen">
        <button
          type="button"
          onClick={() => handleNavClick('landing')}
          className="flex items-center gap-3 rounded-2xl px-2 py-2 text-left transition hover:bg-white/5"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-purple-600 to-cyan-500 shadow-lg shadow-blue-500/25">
            <Wallet className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-primary-theme text-lg font-extrabold tracking-tight">
              Spend <span className="gradient-text">Wise</span>
            </p>
            <p className="text-muted-theme text-[11px] font-medium">
              Smart Student Budget
            </p>
          </div>
        </button>

        <nav aria-label="Primary navigation" className="mt-6 flex flex-1 flex-col gap-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = PAGE_ICONS[item.id];
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? 'btn-primary-gradient text-white'
                    : 'text-secondary-theme hover:bg-slate-500/12 hover:text-primary-theme'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 transition-transform group-hover:scale-110 ${
                    isActive ? 'text-white' : 'text-cyan-400'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Offline / Sync Readiness Footer */}
        <div className="mt-4 rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-primary-theme text-xs font-semibold">Storage Mode</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                isOnline
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-amber-500/15 text-amber-400'
              }`}
            >
              {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <p className="text-muted-theme mt-1.5 text-[11px] leading-relaxed">
            IndexedDB offline vault active. All edits persist locally across refreshes.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-6">
        {/* Top Bar */}
        <header className="glass-panel no-print sticky top-0 z-30 border-b border-slate-500/15 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="text-primary-theme rounded-xl border border-slate-500/25 p-2 transition hover:bg-slate-500/15 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => handleNavClick('landing')}
                className="flex items-center gap-2 lg:hidden"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 via-purple-600 to-cyan-500">
                  <Wallet className="h-4 w-4 text-white" />
                </div>
                <span className="text-primary-theme text-base font-extrabold">
                  Spend <span className="gradient-text">Wise</span>
                </span>
              </button>

              <div className="hidden items-center gap-2 sm:flex">
                <Calendar className="h-4 w-4 text-cyan-400" />
                <label htmlFor="global-month-picker" className="sr-only">
                  Active Month
                </label>
                <input
                  id="global-month-picker"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    if (e.target.value) setSelectedMonth(e.target.value);
                  }}
                  aria-label="Active budget month"
                  className="sw-input !w-auto !rounded-xl !px-3 !py-1.5 text-xs font-semibold"
                />
                <span className="text-muted-theme hidden text-xs md:inline">
                  {formatMonthLabel(selectedMonth)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5">
              {/* Online / Offline Indicator */}
              <div
                title={
                  isOnline
                    ? 'Connected — Offline vault also active'
                    : 'Offline mode — Changes saved safely to IndexedDB'
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  isOnline
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                    : 'border-amber-500/35 bg-amber-500/15 text-amber-400'
                }`}
              >
                {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline Mode'}</span>
              </div>

              {/* Currency Pill */}
              <button
                type="button"
                onClick={() => handleNavClick('settings')}
                title="Change currency in Settings"
                className="text-secondary-theme hidden items-center gap-1 rounded-full border border-slate-500/25 px-2.5 py-1 text-xs font-semibold transition hover:border-cyan-400/40 sm:inline-flex"
              >
                <span className="text-cyan-400">{currencyMeta.symbol}</span>
                <span>{currencyMeta.code}</span>
              </button>

              {/* PWA Install */}
              {canInstall && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Install App</span>
                </button>
              )}

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label="Toggle light or dark theme"
                title="Toggle light/dark theme"
                className="text-secondary-theme hover:text-primary-theme rounded-xl border border-slate-500/25 p-2 transition hover:border-cyan-400/40"
              >
                {settings.theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-300" />
                ) : (
                  <Moon className="h-4 w-4 text-indigo-600" />
                )}
              </button>

              {/* Quick Add CTA */}
              <button
                type="button"
                onClick={() => handleNavClick('add-expense')}
                className="btn-primary-gradient inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold sm:text-sm"
              >
                <PlusCircle className="h-4 w-4" />
                <span className="hidden sm:inline">Add Expense</span>
              </button>
            </div>
          </div>

          {/* Mobile Month Strip */}
          <div className="mt-2.5 flex items-center justify-between gap-2 sm:hidden">
            <span className="text-muted-theme text-xs font-medium">
              Viewing: <strong className="text-primary-theme">{formatMonthLabel(selectedMonth)}</strong>
            </span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) setSelectedMonth(e.target.value);
              }}
              aria-label="Select month"
              className="sw-input !w-auto !rounded-lg !px-2.5 !py-1 text-xs"
            />
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      {/* Mobile Slide-Out Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="glass-panel-strong relative z-10 flex h-full w-72 flex-col border-r border-slate-500/25 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-purple-600 to-cyan-500">
                  <Wallet className="h-4 w-4 text-white" />
                </div>
                <span className="text-primary-theme text-base font-extrabold">
                  Spend <span className="gradient-text">Wise</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="text-muted-theme hover:text-primary-theme rounded-lg p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="mt-6 flex flex-1 flex-col gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = PAGE_ICONS[item.id];
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                      isActive
                        ? 'btn-primary-gradient text-white'
                        : 'text-secondary-theme hover:bg-slate-500/15'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="glass-panel-strong no-print fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-slate-500/20 px-1 py-1.5 lg:hidden"
      >
        {MOBILE_BAR_PAGES.map((pageId) => {
          const item = NAV_ITEMS.find((n) => n.id === pageId)!;
          const Icon = PAGE_ICONS[pageId];
          const isActive = activePage === pageId;
          return (
            <button
              key={pageId}
              type="button"
              onClick={() => handleNavClick(pageId)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition ${
                isActive ? 'text-cyan-400' : 'text-muted-theme hover:text-primary-theme'
              }`}
            >
              <Icon className={`h-4.5 w-4.5 ${isActive ? 'scale-110' : ''}`} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

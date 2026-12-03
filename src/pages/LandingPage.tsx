import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Database,
  PieChart,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import { useFinance } from '../context/useFinance';
import { computeDashboardSummary } from '../utils/calculations';
import { formatCurrency } from '../utils/format';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { TiltCard } from '../components/ui/TiltCard';

export const LandingPage: React.FC = () => {
  const {
    navigate,
    transactions,
    budgets,
    savingsGoals,
    selectedMonth,
    settings,
    loadSampleData,
    pushToast,
    setEditingTransaction,
  } = useFinance();

  const summary = computeDashboardSummary(
    transactions,
    budgets,
    savingsGoals,
    selectedMonth
  );
  const hasData = transactions.length > 0 || budgets.length > 0 || savingsGoals.length > 0;

  const handleLoadSample = async () => {
    await loadSampleData();
    pushToast({
      title: 'Sample student data loaded',
      description: 'Explore live charts, budgets, and goals, or edit/delete any record.',
      variant: 'success',
    });
    navigate('dashboard');
  };

  const features = [
    {
      icon: WifiOff,
      title: '100% Offline-First Vault',
      desc: 'Powered by IndexedDB & PWA service workers. Log expenses in lecture halls or transit without internet.',
      accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-400/25',
    },
    {
      icon: PieChart,
      title: 'Smart Monthly Budgets',
      desc: 'Set overall and category-wise limits with proactive 80% warning and over-budget alerts.',
      accent: 'text-purple-400 bg-purple-500/15 border-purple-400/25',
    },
    {
      icon: Target,
      title: 'Goal Progress Tracking',
      desc: 'Plan laptops, semester fees, or emergency funds with animated progress rings and pace calculations.',
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-400/25',
    },
    {
      icon: BarChart3,
      title: 'Interactive Analytics & CSV',
      desc: 'Real-time Recharts breakdowns, data-backed spending insights, plus validated CSV import & export.',
      accent: 'text-blue-400 bg-blue-500/15 border-blue-400/25',
    },
  ];

  return (
    <div className="space-y-12 pb-6">
      {/* Hero Section */}
      <section className="grid items-center gap-10 pt-2 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-semibold text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Spend Wise — Built for Students, Offline Ready</span>
          </div>

          <h1 className="text-primary-theme text-4xl leading-[1.1] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Master Your <span className="gradient-text">Student Finances</span> With Clarity.
          </h1>

          <p className="text-secondary-theme max-w-2xl text-base leading-relaxed sm:text-lg">
            Track daily campus expenses, manage allowances and scholarships, stay ahead of monthly
            category budgets, and grow your savings goals — all inside a fast, offline-first
            financial dashboard.
          </p>

          <div className="flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="btn-primary-gradient inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTransaction(null);
                navigate('add-expense');
              }}
              className="glass-panel text-primary-theme inline-flex items-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold transition hover:border-cyan-400/45"
            >
              <PlusCircle className="h-4 w-4 text-cyan-400" />
              <span>Add Transaction</span>
            </button>

            {!hasData && (
              <button
                type="button"
                onClick={handleLoadSample}
                className="text-cyan-300 inline-flex items-center gap-2 rounded-2xl border border-cyan-400/30 bg-cyan-500/10 px-5 py-3.5 text-sm font-semibold transition hover:bg-cyan-500/20"
              >
                <Database className="h-4 w-4" />
                <span>Load Student Sample Data</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Zero Cloud Lock-in (IndexedDB)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-cyan-400" />
              Real-Time Calculations Only
            </span>
          </div>
        </div>

        {/* 3D Floating Wallet Preview Card */}
        <div className="lg:col-span-5">
          <div className="animate-float-3d mx-auto max-w-md">
            <TiltCard className="border border-cyan-400/25 bg-gradient-to-br from-[#0f1c47]/90 via-[#151845]/90 to-[#0d2240]/90 p-6 text-white shadow-[0_28px_70px_-15px_rgba(37,99,235,0.5)]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
                    {hasData ? 'Your Live Vault' : 'Ready to Track'}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-300">{settings.studentName}</p>
                </div>
                <span className="rounded-xl border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-cyan-200">
                  {settings.currency}
                </span>
              </div>

              <div className="mt-7">
                <p className="text-xs font-medium text-slate-300">Available Balance</p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  <AnimatedNumber value={summary.totalAvailableBalance} />
                </p>
              </div>

              <div className="mt-7 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[11px] text-slate-300">Monthly Income</p>
                  <p className="mt-1 text-sm font-bold text-emerald-300 tabular-nums">
                    {formatCurrency(summary.monthlyIncome, settings.currency)}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <p className="text-[11px] text-slate-300">Monthly Spent</p>
                  <p className="mt-1 text-sm font-bold text-cyan-300 tabular-nums">
                    {formatCurrency(summary.monthlyExpenses, settings.currency)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-slate-300">
                <span>{transactions.length} saved transactions</span>
                <span>{savingsGoals.length} active goals</span>
              </div>
            </TiltCard>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-primary-theme text-2xl font-bold tracking-tight">
              Everything Students Need in One Vault
            </h2>
            <p className="text-muted-theme mt-1 text-sm">
              Designed for hostel budgets, campus commutes, scholarships, and savings targets.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <TiltCard key={feat.title} className="p-5">
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${feat.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-primary-theme mt-4 text-base font-bold">{feat.title}</h3>
                <p className="text-muted-theme mt-1.5 text-sm leading-relaxed">{feat.desc}</p>
              </TiltCard>
            );
          })}
        </div>
      </section>

      {/* Quick Navigation Strip */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h3 className="text-primary-theme text-xl font-bold">
              Jump straight into your workflow
            </h3>
            <p className="text-muted-theme mt-1 text-sm">
              Every module reads and writes directly to your offline IndexedDB storage.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => navigate('budget')}
              className="rounded-xl border border-purple-400/35 bg-purple-500/15 px-4 py-2 text-xs font-semibold text-purple-300 transition hover:bg-purple-500/25"
            >
              Plan Monthly Budget
            </button>
            <button
              type="button"
              onClick={() => navigate('goals')}
              className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              Track Savings Goals
            </button>
            <button
              type="button"
              onClick={() => navigate('analytics')}
              className="rounded-xl border border-blue-400/35 bg-blue-500/15 px-4 py-2 text-xs font-semibold text-blue-300 transition hover:bg-blue-500/25"
            >
              Explore Analytics
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

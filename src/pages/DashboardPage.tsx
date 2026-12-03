import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Database,
  Edit3,
  PiggyBank,
  PlusCircle,
  Sparkles,
  Trash2,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  CategoryPieChart,
  IncomeVsExpenseChart,
} from '../components/charts/FinanceCharts';
import { AnimatedNumber } from '../components/ui/AnimatedNumber';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { TiltCard } from '../components/ui/TiltCard';
import { useFinance } from '../context/useFinance';
import type { Transaction } from '../types/finance';
import {
  computeBudgetAlerts,
  computeCategoryPieData,
  computeDashboardSummary,
  computeMonthlyCashflowSeries,
} from '../utils/calculations';
import { formatCurrency, formatDateDisplay, formatMonthLabel } from '../utils/format';
import { generateSmartInsights } from '../utils/insights';

export const DashboardPage: React.FC = () => {
  const {
    transactions,
    budgets,
    savingsGoals,
    selectedMonth,
    settings,
    navigate,
    setEditingTransaction,
    removeTransaction,
    loadSampleData,
    pushToast,
  } = useFinance();

  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);

  const summary = useMemo(
    () => computeDashboardSummary(transactions, budgets, savingsGoals, selectedMonth),
    [transactions, budgets, savingsGoals, selectedMonth]
  );

  const activeBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth),
    [budgets, selectedMonth]
  );

  const alerts = useMemo(
    () =>
      computeBudgetAlerts(
        transactions,
        activeBudget,
        selectedMonth,
        settings.warningThreshold
      ),
    [transactions, activeBudget, selectedMonth, settings.warningThreshold]
  );

  const categoryPieData = useMemo(
    () => computeCategoryPieData(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const cashflowSeries = useMemo(
    () => computeMonthlyCashflowSeries(transactions, selectedMonth, 6),
    [transactions, selectedMonth]
  );

  const insights = useMemo(
    () =>
      generateSmartInsights(
        transactions,
        budgets,
        savingsGoals,
        selectedMonth,
        settings.currency
      ),
    [transactions, budgets, savingsGoals, selectedMonth, settings.currency]
  );

  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);

  const handleEdit = (tx: Transaction) => {
    setEditingTransaction(tx);
    navigate('add-expense');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await removeTransaction(deleteTarget.id);
    pushToast({
      title: 'Transaction deleted',
      description: `${deleteTarget.description} removed from local storage.`,
      variant: 'info',
    });
    setDeleteTarget(null);
  };

  const handleLoadSample = async () => {
    await loadSampleData();
    pushToast({
      title: 'Student sample data loaded',
      description: 'All charts and budgets are now populated from local IndexedDB records.',
      variant: 'success',
    });
  };

  const hasBudgetSet = summary.monthlyBudgetLimit > 0;
  const budgetRemainingDisplay = hasBudgetSet ? summary.remainingMonthlyBudget : 0;

  const kpiCards = [
    {
      title: 'Total Available Balance',
      value: summary.totalAvailableBalance,
      subtitle: 'All-time income minus expenses',
      icon: Wallet,
      gradient: 'from-blue-600/25 via-indigo-600/20 to-cyan-500/20',
      iconBg: 'bg-blue-500/20 text-cyan-300 border-cyan-400/30',
      valueClass:
        summary.totalAvailableBalance >= 0 ? 'text-primary-theme' : 'text-rose-400',
    },
    {
      title: 'Monthly Income',
      value: summary.monthlyIncome,
      subtitle: formatMonthLabel(selectedMonth),
      icon: ArrowUpRight,
      gradient: 'from-emerald-600/25 via-teal-600/15 to-cyan-500/15',
      iconBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
      valueClass: 'text-emerald-400',
    },
    {
      title: 'Monthly Expenses',
      value: summary.monthlyExpenses,
      subtitle: formatMonthLabel(selectedMonth),
      icon: ArrowDownRight,
      gradient: 'from-purple-600/25 via-blue-600/15 to-pink-500/15',
      iconBg: 'bg-purple-500/20 text-purple-300 border-purple-400/30',
      valueClass: 'text-primary-theme',
    },
    {
      title: 'Remaining Budget',
      value: budgetRemainingDisplay,
      subtitle: hasBudgetSet
        ? `${Math.round(summary.budgetUsedPercent)}% of ${formatCurrency(
            summary.monthlyBudgetLimit,
            settings.currency
          )} used`
        : 'No budget set for this month',
      icon: Zap,
      gradient: 'from-cyan-600/25 via-blue-600/15 to-indigo-500/15',
      iconBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30',
      valueClass: !hasBudgetSet
        ? 'text-muted-theme'
        : summary.remainingMonthlyBudget < 0
        ? 'text-rose-400'
        : 'text-cyan-400',
    },
    {
      title: 'Total Savings',
      value: summary.totalSavings,
      subtitle:
        savingsGoals.length > 0
          ? `Across ${savingsGoals.length} active goal${savingsGoals.length > 1 ? 's' : ''}`
          : 'No savings goals yet',
      icon: PiggyBank,
      gradient: 'from-amber-500/20 via-purple-600/15 to-cyan-500/15',
      iconBg: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
      valueClass: 'text-amber-300',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight sm:text-3xl">
            Financial Dashboard
          </h1>
          <p className="text-muted-theme mt-1 text-sm">
            Real-time overview for{' '}
            <span className="text-cyan-400 font-semibold">{formatMonthLabel(selectedMonth)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingTransaction(null);
              navigate('add-expense');
            }}
            className="btn-primary-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Add Transaction</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('budget')}
            className="glass-panel text-primary-theme rounded-xl px-4 py-2.5 text-sm font-semibold transition hover:border-cyan-400/45"
          >
            Set Budget
          </button>
        </div>
      </div>

      {/* Empty Onboarding Banner when completely fresh */}
      {transactions.length === 0 && budgets.length === 0 && savingsGoals.length === 0 && (
        <div className="glass-panel rounded-2xl border border-cyan-400/30 p-5">
          <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-primary-theme text-base font-bold">
                  Welcome to Spend Wise! Your offline vault is ready.
                </h2>
                <p className="text-muted-theme mt-1 text-sm">
                  Start by logging your own first income or expense, or load realistic sample
                  student data to preview all charts and budget alerts immediately.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditingTransaction(null);
                  navigate('add-expense');
                }}
                className="btn-primary-gradient rounded-xl px-4 py-2 text-xs font-bold"
              >
                Add First Transaction
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20"
              >
                <Database className="h-3.5 w-3.5" />
                Load Student Sample Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Budget Warning Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2.5">
          {alerts.slice(0, 3).map((alert) => {
            const isExceeded = alert.severity === 'exceeded';
            return (
              <div
                key={alert.id}
                className={`glass-panel flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${
                  isExceeded
                    ? 'border-rose-500/45 bg-rose-500/10'
                    : 'border-amber-500/45 bg-amber-500/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      isExceeded ? 'text-rose-400' : 'text-amber-400'
                    }`}
                  />
                  <div>
                    <p className="text-primary-theme text-sm font-bold">
                      {alert.label}: {Math.round(alert.percent)}% used (
                      {isExceeded ? 'Limit Exceeded' : 'Approaching Limit'})
                    </p>
                    <p className="text-secondary-theme text-xs">
                      Spent {formatCurrency(alert.spent, settings.currency)} of{' '}
                      {formatCurrency(alert.limit, settings.currency)} limit.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('budget')}
                  className="text-primary-theme shrink-0 rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-semibold transition hover:bg-white/10"
                >
                  Review Budget
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 5 KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <TiltCard
              key={card.title}
              className={`bg-gradient-to-br ${card.gradient} p-5`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-secondary-theme text-xs font-semibold">{card.title}</p>
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${card.iconBg}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </span>
              </div>
              <p className={`mt-3 text-2xl font-extrabold tracking-tight ${card.valueClass}`}>
                <AnimatedNumber value={card.value} />
              </p>
              <p className="text-muted-theme mt-1.5 text-xs">{card.subtitle}</p>
            </TiltCard>
          );
        })}
      </section>

      {/* Charts Row */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-primary-theme text-base font-bold">Expense Categories</h2>
              <p className="text-muted-theme text-xs">{formatMonthLabel(selectedMonth)}</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('analytics')}
              className="text-cyan-400 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            >
              Full Analytics <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <CategoryPieChart data={categoryPieData} height={260} />
        </div>

        <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-primary-theme text-base font-bold">Income vs Expenses (6 Months)</h2>
              <p className="text-muted-theme text-xs">Automatically updated from local transactions</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('analytics')}
              className="text-cyan-400 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            >
              Reports <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <IncomeVsExpenseChart data={cashflowSeries} height={260} />
        </div>
      </section>

      {/* Bottom Row: Recent Transactions & Smart Insights */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-primary-theme text-base font-bold">Recent Transactions</h2>
              <p className="text-muted-theme text-xs">Latest activity stored in IndexedDB</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('history')}
              className="text-cyan-400 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
            >
              View All ({transactions.length}) <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="text-muted-theme rounded-xl border border-dashed border-slate-500/30 p-8 text-center text-sm">
              No transactions yet. Click <strong>Add Transaction</strong> to record your first entry.
            </div>
          ) : (
            <div className="divide-y divide-slate-500/15">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CategoryIcon category={tx.category} type={tx.type} size="sm" />
                    <div className="min-w-0">
                      <p className="text-primary-theme truncate text-sm font-semibold">
                        {tx.description}
                      </p>
                      <p className="text-muted-theme text-xs">
                        {tx.category} • {formatDateDisplay(tx.date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        tx.type === 'income' ? 'text-emerald-400' : 'text-primary-theme'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, settings.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleEdit(tx)}
                      aria-label={`Edit ${tx.description}`}
                      className="text-muted-theme hover:text-cyan-400 rounded-lg p-1.5 transition hover:bg-slate-500/15"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(tx)}
                      aria-label={`Delete ${tx.description}`}
                      className="text-muted-theme hover:text-rose-400 rounded-lg p-1.5 transition hover:bg-slate-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-primary-theme text-base font-bold">Smart Spending Insights</h2>
              <p className="text-muted-theme text-xs">Calculated from your real data</p>
            </div>
            <Sparkles className="h-4.5 w-4.5 text-cyan-400" />
          </div>

          <div className="space-y-3">
            {insights.map((insight) => {
              const toneBorder = {
                positive: 'border-emerald-500/30 bg-emerald-500/8',
                warning: 'border-amber-500/30 bg-amber-500/8',
                danger: 'border-rose-500/35 bg-rose-500/10',
                info: 'border-cyan-500/25 bg-cyan-500/8',
              }[insight.tone];

              return (
                <div key={insight.id} className={`rounded-xl border p-3.5 ${toneBorder}`}>
                  <p className="text-primary-theme text-sm font-semibold">{insight.title}</p>
                  <p className="text-secondary-theme mt-1 text-xs leading-relaxed">
                    {insight.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete Transaction"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.description}" (${formatCurrency(
                deleteTarget.amount,
                settings.currency
              )})?`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

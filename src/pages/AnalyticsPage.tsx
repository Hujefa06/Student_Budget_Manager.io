import React, { useMemo } from 'react';
import {
  Download,
  FileText,
  Printer,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  CategoryPieChart,
  IncomeVsExpenseChart,
  MonthlySpendingBarChart,
  SavingsProgressChart,
} from '../components/charts/FinanceCharts';
import { EXPENSE_CATEGORIES } from '../constants/finance';
import { useFinance } from '../context/useFinance';
import {
  computeCategoryPieData,
  computeCategorySpending,
  computeDashboardSummary,
  computeMonthlyCashflowSeries,
  computeSavingsChartData,
  getMonthFromDate,
} from '../utils/calculations';
import { exportTransactionsToCSV } from '../utils/csv';
import { formatCurrency, formatMonthLabel } from '../utils/format';
import { generateSmartInsights } from '../utils/insights';

export const AnalyticsPage: React.FC = () => {
  const { transactions, budgets, savingsGoals, selectedMonth, settings, pushToast } =
    useFinance();

  const summary = useMemo(
    () => computeDashboardSummary(transactions, budgets, savingsGoals, selectedMonth),
    [transactions, budgets, savingsGoals, selectedMonth]
  );

  const categoryPieData = useMemo(
    () => computeCategoryPieData(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const cashflowSeries = useMemo(
    () => computeMonthlyCashflowSeries(transactions, selectedMonth, 6),
    [transactions, selectedMonth]
  );

  const savingsChartData = useMemo(
    () => computeSavingsChartData(savingsGoals),
    [savingsGoals]
  );

  const categorySpending = useMemo(
    () => computeCategorySpending(transactions, selectedMonth),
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

  const monthTransactions = useMemo(
    () => transactions.filter((tx) => getMonthFromDate(tx.date) === selectedMonth),
    [transactions, selectedMonth]
  );

  const handleExportMonthlyCsv = () => {
    if (monthTransactions.length === 0) {
      pushToast({
        title: 'No monthly transactions to export',
        description: `Add transactions in ${formatMonthLabel(selectedMonth)} first.`,
        variant: 'warning',
      });
      return;
    }
    const csv = exportTransactionsToCSV(monthTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spendwise-report-${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: 'Monthly CSV report downloaded',
      description: `${monthTransactions.length} entries exported for ${formatMonthLabel(selectedMonth)}.`,
      variant: 'success',
    });
  };

  const activeBudget = budgets.find((b) => b.month === selectedMonth);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight sm:text-3xl">
            Analytics & Monthly Reports
          </h1>
          <p className="text-muted-theme mt-1 text-sm">
            Interactive visualizations and real-data insights for{' '}
            <span className="text-cyan-400 font-semibold">{formatMonthLabel(selectedMonth)}</span>
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportMonthlyCsv}
            className="glass-panel text-primary-theme inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition hover:border-cyan-400/45"
          >
            <Download className="h-4 w-4 text-cyan-400" />
            Export Monthly CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Smart Insights Section */}
      <section className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-cyan-400" />
          <h2 className="text-primary-theme text-base font-bold">
            Smart Spending Insights (Data-Verified)
          </h2>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {insights.map((insight) => {
            const toneStyles = {
              positive: 'border-emerald-500/30 bg-emerald-500/8',
              warning: 'border-amber-500/30 bg-amber-500/8',
              danger: 'border-rose-500/35 bg-rose-500/10',
              info: 'border-cyan-500/25 bg-cyan-500/8',
            }[insight.tone];

            return (
              <div key={insight.id} className={`rounded-xl border p-4 ${toneStyles}`}>
                <p className="text-primary-theme text-sm font-bold">{insight.title}</p>
                <p className="text-secondary-theme mt-1 text-xs leading-relaxed">
                  {insight.detail}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4 Interactive Charts */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-5">
          <div className="mb-3">
            <h2 className="text-primary-theme text-base font-bold">Expense Category Pie Chart</h2>
            <p className="text-muted-theme text-xs">{formatMonthLabel(selectedMonth)} distribution</p>
          </div>
          <CategoryPieChart data={categoryPieData} height={290} />
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="mb-3">
            <h2 className="text-primary-theme text-base font-bold">Monthly Spending Bar Chart</h2>
            <p className="text-muted-theme text-xs">6-month expense trend</p>
          </div>
          <MonthlySpendingBarChart data={cashflowSeries} height={290} />
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="mb-3">
            <h2 className="text-primary-theme text-base font-bold">Income vs Expense Chart</h2>
            <p className="text-muted-theme text-xs">Cashflow comparison across 6 months</p>
          </div>
          <IncomeVsExpenseChart data={cashflowSeries} height={290} />
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="mb-3">
            <h2 className="text-primary-theme text-base font-bold">Savings Progress Chart</h2>
            <p className="text-muted-theme text-xs">Saved vs remaining amount per goal</p>
          </div>
          <SavingsProgressChart data={savingsChartData} height={290} />
        </div>
      </section>

      {/* Monthly Financial Report Table */}
      <section className="glass-panel rounded-2xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-purple-400" />
            <div>
              <h2 className="text-primary-theme text-base font-bold">
                Monthly Financial Report — {formatMonthLabel(selectedMonth)}
              </h2>
              <p className="text-muted-theme text-xs">
                {monthTransactions.length} transaction(s) recorded this month
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="text-emerald-400 tabular-nums">
              Income: {formatCurrency(summary.monthlyIncome, settings.currency)}
            </span>
            <span className="text-rose-400 tabular-nums">
              Expenses: {formatCurrency(summary.monthlyExpenses, settings.currency)}
            </span>
            <span className="text-cyan-400 inline-flex items-center gap-1 tabular-nums">
              <TrendingUp className="h-3.5 w-3.5" />
              Net: {formatCurrency(summary.monthlyNet, settings.currency)}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-slate-500/20 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3 font-semibold">Category</th>
                <th className="py-3 text-right font-semibold">Spent</th>
                <th className="py-3 text-right font-semibold">Budget Limit</th>
                <th className="py-3 text-right font-semibold">Variance</th>
                <th className="py-3 text-right font-semibold">Share of Spending</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/15">
              {EXPENSE_CATEGORIES.map((cat) => {
                const spent = categorySpending[cat] ?? 0;
                const limit = activeBudget?.categoryLimits[cat] ?? 0;
                const variance = limit > 0 ? limit - spent : 0;
                const share =
                  summary.monthlyExpenses > 0
                    ? Math.round((spent / summary.monthlyExpenses) * 100)
                    : 0;

                return (
                  <tr key={cat}>
                    <td className="text-primary-theme py-3 font-semibold">{cat}</td>
                    <td className="text-primary-theme py-3 text-right tabular-nums">
                      {formatCurrency(spent, settings.currency)}
                    </td>
                    <td className="text-muted-theme py-3 text-right tabular-nums">
                      {limit > 0 ? formatCurrency(limit, settings.currency) : 'Not set'}
                    </td>
                    <td
                      className={`py-3 text-right font-semibold tabular-nums ${
                        limit <= 0
                          ? 'text-muted-theme'
                          : variance < 0
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {limit > 0 ? formatCurrency(variance, settings.currency) : '—'}
                    </td>
                    <td className="text-secondary-theme py-3 text-right tabular-nums">{share}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

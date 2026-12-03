import type {
  CurrencyCode,
  MonthlyBudget,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import {
  computeCategorySpending,
  computeDashboardSummary,
  getMonthFromDate,
  getPreviousMonthKey,
} from './calculations';
import { formatCurrency, formatMonthLabel } from './format';

export interface SmartInsight {
  id: string;
  title: string;
  detail: string;
  tone: 'positive' | 'warning' | 'danger' | 'info';
}

export function generateSmartInsights(
  transactions: Transaction[],
  budgets: MonthlyBudget[],
  goals: SavingsGoal[],
  selectedMonth: string,
  currency: CurrencyCode
): SmartInsight[] {
  const insights: SmartInsight[] = [];
  const monthTransactions = transactions.filter((t) => getMonthFromDate(t.date) === selectedMonth);
  const monthExpenses = monthTransactions.filter((t) => t.type === 'expense');
  const summary = computeDashboardSummary(transactions, budgets, goals, selectedMonth);

  if (monthTransactions.length === 0) {
    insights.push({
      id: 'empty-month',
      title: `No activity recorded for ${formatMonthLabel(selectedMonth)}`,
      detail:
        'Add expenses, record income, or import a CSV statement to unlock personalized spending patterns and budget pacing.',
      tone: 'info',
    });
    return insights;
  }

  // 1. Top spending category
  if (monthExpenses.length > 0 && summary.monthlyExpenses > 0) {
    const byCategory = computeCategorySpending(transactions, selectedMonth);
    const sortedCats = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
    const [topCat, topAmount] = sortedCats[0];
    if (topAmount > 0) {
      const share = Math.round((topAmount / summary.monthlyExpenses) * 100);
      insights.push({
        id: 'top-category',
        title: `Highest spending: ${topCat} (${share}%)`,
        detail: `${topCat} accounts for ${formatCurrency(topAmount, currency)} out of your ${formatCurrency(
          summary.monthlyExpenses,
          currency
        )} spent in ${formatMonthLabel(selectedMonth)}.`,
        tone: share >= 45 ? 'warning' : 'info',
      });
    }
  }

  // 2. Savings rate from real monthly income vs expenses
  if (summary.monthlyIncome > 0) {
    const net = summary.monthlyIncome - summary.monthlyExpenses;
    const rate = Math.round((net / summary.monthlyIncome) * 100);
    if (rate >= 20) {
      insights.push({
        id: 'savings-rate-good',
        title: `Strong monthly savings rate: ${rate}%`,
        detail: `You have retained ${formatCurrency(net, currency)} of your ${formatCurrency(
          summary.monthlyIncome,
          currency
        )} monthly income so far.`,
        tone: 'positive',
      });
    } else if (rate >= 0) {
      insights.push({
        id: 'savings-rate-tight',
        title: `Tight monthly margin: ${rate}% saved`,
        detail: `Expenses use ${100 - rate}% of your monthly income. Aiming for a 20% buffer helps cushion exam-season costs.`,
        tone: 'warning',
      });
    } else {
      insights.push({
        id: 'savings-rate-deficit',
        title: `Monthly deficit of ${formatCurrency(Math.abs(net), currency)}`,
        detail: `Your expenses exceed monthly income by ${formatCurrency(
          Math.abs(net),
          currency
        )}. Review discretionary categories in Budget Planner.`,
        tone: 'danger',
      });
    }
  }

  // 3. Budget pace vs month progress
  const activeBudget = budgets.find((b) => b.month === selectedMonth);
  if (activeBudget && activeBudget.overallLimit > 0) {
    const pct = Math.round((summary.monthlyExpenses / activeBudget.overallLimit) * 100);
    if (pct > 100) {
      insights.push({
        id: 'budget-over',
        title: `Monthly budget exceeded (${pct}%)`,
        detail: `Spending is ${formatCurrency(
          summary.monthlyExpenses - activeBudget.overallLimit,
          currency
        )} above your ${formatCurrency(activeBudget.overallLimit, currency)} limit.`,
        tone: 'danger',
      });
    } else {
      insights.push({
        id: 'budget-pace',
        title: `${pct}% of monthly budget utilized`,
        detail: `${formatCurrency(
          activeBudget.overallLimit - summary.monthlyExpenses,
          currency
        )} remains available inside your ${formatCurrency(activeBudget.overallLimit, currency)} monthly plan.`,
        tone: pct >= 80 ? 'warning' : 'positive',
      });
    }
  }

  // 4. Month-over-month expense comparison
  const prevMonthKey = getPreviousMonthKey(selectedMonth);
  const prevExpenses = transactions
    .filter((t) => t.type === 'expense' && getMonthFromDate(t.date) === prevMonthKey)
    .reduce((sum, t) => sum + t.amount, 0);

  if (prevExpenses > 0 && summary.monthlyExpenses > 0) {
    const delta = summary.monthlyExpenses - prevExpenses;
    const pctChange = Math.round((Math.abs(delta) / prevExpenses) * 100);
    insights.push({
      id: 'mom-delta',
      title:
        delta > 0
          ? `Spending up ${pctChange}% vs ${formatMonthLabel(prevMonthKey)}`
          : `Spending down ${pctChange}% vs ${formatMonthLabel(prevMonthKey)}`,
      detail:
        delta > 0
          ? `You spent ${formatCurrency(delta, currency)} more than last month's ${formatCurrency(
              prevExpenses,
              currency
            )}.`
          : `You saved ${formatCurrency(Math.abs(delta), currency)} compared to last month's ${formatCurrency(
              prevExpenses,
              currency
            )}.`,
      tone: delta > 0 ? 'warning' : 'positive',
    });
  }

  // 5. Largest single transaction or savings goal spotlight
  if (monthExpenses.length > 0) {
    const largest = [...monthExpenses].sort((a, b) => b.amount - a.amount)[0];
    const activeGoal = goals.find((g) => g.currentAmount < g.targetAmount);
    if (activeGoal) {
      const remaining = activeGoal.targetAmount - activeGoal.currentAmount;
      const pct = Math.round((activeGoal.currentAmount / activeGoal.targetAmount) * 100);
      insights.push({
        id: 'goal-spotlight',
        title: `${activeGoal.title}: ${pct}% funded`,
        detail: `${formatCurrency(remaining, currency)} left to reach your target. Largest expense this month was "${largest.description}" (${formatCurrency(
          largest.amount,
          currency
        )}).`,
        tone: 'info',
      });
    } else {
      insights.push({
        id: 'largest-tx',
        title: `Largest expense: ${largest.description}`,
        detail: `Recorded ${formatCurrency(largest.amount, currency)} under ${largest.category} on ${largest.date}.`,
        tone: 'info',
      });
    }
  }

  return insights.slice(0, 4);
}

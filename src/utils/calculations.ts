import { CATEGORY_COLORS, EXPENSE_CATEGORIES } from '../constants/finance';
import type {
  ExpenseCategory,
  MonthlyBudget,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { formatShortMonthLabel } from './format';

export interface BudgetAlert {
  id: string;
  scope: 'overall' | ExpenseCategory;
  label: string;
  limit: number;
  spent: number;
  percent: number;
  severity: 'warning' | 'exceeded';
}

export interface DashboardSummary {
  totalAvailableBalance: number;
  totalIncomeAllTime: number;
  totalExpensesAllTime: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlyNet: number;
  monthlyBudgetLimit: number;
  remainingMonthlyBudget: number;
  budgetUsedPercent: number;
  totalSavings: number;
  totalSavingsTarget: number;
}

export function getMonthFromDate(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getRecentMonthKeys(anchorMonth: string, count = 6): string[] {
  const [yStr, mStr] = anchorMonth.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export function computeDashboardSummary(
  transactions: Transaction[],
  budgets: MonthlyBudget[],
  goals: SavingsGoal[],
  selectedMonth: string
): DashboardSummary {
  let totalIncomeAllTime = 0;
  let totalExpensesAllTime = 0;
  let monthlyIncome = 0;
  let monthlyExpenses = 0;

  for (const tx of transactions) {
    const txMonth = getMonthFromDate(tx.date);
    if (tx.type === 'income') {
      totalIncomeAllTime += tx.amount;
      if (txMonth === selectedMonth) monthlyIncome += tx.amount;
    } else {
      totalExpensesAllTime += tx.amount;
      if (txMonth === selectedMonth) monthlyExpenses += tx.amount;
    }
  }

  const budget = budgets.find((b) => b.month === selectedMonth);
  const monthlyBudgetLimit = budget?.overallLimit ?? 0;
  const remainingMonthlyBudget =
    monthlyBudgetLimit > 0 ? monthlyBudgetLimit - monthlyExpenses : 0;
  const budgetUsedPercent =
    monthlyBudgetLimit > 0 ? (monthlyExpenses / monthlyBudgetLimit) * 100 : 0;

  const totalSavings = goals.reduce((sum, goal) => sum + goal.currentAmount, 0);
  const totalSavingsTarget = goals.reduce((sum, goal) => sum + goal.targetAmount, 0);

  return {
    totalAvailableBalance: totalIncomeAllTime - totalExpensesAllTime,
    totalIncomeAllTime,
    totalExpensesAllTime,
    monthlyIncome,
    monthlyExpenses,
    monthlyNet: monthlyIncome - monthlyExpenses,
    monthlyBudgetLimit,
    remainingMonthlyBudget,
    budgetUsedPercent,
    totalSavings,
    totalSavingsTarget,
  };
}

export function computeCategorySpending(
  transactions: Transaction[],
  selectedMonth: string
): Record<ExpenseCategory, number> {
  const totals: Record<ExpenseCategory, number> = {
    Food: 0,
    Education: 0,
    Transportation: 0,
    Shopping: 0,
    Entertainment: 0,
    Healthcare: 0,
    Bills: 0,
    Other: 0,
  };

  for (const tx of transactions) {
    if (tx.type !== 'expense') continue;
    if (getMonthFromDate(tx.date) !== selectedMonth) continue;
    const cat = EXPENSE_CATEGORIES.includes(tx.category as ExpenseCategory)
      ? (tx.category as ExpenseCategory)
      : 'Other';
    totals[cat] += tx.amount;
  }

  return totals;
}

export function computeBudgetAlerts(
  transactions: Transaction[],
  budget: MonthlyBudget | undefined,
  selectedMonth: string,
  warningThreshold = 80
): BudgetAlert[] {
  if (!budget) return [];

  const categoryTotals = computeCategorySpending(transactions, selectedMonth);
  const totalSpent = Object.values(categoryTotals).reduce((a, b) => a + b, 0);
  const alerts: BudgetAlert[] = [];

  if (budget.overallLimit > 0) {
    const pct = (totalSpent / budget.overallLimit) * 100;
    if (pct >= 100) {
      alerts.push({
        id: 'overall',
        scope: 'overall',
        label: 'Overall Monthly Budget',
        limit: budget.overallLimit,
        spent: totalSpent,
        percent: pct,
        severity: 'exceeded',
      });
    } else if (pct >= warningThreshold) {
      alerts.push({
        id: 'overall',
        scope: 'overall',
        label: 'Overall Monthly Budget',
        limit: budget.overallLimit,
        spent: totalSpent,
        percent: pct,
        severity: 'warning',
      });
    }
  }

  for (const cat of EXPENSE_CATEGORIES) {
    const limit = budget.categoryLimits[cat] ?? 0;
    if (limit <= 0) continue;
    const spent = categoryTotals[cat] ?? 0;
    const pct = (spent / limit) * 100;
    if (pct >= 100) {
      alerts.push({
        id: cat,
        scope: cat,
        label: `${cat} Budget`,
        limit,
        spent,
        percent: pct,
        severity: 'exceeded',
      });
    } else if (pct >= warningThreshold) {
      alerts.push({
        id: cat,
        scope: cat,
        label: `${cat} Budget`,
        limit,
        spent,
        percent: pct,
        severity: 'warning',
      });
    }
  }

  return alerts.sort((a, b) => b.percent - a.percent);
}

export function computeCategoryPieData(
  transactions: Transaction[],
  selectedMonth: string
): Array<{ name: ExpenseCategory; value: number; color: string }> {
  const spending = computeCategorySpending(transactions, selectedMonth);
  return EXPENSE_CATEGORIES.map((category) => ({
    name: category,
    value: Math.round(spending[category] * 100) / 100,
    color: CATEGORY_COLORS[category],
  })).filter((entry) => entry.value > 0);
}

export function computeMonthlyCashflowSeries(
  transactions: Transaction[],
  anchorMonth: string,
  monthsCount = 6
): Array<{
  monthKey: string;
  label: string;
  income: number;
  expense: number;
  net: number;
}> {
  const keys = getRecentMonthKeys(anchorMonth, monthsCount);
  const map = new Map<string, { income: number; expense: number }>();
  for (const key of keys) {
    map.set(key, { income: 0, expense: 0 });
  }

  for (const tx of transactions) {
    const mKey = getMonthFromDate(tx.date);
    const bucket = map.get(mKey);
    if (!bucket) continue;
    if (tx.type === 'income') bucket.income += tx.amount;
    else bucket.expense += tx.amount;
  }

  return keys.map((key) => {
    const bucket = map.get(key) ?? { income: 0, expense: 0 };
    return {
      monthKey: key,
      label: formatShortMonthLabel(key),
      income: Math.round(bucket.income * 100) / 100,
      expense: Math.round(bucket.expense * 100) / 100,
      net: Math.round((bucket.income - bucket.expense) * 100) / 100,
    };
  });
}

export function computeSavingsChartData(goals: SavingsGoal[]): Array<{
  name: string;
  saved: number;
  remaining: number;
  target: number;
  percent: number;
}> {
  return goals.map((goal) => {
    const saved = Math.round(goal.currentAmount * 100) / 100;
    const remaining = Math.max(0, Math.round((goal.targetAmount - goal.currentAmount) * 100) / 100);
    const percent =
      goal.targetAmount > 0 ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100)) : 0;
    return {
      name: goal.title.length > 16 ? `${goal.title.slice(0, 15)}…` : goal.title,
      saved,
      remaining,
      target: goal.targetAmount,
      percent,
    };
  });
}

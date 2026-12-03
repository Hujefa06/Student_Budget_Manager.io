import { describe, expect, it } from 'vitest';
import { buildSampleStudentDataset } from '../src/db/sampleData';
import {
  computeBudgetAlerts,
  computeCategoryPieData,
  computeCategorySpending,
  computeDashboardSummary,
  computeMonthlyCashflowSeries,
  computeSavingsChartData,
} from '../src/utils/calculations';
import { exportTransactionsToCSV, parseAndValidateCSV } from '../src/utils/csv';
import { formatCurrency } from '../src/utils/format';
import { generateSmartInsights } from '../src/utils/insights';
import {
  validateBudgetAmount,
  validateGoalInput,
  validateTransactionInput,
} from '../src/utils/validation';

describe('Spend Wise Core Engine', () => {
  it('validateTransactionInput rejects invalid amounts and empty fields', () => {
    const invalidEmpty = validateTransactionInput({
      type: 'expense',
      description: '  ',
      amount: '',
      category: 'Food',
      date: '2026-12-03',
    });
    expect(invalidEmpty.valid).toBe(false);
    expect(invalidEmpty.errors.description).toBeTruthy();
    expect(invalidEmpty.errors.amount).toBeTruthy();

    const invalidNegative = validateTransactionInput({
      type: 'expense',
      description: 'Lunch',
      amount: -50,
      category: 'Food',
      date: '2026-12-03',
    });
    expect(invalidNegative.valid).toBe(false);
    expect(invalidNegative.errors.amount).toBeTruthy();

    const valid = validateTransactionInput({
      type: 'expense',
      description: 'Campus Lunch',
      amount: '125.50',
      category: 'Food',
      date: '2026-12-03',
      notes: 'Canteen',
    });
    expect(valid.valid).toBe(true);
    expect(valid.data?.amount).toBe(125.5);
  });

  it('validateBudgetAmount and validateGoalInput enforce bounds', () => {
    expect(validateBudgetAmount(-1).valid).toBe(false);
    expect(validateBudgetAmount('NaN').valid).toBe(false);
    expect(validateBudgetAmount('4500').amount).toBe(4500);

    const badGoal = validateGoalInput({
      title: '',
      targetAmount: 0,
      currentAmount: -10,
      targetDate: 'bad-date',
      category: 'Tech',
      color: '#06B6D4',
    });
    expect(badGoal.valid).toBe(false);
    expect(badGoal.errors.title).toBeTruthy();
    expect(badGoal.errors.targetAmount).toBeTruthy();
    expect(badGoal.errors.currentAmount).toBeTruthy();
    expect(badGoal.errors.targetDate).toBeTruthy();
  });

  it('dashboard, budget alerts, charts, and insights compute accurately from real records', () => {
    const nowIso = '2026-12-03T12:00:00.000Z';
    const transactions = [
      {
        id: 't1',
        type: 'income' as const,
        description: 'Scholarship',
        amount: 10000,
        category: 'Scholarship',
        date: '2026-12-01',
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local' as const,
      },
      {
        id: 't2',
        type: 'expense' as const,
        description: 'Hostel Mess',
        amount: 4500,
        category: 'Food',
        date: '2026-12-02',
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local' as const,
      },
      {
        id: 't3',
        type: 'expense' as const,
        description: 'Textbooks',
        amount: 1200,
        category: 'Education',
        date: '2026-12-03',
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local' as const,
      },
    ];

    const budgets = [
      {
        id: '2026-12',
        month: '2026-12',
        overallLimit: 6000,
        categoryLimits: {
          Food: 4000,
          Education: 2000,
          Transportation: 0,
          Shopping: 0,
          Entertainment: 0,
          Healthcare: 0,
          Bills: 0,
          Other: 0,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local' as const,
      },
    ];

    const goals = [
      {
        id: 'g1',
        title: 'Laptop Upgrade',
        targetAmount: 20000,
        currentAmount: 7500,
        targetDate: '2027-06-01',
        category: 'Education',
        color: '#8B5CF6',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local' as const,
      },
    ];

    const summary = computeDashboardSummary(transactions, budgets, goals, '2026-12');
    expect(summary.totalAvailableBalance).toBe(4300);
    expect(summary.monthlyIncome).toBe(10000);
    expect(summary.monthlyExpenses).toBe(5700);
    expect(summary.remainingMonthlyBudget).toBe(300);
    expect(summary.totalSavings).toBe(7500);

    const spending = computeCategorySpending(transactions, '2026-12');
    expect(spending.Food).toBe(4500);
    expect(spending.Education).toBe(1200);

    const alerts = computeBudgetAlerts(transactions, budgets[0], '2026-12', 80);
    expect(alerts.length).toBe(2);
    expect(alerts[0].scope).toBe('Food');
    expect(alerts[0].severity).toBe('exceeded');
    expect(alerts[1].scope).toBe('overall');
    expect(alerts[1].severity).toBe('warning');

    const pie = computeCategoryPieData(transactions, '2026-12');
    expect(pie.length).toBe(2);

    const cashflow = computeMonthlyCashflowSeries(transactions, '2026-12', 6);
    expect(cashflow.length).toBe(6);
    expect(cashflow[5].income).toBe(10000);
    expect(cashflow[5].expense).toBe(5700);

    const savingsSeries = computeSavingsChartData(goals);
    expect(savingsSeries[0].saved).toBe(7500);
    expect(savingsSeries[0].remaining).toBe(12500);

    const insights = generateSmartInsights(transactions, budgets, goals, '2026-12', 'INR');
    expect(insights.length).toBeGreaterThanOrEqual(3);
    expect(insights[0].title).toContain('Food');
  });

  it('CSV export and import round-trip with row validation', () => {
    const nowIso = '2026-12-03T12:00:00.000Z';
    const tx = [
      {
        id: 'csv-1',
        type: 'expense' as const,
        description: 'Coffee, Bagel & Snacks',
        amount: 220,
        category: 'Food',
        date: '2026-12-03',
        notes: 'Library break',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local' as const,
      },
    ];
    const csv = exportTransactionsToCSV(tx);
    const parsed = parseAndValidateCSV(
      `${csv}\r\nbad-id,invalid-date,expense,Bad Row,-10,Food,oops`
    );
    expect(parsed.validTransactions.length).toBe(1);
    expect(parsed.errors.length).toBe(1);
    expect(parsed.validTransactions[0].description).toBe('Coffee, Bagel & Snacks');
  });

  it('formatCurrency formats INR default and other currencies', () => {
    const inr = formatCurrency(4500, 'INR');
    expect(inr).toContain('₹');
    const usd = formatCurrency(120, 'USD');
    expect(usd).toContain('$');
  });

  it('sample student dataset generates valid records', () => {
    const sample = buildSampleStudentDataset();
    expect(sample.transactions.length).toBeGreaterThan(10);
    expect(sample.budgets.length).toBeGreaterThanOrEqual(2);
    expect(sample.goals.length).toBeGreaterThanOrEqual(3);
  });
});

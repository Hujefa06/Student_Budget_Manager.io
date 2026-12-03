import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '../src/constants/finance';
import type { MonthlyBudget, SavingsGoal, Transaction } from '../src/types/finance';
import { computeBudgetAlerts, computeDashboardSummary } from '../src/utils/calculations';

describe('IndexedDB Persistence & Full CRUD Flows', () => {
  beforeEach(async () => {
    const dbMod = await import('../src/db/database');
    await dbMod.clearAllLocalData();
  });

  it('persists adding, editing, and deleting expenses and income across simulated reload', async () => {
    const db = await import('../src/db/database');
    const nowIso = '2026-12-03T14:00:00.000Z';

    const incomeTx: Transaction = {
      id: 'tx-inc-1',
      type: 'income',
      description: 'Merit Scholarship',
      amount: 15000,
      category: 'Scholarship',
      date: '2026-12-01',
      notes: 'Semester payout',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    };

    const expenseTx: Transaction = {
      id: 'tx-exp-1',
      type: 'expense',
      description: 'Hostel Mess',
      amount: 4200,
      category: 'Food',
      date: '2026-12-02',
      notes: 'Monthly plan',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    };

    await db.upsertTransaction(incomeTx);
    await db.upsertTransaction(expenseTx);

    let list = await db.getAllTransactions();
    expect(list).toHaveLength(2);

    // Edit expense amount
    await db.upsertTransaction({
      ...expenseTx,
      amount: 4500,
      updatedAt: '2026-12-03T14:10:00.000Z',
      syncStatus: 'pending',
    });

    // Simulate browser refresh by resetting module cache and re-opening IndexedDB
    vi.resetModules();
    const dbAfterRefresh = await import('../src/db/database');
    list = await dbAfterRefresh.getAllTransactions();
    expect(list).toHaveLength(2);
    const edited = list.find((t) => t.id === 'tx-exp-1');
    expect(edited?.amount).toBe(4500);

    const summary = computeDashboardSummary(list, [], [], '2026-12');
    expect(summary.totalAvailableBalance).toBe(10500);
    expect(summary.monthlyIncome).toBe(15000);
    expect(summary.monthlyExpenses).toBe(4500);

    // Delete expense and verify removal + sync queue tracking
    await dbAfterRefresh.deleteTransactionById('tx-exp-1');
    list = await dbAfterRefresh.getAllTransactions();
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('tx-inc-1');
    expect(await dbAfterRefresh.getPendingSyncCount()).toBeGreaterThanOrEqual(2);
  });

  it('persists monthly budgets, savings goals, and settings across refresh', async () => {
    const db = await import('../src/db/database');
    const nowIso = '2026-12-03T14:00:00.000Z';

    const budget: MonthlyBudget = {
      id: '2026-12',
      month: '2026-12',
      overallLimit: 10000,
      categoryLimits: {
        Food: 4000,
        Education: 2500,
        Transportation: 1000,
        Shopping: 1000,
        Entertainment: 500,
        Healthcare: 500,
        Bills: 500,
        Other: 0,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    };

    const goal: SavingsGoal = {
      id: 'goal-1',
      title: 'Laptop Upgrade',
      targetAmount: 40000,
      currentAmount: 10000,
      targetDate: '2027-06-01',
      category: 'Education',
      color: '#8B5CF6',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    };

    await db.upsertBudget(budget);
    await db.upsertSavingsGoal(goal);
    await db.saveSettings({
      ...DEFAULT_SETTINGS,
      currency: 'USD',
      theme: 'light',
      studentName: 'Hujefa',
    });

    // Contribute to savings goal
    await db.upsertSavingsGoal({
      ...goal,
      currentAmount: 15000,
      updatedAt: '2026-12-03T14:20:00.000Z',
    });

    vi.resetModules();
    const dbReloaded = await import('../src/db/database');

    const budgets = await dbReloaded.getAllBudgets();
    expect(budgets).toHaveLength(1);
    expect(budgets[0].overallLimit).toBe(10000);

    const goals = await dbReloaded.getAllSavingsGoals();
    expect(goals).toHaveLength(1);
    expect(goals[0].currentAmount).toBe(15000);

    const settings = await dbReloaded.getSettings();
    expect(settings.currency).toBe('USD');
    expect(settings.theme).toBe('light');
    expect(settings.studentName).toBe('Hujefa');

    // Verify budget alert calculation against reloaded budget
    await dbReloaded.upsertTransaction({
      id: 'tx-food-warn',
      type: 'expense',
      description: 'Canteen Meals',
      amount: 3500,
      category: 'Food',
      date: '2026-12-05',
      notes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    });

    const txs = await dbReloaded.getAllTransactions();
    const alerts = computeBudgetAlerts(txs, budgets[0], '2026-12', 80);
    expect(alerts.some((a) => a.scope === 'Food' && a.severity === 'warning')).toBe(true);

    // Delete savings goal and verify removal
    await dbReloaded.deleteSavingsGoalById('goal-1');
    expect(await dbReloaded.getAllSavingsGoals()).toHaveLength(0);
  });

  it('supports transaction history search, category, type, and date filtering', async () => {
    const db = await import('../src/db/database');
    const nowIso = '2026-12-03T14:00:00.000Z';

    await db.bulkUpsertTransactions([
      {
        id: 'f1',
        type: 'expense',
        description: 'Metro Card Recharge',
        amount: 600,
        category: 'Transportation',
        date: '2026-12-02',
        notes: 'Campus shuttle',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local',
      },
      {
        id: 'f2',
        type: 'income',
        description: 'Freelance UI Sprint',
        amount: 5000,
        category: 'Freelance',
        date: '2026-12-10',
        notes: 'Design work',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local',
      },
      {
        id: 'f3',
        type: 'expense',
        description: 'Mess Tiffin',
        amount: 3200,
        category: 'Food',
        date: '2026-12-15',
        notes: 'Hostel',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local',
      },
    ]);

    const all = await db.getAllTransactions();
    const filtered = all.filter(
      (tx) =>
        tx.type === 'expense' &&
        tx.category === 'Food' &&
        tx.date >= '2026-12-10' &&
        tx.date <= '2026-12-20' &&
        `${tx.description} ${tx.notes}`.toLowerCase().includes('hostel')
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('f3');
  });
});

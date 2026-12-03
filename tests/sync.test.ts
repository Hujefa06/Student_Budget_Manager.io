import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearAllLocalData,
  getAllTransactions,
  promoteGuestDataToOwner,
  upsertTransaction,
} from '../src/db/database';
import {
  fromDbBudgetRows,
  fromDbSavingsGoalRow,
  fromDbTransactionRow,
  toDbBudgetRows,
  toDbSavingsGoalRow,
  toDbTransactionRow,
} from '../src/services/syncEngine';
import type { MonthlyBudget, SavingsGoal, Transaction } from '../src/types/finance';

describe('Supabase Sync Mappers & Multi-User Isolation', () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it('maps transactions, budgets, and savings goals cleanly between UI and Postgres rows', () => {
    const userId = '11111111-1111-4111-a111-111111111111';
    const nowIso = '2026-12-03T16:00:00.000Z';

    const tx: Transaction = {
      id: '22222222-2222-4222-a222-222222222222',
      type: 'expense',
      description: 'Hostel Mess',
      amount: 3500,
      category: 'Food',
      date: '2026-12-03',
      notes: 'December mess',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'pending',
    };

    const dbTx = toDbTransactionRow(tx, userId);
    expect(dbTx.user_id).toBe(userId);
    expect(dbTx.title).toBe('Hostel Mess');
    expect(dbTx.transaction_date).toBe('2026-12-03');
    const roundTripTx = fromDbTransactionRow(dbTx);
    expect(roundTripTx.description).toBe('Hostel Mess');
    expect(roundTripTx.syncStatus).toBe('synced');

    const budget: MonthlyBudget = {
      id: `${userId}:2026-12`,
      month: '2026-12',
      overallLimit: 12000,
      categoryLimits: {
        Food: 4000,
        Education: 2500,
        Transportation: 1200,
        Shopping: 1000,
        Entertainment: 800,
        Healthcare: 500,
        Bills: 1000,
        Other: 1000,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'pending',
    };

    const budgetRows = toDbBudgetRows(budget, userId);
    expect(budgetRows).toHaveLength(9);
    const hydratedBudgets = fromDbBudgetRows(
      budgetRows.map((r, idx) => ({ ...r, id: `33333333-3333-4333-a333-33333333330${idx}` })),
      userId
    );
    expect(hydratedBudgets).toHaveLength(1);
    expect(hydratedBudgets[0].overallLimit).toBe(12000);
    expect(hydratedBudgets[0].categoryLimits.Food).toBe(4000);

    const goal: SavingsGoal = {
      id: '44444444-4444-4444-a444-444444444444',
      title: 'Laptop Fund',
      targetAmount: 50000,
      currentAmount: 15000,
      targetDate: '2027-05-01',
      category: 'Education',
      color: '#8B5CF6',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'pending',
    };
    const dbGoal = toDbSavingsGoalRow(goal, userId);
    expect(dbGoal.goal_name).toBe('Laptop Fund');
    const roundTripGoal = fromDbSavingsGoalRow(dbGoal, goal);
    expect(roundTripGoal.title).toBe('Laptop Fund');
    expect(roundTripGoal.currentAmount).toBe(15000);
  });

  it('isolates IndexedDB records per user account and migrates guest records safely', async () => {
    const nowIso = '2026-12-03T16:00:00.000Z';
    const userA = 'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
    const userB = 'bbbbbbbb-bbbb-4bbb-abbb-bbbbbbbbbbbb';

    await upsertTransaction(
      {
        id: '10000000-0000-4000-a000-000000000001',
        type: 'expense',
        description: 'User A Private Item',
        amount: 500,
        category: 'Food',
        date: '2026-12-03',
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'synced',
      },
      { ownerId: userA, queueSync: false }
    );

    await upsertTransaction(
      {
        id: '10000000-0000-4000-a000-000000000002',
        type: 'expense',
        description: 'Offline Guest Entry',
        amount: 200,
        category: 'Transportation',
        date: '2026-12-03',
        notes: '',
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local',
      },
      { ownerId: 'guest', queueSync: false }
    );

    expect(await getAllTransactions(userA)).toHaveLength(1);
    expect(await getAllTransactions(userB)).toHaveLength(0);
    expect(await getAllTransactions('guest')).toHaveLength(1);

    const moved = await promoteGuestDataToOwner(userB);
    expect(moved).toBe(1);
    expect(await getAllTransactions(userB)).toHaveLength(1);
    expect(await getAllTransactions('guest')).toHaveLength(0);
    expect(await getAllTransactions(userA)).toHaveLength(1);
  });
});

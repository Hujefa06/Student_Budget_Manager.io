import {
  DEFAULT_CATEGORY_LIMITS,
  EXPENSE_CATEGORIES,
  GOAL_COLORS,
} from '../constants/finance';
import {
  budgetStorageId,
  getBudgetByMonth,
  getSavingsGoalById,
  getSyncQueueItems,
  getTransactionById,
  removeSyncQueueItem,
  replaceSyncedCloudSnapshot,
  updateSyncQueueItemError,
} from '../db/database';
import { supabase } from '../lib/supabase';
import type {
  ExpenseCategory,
  MonthlyBudget,
  SavingsGoal,
  Transaction,
  UserProfile,
} from '../types/finance';
import { deterministicUuid, isValidUuid } from '../utils/format';

interface DbTransactionRow {
  id: string;
  user_id: string;
  title: string;
  amount: number | string;
  type: 'income' | 'expense';
  category: string;
  transaction_date: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

interface DbBudgetRow {
  id: string;
  user_id: string;
  month: number;
  year: number;
  total_budget: number | string;
  category: string;
  category_budget: number | string;
  created_at: string;
}

interface DbSavingsGoalRow {
  id: string;
  user_id: string;
  goal_name: string;
  target_amount: number | string;
  current_amount: number | string;
  target_date: string;
  created_at: string;
  updated_at: string;
}

interface DbProfileRow {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
}

export interface SyncRunResult {
  status: 'synced' | 'sync_failed' | 'offline' | 'unconfigured';
  syncedOperations: number;
  failedOperations: number;
  errorMessage?: string;
}

export function toDbTransactionRow(tx: Transaction, userId: string): DbTransactionRow {
  const id = isValidUuid(tx.id) ? tx.id : deterministicUuid(tx.id);
  return {
    id,
    user_id: userId,
    title: tx.description,
    amount: Number(tx.amount),
    type: tx.type,
    category: tx.category,
    transaction_date: tx.date,
    notes: tx.notes ?? '',
    created_at: tx.createdAt,
    updated_at: tx.updatedAt,
  };
}

export function fromDbTransactionRow(row: DbTransactionRow): Transaction {
  return {
    id: row.id,
    ownerId: row.user_id,
    type: row.type,
    description: row.title,
    amount: Number(row.amount),
    category: row.category,
    date: row.transaction_date,
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    syncStatus: 'synced',
  };
}

export function toDbBudgetRows(
  budget: MonthlyBudget,
  userId: string
): Array<Omit<DbBudgetRow, 'id'> & { id?: string }> {
  const [yStr, mStr] = budget.month.split('-');
  const year = Number(yStr);
  const month = Number(mStr);

  const rows: Array<Omit<DbBudgetRow, 'id'>> = [
    {
      user_id: userId,
      month,
      year,
      total_budget: Number(budget.overallLimit),
      category: '__overall__',
      category_budget: 0,
      created_at: budget.createdAt || new Date().toISOString(),
    },
  ];

  for (const cat of EXPENSE_CATEGORIES) {
    rows.push({
      user_id: userId,
      month,
      year,
      total_budget: Number(budget.overallLimit),
      category: cat,
      category_budget: Number(budget.categoryLimits[cat] ?? 0),
      created_at: budget.createdAt || new Date().toISOString(),
    });
  }

  return rows;
}

export function fromDbBudgetRows(rows: DbBudgetRow[], userId: string): MonthlyBudget[] {
  const grouped = new Map<string, MonthlyBudget>();

  for (const row of rows) {
    const monthKey = `${row.year}-${String(row.month).padStart(2, '0')}`;
    let entry = grouped.get(monthKey);
    if (!entry) {
      entry = {
        id: budgetStorageId(userId, monthKey),
        ownerId: userId,
        month: monthKey,
        overallLimit: Number(row.total_budget) || 0,
        categoryLimits: { ...DEFAULT_CATEGORY_LIMITS },
        createdAt: row.created_at,
        updatedAt: row.created_at,
        syncStatus: 'synced',
      };
      grouped.set(monthKey, entry);
    }

    if (row.category === '__overall__') {
      entry.overallLimit = Number(row.total_budget) || entry.overallLimit;
    } else if (EXPENSE_CATEGORIES.includes(row.category as ExpenseCategory)) {
      entry.categoryLimits[row.category as ExpenseCategory] = Number(row.category_budget) || 0;
      if (Number(row.total_budget) > entry.overallLimit) {
        entry.overallLimit = Number(row.total_budget);
      }
    }
  }

  return Array.from(grouped.values()).sort((a, b) => b.month.localeCompare(a.month));
}

export function toDbSavingsGoalRow(goal: SavingsGoal, userId: string): DbSavingsGoalRow {
  const id = isValidUuid(goal.id) ? goal.id : deterministicUuid(goal.id);
  return {
    id,
    user_id: userId,
    goal_name: goal.title,
    target_amount: Number(goal.targetAmount),
    current_amount: Number(goal.currentAmount),
    target_date: goal.targetDate,
    created_at: goal.createdAt,
    updated_at: goal.updatedAt,
  };
}

export function fromDbSavingsGoalRow(
  row: DbSavingsGoalRow,
  existingLocal?: SavingsGoal
): SavingsGoal {
  const paletteIdx =
    Math.abs(
      row.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % GOAL_COLORS.length;
  return {
    id: row.id,
    ownerId: row.user_id,
    title: row.goal_name,
    targetAmount: Number(row.target_amount),
    currentAmount: Number(row.current_amount),
    targetDate: row.target_date,
    category: existingLocal?.category ?? 'Savings',
    color: existingLocal?.color ?? GOAL_COLORS[paletteIdx].value,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    syncStatus: 'synced',
  };
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, created_at')
    .eq('id', userId)
    .maybeSingle<DbProfileRow>();

  if (error || !data) return null;
  return {
    id: data.id,
    fullName: data.full_name,
    email: data.email,
    createdAt: data.created_at,
  };
}

export async function updateUserProfile(
  userId: string,
  fullName: string,
  email: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { error } = await supabase.from('profiles').upsert(
    {
      id: userId,
      full_name: fullName.trim() || 'Student',
      email,
    },
    { onConflict: 'id' }
  );
  return { error: error ? error.message : null };
}

export async function syncWithSupabase(userId: string): Promise<SyncRunResult> {
  if (!supabase) {
    return { status: 'unconfigured', syncedOperations: 0, failedOperations: 0 };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { status: 'offline', syncedOperations: 0, failedOperations: 0 };
  }

  const queue = await getSyncQueueItems(userId);
  let syncedOperations = 0;
  let failedOperations = 0;
  let firstError: string | undefined;

  for (const item of queue) {
    try {
      if (item.entityType === 'transaction') {
        if (item.operation === 'delete') {
          const { error } = await supabase
            .from('transactions')
            .delete()
            .eq('id', item.entityId)
            .eq('user_id', userId);
          if (error) throw new Error(error.message);
        } else {
          const local = await getTransactionById(item.entityId);
          if (local) {
            const payload = toDbTransactionRow(local, userId);
            const { error } = await supabase
              .from('transactions')
              .upsert(payload, { onConflict: 'id' });
            if (error) throw new Error(error.message);
          }
        }
      } else if (item.entityType === 'budget') {
        const localBudget = await getBudgetByMonth(item.entityId, userId);
        if (localBudget) {
          const rows = toDbBudgetRows(localBudget, userId);
          const { error } = await supabase
            .from('budgets')
            .upsert(rows, { onConflict: 'user_id,year,month,category' });
          if (error) throw new Error(error.message);
        }
      } else if (item.entityType === 'savings_goal') {
        if (item.operation === 'delete') {
          const { error } = await supabase
            .from('savings_goals')
            .delete()
            .eq('id', item.entityId)
            .eq('user_id', userId);
          if (error) throw new Error(error.message);
        } else {
          const localGoal = await getSavingsGoalById(item.entityId);
          if (localGoal) {
            const payload = toDbSavingsGoalRow(localGoal, userId);
            const { error } = await supabase
              .from('savings_goals')
              .upsert(payload, { onConflict: 'id' });
            if (error) throw new Error(error.message);
          }
        }
      }

      await removeSyncQueueItem(item.id);
      syncedOperations++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync failed';
      failedOperations++;
      if (!firstError) firstError = msg;
      await updateSyncQueueItemError(item.id, msg);
    }
  }

  if (failedOperations > 0) {
    return {
      status: 'sync_failed',
      syncedOperations,
      failedOperations,
      errorMessage: firstError,
    };
  }

  try {
    const [txRes, budgetRes, goalRes] = await Promise.all([
      supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('transaction_date', { ascending: false }),
      supabase.from('budgets').select('*').eq('user_id', userId),
      supabase
        .from('savings_goals')
        .select('*')
        .eq('user_id', userId)
        .order('target_date', { ascending: true }),
    ]);

    if (txRes.error) throw new Error(txRes.error.message);
    if (budgetRes.error) throw new Error(budgetRes.error.message);
    if (goalRes.error) throw new Error(goalRes.error.message);

    const cloudTx = ((txRes.data ?? []) as DbTransactionRow[]).map(fromDbTransactionRow);
    const cloudBudgets = fromDbBudgetRows((budgetRes.data ?? []) as DbBudgetRow[], userId);

    const rawGoals = (goalRes.data ?? []) as DbSavingsGoalRow[];
    const cloudGoals: SavingsGoal[] = [];
    for (const row of rawGoals) {
      const existingLocal = await getSavingsGoalById(row.id);
      cloudGoals.push(fromDbSavingsGoalRow(row, existingLocal));
    }

    await replaceSyncedCloudSnapshot(userId, {
      transactions: cloudTx,
      budgets: cloudBudgets,
      goals: cloudGoals,
    });

    return {
      status: 'synced',
      syncedOperations,
      failedOperations: 0,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch cloud snapshot.';
    return {
      status: 'sync_failed',
      syncedOperations,
      failedOperations: failedOperations + 1,
      errorMessage: msg,
    };
  }
}

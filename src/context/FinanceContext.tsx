import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_CATEGORY_LIMITS,
  DEFAULT_SETTINGS,
  PAGE_HASH_MAP,
} from '../constants/finance';
import {
  bulkUpsertTransactions,
  clearAllLocalData,
  deleteSavingsGoalById,
  deleteTransactionById,
  getAllBudgets,
  getAllSavingsGoals,
  getAllTransactions,
  getPendingSyncCount,
  getSettings,
  restoreBackupPayload,
  saveSettings,
  upsertBudget,
  upsertSavingsGoal,
  upsertTransaction,
} from '../db/database';
import { buildSampleStudentDataset } from '../db/sampleData';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type {
  AppPage,
  AppSettings,
  BackupPayload,
  ExpenseCategory,
  MonthlyBudget,
  SavingsGoal,
  ToastMessage,
  Transaction,
} from '../types/finance';
import { generateId, getCurrentMonthKey } from '../utils/format';
import {
  FinanceContext,
  type FinanceContextValue,
  type GoalInput,
  type TransactionInput,
} from './useFinance';

function resolvePageFromHash(): AppPage {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash.toLowerCase();
  for (const [page, targetHash] of Object.entries(PAGE_HASH_MAP)) {
    if (hash === targetHash) return page as AppPage;
  }
  return 'landing';
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [isHydrating, setIsHydrating] = useState(true);
  const [activePage, setActivePage] = useState<AppPage>(resolvePageFromHash);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<MonthlyBudget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const refreshPendingCount = useCallback(async () => {
    try {
      const count = await getPendingSyncCount();
      setPendingSyncCount(count);
    } catch {
      // Ignore if IndexedDB is unavailable
    }
  }, []);

  const hydrateFromIndexedDB = useCallback(async () => {
    try {
      const [loadedTx, loadedBudgets, loadedGoals, loadedSettings, syncCount] =
        await Promise.all([
          getAllTransactions(),
          getAllBudgets(),
          getAllSavingsGoals(),
          getSettings(),
          getPendingSyncCount(),
        ]);

      setTransactions(loadedTx);
      setBudgets(loadedBudgets);
      setSavingsGoals(loadedGoals);
      setSettings(loadedSettings);
      setPendingSyncCount(syncCount);
    } catch (error) {
      console.error('Failed to hydrate IndexedDB:', error);
    } finally {
      window.setTimeout(() => setIsHydrating(false), 320);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAllTransactions(),
      getAllBudgets(),
      getAllSavingsGoals(),
      getSettings(),
      getPendingSyncCount(),
    ])
      .then(([loadedTx, loadedBudgets, loadedGoals, loadedSettings, syncCount]) => {
        if (!active) return;
        setTransactions(loadedTx);
        setBudgets(loadedBudgets);
        setSavingsGoals(loadedGoals);
        setSettings(loadedSettings);
        setPendingSyncCount(syncCount);
      })
      .catch((error) => {
        console.error('Failed to hydrate IndexedDB:', error);
      })
      .finally(() => {
        if (!active) return;
        window.setTimeout(() => {
          if (active) setIsHydrating(false);
        }, 320);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.classList.toggle('light', settings.theme === 'light');
    root.classList.toggle('dark', settings.theme === 'dark');
  }, [settings.theme]);

  useEffect(() => {
    const onHashChange = () => {
      setActivePage(resolvePageFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((page: AppPage) => {
    setActivePage(page);
    const nextHash = PAGE_HASH_MAP[page];
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const addTransaction = useCallback(
    async (input: TransactionInput): Promise<Transaction> => {
      const nowIso = new Date().toISOString();
      const record: Transaction = {
        id: generateId('tx'),
        ...input,
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local',
      };
      await upsertTransaction(record);
      setTransactions((prev) =>
        [record, ...prev].sort((a, b) => {
          const d = b.date.localeCompare(a.date);
          return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
        })
      );
      await refreshPendingCount();
      return record;
    },
    [refreshPendingCount]
  );

  const updateTransaction = useCallback(
    async (id: string, input: TransactionInput): Promise<Transaction | null> => {
      const existing = transactions.find((t) => t.id === id);
      if (!existing) return null;
      const updated: Transaction = {
        ...existing,
        ...input,
        updatedAt: new Date().toISOString(),
        syncStatus: 'pending',
      };
      await upsertTransaction(updated);
      setTransactions((prev) =>
        prev
          .map((t) => (t.id === id ? updated : t))
          .sort((a, b) => {
            const d = b.date.localeCompare(a.date);
            return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
          })
      );
      await refreshPendingCount();
      return updated;
    },
    [transactions, refreshPendingCount]
  );

  const removeTransaction = useCallback(
    async (id: string): Promise<void> => {
      await deleteTransactionById(id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      await refreshPendingCount();
    },
    [refreshPendingCount]
  );

  const importTransactions = useCallback(
    async (records: Transaction[]): Promise<number> => {
      if (records.length === 0) return 0;
      await bulkUpsertTransactions(records);
      const all = await getAllTransactions();
      setTransactions(all);
      await refreshPendingCount();
      return records.length;
    },
    [refreshPendingCount]
  );

  const saveMonthlyBudget = useCallback(
    async (
      month: string,
      overallLimit: number,
      categoryLimits: Record<ExpenseCategory, number>
    ): Promise<MonthlyBudget> => {
      const existing = budgets.find((b) => b.month === month);
      const nowIso = new Date().toISOString();
      const record: MonthlyBudget = {
        id: month,
        month,
        overallLimit,
        categoryLimits: { ...DEFAULT_CATEGORY_LIMITS, ...categoryLimits },
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
        syncStatus: 'local',
      };
      await upsertBudget(record);
      setBudgets((prev) => {
        const filtered = prev.filter((b) => b.month !== month);
        return [record, ...filtered].sort((a, b) => b.month.localeCompare(a.month));
      });
      await refreshPendingCount();
      return record;
    },
    [budgets, refreshPendingCount]
  );

  const addSavingsGoal = useCallback(
    async (input: GoalInput): Promise<SavingsGoal> => {
      const nowIso = new Date().toISOString();
      const record: SavingsGoal = {
        id: generateId('goal'),
        ...input,
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: 'local',
      };
      await upsertSavingsGoal(record);
      setSavingsGoals((prev) =>
        [...prev, record].sort((a, b) => a.targetDate.localeCompare(b.targetDate))
      );
      await refreshPendingCount();
      return record;
    },
    [refreshPendingCount]
  );

  const updateSavingsGoal = useCallback(
    async (id: string, input: GoalInput): Promise<SavingsGoal | null> => {
      const existing = savingsGoals.find((g) => g.id === id);
      if (!existing) return null;
      const updated: SavingsGoal = {
        ...existing,
        ...input,
        updatedAt: new Date().toISOString(),
        syncStatus: 'pending',
      };
      await upsertSavingsGoal(updated);
      setSavingsGoals((prev) =>
        prev
          .map((g) => (g.id === id ? updated : g))
          .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
      );
      await refreshPendingCount();
      return updated;
    },
    [savingsGoals, refreshPendingCount]
  );

  const contributeToGoal = useCallback(
    async (id: string, amount: number): Promise<void> => {
      const existing = savingsGoals.find((g) => g.id === id);
      if (!existing || !Number.isFinite(amount) || amount <= 0) return;
      const updated: SavingsGoal = {
        ...existing,
        currentAmount: Math.round((existing.currentAmount + amount) * 100) / 100,
        updatedAt: new Date().toISOString(),
        syncStatus: 'pending',
      };
      await upsertSavingsGoal(updated);
      setSavingsGoals((prev) => prev.map((g) => (g.id === id ? updated : g)));
      await refreshPendingCount();
    },
    [savingsGoals, refreshPendingCount]
  );

  const removeSavingsGoal = useCallback(
    async (id: string): Promise<void> => {
      await deleteSavingsGoalById(id);
      setSavingsGoals((prev) => prev.filter((g) => g.id !== id));
      await refreshPendingCount();
    },
    [refreshPendingCount]
  );

  const updateSettings = useCallback(
    async (partial: Partial<AppSettings>): Promise<void> => {
      const next: AppSettings = {
        ...settings,
        ...partial,
        id: 'user_settings',
        updatedAt: new Date().toISOString(),
        syncStatus: 'local',
      };
      await saveSettings(next);
      setSettings(next);
      await refreshPendingCount();
    },
    [settings, refreshPendingCount]
  );

  const loadSampleData = useCallback(async (): Promise<void> => {
    const sample = buildSampleStudentDataset();
    await clearAllLocalData();
    await bulkUpsertTransactions(sample.transactions);
    for (const budget of sample.budgets) {
      await upsertBudget(budget);
    }
    for (const goal of sample.goals) {
      await upsertSavingsGoal(goal);
    }
    setTransactions(
      [...sample.transactions].sort((a, b) => b.date.localeCompare(a.date))
    );
    setBudgets(sample.budgets);
    setSavingsGoals(sample.goals);
    setSelectedMonth(getCurrentMonthKey());
    await refreshPendingCount();
  }, [refreshPendingCount]);

  const resetAllData = useCallback(async (): Promise<void> => {
    await clearAllLocalData();
    setTransactions([]);
    setBudgets([]);
    setSavingsGoals([]);
    setEditingTransaction(null);
    await refreshPendingCount();
  }, [refreshPendingCount]);

  const restoreBackup = useCallback(
    async (payload: BackupPayload): Promise<void> => {
      await restoreBackupPayload(payload);
      await hydrateFromIndexedDB();
    },
    [hydrateFromIndexedDB]
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      isHydrating,
      isOnline,
      pendingSyncCount,
      activePage,
      navigate,
      selectedMonth,
      setSelectedMonth,
      transactions,
      budgets,
      savingsGoals,
      settings,
      editingTransaction,
      setEditingTransaction,
      toasts,
      pushToast,
      dismissToast,
      addTransaction,
      updateTransaction,
      removeTransaction,
      importTransactions,
      saveMonthlyBudget,
      addSavingsGoal,
      updateSavingsGoal,
      contributeToGoal,
      removeSavingsGoal,
      updateSettings,
      loadSampleData,
      resetAllData,
      restoreBackup,
    }),
    [
      isHydrating,
      isOnline,
      pendingSyncCount,
      activePage,
      navigate,
      selectedMonth,
      transactions,
      budgets,
      savingsGoals,
      settings,
      editingTransaction,
      toasts,
      pushToast,
      dismissToast,
      addTransaction,
      updateTransaction,
      removeTransaction,
      importTransactions,
      saveMonthlyBudget,
      addSavingsGoal,
      updateSavingsGoal,
      contributeToGoal,
      removeSavingsGoal,
      updateSettings,
      loadSampleData,
      resetAllData,
      restoreBackup,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

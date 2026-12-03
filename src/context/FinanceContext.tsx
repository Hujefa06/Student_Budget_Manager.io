import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  DEFAULT_CATEGORY_LIMITS,
  DEFAULT_SETTINGS,
  PAGE_HASH_MAP,
  PROTECTED_PAGES,
} from '../constants/finance';
import {
  budgetStorageId,
  bulkUpsertTransactions,
  clearOwnerLocalData,
  deleteSavingsGoalById,
  deleteTransactionById,
  getAllBudgets,
  getAllSavingsGoals,
  getAllTransactions,
  getPendingSyncCount,
  getSettings,
  GUEST_OWNER_ID,
  promoteGuestDataToOwner,
  restoreBackupPayload,
  saveSettings,
  upsertBudget,
  upsertSavingsGoal,
  upsertTransaction,
} from '../db/database';
import { buildSampleStudentDataset } from '../db/sampleData';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  fetchUserProfile,
  syncWithSupabase,
  updateUserProfile,
} from '../services/syncEngine';
import type {
  AppPage,
  AppSettings,
  BackupPayload,
  ExpenseCategory,
  MonthlyBudget,
  SavingsGoal,
  SyncEngineStatus,
  ToastMessage,
  Transaction,
  UserProfile,
} from '../types/finance';
import { generateId, getCurrentMonthKey } from '../utils/format';
import {
  type AuthModalMode,
  FinanceContext,
  type FinanceContextValue,
  type GoalInput,
  type TransactionInput,
} from './useFinance';

function resolvePageFromHash(): AppPage {
  if (typeof window === 'undefined') return 'landing';
  const hash = window.location.hash.toLowerCase();
  if (hash === '#signup' || hash === '#register' || hash === '#reset') {
    return 'auth';
  }
  for (const [page, targetHash] of Object.entries(PAGE_HASH_MAP)) {
    if (hash === targetHash) return page as AppPage;
  }
  return 'landing';
}

function getAuthRedirectUrl(): string {
  const basePath = import.meta.env.BASE_URL || '/';
  return `${window.location.origin}${basePath}`;
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [isHydrating, setIsHydrating] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncEngineStatus>('online');
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [guestRecordsCount, setGuestRecordsCount] = useState(0);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>(() => {
    if (typeof window === 'undefined') return 'login';
    const hash = window.location.hash.toLowerCase();
    if (hash === '#signup' || hash === '#register') return 'register';
    if (hash === '#reset') return 'reset';
    return 'login';
  });
  const [intendedPage, setIntendedPage] = useState<AppPage | null>(() => {
    const initial = resolvePageFromHash();
    return PROTECTED_PAGES.includes(initial) ? initial : null;
  });

  const [activePage, setActivePage] = useState<AppPage>(resolvePageFromHash);
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<MonthlyBudget[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const activeOwnerId = user?.id ?? GUEST_OWNER_ID;
  const syncInFlightRef = useRef(false);
  const syncQueuedRef = useRef(false);
  const wasOnlineRef = useRef(isOnline);
  const intendedPageRef = useRef<AppPage | null>(intendedPage);
  useEffect(() => {
    intendedPageRef.current = intendedPage;
  }, [intendedPage]);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = generateId();
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(false);
    setActivePage('auth');
    const targetHash = mode === 'register' ? '#signup' : mode === 'reset' ? '#reset' : '#login';
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const loadOwnerDataFromDb = useCallback(async (ownerId: string) => {
    const [loadedTx, loadedBudgets, loadedGoals, loadedSettings, syncCount] =
      await Promise.all([
        getAllTransactions(ownerId),
        getAllBudgets(ownerId),
        getAllSavingsGoals(ownerId),
        getSettings(),
        getPendingSyncCount(ownerId),
      ]);

    setTransactions(loadedTx);
    setBudgets(loadedBudgets);
    setSavingsGoals(loadedGoals);
    setSettings(loadedSettings);
    setPendingSyncCount(syncCount);

    if (ownerId !== GUEST_OWNER_ID) {
      const [gTx, gBudgets, gGoals] = await Promise.all([
        getAllTransactions(GUEST_OWNER_ID),
        getAllBudgets(GUEST_OWNER_ID),
        getAllSavingsGoals(GUEST_OWNER_ID),
      ]);
      setGuestRecordsCount(gTx.length + gBudgets.length + gGoals.length);
    } else {
      setGuestRecordsCount(0);
    }
  }, []);

  const runSync = useCallback(
    async (targetUserId: string) => {
      if (!isSupabaseConfigured || !targetUserId || targetUserId === GUEST_OWNER_ID) {
        setSyncStatus(navigator.onLine ? 'online' : 'offline');
        return;
      }
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      if (syncInFlightRef.current) {
        syncQueuedRef.current = true;
        return;
      }

      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        let keepRunning = true;
        while (keepRunning) {
          syncQueuedRef.current = false;
          const result = await syncWithSupabase(targetUserId);
          await loadOwnerDataFromDb(targetUserId);

          if (result.status === 'synced') {
            setSyncStatus('synced');
            setLastSyncAt(new Date().toISOString());
            setSyncError(null);
            if (result.syncedOperations > 0) {
              pushToast({
                title: 'Cloud sync complete',
                description: `Synchronized ${result.syncedOperations} pending change(s) with Supabase.`,
                variant: 'success',
              });
            }
          } else if (result.status === 'offline') {
            setSyncStatus('offline');
          } else if (result.status === 'sync_failed') {
            setSyncStatus('sync_failed');
            setSyncError(result.errorMessage ?? 'Unable to sync pending records.');
          }
          keepRunning = syncQueuedRef.current && navigator.onLine;
        }
      } catch (err) {
        setSyncStatus('sync_failed');
        setSyncError(err instanceof Error ? err.message : 'Unexpected sync error.');
      } finally {
        syncInFlightRef.current = false;
        syncQueuedRef.current = false;
      }
    },
    [loadOwnerDataFromDb, pushToast]
  );

  // Initial session + IndexedDB hydration
  useEffect(() => {
    let active = true;

    const boot = async () => {
      try {
        let initialUser: User | null = null;
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          initialUser = data.session?.user ?? null;
        }
        if (!active) return;

        setUser(initialUser);
        const ownerId = initialUser?.id ?? GUEST_OWNER_ID;
        await loadOwnerDataFromDb(ownerId);

        if (!initialUser && PROTECTED_PAGES.includes(resolvePageFromHash())) {
          setIntendedPage(resolvePageFromHash());
          setActivePage('auth');
          window.history.replaceState(null, '', PAGE_HASH_MAP.auth);
        }

        if (initialUser && navigator.onLine) {
          const prof = await fetchUserProfile(initialUser.id);
          if (active && prof) {
            setProfile(prof);
          }
          void runSync(initialUser.id);
        } else {
          setSyncStatus(navigator.onLine ? 'online' : 'offline');
        }
      } catch (error) {
        console.error('Initialization error:', error);
      } finally {
        if (active) {
          window.setTimeout(() => {
            if (active) setIsHydrating(false);
          }, 280);
        }
      }
    };

    void boot();

    if (!supabase) {
      return () => {
        active = false;
      };
    }

    const { data: authSub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);

      if (event === 'PASSWORD_RECOVERY') {
        setAuthModalMode('update-password');
        setActivePage('auth');
        window.history.replaceState(null, '', '#reset');
      }

      if (nextUser) {
        if (event === 'SIGNED_IN') {
          const targetPage = intendedPageRef.current ?? 'dashboard';
          setIntendedPage(null);
          setActivePage(targetPage);
          window.history.replaceState(null, '', PAGE_HASH_MAP[targetPage]);
        }
        void loadOwnerDataFromDb(nextUser.id).then(async () => {
          if (navigator.onLine) {
            const prof = await fetchUserProfile(nextUser.id);
            if (active) setProfile(prof);
            await runSync(nextUser.id);
          }
        });
      } else {
        setProfile(null);
        setSyncError(null);
        setLastSyncAt(null);
        setSyncStatus(navigator.onLine ? 'online' : 'offline');
        void loadOwnerDataFromDb(GUEST_OWNER_ID);
      }
    });

    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, [loadOwnerDataFromDb, runSync]);

  // Monitor online transitions to trigger automatic sync on reconnect
  useEffect(() => {
    const prevOnline = wasOnlineRef.current;
    wasOnlineRef.current = isOnline;

    if (isOnline && !prevOnline && user && isSupabaseConfigured) {
      void runSync(user.id);
    }
  }, [isOnline, user, runSync]);

  const effectiveSyncStatus: SyncEngineStatus = !isOnline
    ? 'offline'
    : !user || !isSupabaseConfigured
    ? 'online'
    : syncStatus;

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

  const navigate = useCallback(
    (page: AppPage) => {
      if (PROTECTED_PAGES.includes(page) && !user) {
        setIntendedPage(page);
        setAuthModalMode('login');
        setActivePage('auth');
        if (window.location.hash !== PAGE_HASH_MAP.auth) {
          window.history.pushState(null, '', PAGE_HASH_MAP.auth);
        }
        pushToast({
          title: 'Sign in required',
          description: 'Please log in or sign up to access your private budget pages.',
          variant: 'info',
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (page !== 'auth') {
        setIntendedPage(null);
      }
      setActivePage(page);
      const nextHash = PAGE_HASH_MAP[page];
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [user, pushToast]
  );

  const syncIfAuthenticated = useCallback(() => {
    if (user && isSupabaseConfigured && navigator.onLine) {
      void runSync(user.id);
    } else if (!navigator.onLine) {
      setSyncStatus('offline');
    }
  }, [user, runSync]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<{ error: string | null }> => {
      if (!supabase) return { error: 'Supabase environment variables are not configured.' };
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) return { error: error.message };
      setAuthModalOpen(false);
      pushToast({
        title: 'Signed in successfully',
        description: 'Syncing your cloud budget vault...',
        variant: 'success',
      });
      return { error: null };
    },
    [pushToast]
  );

  const signUp = useCallback(
    async (
      fullName: string,
      email: string,
      password: string
    ): Promise<{ error: string | null; needsEmailConfirmation?: boolean }> => {
      if (!supabase) return { error: 'Supabase environment variables are not configured.' };
      const redirectTo = getAuthRedirectUrl();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { full_name: fullName.trim() || 'Student' },
          emailRedirectTo: redirectTo,
        },
      });
      if (error) return { error: error.message };

      const needsEmailConfirmation = !data.session;
      if (!needsEmailConfirmation) {
        setAuthModalOpen(false);
        pushToast({
          title: 'Account created',
          description: 'Welcome to Spend Wise Cloud!',
          variant: 'success',
        });
      } else {
        pushToast({
          title: 'Verification email sent',
          description: 'Check your inbox to confirm your email, then sign in.',
          variant: 'info',
        });
      }
      return { error: null, needsEmailConfirmation };
    },
    [pushToast]
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setEditingTransaction(null);
    setIntendedPage(null);
    setActivePage('auth');
    window.history.pushState(null, '', PAGE_HASH_MAP.auth);
    pushToast({
      title: 'Signed out',
      description: 'You have been signed out cleanly.',
      variant: 'info',
    });
  }, [pushToast]);

  const requestPasswordReset = useCallback(
    async (email: string): Promise<{ error: string | null }> => {
      if (!supabase) return { error: 'Supabase environment variables are not configured.' };
      const redirectTo = getAuthRedirectUrl();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo,
      });
      if (error) return { error: error.message };
      pushToast({
        title: 'Password reset email sent',
        description: 'Open the link in your email to set a new password.',
        variant: 'success',
      });
      return { error: null };
    },
    [pushToast]
  );

  const updateAccountPassword = useCallback(
    async (newPassword: string): Promise<{ error: string | null }> => {
      if (!supabase) return { error: 'Supabase environment variables are not configured.' };
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return { error: error.message };
      setAuthModalOpen(false);
      pushToast({
        title: 'Password updated',
        description: 'Your account password has been changed.',
        variant: 'success',
      });
      return { error: null };
    },
    [pushToast]
  );

  const updateProfileName = useCallback(
    async (fullName: string): Promise<{ error: string | null }> => {
      if (!user) return { error: 'Sign in first to update cloud profile.' };
      const res = await updateUserProfile(user.id, fullName, user.email ?? '');
      if (!res.error) {
        setProfile((prev) =>
          prev
            ? { ...prev, fullName: fullName.trim() || 'Student' }
            : {
                id: user.id,
                fullName: fullName.trim() || 'Student',
                email: user.email ?? '',
                createdAt: new Date().toISOString(),
              }
        );
      }
      return res;
    },
    [user]
  );

  const triggerSync = useCallback(async () => {
    if (!user) return;
    await runSync(user.id);
  }, [user, runSync]);

  const migrateGuestDataToAccount = useCallback(async () => {
    if (!user) return;
    const count = await promoteGuestDataToOwner(user.id);
    await loadOwnerDataFromDb(user.id);
    if (count > 0) {
      pushToast({
        title: `Moved ${count} local record(s) to your account`,
        description: navigator.onLine ? 'Syncing to Supabase...' : 'Queued for next online sync.',
        variant: 'success',
      });
      syncIfAuthenticated();
    }
  }, [user, loadOwnerDataFromDb, pushToast, syncIfAuthenticated]);

  const addTransaction = useCallback(
    async (input: TransactionInput): Promise<Transaction> => {
      const nowIso = new Date().toISOString();
      const record: Transaction = {
        id: generateId(),
        ownerId: activeOwnerId,
        ...input,
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: user ? 'pending' : 'local',
      };
      const saved = await upsertTransaction(record, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      setTransactions((prev) =>
        [saved, ...prev].sort((a, b) => {
          const d = b.date.localeCompare(a.date);
          return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
        })
      );
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
      return saved;
    },
    [activeOwnerId, user, syncIfAuthenticated]
  );

  const updateTransaction = useCallback(
    async (id: string, input: TransactionInput): Promise<Transaction | null> => {
      const existing = transactions.find((t) => t.id === id);
      if (!existing) return null;
      const updated: Transaction = {
        ...existing,
        ...input,
        ownerId: activeOwnerId,
        updatedAt: new Date().toISOString(),
        syncStatus: user ? 'pending' : 'local',
      };
      const saved = await upsertTransaction(updated, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      setTransactions((prev) =>
        prev
          .map((t) => (t.id === id ? saved : t))
          .sort((a, b) => {
            const d = b.date.localeCompare(a.date);
            return d !== 0 ? d : b.createdAt.localeCompare(a.createdAt);
          })
      );
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
      return saved;
    },
    [transactions, activeOwnerId, user, syncIfAuthenticated]
  );

  const removeTransaction = useCallback(
    async (id: string): Promise<void> => {
      await deleteTransactionById(id, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
    },
    [activeOwnerId, user, syncIfAuthenticated]
  );

  const importTransactions = useCallback(
    async (records: Transaction[]): Promise<number> => {
      if (records.length === 0) return 0;
      const tagged = records.map((r) => ({
        ...r,
        ownerId: activeOwnerId,
        syncStatus: (user ? 'pending' : 'local') as Transaction['syncStatus'],
      }));
      await bulkUpsertTransactions(tagged, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      const all = await getAllTransactions(activeOwnerId);
      setTransactions(all);
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
      return records.length;
    },
    [activeOwnerId, user, syncIfAuthenticated]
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
        id: budgetStorageId(activeOwnerId, month),
        ownerId: activeOwnerId,
        month,
        overallLimit,
        categoryLimits: { ...DEFAULT_CATEGORY_LIMITS, ...categoryLimits },
        createdAt: existing?.createdAt ?? nowIso,
        updatedAt: nowIso,
        syncStatus: user ? 'pending' : 'local',
      };
      const saved = await upsertBudget(record, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      setBudgets((prev) => {
        const filtered = prev.filter((b) => b.month !== month);
        return [saved, ...filtered].sort((a, b) => b.month.localeCompare(a.month));
      });
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
      return saved;
    },
    [budgets, activeOwnerId, user, syncIfAuthenticated]
  );

  const addSavingsGoal = useCallback(
    async (input: GoalInput): Promise<SavingsGoal> => {
      const nowIso = new Date().toISOString();
      const record: SavingsGoal = {
        id: generateId(),
        ownerId: activeOwnerId,
        ...input,
        createdAt: nowIso,
        updatedAt: nowIso,
        syncStatus: user ? 'pending' : 'local',
      };
      const saved = await upsertSavingsGoal(record, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      setSavingsGoals((prev) =>
        [...prev, saved].sort((a, b) => a.targetDate.localeCompare(b.targetDate))
      );
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
      return saved;
    },
    [activeOwnerId, user, syncIfAuthenticated]
  );

  const updateSavingsGoal = useCallback(
    async (id: string, input: GoalInput): Promise<SavingsGoal | null> => {
      const existing = savingsGoals.find((g) => g.id === id);
      if (!existing) return null;
      const updated: SavingsGoal = {
        ...existing,
        ...input,
        ownerId: activeOwnerId,
        updatedAt: new Date().toISOString(),
        syncStatus: user ? 'pending' : 'local',
      };
      const saved = await upsertSavingsGoal(updated, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      setSavingsGoals((prev) =>
        prev
          .map((g) => (g.id === id ? saved : g))
          .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
      );
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
      return saved;
    },
    [savingsGoals, activeOwnerId, user, syncIfAuthenticated]
  );

  const contributeToGoal = useCallback(
    async (id: string, amount: number): Promise<void> => {
      const existing = savingsGoals.find((g) => g.id === id);
      if (!existing || !Number.isFinite(amount) || amount <= 0) return;
      const updated: SavingsGoal = {
        ...existing,
        ownerId: activeOwnerId,
        currentAmount: Math.round((existing.currentAmount + amount) * 100) / 100,
        updatedAt: new Date().toISOString(),
        syncStatus: user ? 'pending' : 'local',
      };
      const saved = await upsertSavingsGoal(updated, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      setSavingsGoals((prev) => prev.map((g) => (g.id === id ? saved : g)));
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
    },
    [savingsGoals, activeOwnerId, user, syncIfAuthenticated]
  );

  const removeSavingsGoal = useCallback(
    async (id: string): Promise<void> => {
      await deleteSavingsGoalById(id, {
        ownerId: activeOwnerId,
        queueSync: Boolean(user),
      });
      setSavingsGoals((prev) => prev.filter((g) => g.id !== id));
      setPendingSyncCount(await getPendingSyncCount(activeOwnerId));
      syncIfAuthenticated();
    },
    [activeOwnerId, user, syncIfAuthenticated]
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
    },
    [settings]
  );

  const loadSampleData = useCallback(async (): Promise<void> => {
    const sample = buildSampleStudentDataset();
    await clearOwnerLocalData(activeOwnerId);
    await bulkUpsertTransactions(
      sample.transactions.map((t) => ({
        ...t,
        ownerId: activeOwnerId,
        syncStatus: (user ? 'pending' : 'local') as Transaction['syncStatus'],
      })),
      { ownerId: activeOwnerId, queueSync: Boolean(user) }
    );
    for (const budget of sample.budgets) {
      await upsertBudget(
        {
          ...budget,
          ownerId: activeOwnerId,
          syncStatus: user ? 'pending' : 'local',
        },
        { ownerId: activeOwnerId, queueSync: Boolean(user) }
      );
    }
    for (const goal of sample.goals) {
      await upsertSavingsGoal(
        {
          ...goal,
          ownerId: activeOwnerId,
          syncStatus: user ? 'pending' : 'local',
        },
        { ownerId: activeOwnerId, queueSync: Boolean(user) }
      );
    }
    await loadOwnerDataFromDb(activeOwnerId);
    setSelectedMonth(getCurrentMonthKey());
    syncIfAuthenticated();
  }, [activeOwnerId, user, loadOwnerDataFromDb, syncIfAuthenticated]);

  const resetAllData = useCallback(async (): Promise<void> => {
    await clearOwnerLocalData(activeOwnerId);
    setTransactions([]);
    setBudgets([]);
    setSavingsGoals([]);
    setEditingTransaction(null);
    setPendingSyncCount(0);
  }, [activeOwnerId]);

  const restoreBackup = useCallback(
    async (payload: BackupPayload): Promise<void> => {
      await restoreBackupPayload(payload, activeOwnerId);
      await loadOwnerDataFromDb(activeOwnerId);
      syncIfAuthenticated();
    },
    [activeOwnerId, loadOwnerDataFromDb, syncIfAuthenticated]
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      isHydrating,
      isOnline,
      isSupabaseConfigured,
      user,
      profile,
      syncStatus: effectiveSyncStatus,
      lastSyncAt,
      syncError,
      pendingSyncCount,
      guestRecordsCount,
      authModalOpen,
      authModalMode,
      intendedPage,
      openAuthModal,
      closeAuthModal,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updateAccountPassword,
      updateProfileName,
      triggerSync,
      migrateGuestDataToAccount,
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
      user,
      profile,
      effectiveSyncStatus,
      lastSyncAt,
      syncError,
      pendingSyncCount,
      guestRecordsCount,
      authModalOpen,
      authModalMode,
      intendedPage,
      openAuthModal,
      closeAuthModal,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updateAccountPassword,
      updateProfileName,
      triggerSync,
      migrateGuestDataToAccount,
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

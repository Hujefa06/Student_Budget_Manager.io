import { createContext, useContext } from 'react';
import type { User } from '@supabase/supabase-js';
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
  TransactionType,
  UserProfile,
} from '../types/finance';

export type AuthModalMode = 'login' | 'register' | 'reset' | 'update-password';

export interface TransactionInput {
  type: TransactionType;
  description: string;
  amount: number;
  category: string;
  date: string;
  notes: string;
}

export interface GoalInput {
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: string;
  color: string;
}

export interface FinanceContextValue {
  isHydrating: boolean;
  isOnline: boolean;
  isSupabaseConfigured: boolean;
  user: User | null;
  profile: UserProfile | null;
  syncStatus: SyncEngineStatus;
  lastSyncAt: string | null;
  syncError: string | null;
  pendingSyncCount: number;
  guestRecordsCount: number;
  authModalOpen: boolean;
  authModalMode: AuthModalMode;
  intendedPage: AppPage | null;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (fullName: string, email: string, password: string) => Promise<{ error: string | null; needsEmailConfirmation?: boolean }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updateAccountPassword: (newPassword: string) => Promise<{ error: string | null }>;
  updateProfileName: (fullName: string) => Promise<{ error: string | null }>;
  triggerSync: () => Promise<void>;
  migrateGuestDataToAccount: () => Promise<void>;
  activePage: AppPage;
  navigate: (page: AppPage) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  transactions: Transaction[];
  budgets: MonthlyBudget[];
  savingsGoals: SavingsGoal[];
  settings: AppSettings;
  editingTransaction: Transaction | null;
  setEditingTransaction: (tx: Transaction | null) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  addTransaction: (input: TransactionInput) => Promise<Transaction>;
  updateTransaction: (id: string, input: TransactionInput) => Promise<Transaction | null>;
  removeTransaction: (id: string) => Promise<void>;
  importTransactions: (records: Transaction[]) => Promise<number>;
  saveMonthlyBudget: (
    month: string,
    overallLimit: number,
    categoryLimits: Record<ExpenseCategory, number>
  ) => Promise<MonthlyBudget>;
  addSavingsGoal: (input: GoalInput) => Promise<SavingsGoal>;
  updateSavingsGoal: (id: string, input: GoalInput) => Promise<SavingsGoal | null>;
  contributeToGoal: (id: string, amount: number) => Promise<void>;
  removeSavingsGoal: (id: string) => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  loadSampleData: () => Promise<void>;
  resetAllData: () => Promise<void>;
  restoreBackup: (payload: BackupPayload) => Promise<void>;
}

export const FinanceContext = createContext<FinanceContextValue | null>(null);

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider.');
  }
  return ctx;
}

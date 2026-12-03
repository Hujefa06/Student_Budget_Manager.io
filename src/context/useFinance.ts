import { createContext, useContext } from 'react';
import type {
  AppPage,
  AppSettings,
  BackupPayload,
  ExpenseCategory,
  MonthlyBudget,
  SavingsGoal,
  ToastMessage,
  Transaction,
  TransactionType,
} from '../types/finance';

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
  pendingSyncCount: number;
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

export type ExpenseCategory =
  | 'Food'
  | 'Education'
  | 'Transportation'
  | 'Shopping'
  | 'Entertainment'
  | 'Healthcare'
  | 'Bills'
  | 'Other';

export type IncomeCategory =
  | 'Allowance'
  | 'Scholarship'
  | 'Part-Time Job'
  | 'Freelance'
  | 'Gift'
  | 'Refund'
  | 'Other';

export type TransactionType = 'expense' | 'income';

export type SyncStatus = 'local' | 'pending' | 'synced';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'AUD';

export type ThemeMode = 'dark' | 'light';

export type AppPage =
  | 'landing'
  | 'dashboard'
  | 'add-expense'
  | 'history'
  | 'budget'
  | 'goals'
  | 'analytics'
  | 'settings';

export interface SyncMetadata {
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
  deletedAt?: string | null;
}

export interface Transaction extends SyncMetadata {
  id: string;
  type: TransactionType;
  description: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  notes: string;
}

export interface MonthlyBudget extends SyncMetadata {
  id: string; // YYYY-MM
  month: string; // YYYY-MM
  overallLimit: number;
  categoryLimits: Record<ExpenseCategory, number>;
}

export interface SavingsGoal extends SyncMetadata {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  category: string;
  color: string;
}

export interface AppSettings {
  id: 'user_settings';
  studentName: string;
  institution: string;
  currency: CurrencyCode;
  theme: ThemeMode;
  warningThreshold: number; // e.g., 80 (%)
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'transaction' | 'budget' | 'savings_goal' | 'settings';
  entityId: string;
  operation: 'upsert' | 'delete';
  timestamp: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  transactions: Transaction[];
  budgets: MonthlyBudget[];
  savingsGoals: SavingsGoal[];
  settings: AppSettings;
}

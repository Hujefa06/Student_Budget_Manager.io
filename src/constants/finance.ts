import type {
  AppPage,
  AppSettings,
  CurrencyCode,
  ExpenseCategory,
  IncomeCategory,
} from '../types/finance';

export const EXPENSE_CATEGORIES: readonly ExpenseCategory[] = [
  'Food',
  'Education',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Healthcare',
  'Bills',
  'Other',
] as const;

export const INCOME_CATEGORIES: readonly IncomeCategory[] = [
  'Allowance',
  'Scholarship',
  'Part-Time Job',
  'Freelance',
  'Gift',
  'Refund',
  'Other',
] as const;

export const CATEGORY_COLORS: Record<ExpenseCategory, string> = {
  Food: '#22D3EE',
  Education: '#8B5CF6',
  Transportation: '#3B82F6',
  Shopping: '#EC4899',
  Entertainment: '#F59E0B',
  Healthcare: '#10B981',
  Bills: '#F97316',
  Other: '#94A3B8',
};

export const GOAL_COLORS: readonly { label: string; value: string }[] = [
  { label: 'Cyan Glow', value: '#06B6D4' },
  { label: 'Royal Purple', value: '#8B5CF6' },
  { label: 'Electric Blue', value: '#3B82F6' },
  { label: 'Emerald Mint', value: '#10B981' },
  { label: 'Amber Gold', value: '#F59E0B' },
  { label: 'Rose Neon', value: '#EC4899' },
];

export const CURRENCIES: Record<
  CurrencyCode,
  { code: CurrencyCode; symbol: string; name: string; locale: string }
> = {
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN' },
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US' },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE' },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB' },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP' },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', locale: 'en-CA' },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU' },
};

export const DEFAULT_CATEGORY_LIMITS: Record<ExpenseCategory, number> = {
  Food: 0,
  Education: 0,
  Transportation: 0,
  Shopping: 0,
  Entertainment: 0,
  Healthcare: 0,
  Bills: 0,
  Other: 0,
};

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'user_settings',
  studentName: 'Student',
  institution: 'University Campus',
  currency: 'INR',
  theme: 'dark',
  warningThreshold: 80,
  updatedAt: new Date().toISOString(),
  syncStatus: 'local',
};

export const NAV_ITEMS: readonly {
  id: AppPage;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'landing', label: 'Home', shortLabel: 'Home' },
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard' },
  { id: 'add-expense', label: 'Add Transaction', shortLabel: 'Add' },
  { id: 'history', label: 'Transaction History', shortLabel: 'History' },
  { id: 'budget', label: 'Budget Planner', shortLabel: 'Budget' },
  { id: 'goals', label: 'Savings Goals', shortLabel: 'Goals' },
  { id: 'analytics', label: 'Analytics & Reports', shortLabel: 'Analytics' },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings' },
];

export const PROTECTED_PAGES: readonly AppPage[] = [
  'dashboard',
  'add-expense',
  'history',
  'budget',
  'goals',
  'analytics',
  'settings',
] as const;

export const PAGE_HASH_MAP: Record<AppPage, string> = {
  landing: '#home',
  auth: '#login',
  dashboard: '#dashboard',
  'add-expense': '#add-expense',
  history: '#history',
  budget: '#budget',
  goals: '#goals',
  analytics: '#analytics',
  settings: '#settings',
};

import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/finance';
import type { TransactionType } from '../types/finance';

export interface TransactionValidationInput {
  type: TransactionType;
  description: string;
  amount: string | number;
  category: string;
  date: string;
  notes?: string;
}

export interface ValidationResult<T> {
  valid: boolean;
  errors: Record<string, string>;
  data?: T;
}

export function validateTransactionInput(
  input: TransactionValidationInput
): ValidationResult<{
  type: TransactionType;
  description: string;
  amount: number;
  category: string;
  date: string;
  notes: string;
}> {
  const errors: Record<string, string> = {};
  const description = input.description.trim();
  const amountNum = typeof input.amount === 'number' ? input.amount : Number(input.amount);
  const date = input.date.trim();
  const category = input.category.trim();
  const notes = (input.notes ?? '').trim();

  if (!description) {
    errors.description = 'Description is required.';
  } else if (description.length < 2) {
    errors.description = 'Description must be at least 2 characters.';
  } else if (description.length > 100) {
    errors.description = 'Description cannot exceed 100 characters.';
  }

  if (!Number.isFinite(amountNum) || Number.isNaN(amountNum)) {
    errors.amount = 'Enter a valid numeric amount.';
  } else if (amountNum <= 0) {
    errors.amount = 'Amount must be greater than 0.';
  } else if (amountNum > 100000000) {
    errors.amount = 'Amount exceeds the maximum allowed limit.';
  }

  const allowedCategories: readonly string[] =
    input.type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  if (!category || !allowedCategories.includes(category)) {
    errors.category = 'Please select a valid category.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.date = 'Select a valid date (YYYY-MM-DD).';
  } else {
    const parsed = new Date(`${date}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      errors.date = 'The selected date is invalid.';
    }
  }

  if (notes.length > 250) {
    errors.notes = 'Notes cannot exceed 250 characters.';
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      type: input.type,
      description,
      amount: Math.round(amountNum * 100) / 100,
      category,
      date,
      notes,
    },
  };
}

export function validateBudgetAmount(value: string | number): {
  valid: boolean;
  amount: number;
  error?: string;
} {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || Number.isNaN(num)) {
    return { valid: false, amount: 0, error: 'Enter a valid number.' };
  }
  if (num < 0) {
    return { valid: false, amount: 0, error: 'Budget cannot be negative.' };
  }
  if (num > 100000000) {
    return { valid: false, amount: 0, error: 'Budget limit is too large.' };
  }
  return { valid: true, amount: Math.round(num * 100) / 100 };
}

export interface GoalValidationInput {
  title: string;
  targetAmount: string | number;
  currentAmount: string | number;
  targetDate: string;
  category: string;
  color: string;
}

export function validateGoalInput(input: GoalValidationInput): ValidationResult<{
  title: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: string;
  color: string;
}> {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const targetAmount =
    typeof input.targetAmount === 'number' ? input.targetAmount : Number(input.targetAmount);
  const currentAmount =
    typeof input.currentAmount === 'number' ? input.currentAmount : Number(input.currentAmount);
  const targetDate = input.targetDate.trim();
  const category = input.category.trim() || 'General';

  if (!title) {
    errors.title = 'Goal name is required.';
  } else if (title.length < 2) {
    errors.title = 'Goal name must be at least 2 characters.';
  } else if (title.length > 60) {
    errors.title = 'Goal name cannot exceed 60 characters.';
  }

  if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
    errors.targetAmount = 'Target amount must be greater than 0.';
  } else if (targetAmount > 100000000) {
    errors.targetAmount = 'Target amount is too large.';
  }

  if (!Number.isFinite(currentAmount) || currentAmount < 0) {
    errors.currentAmount = 'Current saved amount cannot be negative.';
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    errors.targetDate = 'Select a valid target date.';
  } else {
    const parsed = new Date(`${targetDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      errors.targetDate = 'Target date is invalid.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    data: {
      title,
      targetAmount: Math.round(targetAmount * 100) / 100,
      currentAmount: Math.round(currentAmount * 100) / 100,
      targetDate,
      category,
      color: input.color || '#06B6D4',
    },
  };
}

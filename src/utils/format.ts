import { CURRENCIES } from '../constants/finance';
import type { CurrencyCode } from '../types/finance';

export function formatCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.INR;
  const safeValue = Number.isFinite(amount) ? amount : 0;

  try {
    return new Intl.NumberFormat(meta.locale, {
      style: 'currency',
      currency: meta.code,
      maximumFractionDigits: meta.code === 'JPY' ? 0 : 2,
      minimumFractionDigits: meta.code === 'JPY' ? 0 : 2,
    }).format(safeValue);
  } catch {
    return `${meta.symbol}${safeValue.toFixed(2)}`;
  }
}

export function formatCompactCurrency(amount: number, currency: CurrencyCode = 'INR'): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.INR;
  const safeValue = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safeValue);
  const sign = safeValue < 0 ? '-' : '';

  if (abs >= 1000000) {
    return `${sign}${meta.symbol}${(abs / 1000000).toFixed(1)}M`;
  }
  if (abs >= 1000) {
    return `${sign}${meta.symbol}${(abs / 1000).toFixed(1)}k`;
  }
  return `${sign}${meta.symbol}${abs.toFixed(0)}`;
}

export function getCurrentMonthKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return monthKey;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

export function formatDateDisplay(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function generateId(prefix = 'sw'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

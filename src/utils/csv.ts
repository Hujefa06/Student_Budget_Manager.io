import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/finance';
import type { Transaction, TransactionType } from '../types/finance';
import { generateId } from './format';

const CSV_HEADERS = ['id', 'date', 'type', 'description', 'category', 'amount', 'notes'] as const;

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCSV(transactions: Transaction[]): string {
  const rows = [
    CSV_HEADERS.join(','),
    ...transactions.map((tx) =>
      [
        escapeCsvCell(tx.id),
        escapeCsvCell(tx.date),
        escapeCsvCell(tx.type),
        escapeCsvCell(tx.description),
        escapeCsvCell(tx.category),
        escapeCsvCell(tx.amount.toFixed(2)),
        escapeCsvCell(tx.notes),
      ].join(',')
    ),
  ];
  return rows.join('\r\n');
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(current);
        current = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(current);
        rows.push(row);
        row = [];
        current = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(current);
        rows.push(row);
        row = [];
        current = '';
      } else {
        current += ch;
      }
    }
  }

  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

export interface CsvImportResult {
  validTransactions: Transaction[];
  errors: string[];
  totalRows: number;
}

export function parseAndValidateCSV(csvText: string): CsvImportResult {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { validTransactions: [], errors: ['CSV file is empty.'], totalRows: 0 };
  }

  const rows = parseCsvRows(cleaned);
  if (rows.length < 2) {
    return {
      validTransactions: [],
      errors: ['CSV must include a header row and at least one transaction row.'],
      totalRows: 0,
    };
  }

  const headerMap = new Map<string, number>();
  rows[0].forEach((col, index) => {
    headerMap.set(col.trim().toLowerCase(), index);
  });

  const requiredCols = ['date', 'type', 'description', 'amount'];
  const missingCols = requiredCols.filter((c) => !headerMap.has(c));
  if (missingCols.length > 0) {
    return {
      validTransactions: [],
      errors: [`Missing required CSV column(s): ${missingCols.join(', ')}`],
      totalRows: rows.length - 1,
    };
  }

  const validTransactions: Transaction[] = [];
  const errors: string[] = [];
  const nowIso = new Date().toISOString();

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 1;
    const get = (key: string) => {
      const idx = headerMap.get(key);
      return idx !== undefined ? (row[idx] ?? '').trim() : '';
    };

    const rawDate = get('date');
    const rawType = get('type').toLowerCase();
    const description = get('description');
    const rawAmount = get('amount').replace(/[,₹$€£¥]/g, '');
    const rawCategory = get('category');
    const notes = get('notes');
    const rawId = get('id');

    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || Number.isNaN(new Date(`${rawDate}T00:00:00`).getTime())) {
      errors.push(`Row ${rowNum}: Invalid date "${rawDate}". Expected YYYY-MM-DD.`);
      continue;
    }

    if (rawType !== 'expense' && rawType !== 'income') {
      errors.push(`Row ${rowNum}: Type must be "expense" or "income" (got "${rawType}").`);
      continue;
    }
    const type: TransactionType = rawType;

    if (!description || description.length < 2) {
      errors.push(`Row ${rowNum}: Description is required (min 2 chars).`);
      continue;
    }

    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      errors.push(`Row ${rowNum}: Amount must be a positive number (got "${rawAmount}").`);
      continue;
    }

    const allowedCats: readonly string[] =
      type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    const matchedCat =
      allowedCats.find((c) => c.toLowerCase() === rawCategory.toLowerCase()) ?? 'Other';

    validTransactions.push({
      id: rawId || generateId('csv'),
      type,
      description: description.slice(0, 100),
      amount: Math.round(amount * 100) / 100,
      category: matchedCat,
      date: rawDate,
      notes: notes.slice(0, 250),
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    });
  }

  return {
    validTransactions,
    errors,
    totalRows: rows.length - 1,
  };
}

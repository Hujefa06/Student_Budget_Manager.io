import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  FileSpreadsheet,
  Filter,
  PlusCircle,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../constants/finance';
import { useFinance } from '../context/useFinance';
import type { Transaction, TransactionType } from '../types/finance';
import { exportTransactionsToCSV, parseAndValidateCSV } from '../utils/csv';
import { formatCurrency, formatDateDisplay } from '../utils/format';

export const TransactionHistoryPage: React.FC = () => {
  const {
    transactions,
    settings,
    navigate,
    setEditingTransaction,
    removeTransaction,
    importTransactions,
    pushToast,
  } = useFinance();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc'>(
    'date-desc'
  );
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [csvImportPreview, setCsvImportPreview] = useState<{
    validTransactions: Transaction[];
    errors: string[];
    totalRows: number;
    fileName: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allCategoryOptions = useMemo(() => {
    const set = new Set<string>([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]);
    return Array.from(set);
  }, []);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (startDate && tx.date < startDate) return false;
      if (endDate && tx.date > endDate) return false;
      if (q) {
        const hay = `${tx.description} ${tx.category} ${tx.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date-desc') return b.date.localeCompare(a.date);
      if (sortBy === 'date-asc') return a.date.localeCompare(b.date);
      if (sortBy === 'amount-desc') return b.amount - a.amount;
      return a.amount - b.amount;
    });
  }, [transactions, searchQuery, typeFilter, categoryFilter, startDate, endDate, sortBy]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filteredTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, net: income - expense };
  }, [filteredTransactions]);

  const handleClearFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStartDate('');
    setEndDate('');
    setSortBy('date-desc');
  };

  const handleExportCsv = () => {
    if (filteredTransactions.length === 0) {
      pushToast({
        title: 'Nothing to export',
        description: 'No matching transactions found.',
        variant: 'warning',
      });
      return;
    }
    const csv = exportTransactionsToCSV(filteredTransactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spendwise-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: 'CSV exported',
      description: `Downloaded ${filteredTransactions.length} transaction(s).`,
      variant: 'success',
    });
  };

  const handleCsvFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const parsed = parseAndValidateCSV(text);
    setCsvImportPreview({
      ...parsed,
      fileName: file.name,
    });
  };

  const handleConfirmCsvImport = async () => {
    if (!csvImportPreview || csvImportPreview.validTransactions.length === 0) return;
    const count = await importTransactions(csvImportPreview.validTransactions);
    pushToast({
      title: 'CSV imported successfully',
      description: `Saved ${count} validated transaction(s) to IndexedDB.`,
      variant: 'success',
    });
    setCsvImportPreview(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await removeTransaction(deleteTarget.id);
    pushToast({
      title: 'Transaction deleted',
      description: `${deleteTarget.description} removed.`,
      variant: 'info',
    });
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight sm:text-3xl">
            Transaction History
          </h1>
          <p className="text-muted-theme mt-1 text-sm">
            Search, filter, edit, or import/export your local financial ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="glass-panel text-primary-theme inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition hover:border-cyan-400/45"
          >
            <Upload className="h-3.5 w-3.5 text-cyan-400" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="glass-panel text-primary-theme inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition hover:border-cyan-400/45"
          >
            <Download className="h-3.5 w-3.5 text-purple-400" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTransaction(null);
              navigate('add-expense');
            }}
            className="btn-primary-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Add New
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="glass-panel space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <span className="text-secondary-theme inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
            <Filter className="h-3.5 w-3.5 text-cyan-400" />
            Search & Filters
          </span>
          {(searchQuery || typeFilter !== 'all' || categoryFilter !== 'all' || startDate || endDate) && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-cyan-400 text-xs font-semibold hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search description, category, notes..."
              aria-label="Search transactions"
              className="sw-input !pl-9 text-sm"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
            aria-label="Filter by type"
            className="sw-input text-sm"
          >
            <option value="all">All Types</option>
            <option value="expense">Expenses Only</option>
            <option value="income">Income Only</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="sw-input text-sm"
          >
            <option value="all">All Categories</option>
            {allCategoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            title="From date"
            className="sw-input text-sm"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            title="To date"
            className="sw-input text-sm"
          />
        </div>

        {/* Summary & Sort Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-500/15 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-muted-theme">
              Showing <strong className="text-primary-theme">{filteredTransactions.length}</strong>{' '}
              record(s)
            </span>
            <span className="text-emerald-400 font-semibold tabular-nums">
              Income: {formatCurrency(totals.income, settings.currency)}
            </span>
            <span className="text-rose-400 font-semibold tabular-nums">
              Expenses: {formatCurrency(totals.expense, settings.currency)}
            </span>
            <span className="text-cyan-400 font-semibold tabular-nums">
              Net: {formatCurrency(totals.net, settings.currency)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="sort-select" className="text-muted-theme">
              Sort:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="sw-input !w-auto !py-1.5 text-xs"
            >
              <option value="date-desc">Newest First</option>
              <option value="date-asc">Oldest First</option>
              <option value="amount-desc">Highest Amount</option>
              <option value="amount-asc">Lowest Amount</option>
            </select>
          </div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="glass-panel overflow-hidden rounded-2xl">
        {filteredTransactions.length === 0 ? (
          <div className="text-muted-theme p-10 text-center text-sm">
            No transactions match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-slate-500/20 bg-slate-500/5 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Transaction</th>
                  <th className="px-4 py-3.5 font-semibold">Category</th>
                  <th className="px-4 py-3.5 font-semibold">Date</th>
                  <th className="px-4 py-3.5 font-semibold">Notes</th>
                  <th className="px-4 py-3.5 text-right font-semibold">Amount</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/15">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="transition hover:bg-slate-500/5">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <CategoryIcon category={tx.category} type={tx.type} size="sm" />
                        <div>
                          <p className="text-primary-theme font-semibold">{tx.description}</p>
                          <p className="text-muted-theme text-[11px] capitalize">{tx.type}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="text-secondary-theme rounded-full border border-slate-500/25 px-2.5 py-1 text-xs font-medium">
                        {tx.category}
                      </span>
                    </td>
                    <td className="text-secondary-theme px-4 py-3.5 text-xs tabular-nums">
                      {formatDateDisplay(tx.date)}
                    </td>
                    <td className="text-muted-theme max-w-[200px] truncate px-4 py-3.5 text-xs">
                      {tx.notes || '—'}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-bold tabular-nums ${
                        tx.type === 'income' ? 'text-emerald-400' : 'text-primary-theme'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, settings.currency)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTransaction(tx);
                            navigate('add-expense');
                          }}
                          aria-label={`Edit ${tx.description}`}
                          className="text-muted-theme hover:text-cyan-400 rounded-lg p-1.5 transition hover:bg-slate-500/15"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tx)}
                          aria-label={`Delete ${tx.description}`}
                          className="text-muted-theme hover:text-rose-400 rounded-lg p-1.5 transition hover:bg-slate-500/15"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CSV Import Preview Modal */}
      {csvImportPreview && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
        >
          <div className="glass-panel-strong w-full max-w-lg rounded-2xl border border-cyan-400/30 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                  <FileSpreadsheet className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-primary-theme text-base font-bold">CSV Import Validation</h3>
                  <p className="text-muted-theme text-xs">{csvImportPreview.fileName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCsvImportPreview(null)}
                className="text-muted-theme hover:text-primary-theme rounded-lg p-1"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="text-xs text-emerald-300">Valid Rows</p>
                <p className="text-primary-theme mt-1 text-xl font-extrabold">
                  {csvImportPreview.validTransactions.length}
                </p>
              </div>
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                <p className="text-xs text-rose-300">Skipped / Errors</p>
                <p className="text-primary-theme mt-1 text-xl font-extrabold">
                  {csvImportPreview.errors.length}
                </p>
              </div>
            </div>

            {csvImportPreview.errors.length > 0 && (
              <div className="mt-4 max-h-36 overflow-y-auto rounded-xl border border-rose-500/25 bg-rose-500/5 p-3 text-xs text-rose-300">
                {csvImportPreview.errors.slice(0, 10).map((err, i) => (
                  <p key={i}>• {err}</p>
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCsvImportPreview(null)}
                className="text-secondary-theme rounded-xl border border-slate-500/30 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={csvImportPreview.validTransactions.length === 0}
                onClick={handleConfirmCsvImport}
                className="btn-primary-gradient rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-45"
              >
                Import {csvImportPreview.validTransactions.length} Valid Row(s)
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete Transaction"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.description}" (${formatCurrency(
                deleteTarget.amount,
                settings.currency
              )}) permanently from IndexedDB?`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

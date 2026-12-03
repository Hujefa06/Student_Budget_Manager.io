import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  PlusCircle,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import {
  CURRENCIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from '../constants/finance';
import { useFinance } from '../context/useFinance';
import type { Transaction, TransactionType } from '../types/finance';
import { formatCurrency, formatDateDisplay, getTodayDateString } from '../utils/format';
import { validateTransactionInput } from '../utils/validation';

const TransactionForm: React.FC<{ editingTransaction: Transaction | null }> = ({
  editingTransaction,
}) => {
  const {
    setEditingTransaction,
    addTransaction,
    updateTransaction,
    settings,
    navigate,
    pushToast,
  } = useFinance();

  const [type, setType] = useState<TransactionType>(editingTransaction?.type ?? 'expense');
  const [description, setDescription] = useState(editingTransaction?.description ?? '');
  const [amount, setAmount] = useState(
    editingTransaction ? String(editingTransaction.amount) : ''
  );
  const [category, setCategory] = useState<string>(
    editingTransaction?.category ?? EXPENSE_CATEGORIES[0]
  );
  const [date, setDate] = useState(editingTransaction?.date ?? getTodayDateString());
  const [notes, setNotes] = useState(editingTransaction?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const list: readonly string[] =
      nextType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    if (!list.includes(category)) {
      setCategory(list[0]);
    }
    setErrors((prev) => ({ ...prev, category: '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateTransactionInput({
      type,
      description,
      amount,
      category,
      date,
      notes,
    });

    if (!result.valid || !result.data) {
      setErrors(result.errors);
      pushToast({
        title: 'Please check form fields',
        description: Object.values(result.errors)[0],
        variant: 'error',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, result.data);
        pushToast({
          title: 'Transaction updated',
          description: `${result.data.description} (${formatCurrency(
            result.data.amount,
            settings.currency
          )})`,
          variant: 'success',
        });
        setEditingTransaction(null);
        navigate('history');
      } else {
        await addTransaction(result.data);
        pushToast({
          title: `${result.data.type === 'expense' ? 'Expense' : 'Income'} added`,
          description: `${result.data.description} • ${formatCurrency(
            result.data.amount,
            settings.currency
          )} saved locally.`,
          variant: 'success',
        });
        setDescription('');
        setAmount('');
        setNotes('');
        setErrors({});
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const categories = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  const currencyMeta = CURRENCIES[settings.currency];
  const quickAmounts =
    settings.currency === 'JPY'
      ? [500, 1000, 2500, 5000]
      : settings.currency === 'INR'
      ? [50, 150, 500, 1500]
      : [10, 25, 50, 100];

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="glass-panel space-y-6 rounded-2xl p-6 lg:col-span-7"
    >
      <div>
        <span className="text-secondary-theme mb-2 block text-xs font-semibold uppercase tracking-wider">
          Transaction Type
        </span>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleTypeSwitch('expense')}
            className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold transition ${
              type === 'expense'
                ? 'border-purple-400/50 bg-gradient-to-r from-purple-600/30 to-blue-600/30 text-white shadow-lg'
                : 'border-slate-500/25 text-muted-theme hover:text-primary-theme'
            }`}
          >
            <TrendingDown className="h-4 w-4 text-rose-400" />
            Expense
          </button>
          <button
            type="button"
            onClick={() => handleTypeSwitch('income')}
            className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-bold transition ${
              type === 'income'
                ? 'border-emerald-400/50 bg-gradient-to-r from-emerald-600/30 to-cyan-600/30 text-white shadow-lg'
                : 'border-slate-500/25 text-muted-theme hover:text-primary-theme'
            }`}
          >
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            Income
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="tx-description"
            className="text-secondary-theme mb-1.5 block text-xs font-semibold"
          >
            Description *
          </label>
          <input
            id="tx-description"
            type="text"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) setErrors((p) => ({ ...p, description: '' }));
            }}
            placeholder={
              type === 'expense'
                ? 'e.g., Campus canteen lunch'
                : 'e.g., Monthly allowance'
            }
            className="sw-input"
          />
          {errors.description && (
            <p className="mt-1 text-xs font-medium text-rose-400">{errors.description}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="tx-amount"
            className="text-secondary-theme mb-1.5 block text-xs font-semibold"
          >
            Amount ({currencyMeta.symbol} {currencyMeta.code}) *
          </label>
          <input
            id="tx-amount"
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
            }}
            placeholder="0.00"
            className="sw-input tabular-nums"
          />
          {errors.amount && (
            <p className="mt-1 text-xs font-medium text-rose-400">{errors.amount}</p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {quickAmounts.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setAmount(String(preset));
                  if (errors.amount) setErrors((p) => ({ ...p, amount: '' }));
                }}
                className="text-secondary-theme rounded-lg border border-slate-500/25 px-2.5 py-1 text-[11px] font-semibold transition hover:border-cyan-400/50 hover:text-cyan-300"
              >
                +{currencyMeta.symbol}
                {preset}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <span className="text-secondary-theme mb-2 block text-xs font-semibold">
          Category *
        </span>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {categories.map((cat) => {
            const selected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  if (errors.category) setErrors((p) => ({ ...p, category: '' }));
                }}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-semibold transition ${
                  selected
                    ? 'border-cyan-400/60 bg-cyan-500/15 text-primary-theme shadow-md'
                    : 'border-slate-500/20 text-secondary-theme hover:border-slate-400/40'
                }`}
              >
                <CategoryIcon category={cat} type={type} size="sm" />
                <span className="truncate">{cat}</span>
              </button>
            );
          })}
        </div>
        {errors.category && (
          <p className="mt-1 text-xs font-medium text-rose-400">{errors.category}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="tx-date"
            className="text-secondary-theme mb-1.5 block text-xs font-semibold"
          >
            Transaction Date *
          </label>
          <input
            id="tx-date"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              if (errors.date) setErrors((p) => ({ ...p, date: '' }));
            }}
            className="sw-input"
          />
          {errors.date && (
            <p className="mt-1 text-xs font-medium text-rose-400">{errors.date}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="tx-notes"
            className="text-secondary-theme mb-1.5 block text-xs font-semibold"
          >
            Optional Notes
          </label>
          <input
            id="tx-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Split with roommate"
            className="sw-input"
          />
          {errors.notes && (
            <p className="mt-1 text-xs font-medium text-rose-400">{errors.notes}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="text-secondary-theme rounded-xl border border-slate-500/25 px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-500/15"
        >
          Back to Dashboard
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary-gradient inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold disabled:opacity-60"
        >
          {editingTransaction ? (
            <>
              <CheckCircle2 className="h-4 w-4" />
              <span>Save Changes</span>
            </>
          ) : (
            <>
              <PlusCircle className="h-4 w-4" />
              <span>Save {type === 'expense' ? 'Expense' : 'Income'}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};

export const AddExpensePage: React.FC = () => {
  const {
    editingTransaction,
    setEditingTransaction,
    transactions,
    settings,
    navigate,
  } = useFinance();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight sm:text-3xl">
            {editingTransaction ? 'Edit Transaction' : 'Add Expense or Income'}
          </h1>
          <p className="text-muted-theme mt-1 text-sm">
            {editingTransaction
              ? 'Update transaction details — dashboard & charts recalculate immediately.'
              : 'Record daily student expenses, allowances, scholarships, or freelance income.'}
          </p>
        </div>
        {editingTransaction && (
          <button
            type="button"
            onClick={() => {
              setEditingTransaction(null);
              navigate('history');
            }}
            className="glass-panel text-secondary-theme inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            Cancel Edit
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <TransactionForm
          key={editingTransaction?.id ?? 'new'}
          editingTransaction={editingTransaction}
        />

        <div className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-primary-theme text-base font-bold">Latest Saved Entries</h2>
              <p className="text-muted-theme text-xs">Click edit to modify any transaction</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('history')}
              className="text-cyan-400 text-xs font-semibold hover:underline"
            >
              Full History
            </button>
          </div>

          {transactions.length === 0 ? (
            <div className="text-muted-theme rounded-xl border border-dashed border-slate-500/30 p-8 text-center text-sm">
              Your saved transactions will appear here immediately, even offline.
            </div>
          ) : (
            <div className="space-y-2.5">
              {transactions.slice(0, 6).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-500/15 bg-slate-500/5 p-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CategoryIcon category={tx.category} type={tx.type} size="sm" />
                    <div className="min-w-0">
                      <p className="text-primary-theme truncate text-sm font-semibold">
                        {tx.description}
                      </p>
                      <p className="text-muted-theme text-xs">
                        {tx.category} • {formatDateDisplay(tx.date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        tx.type === 'income' ? 'text-emerald-400' : 'text-primary-theme'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, settings.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingTransaction(tx)}
                      aria-label={`Edit ${tx.description}`}
                      className="text-muted-theme hover:text-cyan-400 rounded-lg p-1.5 transition"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

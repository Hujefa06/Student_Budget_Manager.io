import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Save,
  Sparkles,
} from 'lucide-react';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { DEFAULT_CATEGORY_LIMITS, EXPENSE_CATEGORIES } from '../constants/finance';
import { useFinance } from '../context/useFinance';
import type { ExpenseCategory, MonthlyBudget } from '../types/finance';
import {
  computeBudgetAlerts,
  computeCategorySpending,
  getPreviousMonthKey,
} from '../utils/calculations';
import { formatCurrency, formatMonthLabel } from '../utils/format';
import { validateBudgetAmount } from '../utils/validation';

const BudgetPlannerInner: React.FC<{
  selectedMonth: string;
  existingBudget: MonthlyBudget | undefined;
}> = ({ selectedMonth, existingBudget }) => {
  const { budgets, transactions, settings, saveMonthlyBudget, pushToast } = useFinance();

  const [overallInput, setOverallInput] = useState<string>(() =>
    String(existingBudget?.overallLimit ?? 0)
  );
  const [categoryInputs, setCategoryInputs] = useState<Record<ExpenseCategory, string>>(() => {
    const init = {} as Record<ExpenseCategory, string>;
    for (const cat of EXPENSE_CATEGORIES) {
      init[cat] = String(existingBudget?.categoryLimits[cat] ?? 0);
    }
    return init;
  });

  const spendingByCategory = useMemo(
    () => computeCategorySpending(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const totalSpent = useMemo(
    () => Object.values(spendingByCategory).reduce((a, b) => a + b, 0),
    [spendingByCategory]
  );

  const parsedOverall = validateBudgetAmount(overallInput);
  const parsedCategoryLimits = useMemo(() => {
    const out = { ...DEFAULT_CATEGORY_LIMITS };
    for (const cat of EXPENSE_CATEGORIES) {
      const check = validateBudgetAmount(categoryInputs[cat]);
      out[cat] = check.valid ? check.amount : 0;
    }
    return out;
  }, [categoryInputs]);

  const previewBudget = useMemo(
    () => ({
      id: selectedMonth,
      month: selectedMonth,
      overallLimit: parsedOverall.valid ? parsedOverall.amount : 0,
      categoryLimits: parsedCategoryLimits,
      createdAt: '',
      updatedAt: '',
      syncStatus: 'local' as const,
    }),
    [selectedMonth, parsedOverall, parsedCategoryLimits]
  );

  const alerts = useMemo(
    () =>
      computeBudgetAlerts(
        transactions,
        previewBudget,
        selectedMonth,
        settings.warningThreshold
      ),
    [transactions, previewBudget, selectedMonth, settings.warningThreshold]
  );

  const allocatedSum = Object.values(parsedCategoryLimits).reduce((a, b) => a + b, 0);

  const handleSaveBudgets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedOverall.valid) {
      pushToast({
        title: 'Invalid monthly budget',
        description: parsedOverall.error,
        variant: 'error',
      });
      return;
    }

    for (const cat of EXPENSE_CATEGORIES) {
      const res = validateBudgetAmount(categoryInputs[cat]);
      if (!res.valid) {
        pushToast({
          title: `Invalid ${cat} budget`,
          description: res.error,
          variant: 'error',
        });
        return;
      }
    }

    await saveMonthlyBudget(selectedMonth, parsedOverall.amount, parsedCategoryLimits);
    pushToast({
      title: 'Monthly budgets saved',
      description: `Limits updated for ${formatMonthLabel(selectedMonth)}.`,
      variant: 'success',
    });
  };

  const handleCopyPreviousMonth = () => {
    const prevKey = getPreviousMonthKey(selectedMonth);
    const prevBudget = budgets.find((b) => b.month === prevKey);
    if (!prevBudget) {
      pushToast({
        title: 'No previous budget found',
        description: `No budget was saved for ${formatMonthLabel(prevKey)}.`,
        variant: 'warning',
      });
      return;
    }
    setOverallInput(String(prevBudget.overallLimit));
    const copied = {} as Record<ExpenseCategory, string>;
    for (const cat of EXPENSE_CATEGORIES) {
      copied[cat] = String(prevBudget.categoryLimits[cat] ?? 0);
    }
    setCategoryInputs(copied);
    pushToast({
      title: `Copied from ${formatMonthLabel(prevKey)}`,
      description: 'Click Save Monthly Budget to confirm.',
      variant: 'info',
    });
  };

  const handleAutoAllocate = () => {
    if (!parsedOverall.valid || parsedOverall.amount <= 0) {
      pushToast({
        title: 'Set an overall monthly budget first',
        description: 'Enter a positive overall budget amount to distribute across categories.',
        variant: 'warning',
      });
      return;
    }
    const weights: Record<ExpenseCategory, number> = {
      Food: 0.32,
      Education: 0.18,
      Transportation: 0.12,
      Bills: 0.1,
      Shopping: 0.1,
      Entertainment: 0.08,
      Healthcare: 0.05,
      Other: 0.05,
    };
    const next = {} as Record<ExpenseCategory, string>;
    for (const cat of EXPENSE_CATEGORIES) {
      next[cat] = String(Math.round(parsedOverall.amount * weights[cat]));
    }
    setCategoryInputs(next);
  };

  const overallPercent =
    previewBudget.overallLimit > 0
      ? Math.min(100, (totalSpent / previewBudget.overallLimit) * 100)
      : 0;
  const overallActualPct =
    previewBudget.overallLimit > 0
      ? Math.round((totalSpent / previewBudget.overallLimit) * 100)
      : 0;
  const overallRemaining = previewBudget.overallLimit - totalSpent;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight sm:text-3xl">
            Monthly Budget Planner
          </h1>
          <p className="text-muted-theme mt-1 text-sm">
            Configure overall and category limits for{' '}
            <span className="text-cyan-400 font-semibold">{formatMonthLabel(selectedMonth)}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyPreviousMonth}
            className="glass-panel text-secondary-theme hover:text-primary-theme inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition"
          >
            <Copy className="h-3.5 w-3.5 text-cyan-400" />
            Copy Last Month
          </button>
          <button
            type="button"
            onClick={handleAutoAllocate}
            className="glass-panel text-secondary-theme hover:text-primary-theme inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-purple-400" />
            Student Auto-Split
          </button>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {alerts.map((alert) => {
            const exceeded = alert.severity === 'exceeded';
            return (
              <div
                key={alert.id}
                className={`glass-panel flex items-start gap-3 rounded-2xl border p-4 ${
                  exceeded
                    ? 'border-rose-500/45 bg-rose-500/10'
                    : 'border-amber-500/45 bg-amber-500/10'
                }`}
              >
                <AlertTriangle
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    exceeded ? 'text-rose-400' : 'text-amber-400'
                  }`}
                />
                <div>
                  <p className="text-primary-theme text-sm font-bold">
                    {alert.label} — {Math.round(alert.percent)}% Used
                  </p>
                  <p className="text-secondary-theme mt-0.5 text-xs">
                    {exceeded
                      ? `Exceeded by ${formatCurrency(
                          alert.spent - alert.limit,
                          settings.currency
                        )}.`
                      : `Approaching limit (${formatCurrency(
                          alert.limit - alert.spent,
                          settings.currency
                        )} left).`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSaveBudgets} className="space-y-6">
        <div className="glass-panel rounded-2xl p-6">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <label
                htmlFor="overall-budget-input"
                className="text-secondary-theme mb-1.5 block text-xs font-semibold uppercase tracking-wider"
              >
                Overall Monthly Budget Limit
              </label>
              <input
                id="overall-budget-input"
                type="number"
                min="0"
                step="1"
                value={overallInput}
                onChange={(e) => setOverallInput(e.target.value)}
                className="sw-input text-lg font-bold tabular-nums"
              />
              <p className="text-muted-theme mt-1.5 text-xs">
                Category sum:{' '}
                <strong className="text-primary-theme tabular-nums">
                  {formatCurrency(allocatedSum, settings.currency)}
                </strong>
              </p>
            </div>

            <div className="space-y-3 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="text-muted-theme">Spent: </span>
                  <strong className="text-primary-theme tabular-nums">
                    {formatCurrency(totalSpent, settings.currency)}
                  </strong>
                </div>
                <div>
                  <span className="text-muted-theme">Remaining: </span>
                  <strong
                    className={`tabular-nums ${
                      previewBudget.overallLimit <= 0
                        ? 'text-muted-theme'
                        : overallRemaining < 0
                        ? 'text-rose-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {previewBudget.overallLimit > 0
                      ? formatCurrency(overallRemaining, settings.currency)
                      : 'Not set'}
                  </strong>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    overallActualPct >= 100
                      ? 'bg-rose-500/20 text-rose-400'
                      : overallActualPct >= settings.warningThreshold
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-cyan-500/15 text-cyan-400'
                  }`}
                >
                  {overallActualPct}% utilized
                </span>
              </div>

              <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-700/40">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    overallActualPct >= 100
                      ? 'bg-gradient-to-r from-rose-500 to-red-600'
                      : overallActualPct >= settings.warningThreshold
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                      : 'bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500'
                  }`}
                  style={{ width: `${overallPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {EXPENSE_CATEGORIES.map((cat) => {
            const limit = parsedCategoryLimits[cat];
            const spent = spendingByCategory[cat] ?? 0;
            const remaining = limit - spent;
            const rawPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
            const barPct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
            const isOver = limit > 0 && spent > limit;
            const isWarn = limit > 0 && !isOver && rawPct >= settings.warningThreshold;

            return (
              <div key={cat} className="glass-panel flex flex-col justify-between rounded-2xl p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CategoryIcon category={cat} type="expense" size="sm" />
                      <h3 className="text-primary-theme text-sm font-bold">{cat}</h3>
                    </div>
                    {limit > 0 && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          isOver
                            ? 'bg-rose-500/20 text-rose-400'
                            : isWarn
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {rawPct}%
                      </span>
                    )}
                  </div>

                  <div className="mt-4">
                    <label
                      htmlFor={`cat-budget-${cat}`}
                      className="text-muted-theme mb-1 block text-[11px] font-semibold"
                    >
                      Monthly Limit
                    </label>
                    <input
                      id={`cat-budget-${cat}`}
                      type="number"
                      min="0"
                      step="1"
                      value={categoryInputs[cat]}
                      onChange={(e) =>
                        setCategoryInputs((prev) => ({ ...prev, [cat]: e.target.value }))
                      }
                      className="sw-input !py-2 text-sm font-semibold tabular-nums"
                    />
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-theme">Spent</span>
                    <span className="text-primary-theme font-semibold tabular-nums">
                      {formatCurrency(spent, settings.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-theme">Remaining</span>
                    <span
                      className={`font-semibold tabular-nums ${
                        limit <= 0
                          ? 'text-muted-theme'
                          : remaining < 0
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {limit > 0 ? formatCurrency(remaining, settings.currency) : '—'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-700/40">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isOver
                          ? 'bg-rose-500'
                          : isWarn
                          ? 'bg-amber-400'
                          : 'bg-gradient-to-r from-cyan-400 to-blue-500'
                      }`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-cyan-400/20 bg-cyan-500/5 p-4">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <CheckCircle2 className="h-4 w-4 text-cyan-400" />
            <span>
              Warning alerts trigger at <strong>{settings.warningThreshold}%</strong> (configurable in Settings).
            </span>
          </div>
          <button
            type="submit"
            className="btn-primary-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
          >
            <Save className="h-4 w-4" />
            Save Monthly Budget
          </button>
        </div>
      </form>
    </div>
  );
};

export const BudgetPlannerPage: React.FC = () => {
  const { budgets, selectedMonth } = useFinance();
  const existingBudget = useMemo(
    () => budgets.find((b) => b.month === selectedMonth),
    [budgets, selectedMonth]
  );

  return (
    <BudgetPlannerInner
      key={`${selectedMonth}-${existingBudget?.updatedAt ?? 'none'}`}
      selectedMonth={selectedMonth}
      existingBudget={existingBudget}
    />
  );
};

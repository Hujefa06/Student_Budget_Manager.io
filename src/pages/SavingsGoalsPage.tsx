import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Edit3,
  Plus,
  PlusCircle,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmModal } from '../components/ui/ConfirmModal';
import { TiltCard } from '../components/ui/TiltCard';
import { GOAL_COLORS } from '../constants/finance';
import { useFinance } from '../context/useFinance';
import type { SavingsGoal } from '../types/finance';
import { formatCurrency, formatDateDisplay, getTodayDateString } from '../utils/format';
import { validateGoalInput } from '../utils/validation';

export const SavingsGoalsPage: React.FC = () => {
  const {
    savingsGoals,
    settings,
    addSavingsGoal,
    updateSavingsGoal,
    contributeToGoal,
    removeSavingsGoal,
    pushToast,
  } = useFinance();

  const [showForm, setShowForm] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [targetDate, setTargetDate] = useState(getTodayDateString());
  const [category, setCategory] = useState('Education');
  const [color, setColor] = useState(GOAL_COLORS[0].value);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [contributingGoal, setContributingGoal] = useState<SavingsGoal | null>(null);
  const [contributionAmount, setContributionAmount] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);
  const [nowMs] = useState<number>(() => Date.now());

  const openCreateForm = () => {
    setEditingGoal(null);
    setTitle('');
    setTargetAmount('');
    setCurrentAmount('0');
    const nextQuarter = new Date();
    nextQuarter.setMonth(nextQuarter.getMonth() + 3);
    setTargetDate(nextQuarter.toISOString().slice(0, 10));
    setCategory('Education');
    setColor(GOAL_COLORS[0].value);
    setErrors({});
    setShowForm(true);
  };

  const openEditForm = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setTargetAmount(String(goal.targetAmount));
    setCurrentAmount(String(goal.currentAmount));
    setTargetDate(goal.targetDate);
    setCategory(goal.category);
    setColor(goal.color);
    setErrors({});
    setShowForm(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateGoalInput({
      title,
      targetAmount,
      currentAmount,
      targetDate,
      category,
      color,
    });

    if (!res.valid || !res.data) {
      setErrors(res.errors);
      return;
    }

    if (editingGoal) {
      await updateSavingsGoal(editingGoal.id, res.data);
      pushToast({
        title: 'Savings goal updated',
        description: res.data.title,
        variant: 'success',
      });
    } else {
      await addSavingsGoal(res.data);
      pushToast({
        title: 'Savings goal created',
        description: `${res.data.title} • Target ${formatCurrency(
          res.data.targetAmount,
          settings.currency
        )}`,
        variant: 'success',
      });
    }

    setShowForm(false);
    setEditingGoal(null);
  };

  const handleContributeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributingGoal) return;
    const num = Number(contributionAmount);
    if (!Number.isFinite(num) || num <= 0) {
      pushToast({
        title: 'Enter a positive deposit amount',
        variant: 'error',
      });
      return;
    }
    await contributeToGoal(contributingGoal.id, Math.round(num * 100) / 100);
    pushToast({
      title: 'Savings updated',
      description: `Added ${formatCurrency(num, settings.currency)} to ${contributingGoal.title}.`,
      variant: 'success',
    });
    setContributingGoal(null);
    setContributionAmount('');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await removeSavingsGoal(deleteTarget.id);
    pushToast({
      title: 'Goal deleted',
      description: `${deleteTarget.title} removed.`,
      variant: 'info',
    });
    setDeleteTarget(null);
  };

  const totalSaved = savingsGoals.reduce((s, g) => s + g.currentAmount, 0);
  const totalTarget = savingsGoals.reduce((s, g) => s + g.targetAmount, 0);
  const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight sm:text-3xl">
            Savings Goals
          </h1>
          <p className="text-muted-theme mt-1 text-sm">
            Build funds for laptops, tuition, trips, and emergency reserves.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="btn-primary-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold"
        >
          <PlusCircle className="h-4 w-4" />
          New Savings Goal
        </button>
      </div>

      {/* Summary Banner */}
      <div className="glass-panel grid gap-4 rounded-2xl p-5 sm:grid-cols-3">
        <div>
          <p className="text-muted-theme text-xs font-semibold">Total Saved Across Goals</p>
          <p className="text-primary-theme mt-1 text-2xl font-extrabold tabular-nums">
            {formatCurrency(totalSaved, settings.currency)}
          </p>
        </div>
        <div>
          <p className="text-muted-theme text-xs font-semibold">Combined Target</p>
          <p className="text-cyan-400 mt-1 text-2xl font-extrabold tabular-nums">
            {formatCurrency(totalTarget, settings.currency)}
          </p>
        </div>
        <div>
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-muted-theme">Overall Completion</span>
            <span className="text-emerald-400">{overallPct}%</span>
          </div>
          <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-700/40">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Create / Edit Goal Form */}
      {showForm && (
        <form
          onSubmit={handleSaveGoal}
          noValidate
          className="glass-panel space-y-4 rounded-2xl border border-cyan-400/35 p-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-primary-theme text-lg font-bold">
              {editingGoal ? `Edit "${editingGoal.title}"` : 'Create New Savings Goal'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-muted-theme hover:text-primary-theme rounded-lg p-1"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="goal-title" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Goal Name *
              </label>
              <input
                id="goal-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., New MacBook / Bike"
                className="sw-input"
              />
              {errors.title && <p className="mt-1 text-xs text-rose-400">{errors.title}</p>}
            </div>

            <div>
              <label htmlFor="goal-target" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Target Amount *
              </label>
              <input
                id="goal-target"
                type="number"
                min="1"
                step="0.01"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="25000"
                className="sw-input tabular-nums"
              />
              {errors.targetAmount && (
                <p className="mt-1 text-xs text-rose-400">{errors.targetAmount}</p>
              )}
            </div>

            <div>
              <label htmlFor="goal-current" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Current Saved Amount
              </label>
              <input
                id="goal-current"
                type="number"
                min="0"
                step="0.01"
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                className="sw-input tabular-nums"
              />
              {errors.currentAmount && (
                <p className="mt-1 text-xs text-rose-400">{errors.currentAmount}</p>
              )}
            </div>

            <div>
              <label htmlFor="goal-date" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Target Date *
              </label>
              <input
                id="goal-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="sw-input"
              />
              {errors.targetDate && (
                <p className="mt-1 text-xs text-rose-400">{errors.targetDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="goal-cat" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Category Tag
              </label>
              <input
                id="goal-cat"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Education / Tech / Travel"
                className="sw-input"
              />
            </div>

            <div>
              <span className="text-secondary-theme mb-1.5 block text-xs font-semibold">
                Accent Color
              </span>
              <div className="flex flex-wrap gap-2 pt-1">
                {GOAL_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    aria-label={c.label}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      color === c.value ? 'scale-110 border-white' : 'border-transparent opacity-70'
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-secondary-theme rounded-xl border border-slate-500/30 px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary-gradient rounded-xl px-5 py-2 text-xs font-bold">
              {editingGoal ? 'Update Goal' : 'Create Goal'}
            </button>
          </div>
        </form>
      )}

      {/* Goals Grid */}
      {savingsGoals.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <Target className="mx-auto h-10 w-10 text-cyan-400" />
          <h2 className="text-primary-theme mt-3 text-lg font-bold">No savings goals yet</h2>
          <p className="text-muted-theme mt-1 text-sm">
            Create your first goal to track progress with animated indicators.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="btn-primary-gradient mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
          >
            <PlusCircle className="h-4 w-4" />
            Create First Goal
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {savingsGoals.map((goal) => {
            const pct =
              goal.targetAmount > 0
                ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                : 0;
            const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
            const isComplete = goal.currentAmount >= goal.targetAmount;
            const daysLeft = Math.ceil(
              (new Date(`${goal.targetDate}T00:00:00`).getTime() - nowMs) /
                (1000 * 60 * 60 * 24)
            );
            const circumference = 2 * Math.PI * 30;
            const strokeOffset = circumference - (pct / 100) * circumference;

            return (
              <TiltCard key={goal.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span
                      className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: `${goal.color}22`,
                        color: goal.color,
                      }}
                    >
                      {goal.category}
                    </span>
                    <h3 className="text-primary-theme mt-2 text-lg font-bold">{goal.title}</h3>
                    <p className="text-muted-theme mt-0.5 inline-flex items-center gap-1 text-xs">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Target: {formatDateDisplay(goal.targetDate)} (
                      {daysLeft > 0 ? `${daysLeft}d left` : daysLeft === 0 ? 'Due today' : 'Past target'})
                    </p>
                  </div>

                  {/* Animated Circular Progress Ring */}
                  <div className="relative flex h-18 w-18 shrink-0 items-center justify-center">
                    <svg className="h-18 w-18 -rotate-90" viewBox="0 0 72 72">
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        stroke="rgba(148,163,184,0.22)"
                        strokeWidth="6"
                        fill="none"
                      />
                      <circle
                        cx="36"
                        cy="36"
                        r="30"
                        stroke={goal.color}
                        strokeWidth="6"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeOffset}
                        style={{ transition: 'stroke-dashoffset 600ms ease' }}
                      />
                    </svg>
                    <span className="text-primary-theme absolute text-xs font-extrabold tabular-nums">
                      {pct}%
                    </span>
                  </div>
                </div>

                <div className="mt-5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-theme">Saved</span>
                    <span className="text-primary-theme font-bold tabular-nums">
                      {formatCurrency(goal.currentAmount, settings.currency)} /{' '}
                      {formatCurrency(goal.targetAmount, settings.currency)}
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-700/40">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: goal.color }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-theme">
                      {isComplete ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Goal Reached!
                        </span>
                      ) : (
                        <>Remaining: {formatCurrency(remaining, settings.currency)}</>
                      )}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-500/15 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setContributingGoal(goal);
                      setContributionAmount('');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/12 px-3 py-1.5 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500/22"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Savings
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(goal)}
                      aria-label={`Edit ${goal.title}`}
                      className="text-muted-theme hover:text-cyan-400 rounded-lg p-1.5 transition hover:bg-slate-500/15"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(goal)}
                      aria-label={`Delete ${goal.title}`}
                      className="text-muted-theme hover:text-rose-400 rounded-lg p-1.5 transition hover:bg-slate-500/15"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </TiltCard>
            );
          })}
        </div>
      )}

      {/* Contribute Modal */}
      {contributingGoal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleContributeSubmit}
            className="glass-panel-strong w-full max-w-sm rounded-2xl border border-cyan-400/30 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-primary-theme text-base font-bold">
                Add Savings to {contributingGoal.title}
              </h3>
              <button
                type="button"
                onClick={() => setContributingGoal(null)}
                className="text-muted-theme hover:text-primary-theme rounded-lg p-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4">
              <label htmlFor="contribute-amt" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Contribution Amount
              </label>
              <input
                id="contribute-amt"
                type="number"
                min="0.01"
                step="0.01"
                autoFocus
                value={contributionAmount}
                onChange={(e) => setContributionAmount(e.target.value)}
                placeholder="500"
                className="sw-input tabular-nums"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setContributingGoal(null)}
                className="text-secondary-theme rounded-xl border border-slate-500/30 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary-gradient rounded-xl px-4 py-2 text-xs font-bold">
                Add Deposit
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete Savings Goal"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}" permanently from local storage?`
            : ''
        }
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

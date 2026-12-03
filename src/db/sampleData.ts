import type { MonthlyBudget, SavingsGoal, Transaction } from '../types/finance';
import { deterministicUuid } from '../utils/format';

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftMonth(base: Date, deltaMonths: number, day: number): string {
  const target = new Date(base.getFullYear(), base.getMonth() + deltaMonths, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, lastDay));
  return formatYMD(target);
}

export function buildSampleStudentDataset(): {
  transactions: Transaction[];
  budgets: MonthlyBudget[];
  goals: SavingsGoal[];
} {
  const now = new Date();
  const nowIso = now.toISOString();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;

  const rawTransactions: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'syncStatus'>> = [
    {
      type: 'income',
      description: 'Monthly Family Allowance',
      amount: 12000,
      category: 'Allowance',
      date: shiftMonth(now, 0, 1),
      notes: 'Monthly hostel & living allowance',
    },
    {
      type: 'income',
      description: 'Campus Lab Assistant Stipend',
      amount: 6500,
      category: 'Part-Time Job',
      date: shiftMonth(now, 0, 5),
      notes: 'CS Department undergraduate TA payout',
    },
    {
      type: 'expense',
      description: 'Hostel Mess & Tiffin Plan',
      amount: 3400,
      category: 'Food',
      date: shiftMonth(now, 0, 2),
      notes: 'Monthly meal subscription',
    },
    {
      type: 'expense',
      description: 'Algorithms & System Design Books',
      amount: 1450,
      category: 'Education',
      date: shiftMonth(now, 0, 4),
      notes: 'Semester reference textbooks',
    },
    {
      type: 'expense',
      description: 'Metro & Campus Shuttle Pass',
      amount: 850,
      category: 'Transportation',
      date: shiftMonth(now, 0, 3),
      notes: '30-day student transit pass',
    },
    {
      type: 'expense',
      description: 'Mobile & Hostel Wi-Fi Recharge',
      amount: 799,
      category: 'Bills',
      date: shiftMonth(now, 0, 6),
      notes: 'Monthly data + fiber split',
    },
    {
      type: 'expense',
      description: 'Campus Cafe & Group Study Coffee',
      amount: 540,
      category: 'Food',
      date: shiftMonth(now, 0, Math.min(now.getDate(), 11)),
      notes: 'Project prep with teammates',
    },
    {
      type: 'expense',
      description: 'Movie Night & Bowling',
      amount: 780,
      category: 'Entertainment',
      date: shiftMonth(now, 0, Math.min(now.getDate(), 9)),
      notes: 'Post-midterm break',
    },
    {
      type: 'expense',
      description: 'Pharmacy & Vitamins',
      amount: 420,
      category: 'Healthcare',
      date: shiftMonth(now, 0, 7),
      notes: 'Seasonal checkup essentials',
    },
    {
      type: 'expense',
      description: 'Hoodie & Desk Organizer',
      amount: 1350,
      category: 'Shopping',
      date: shiftMonth(now, 0, 8),
      notes: 'Winter campus essentials',
    },
    {
      type: 'income',
      description: 'Monthly Family Allowance',
      amount: 12000,
      category: 'Allowance',
      date: shiftMonth(now, -1, 1),
      notes: 'Previous month allowance',
    },
    {
      type: 'income',
      description: 'UI Design Freelance Sprint',
      amount: 4800,
      category: 'Freelance',
      date: shiftMonth(now, -1, 14),
      notes: 'Landing page wireframe work',
    },
    {
      type: 'expense',
      description: 'Mess Plan & Groceries',
      amount: 3650,
      category: 'Food',
      date: shiftMonth(now, -1, 3),
      notes: 'Monthly food expenses',
    },
    {
      type: 'expense',
      description: 'Online Cloud Course Subscription',
      amount: 1299,
      category: 'Education',
      date: shiftMonth(now, -1, 9),
      notes: 'Full-stack certification prep',
    },
    {
      type: 'expense',
      description: 'Train & Metro Commute',
      amount: 920,
      category: 'Transportation',
      date: shiftMonth(now, -1, 12),
      notes: 'Transit and auto rides',
    },
    {
      type: 'expense',
      description: 'Electricity & Internet Share',
      amount: 850,
      category: 'Bills',
      date: shiftMonth(now, -1, 16),
      notes: 'Shared hostel utility',
    },
    {
      type: 'income',
      description: 'Merit Scholarship Installment',
      amount: 15000,
      category: 'Scholarship',
      date: shiftMonth(now, -2, 6),
      notes: 'Semester academic grant',
    },
    {
      type: 'expense',
      description: 'Lab Kit & Printing',
      amount: 1950,
      category: 'Education',
      date: shiftMonth(now, -2, 11),
      notes: 'Hardware lab components',
    },
    {
      type: 'expense',
      description: 'Food & Canteen Meals',
      amount: 3300,
      category: 'Food',
      date: shiftMonth(now, -2, 15),
      notes: 'Monthly canteen meals',
    },
  ];

  const transactions: Transaction[] = rawTransactions.map((item, idx) => ({
    ...item,
    id: deterministicUuid(`sample-tx-${idx + 1}`),
    createdAt: nowIso,
    updatedAt: nowIso,
    syncStatus: 'local',
  }));

  const budgets: MonthlyBudget[] = [
    {
      id: currentMonth,
      month: currentMonth,
      overallLimit: 11500,
      categoryLimits: {
        Food: 4200,
        Education: 2000,
        Transportation: 1200,
        Shopping: 1500,
        Entertainment: 900,
        Healthcare: 700,
        Bills: 1000,
        Other: 500,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    },
    {
      id: prevMonth,
      month: prevMonth,
      overallLimit: 11000,
      categoryLimits: {
        Food: 4000,
        Education: 1800,
        Transportation: 1200,
        Shopping: 1400,
        Entertainment: 800,
        Healthcare: 600,
        Bills: 1000,
        Other: 500,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    },
  ];

  const futureMonth1 = shiftMonth(now, 4, 15);
  const futureMonth2 = shiftMonth(now, 2, 20);
  const futureMonth3 = shiftMonth(now, 6, 1);

  const goals: SavingsGoal[] = [
    {
      id: deterministicUuid('sample-goal-1'),
      title: 'Laptop Upgrade Fund',
      targetAmount: 45000,
      currentAmount: 28500,
      targetDate: futureMonth3,
      category: 'Education',
      color: '#8B5CF6',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    },
    {
      id: deterministicUuid('sample-goal-2'),
      title: 'Emergency Student Reserve',
      targetAmount: 15000,
      currentAmount: 11200,
      targetDate: futureMonth2,
      category: 'Safety Net',
      color: '#06B6D4',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    },
    {
      id: deterministicUuid('sample-goal-3'),
      title: 'Hackathon & Tech Trip',
      targetAmount: 8000,
      currentAmount: 5400,
      targetDate: futureMonth1,
      category: 'Travel & Events',
      color: '#10B981',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncStatus: 'local',
    },
  ];

  return { transactions, budgets, goals };
}

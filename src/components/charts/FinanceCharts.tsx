import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useFinance } from '../../context/useFinance';
import type { ExpenseCategory } from '../../types/finance';
import { formatCompactCurrency, formatCurrency } from '../../utils/format';

interface ChartEmptyStateProps {
  message: string;
}

const ChartEmptyState: React.FC<ChartEmptyStateProps> = ({ message }) => (
  <div className="text-muted-theme flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-500/25 p-6 text-center text-sm">
    {message}
  </div>
);

export const CategoryPieChart: React.FC<{
  data: Array<{ name: ExpenseCategory; value: number; color: string }>;
  height?: number;
}> = ({ data, height = 270 }) => {
  const { settings } = useFinance();
  const isLight = settings.theme === 'light';

  if (data.length === 0) {
    return <ChartEmptyState message="Add expenses for this month to view category breakdown." />;
  }

  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={88}
            paddingAngle={3}
            stroke="none"
          >
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(11, 17, 40, 0.96)',
              borderColor: 'rgba(56, 189, 248, 0.35)',
              borderRadius: '12px',
              color: isLight ? '#0f172a' : '#f8fafc',
              fontSize: '12px',
            }}
            formatter={(value) => {
              const num = Number(value ?? 0);
              const pct = total > 0 ? Math.round((num / total) * 100) : 0;
              return [`${formatCurrency(num, settings.currency)} (${pct}%)`, 'Spent'];
            }}
          />
          <Legend
            verticalAlign="bottom"
            height={36}
            formatter={(value) => (
              <span className="text-secondary-theme text-xs">{String(value)}</span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};

export const MonthlySpendingBarChart: React.FC<{
  data: Array<{ label: string; expense: number }>;
  height?: number;
}> = ({ data, height = 270 }) => {
  const { settings } = useFinance();
  const isLight = settings.theme === 'light';
  const hasAny = data.some((d) => d.expense > 0);

  if (!hasAny) {
    return <ChartEmptyState message="No expense records yet across recent months." />;
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
          <defs>
            <linearGradient id="spendingBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.95} />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity={0.75} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={isLight ? 'rgba(148,163,184,0.28)' : 'rgba(148,163,184,0.12)'}
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => formatCompactCurrency(Number(v), settings.currency)}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(11, 17, 40, 0.96)',
              borderColor: 'rgba(56, 189, 248, 0.35)',
              borderRadius: '12px',
              color: isLight ? '#0f172a' : '#f8fafc',
              fontSize: '12px',
            }}
            formatter={(value) => [formatCurrency(Number(value ?? 0), settings.currency), 'Expenses']}
          />
          <Bar dataKey="expense" name="Monthly Spending" fill="url(#spendingBarGrad)" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const IncomeVsExpenseChart: React.FC<{
  data: Array<{ label: string; income: number; expense: number }>;
  height?: number;
}> = ({ data, height = 270 }) => {
  const { settings } = useFinance();
  const isLight = settings.theme === 'light';
  const hasAny = data.some((d) => d.income > 0 || d.expense > 0);

  if (!hasAny) {
    return <ChartEmptyState message="Add income and expense entries to compare cashflow." />;
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
          <defs>
            <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={isLight ? 'rgba(148,163,184,0.28)' : 'rgba(148,163,184,0.12)'}
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => formatCompactCurrency(Number(v), settings.currency)}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(11, 17, 40, 0.96)',
              borderColor: 'rgba(56, 189, 248, 0.35)',
              borderRadius: '12px',
              color: isLight ? '#0f172a' : '#f8fafc',
              fontSize: '12px',
            }}
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0), settings.currency),
              String(name),
            ]}
          />
          <Legend
            formatter={(value) => (
              <span className="text-secondary-theme text-xs">{String(value)}</span>
            )}
          />
          <Area
            type="monotone"
            dataKey="income"
            name="Income"
            stroke="#10B981"
            strokeWidth={2.5}
            fill="url(#incomeGrad)"
          />
          <Area
            type="monotone"
            dataKey="expense"
            name="Expenses"
            stroke="#3B82F6"
            strokeWidth={2.5}
            fill="url(#expenseGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const SavingsProgressChart: React.FC<{
  data: Array<{ name: string; saved: number; remaining: number; target: number }>;
  height?: number;
}> = ({ data, height = 270 }) => {
  const { settings } = useFinance();
  const isLight = settings.theme === 'light';

  if (data.length === 0) {
    return <ChartEmptyState message="Create a savings goal to track progress visually." />;
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={isLight ? 'rgba(148,163,184,0.28)' : 'rgba(148,163,184,0.12)'}
            vertical={false}
          />
          <XAxis
            dataKey="name"
            tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: isLight ? '#475569' : '#94a3b8', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => formatCompactCurrency(Number(v), settings.currency)}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: isLight ? 'rgba(255,255,255,0.96)' : 'rgba(11, 17, 40, 0.96)',
              borderColor: 'rgba(56, 189, 248, 0.35)',
              borderRadius: '12px',
              color: isLight ? '#0f172a' : '#f8fafc',
              fontSize: '12px',
            }}
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0), settings.currency),
              String(name),
            ]}
          />
          <Legend
            formatter={(value) => (
              <span className="text-secondary-theme text-xs">{String(value)}</span>
            )}
          />
          <Bar dataKey="saved" name="Saved" stackId="goal" fill="#06B6D4" radius={[0, 0, 0, 0]} />
          <Bar
            dataKey="remaining"
            name="Remaining"
            stackId="goal"
            fill={isLight ? '#cbd5e1' : '#334155'}
            radius={[8, 8, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

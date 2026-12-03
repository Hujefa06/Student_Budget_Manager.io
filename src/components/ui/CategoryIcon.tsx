import React from 'react';
import {
  Award,
  Briefcase,
  Bus,
  CircleDollarSign,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Laptop,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Utensils,
} from 'lucide-react';
import type { TransactionType } from '../../types/finance';

interface CategoryIconProps {
  category: string;
  type?: TransactionType;
  size?: 'sm' | 'md';
}

const EXPENSE_STYLE_MAP: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; bg: string; text: string }
> = {
  Food: { icon: Utensils, bg: 'bg-cyan-500/15 border-cyan-400/30', text: 'text-cyan-400' },
  Education: {
    icon: GraduationCap,
    bg: 'bg-purple-500/15 border-purple-400/30',
    text: 'text-purple-400',
  },
  Transportation: { icon: Bus, bg: 'bg-blue-500/15 border-blue-400/30', text: 'text-blue-400' },
  Shopping: {
    icon: ShoppingBag,
    bg: 'bg-pink-500/15 border-pink-400/30',
    text: 'text-pink-400',
  },
  Entertainment: {
    icon: Film,
    bg: 'bg-amber-500/15 border-amber-400/30',
    text: 'text-amber-400',
  },
  Healthcare: {
    icon: HeartPulse,
    bg: 'bg-emerald-500/15 border-emerald-400/30',
    text: 'text-emerald-400',
  },
  Bills: { icon: Receipt, bg: 'bg-orange-500/15 border-orange-400/30', text: 'text-orange-400' },
  Other: { icon: Sparkles, bg: 'bg-slate-500/15 border-slate-400/30', text: 'text-slate-400' },
};

const INCOME_STYLE_MAP: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; bg: string; text: string }
> = {
  Allowance: {
    icon: CircleDollarSign,
    bg: 'bg-emerald-500/15 border-emerald-400/30',
    text: 'text-emerald-400',
  },
  Scholarship: {
    icon: Award,
    bg: 'bg-purple-500/15 border-purple-400/30',
    text: 'text-purple-400',
  },
  'Part-Time Job': {
    icon: Briefcase,
    bg: 'bg-blue-500/15 border-blue-400/30',
    text: 'text-blue-400',
  },
  Freelance: { icon: Laptop, bg: 'bg-cyan-500/15 border-cyan-400/30', text: 'text-cyan-400' },
  Gift: { icon: Gift, bg: 'bg-pink-500/15 border-pink-400/30', text: 'text-pink-400' },
  Refund: {
    icon: RotateCcw,
    bg: 'bg-amber-500/15 border-amber-400/30',
    text: 'text-amber-400',
  },
  Other: { icon: Sparkles, bg: 'bg-teal-500/15 border-teal-400/30', text: 'text-teal-400' },
};

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  category,
  type = 'expense',
  size = 'md',
}) => {
  const map = type === 'income' ? INCOME_STYLE_MAP : EXPENSE_STYLE_MAP;
  const entry = map[category] ?? map.Other;
  const Icon = entry.icon;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border ${entry.bg} ${entry.text} ${
        size === 'sm' ? 'h-8 w-8' : 'h-10 w-10'
      }`}
    >
      <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'} />
    </span>
  );
};

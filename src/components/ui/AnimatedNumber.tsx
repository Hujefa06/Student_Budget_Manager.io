import React from 'react';
import { useFinance } from '../../context/useFinance';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { formatCurrency } from '../../utils/format';

interface AnimatedNumberProps {
  value: number;
  isCurrency?: boolean;
  suffix?: string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  isCurrency = true,
  suffix = '',
  className = '',
}) => {
  const { settings } = useFinance();
  const animated = useAnimatedNumber(value);

  const formatted = isCurrency
    ? formatCurrency(animated, settings.currency)
    : `${Math.round(animated).toLocaleString()}${suffix}`;

  return <span className={`tabular-nums ${className}`}>{formatted}</span>;
};

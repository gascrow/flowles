import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  badge?: string;
  badgeColor?: 'emerald' | 'blue' | 'amber' | 'rose' | 'neutral';
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  badge,
  badgeColor = 'neutral',
  onClick,
}) => {
  const badgeClasses = {
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
    blue: 'bg-neutral-100 text-neutral-800 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700',
    amber: 'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
    rose: 'bg-rose-50 text-rose-800 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60',
    neutral: 'bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700',
  }[badgeColor];

  return (
    <div
      onClick={onClick}
      className={`rounded-[26px] bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white p-6 sm:p-7 shadow-xs flex flex-col justify-between border border-neutral-200 dark:border-neutral-800 transition-all duration-200 ${
        onClick ? 'cursor-pointer hover:border-neutral-400 dark:hover:border-neutral-700 hover:shadow-sm' : ''
      }`}
    >
      {/* Top row: Title & Icon/Badge */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
          {title}
        </span>
        {badge && (
          <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${badgeClasses}`}>
            {badge}
          </span>
        )}
        {!badge && Icon && (
          <div className="w-8 h-8 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center justify-center">
            <Icon size={16} />
          </div>
        )}
      </div>

      {/* Center: Big Value */}
      <div className="mb-2">
        <h3 className="text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-900 dark:text-white">
          {value}
        </h3>
      </div>

      {/* Bottom: Subtitle / Context */}
      {subtitle && (
        <div>
          <p className="text-xs text-neutral-400 dark:text-neutral-500 truncate">
            {subtitle}
          </p>
        </div>
      )}
    </div>
  );
};

'use client';

import React, { useState, useRef } from 'react';
import Link from 'next/link';
import { ArrowRight, Lock, Sparkles } from 'lucide-react';
import { useWorkspace } from '@/components/dashboard/WorkspaceContext';

interface DemoInteractiveTooltipProps {
  title: string;
  description: string;
  badge?: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  className?: string;
  children: React.ReactNode;
}

export const DemoInteractiveTooltip: React.FC<DemoInteractiveTooltipProps> = ({
  title,
  description,
  badge = 'Mode Demo',
  position = 'top',
  className = '',
  children,
}) => {
  const { isDemo } = useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  if (!isDemo) {
    return <>{children}</>;
  }

  const handleMouseEnter = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    timerRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  const getPositionClasses = () => {
    switch (position) {
      case 'bottom':
        return 'top-full mt-2 left-1/2 -translate-x-1/2';
      case 'left':
        return 'right-full mr-2 top-1/2 -translate-y-1/2';
      case 'right':
        return 'left-full ml-2 top-1/2 -translate-y-1/2';
      case 'top':
      default:
        return 'bottom-full mb-2 left-1/2 -translate-x-1/2';
    }
  };

  return (
    <div
      className={`relative inline-flex ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}

      {isOpen && (
        <div
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className={`absolute z-50 w-72 sm:w-80 rounded-2xl bg-neutral-900/95 dark:bg-neutral-900/95 backdrop-blur-md text-white border border-neutral-700/80 shadow-2xl p-3.5 animate-in fade-in zoom-in-95 pointer-events-auto ${getPositionClasses()}`}
        >
          {/* Header Badge */}
          <div className="flex items-center gap-2">
            <Sparkles size={13} className="text-blue-400 shrink-0" />
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40 uppercase tracking-wider">
              {badge}
            </span>
            <Lock size={12} className="text-neutral-400 ml-auto shrink-0" />
          </div>

          {/* Title & Description */}
          <p className="font-bold text-xs text-white mt-2 leading-snug">{title}</p>
          <p className="text-[11px] text-neutral-300 mt-1 leading-relaxed">{description}</p>

          {/* Footer CTA */}
          <div className="mt-3 pt-2.5 border-t border-neutral-800 flex items-center justify-between text-[11px]">
            <span className="text-neutral-400">Daftar untuk mencoba:</span>
            <Link
              href="/register"
              className="inline-flex items-center gap-1 font-semibold text-blue-400 hover:text-blue-300 transition-colors"
            >
              Daftar Akun <ArrowRight size={11} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

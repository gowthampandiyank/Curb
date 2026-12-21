import React from 'react';
import { AlertTriangle, Check, Clock, Sparkles, TrendingUp } from 'lucide-react';
import type { RiskStage } from '../../lib/curbExtras';

interface RiskBadgeProps {
  stage: RiskStage;
  label?: string;
  compact?: boolean;
  tone?: 'lavender' | 'sky';
}

const DEFAULT_LABELS: Record<RiskStage, string> = {
  low: 'Paid',
  caution: 'Due soon',
  high: 'Overdue',
  opportunity: 'Opportunity',
};

/**
 * Status never relies on color:
 * - Paid (low): Check icon + outlined badge
 * - Due soon (caution): Clock icon + solid Lavender (#7C5CE0) badge
 * - Overdue (high): Alert icon + solid Ink (light) / solid White (dark) badge
 */
export const RiskBadge: React.FC<RiskBadgeProps> = ({
  stage,
  label,
  compact = false,
  tone = 'lavender',
}) => {
  const text = label || DEFAULT_LABELS[stage];
  const base = compact
    ? 'inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[10px] font-semibold border whitespace-nowrap'
    : 'inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[11px] font-semibold border whitespace-nowrap';

  if (stage === 'low') {
    return (
      <span className={`${base} curb-badge-paid`}>
        <Check className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} strokeWidth={1.75} />
        {text}
      </span>
    );
  }
  if (stage === 'caution') {
    return (
      <span className={`${base} curb-badge-due`}>
        <Clock className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} strokeWidth={1.75} />
        {text}
      </span>
    );
  }
  if (stage === 'high') {
    return (
      <span className={`${base} curb-badge-overdue`}>
        <AlertTriangle className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} strokeWidth={1.75} />
        {text}
      </span>
    );
  }

  const Icon = tone === 'sky' ? TrendingUp : Sparkles;
  return (
    <span className={`${base} border-[#7C5CE0] bg-transparent text-[#7C5CE0]`}>
      <Icon className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} strokeWidth={1.75} />
      {text}
    </span>
  );
};

export const PositivityHeroSvg: React.FC<{ className?: string }> = ({ className = 'h-20 w-20' }) => (
  <svg
    viewBox="0 0 96 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M48 14L76 24.5V46C76 64 64 78.2 48 84C32 78.2 20 64 20 46V24.5L48 14Z"
      fill="var(--surface)"
      stroke="var(--fg)"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <circle cx="48" cy="48" r="14" stroke="#7C5CE0" strokeWidth="1.75" />
    <path
      d="M42 49L46.5 53.5L55 43.5"
      stroke="#7C5CE0"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const StreakProgressRing: React.FC<{
  percent: number;
  label: string;
  sublabel: string;
  color?: string;
}> = ({ percent, label, sublabel }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 42;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--border)" strokeWidth="7" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="#7C5CE0"
          strokeWidth="7"
          strokeLinecap="butt"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold text-[var(--fg)] tabular-nums">{label}</span>
        <span className="text-[10px] font-medium text-[var(--fg-muted)]">{sublabel}</span>
      </div>
    </div>
  );
};

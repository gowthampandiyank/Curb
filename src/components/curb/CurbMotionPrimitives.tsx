import React, { useEffect, useRef, useState } from 'react';
import userAvatar from '../../assets/images/curb_user_avatar_1797795295768.jpg';
import { formatINR } from '../../lib/format';

/**
 * Curb Shield Logo SVG
 * - variant="tile" (default): white shield mark on a solid #7C5CE0 lavender tile
 * - variant="mono": monochrome line shield inheriting currentColor
 */
export const CurbShieldMark: React.FC<{
  className?: string;
  variant?: 'tile' | 'mono';
  draw?: boolean;
}> = ({ className = 'h-8 w-8', variant = 'tile' }) => {
  if (variant === 'mono') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M18 4L30 8.5V17.2C30 24.4 24.8 29.8 18 32.5C11.2 29.8 6 24.4 6 17.2V8.5L18 4Z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M13.5 18.2L16.5 21.2L22.8 14.6"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <rect width="36" height="36" rx="8" fill="#7C5CE0" />
      <path
        d="M18 6.5L28 10.3V17.6C28 23.8 23.6 28.4 18 30.6C12.4 28.4 8 23.8 8 17.6V10.3L18 6.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M14 18.5L16.7 21.2L22.2 15.2"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/** Flat monochrome user avatar portrait */
export const CurbAvatar: React.FC<{
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ name = 'Curb User', size = 'sm', className = '' }) => {
  const dim = size === 'lg' ? 'h-12 w-12' : size === 'md' ? 'h-9 w-9' : 'h-8 w-8';
  return (
    <img
      src={userAvatar}
      alt={name}
      className={`${dim} shrink-0 rounded-full border border-[var(--border)] object-cover object-top ${className}`}
    />
  );
};

/** Animated INR counter (<600ms) respecting prefers-reduced-motion */
export const AnimatedINRCounter: React.FC<{
  value: number;
  className?: string;
  masked?: boolean;
  suffix?: string;
}> = ({ value, className = '', masked = false, suffix = '' }) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (masked) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || prevRef.current === value) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }
    prevRef.current = value;
    setDisplay(value);
  }, [value, masked]);

  return (
    <span className={`money-value tabular-nums ${className}`}>
      {masked ? '₹ ••••••' : formatINR(display)}
      {suffix}
    </span>
  );
};

/** Flat SVG Progress Ring (3-color palette: Lavender #7C5CE0 or Ink/White) */
export const AnimatedProgressRing: React.FC<{
  percent: number;
  label: string;
  sublabel?: string;
  color?: string;
  size?: number;
  strokeWidth?: number;
}> = ({ percent, label, sublabel, color = '#7C5CE0', size = 76, strokeWidth = 6 }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped / 100);
  const strokeColor =
    color.startsWith('#7C5CE0') || color.startsWith('var(') || color.startsWith('rgba(')
      ? color
      : '#7C5CE0';

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="tabular-nums text-xs font-bold text-[var(--fg)]">{label}</span>
        {sublabel && <span className="mt-0.5 text-[9px] text-[var(--fg-muted)]">{sublabel}</span>}
      </div>
    </div>
  );
};

/** Flat monochrome line-art shield and coin SVG for Quick Pay Hub (no float/glow/gradients) */
export const CoinAndShieldSvg: React.FC<{ className?: string }> = ({ className = 'h-16 w-16' }) => (
  <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
    <circle cx="52" cy="30" r="16" stroke="#7C5CE0" strokeWidth="1.75" />
    <text
      x="52"
      y="35"
      textAnchor="middle"
      fill="#7C5CE0"
      fontSize="14"
      fontWeight="700"
    >
      ₹
    </text>
    <path
      d="M34 16L52 22.8V36.8C52 48.6 44 57.2 34 61.5C24 57.2 16 48.6 16 36.8V22.8L34 16Z"
      fill="var(--surface)"
      stroke="var(--fg)"
      strokeWidth="1.75"
      strokeLinejoin="round"
    />
    <path
      d="M27.5 38.2L32 42.6L40.8 33.4"
      stroke="#7C5CE0"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Monochrome line-art empty state with one clear flat CTA */
export const CurbEmptyState: React.FC<{
  title: string;
  description: string;
  ctaLabel: string;
  onCta: () => void;
}> = ({ title, description, ctaLabel, onCta }) => (
  <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--border-strong)] bg-[var(--surface)] px-6 py-10 text-center">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg-muted)]">
      <CurbShieldMark variant="mono" className="h-7 w-7" />
    </div>
    <p className="text-sm font-semibold text-[var(--fg)]">{title}</p>
    <p className="mt-1 max-w-sm text-xs text-[var(--fg-muted)]">{description}</p>
    <button
      type="button"
      onClick={onCta}
      className="curb-btn-primary mt-4"
    >
      {ctaLabel}
    </button>
  </div>
);

/** Flat skeleton loader using opacity fade only */
export const CurbTabSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading section">
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="curb-skeleton h-36 lg:col-span-8" />
      <div className="curb-skeleton h-36 lg:col-span-4" />
    </div>
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 xl:grid-cols-6">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="curb-skeleton h-24" />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="curb-skeleton h-52" />
      <div className="curb-skeleton h-52" />
    </div>
  </div>
);

/** Flat virtual bank card (12px radius, 1px border, chip line-art, masked digits, Demo badge) */
export const VirtualBankCard: React.FC<{
  title: string;
  subtitle: string;
  lastFour: string;
  tag: 'Debit' | 'Credit' | 'Bank';
  balanceLabel: string;
  balanceText: string;
  accentHex?: string;
  provenanceLabel?: string;
}> = ({
  title,
  subtitle,
  lastFour,
  tag,
  balanceLabel,
  balanceText,
  provenanceLabel = 'Demo / CSV-imported',
}) => {
  const safeFour = lastFour.replace(/\D/g, '').slice(-4).padStart(4, '0');
  return (
    <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-[4px] border border-[var(--border-strong)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--fg)]">
              {tag}
            </span>
            <span className="rounded-[4px] border border-[var(--border)] bg-[var(--surface-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--fg-muted)]">
              {provenanceLabel}
            </span>
          </div>
          <p className="mt-2 truncate text-sm font-semibold text-[var(--fg)]">{title}</p>
          <p className="truncate text-[11px] text-[var(--fg-muted)]">{subtitle}</p>
        </div>

        {/* Flat monochrome EMV Chip SVG */}
        <svg viewBox="0 0 36 28" fill="none" className="h-7 w-9 shrink-0 text-[var(--fg-muted)]" aria-hidden="true">
          <rect x="1" y="1" width="34" height="26" rx="4" stroke="currentColor" strokeWidth="1.5" />
          <path d="M1 10H35M1 18H35M12 1V27M24 1V27" stroke="currentColor" strokeWidth="1" />
          <rect x="13.5" y="11" width="9" height="6" rx="1" stroke="#7C5CE0" strokeWidth="1.25" />
        </svg>
      </div>

      <div className="mt-4 flex items-end justify-between gap-2 border-t border-[var(--border)] pt-3">
        <p className="font-mono text-xs tracking-[0.2em] text-[var(--fg-muted)]">
          •••• •••• {safeFour}
        </p>
        <div className="text-right">
          <p className="text-[10px] text-[var(--fg-muted)]">{balanceLabel}</p>
          <p className="money-value tabular-nums text-lg font-bold text-[var(--fg)]">{balanceText}</p>
        </div>
      </div>
    </div>
  );
};

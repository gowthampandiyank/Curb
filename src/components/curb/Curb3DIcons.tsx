import React from 'react';
import { KeyRound, Landmark, Lock, Sparkles, TrendingUp, Wallet } from 'lucide-react';

interface IconProps {
  className?: string;
}

/** Flat line-icon replacements matching the strict 1.75-stroke Lucide + 3-color system */
export const BankShield3D: React.FC<IconProps> = ({ className = 'h-6 w-6' }) => (
  <Landmark className={`${className} text-[var(--fg)]`} strokeWidth={1.75} aria-hidden="true" />
);

export const GrowthOrb3D: React.FC<IconProps> = ({ className = 'h-6 w-6' }) => (
  <TrendingUp className={`${className} text-[#7C5CE0]`} strokeWidth={1.75} aria-hidden="true" />
);

export const DeviceLockShield3D: React.FC<IconProps> = ({ className = 'h-6 w-6' }) => (
  <Lock className={`${className} text-[var(--fg)]`} strokeWidth={1.75} aria-hidden="true" />
);

export const WalletVault3D: React.FC<IconProps> = ({ className = 'h-6 w-6' }) => (
  <Wallet className={`${className} text-[#7C5CE0]`} strokeWidth={1.75} aria-hidden="true" />
);

export const KeyMetallic3D: React.FC<IconProps> = ({ className = 'h-6 w-6' }) => (
  <KeyRound className={`${className} text-[var(--fg)]`} strokeWidth={1.75} aria-hidden="true" />
);

export const CurbOrbitLoader: React.FC<{ className?: string; color?: string }> = ({
  className = 'h-5 w-5',
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="var(--border)" strokeWidth="2" />
    <path d="M12 3a9 9 0 0 1 9 9" stroke="#7C5CE0" strokeWidth="2" strokeLinecap="butt" />
  </svg>
);

export const CurbProgressRing: React.FC<{
  className?: string;
  progress?: number;
  color?: string;
  track?: string;
}> = ({ className = 'h-8 w-8', progress = 68 }) => {
  const r = 13;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(5, Math.min(100, progress)) / 100);
  return (
    <svg viewBox="0 0 34 34" className={className} aria-hidden="true">
      <circle cx="17" cy="17" r={r} fill="none" stroke="var(--border)" strokeWidth="3" />
      <circle
        cx="17"
        cy="17"
        r={r}
        fill="none"
        stroke="#7C5CE0"
        strokeWidth="3"
        strokeLinecap="butt"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        transform="rotate(-90 17 17)"
      />
    </svg>
  );
};

export const CurbSparkle: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <Sparkles className={`${className} text-[#7C5CE0]`} strokeWidth={1.75} aria-hidden="true" />
);

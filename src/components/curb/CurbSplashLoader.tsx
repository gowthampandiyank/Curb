import React, { useEffect, useState } from 'react';
import { CurbShieldMark } from './CurbMotionPrimitives';

/**
 * First-boot splash loader ONLY.
 * Uses the flat Curb shield logo tile and fades out in 180ms when ready.
 */
export const CurbSplashLoader: React.FC<{ ready: boolean }> = ({ ready }) => {
  const [minElapsed, setMinElapsed] = useState(false);
  const [forceDone, setForceDone] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setMinElapsed(true), 280);
    const safety = window.setTimeout(() => setForceDone(true), 2500);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(safety);
    };
  }, []);

  const done = forceDone || (ready && minElapsed);

  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setHidden(true), 200);
    return () => window.clearTimeout(t);
  }, [done]);

  if (hidden) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[var(--bg)] transition-opacity duration-150 ${
        done ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      role="status"
      aria-label="Loading Curb"
    >
      <div className="flex flex-col items-center gap-4">
        <CurbShieldMark className="h-12 w-12" variant="tile" />
        <span className="text-sm font-semibold tracking-[0.18em] uppercase text-[var(--fg)]">
          Curb
        </span>
        <div className="h-[2px] w-28 overflow-hidden bg-[var(--border)]">
          <div className="h-full w-1/2 bg-[#7C5CE0]" />
        </div>
      </div>
    </div>
  );
};

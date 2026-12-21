import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useSecurity } from '../../context/SecurityContext';

export const StepUpTotpModal: React.FC = () => {
  const { stepUpOpen, stepUpLabel, closeStepUp, completeStepUp } = useSecurity();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (stepUpOpen) {
      setCode('');
      setError(null);
    }
  }, [stepUpOpen]);

  if (!stepUpOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await completeStepUp(code);
    if (!res.ok) {
      setError(res.error || 'Invalid 6-digit code.');
    }
    setBusy(false);
  };

  return (
    <div
      onClick={closeStepUp}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl border border-[#24242C] bg-[#0F0F12] p-6"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#5EE3A1]/15 text-[#5EE3A1]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#F5F5F7]">Step-Up 2FA Required</h3>
              <p className="text-[11px] text-[#9A9AA6]">5-minute elevation window</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeStepUp}
            className="rounded-lg p-1 text-[#9A9AA6] hover:text-[#F5F5F7]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#9A9AA6]">
          Enter your 6-digit authenticator code to <span className="text-[#F5F5F7]">{stepUpLabel}</span>.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            required
            autoFocus
            placeholder="000000"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.45em] text-[#5EE3A1] placeholder-[#4B4B55] tabular-nums outline-none focus:border-[#5EE3A1]"
          />

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/[0.08] px-3 py-2 text-xs text-red-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={closeStepUp}
              className="flex-1 rounded-full border border-[#24242C] bg-[#1A1A20] px-4 py-2.5 text-xs font-semibold text-[#9A9AA6] hover:text-[#F5F5F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#5EE3A1] px-4 py-2.5 text-xs font-semibold text-[#09090B] hover:bg-[#7EEAB5] disabled:opacity-50"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Verify
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const MismatchAlertModal: React.FC = () => {
  const { alertPreview, clearAlertPreview } = useSecurity();
  if (!alertPreview) return null;

  return (
    <div
      onClick={clearAlertPreview}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl border border-[#F7D469]/35 bg-[#0F0F12] p-6"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                alertPreview.delivered
                  ? 'bg-[#5EE3A1]/15 text-[#5EE3A1]'
                  : 'bg-[#F7D469]/15 text-[#F7D469]'
              }`}
            >
              {alertPreview.delivered ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <Mail className="h-5 w-5" />
              )}
            </span>
            <div>
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                {alertPreview.delivered
                  ? 'Warning Email Alert Sent'
                  : 'Warning Email Alert Preview'}
              </h3>
              <p className="text-[11px] text-[#9A9AA6]">
                To: {alertPreview.to} · {alertPreview.mode === 'webhook' ? 'Webhook delivered' : 'Demo preview / mailto fallback'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearAlertPreview}
            className="rounded-lg p-1 text-[#9A9AA6] hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {alertPreview.note && (
          <p className="mt-3 rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-xs text-[#F7D469]">
            {alertPreview.note}
          </p>
        )}

        <div className="mt-3 space-y-2 rounded-2xl border border-[#24242C] bg-[#0B0B0E] p-3.5 text-xs">
          <p className="font-semibold text-[#F5F5F7]">{alertPreview.subject}</p>
          <pre className="whitespace-pre-wrap font-sans leading-relaxed text-[#9A9AA6]">
            {alertPreview.body}
          </pre>
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {alertPreview.mailtoHref && (
            <a
              href={alertPreview.mailtoHref}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F7D469] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#FDE68A]"
            >
              <Mail className="h-3.5 w-3.5" />
              Open Mail Draft
            </a>
          )}
          <button
            type="button"
            onClick={clearAlertPreview}
            className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

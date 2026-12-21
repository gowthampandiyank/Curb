import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  Mail,
  Menu,
  QrCode,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useSecurity, type SecurityState } from '../../context/SecurityContext';
import { ThemeToggle } from '../../context/ThemeContext';
import { LOGIN_SECURITY_ENABLED } from '../../lib/securityConfig';
import { CurbAvatar, CurbShieldMark } from './CurbMotionPrimitives';

const FAQ_ITEMS = [
  {
    q: 'Are my real bank passwords or card CVVs stored?',
    a: 'No. Curb demo accounts use user-entered or CSV-imported statement data and store only masked last-four digits (XXXX1234).',
  },
  {
    q: 'How does the theme mode work?',
    a: 'Choose Light, Dark, or System in the navbar or Settings. Both modes share the exact same layout, spacing, and 3-color palette (#16161D, #FFFFFF, #7C5CE0).',
  },
  {
    q: 'When does 6-digit 2FA trigger?',
    a: 'When security is enabled, Google Sign-In is the primary login without CAPTCHA or security questions. 2FA triggers only on a new device and sensitive actions like exports or account deletion.',
  },
  {
    q: 'Does Curb work on mobile and offline?',
    a: 'Yes. Curb installs as a PWA with safe-area mobile navigation, encrypted local browser storage, and offline entry queuing.',
  },
];

const PhoneMockup: React.FC = () => (
  <div className="mx-auto w-full max-w-[320px] rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface)] p-4">
    <div className="mx-auto mb-3 h-1.5 w-14 rounded-[4px] bg-[var(--border-strong)]" />
    <div className="space-y-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--fg)]">Hello, Gowtham</p>
          <p className="text-[11px] text-[var(--fg-muted)]">Safe Vault · Active</p>
        </div>
        <CurbAvatar name="Gowtham" size="md" />
      </div>

      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-[var(--fg-muted)]">Total Balance (INR)</span>
          <span className="rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--fg-muted)]">
            Demo data
          </span>
        </div>
        <p className="mt-1 tabular-nums text-2xl font-bold text-[var(--fg)]">₹2,45,600</p>
        <div className="mt-2 inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-strong)] px-2 py-0.5 text-[10px] font-semibold text-[var(--fg)]">
          <Check className="h-3 w-3" strokeWidth={1.75} />
          On Track
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          { label: 'Loan', icon: Landmark },
          { label: 'Bill', icon: Receipt },
          { label: 'UPI', icon: Smartphone },
          { label: 'Transfer', icon: ArrowLeftRight },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="space-y-1">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]">
                <Icon className="h-4 w-4" strokeWidth={1.75} />
              </div>
              <span className="block text-[10px] text-[var(--fg-muted)]">{item.label}</span>
            </div>
          );
        })}
      </div>

      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between rounded-[6px] border border-[var(--border)] px-3 py-2">
          <div>
            <p className="text-xs font-semibold text-[var(--fg)]">Electricity Bill</p>
            <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-[var(--fg-muted)]">
              <Check className="h-3 w-3" strokeWidth={1.75} /> Paid
            </span>
          </div>
          <span className="tabular-nums text-xs font-semibold text-[var(--fg)]">₹2,850</span>
        </div>

        <div className="flex items-center justify-between rounded-[6px] border border-[#7C5CE0] px-3 py-2">
          <div>
            <p className="text-xs font-semibold text-[var(--fg)]">Loan EMI</p>
            <span className="mt-0.5 inline-flex items-center gap-1 rounded-[4px] bg-[#7C5CE0] px-1.5 py-0.5 text-[10px] font-semibold text-white">
              <Clock className="h-3 w-3" strokeWidth={1.75} /> Due soon
            </span>
          </div>
          <span className="tabular-nums text-xs font-semibold text-[var(--fg)]">₹12,500</span>
        </div>
      </div>
    </div>
  </div>
);

const FeatureScreenshots: React.FC = () => (
  <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
    {/* Screenshot 1: Calendar & Safe-to-Spend */}
    <article className="bento-card flex flex-col p-5 space-y-4">
      <div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--fg)]">December 2026</span>
          <CalendarClock className="h-4 w-4 text-[#7C5CE0]" strokeWidth={1.75} />
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] tabular-nums">
          {Array.from({ length: 14 }, (_, i) => {
            const d = i + 1;
            const active = d === 5 || d === 12;
            const overdue = d === 9;
            return (
              <div
                key={d}
                className={`rounded-[4px] border py-1 font-medium ${
                  active
                    ? 'border-[#7C5CE0] bg-[#7C5CE0] text-white'
                    : overdue
                      ? 'border-[var(--inverse-bg)] bg-[var(--inverse-bg)] text-[var(--inverse-fg)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]'
                }`}
              >
                {d}
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between border-t border-[var(--border)] pt-2 text-[11px]">
          <span className="text-[var(--fg-muted)]">Safe-to-Spend / day</span>
          <span className="tabular-nums font-bold text-[var(--fg)]">₹1,420</span>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-[var(--fg)]">Spending Calendar &amp; Safe-to-Spend</h3>
        <p className="mt-1 text-xs text-[var(--fg-muted)] leading-relaxed">
          Click any date to filter expenses, check overdue dues, and monitor your daily spending limit.
        </p>
      </div>
    </article>

    {/* Screenshot 2: Quick Pay & Loans */}
    <article className="bento-card flex flex-col p-5 space-y-4">
      <div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--fg)]">Quick Pay &amp; EMIs</span>
          <Landmark className="h-4 w-4 text-[#7C5CE0]" strokeWidth={1.75} />
        </div>
        <div className="flex items-center justify-between rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <span className="text-xs text-[var(--fg)]">Car Loan EMI</span>
          <span className="inline-flex items-center gap-1 rounded-[4px] bg-[#7C5CE0] px-1.5 py-0.5 text-[10px] font-semibold text-white">
            <Clock className="h-3 w-3" strokeWidth={1.75} /> Due soon
          </span>
        </div>
        <div className="flex items-center justify-between rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <span className="text-xs text-[var(--fg)]">Credit Card Bill</span>
          <span className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--inverse-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--inverse-fg)]">
            <AlertTriangle className="h-3 w-3" strokeWidth={1.75} /> Overdue
          </span>
        </div>
        <div className="flex items-center justify-between rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2">
          <span className="text-xs text-[var(--fg)]">Broadband</span>
          <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--fg)]">
            <Check className="h-3 w-3" strokeWidth={1.75} /> Paid
          </span>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-[var(--fg)]">Quick Pay Hub &amp; Loan Tracking</h3>
        <p className="mt-1 text-xs text-[var(--fg-muted)] leading-relaxed">
          Pay bills via UPI deep-links, track partial EMIs, and clear overdue items without color guesswork.
        </p>
      </div>
    </article>

    {/* Screenshot 3: AI Advisor & Radar */}
    <article className="bento-card flex flex-col p-5 space-y-4">
      <div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--fg)]">AI Advisor &amp; Radar</span>
          <Sparkles className="h-4 w-4 text-[#7C5CE0]" strokeWidth={1.75} />
        </div>
        <div className="rounded-[6px] border border-[var(--border)] bg-[var(--surface)] p-2.5">
          <p className="text-[11px] font-medium text-[var(--fg)]">Subscription leak detected</p>
          <p className="mt-0.5 tabular-nums text-[10px] text-[var(--fg-muted)]">2 recurring apps · ₹1,298 / mo</p>
        </div>
        <div className="rounded-[6px] border border-[#7C5CE0] bg-[var(--surface)] p-2.5">
          <p className="text-[11px] font-medium text-[var(--fg)]">Suggested daily cap: ₹1,100</p>
          <p className="mt-0.5 text-[10px] text-[var(--fg-muted)]">Not financial advice · Server-side</p>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-[var(--fg)]">Self-Control &amp; Private AI Guidance</h3>
        <p className="mt-1 text-xs text-[var(--fg-muted)] leading-relaxed">
          Detect silent subscription leaks, enforce 24/48h impulse cool-offs, and get consent-gated AI plans.
        </p>
      </div>
    </article>
  </div>
);

export const PreLoginGate: React.FC = () => {
  const {
    security,
    deviceBlocked,
    deviceBlockReason,
    deviceId,
    browserSessionId,
    securityFetch,
    applySessionUpdate,
    loginWithGoogle,
    loginWithEmail,
    signOutVault,
    clearDeviceBlock,
  } = useSecurity();

  const [authTab, setAuthTab] = useState<'google' | 'email'>('google');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ownerHint, setOwnerHint] = useState<string | null>(null);
  const [hasOwner, setHasOwner] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Step 2 New-Device 2FA
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [manualKey, setManualKey] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');

  // Device takeover
  const [showTakeover, setShowTakeover] = useState(false);
  const [takeoverEmail, setTakeoverEmail] = useState('');
  const [takeoverAnswer, setTakeoverAnswer] = useState('');
  const [takeoverTotp, setTakeoverTotp] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/security/owner-status')
      .then((r) => r.json())
      .then((d: { hasOwner?: boolean; maskedOwnerEmail?: string | null }) => {
        setHasOwner(Boolean(d.hasOwner));
        setOwnerHint(d.maskedOwnerEmail || null);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (
      security &&
      security.questionVerified &&
      !security.totpEnabled &&
      !qrDataUrl &&
      !busy
    ) {
      (async () => {
        try {
          const res = await securityFetch('/api/security/totp/enroll', { method: 'POST' });
          if (res.ok) {
            const data = (await res.json()) as { qrDataUrl: string; manualKey: string };
            setQrDataUrl(data.qrDataUrl);
            setManualKey(data.manualKey);
          }
        } catch {
          // ignore
        }
      })();
    }
  }, [security, qrDataUrl, busy, securityFetch]);

  const handleGoogleLogin = async () => {
    setBusy(true);
    setError(null);
    const res = await loginWithGoogle({});
    if (!res.ok) {
      setError(res.error || 'Google Sign-In failed.');
    }
    setBusy(false);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await loginWithEmail(email, password, {});
    if (!res.ok) {
      setError(res.error || 'Sign-in failed.');
    }
    setBusy(false);
  };

  const handleTotpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const endpoint = useRecovery ? '/api/security/recovery/consume' : '/api/security/totp/verify';
      const res = await securityFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ code: useRecovery ? recoveryCode : totpCode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        state?: SecurityState;
        error?: string;
      };
      if (!res.ok || !data.state) {
        setError(data.error || (useRecovery ? 'Invalid recovery code.' : 'Invalid 6-digit code.'));
        return;
      }
      setTotpCode('');
      setRecoveryCode('');
      applySessionUpdate(data.state);
    } finally {
      setBusy(false);
    }
  };

  if (deviceBlocked) {
    const handleTakeover = async (e: React.FormEvent) => {
      e.preventDefault();
      setBusy(true);
      setError(null);
      try {
        const res = await securityFetch('/api/security/session/takeover', {
          method: 'POST',
          body: JSON.stringify({
            email: takeoverEmail,
            securityAnswer: takeoverAnswer,
            totpCode: takeoverTotp,
            deviceId,
            browserSessionId,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          state?: SecurityState;
          sessionToken?: string;
          error?: string;
        };
        if (!res.ok || !data.state) {
          setError(data.error || 'Could not release previous session.');
          return;
        }
        clearDeviceBlock();
        applySessionUpdate(data.state, data.sessionToken);
      } finally {
        setBusy(false);
      }
    };

    return (
      <div
        data-curb-flat="true"
        className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-4 text-[var(--fg)]"
      >
        <div className="bento-card w-full max-w-md p-6 space-y-4">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-6 w-6 text-[var(--fg)]" strokeWidth={1.75} />
            <div>
              <h1 className="text-lg font-bold text-[var(--fg)]">Single-Device Lock Active</h1>
              <p className="text-xs text-[var(--fg-muted)]">Another session is currently active</p>
            </div>
          </div>
          <p className="rounded-[6px] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs text-[var(--fg-muted)]">
            {deviceBlockReason ||
              'Curb permits only one active browser tab or device session at a time.'}
          </p>
          {!showTakeover ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowTakeover(true)}
                className="curb-btn-primary w-full"
              >
                Verify 2FA to Transfer Lock Here
              </button>
              <button
                type="button"
                onClick={() => void signOutVault()}
                className="curb-btn-secondary w-full"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <form onSubmit={handleTakeover} className="space-y-3">
              <input
                type="email"
                required
                placeholder="Registered email"
                value={takeoverEmail}
                onChange={(e) => setTakeoverEmail(e.target.value)}
                className="curb-input w-full px-3 text-sm"
              />
              <input
                type="password"
                required
                placeholder="Security answer"
                value={takeoverAnswer}
                onChange={(e) => setTakeoverAnswer(e.target.value)}
                className="curb-input w-full px-3 text-sm"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="6-digit TOTP"
                value={takeoverTotp}
                onChange={(e) => setTakeoverTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="curb-input w-full px-3 text-center font-mono text-base tracking-[0.3em]"
              />
              {error && <p className="text-xs text-[var(--fg)] font-medium">{error}</p>}
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className="curb-btn-primary flex-1">
                  Transfer Lock
                </button>
                <button
                  type="button"
                  onClick={() => setShowTakeover(false)}
                  className="curb-btn-secondary flex-1"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  // New-Device 2FA Challenge Panel (shown ONLY when security is active & device unrecognized)
  if (security) {
    return (
      <div
        data-curb-flat="true"
        className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] p-4 text-[var(--fg)]"
      >
        <div className="bento-card w-full max-w-md p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CurbShieldMark className="h-8 w-8" variant="tile" />
              <div>
                <h1 className="text-base font-bold text-[var(--fg)]">Curb Verification</h1>
                <p className="text-xs text-[var(--fg-muted)]">Step 2/2 · New Device</p>
              </div>
            </div>
            <ThemeToggle compact />
          </div>

          <form onSubmit={handleTotpSubmit} className="space-y-4">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
                <QrCode className="h-4 w-4 text-[#7C5CE0]" strokeWidth={1.75} />
                {security.totpEnabled
                  ? 'Enter 6-Digit Authenticator Code'
                  : 'Enroll Authenticator App (TOTP)'}
              </h2>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                {security.totpEnabled
                  ? 'Verify your TOTP code to unlock this new device.'
                  : 'Scan this QR code with Google Authenticator, Authy, or 1Password.'}
              </p>
            </div>

            {!security.totpEnabled && (
              <div className="flex flex-col items-center rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] p-4">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="TOTP QR Code"
                    className="h-44 w-44 rounded-[6px] border border-[var(--border)] bg-white p-2"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)]">
                    <Loader2 className="h-5 w-5 text-[#7C5CE0]" />
                  </div>
                )}
                {manualKey && (
                  <div className="mt-3 w-full rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-center">
                    <span className="block text-[10px] text-[var(--fg-muted)]">Manual secret</span>
                    <code className="font-mono text-xs tracking-wider text-[var(--fg)] select-all">
                      {manualKey}
                    </code>
                  </div>
                )}
              </div>
            )}

            {useRecovery ? (
              <input
                type="text"
                required
                autoFocus
                placeholder="XXXX-XXXX"
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value.toUpperCase().slice(0, 9))}
                className="curb-input w-full px-4 text-center font-mono text-lg font-bold tracking-[0.2em]"
              />
            ) : (
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                autoFocus
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="curb-input w-full px-4 text-center font-mono text-2xl font-bold tracking-[0.4em]"
              />
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-3 text-xs text-[var(--fg)]">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || (useRecovery ? recoveryCode.trim().length < 8 : totpCode.length !== 6)}
              className="curb-btn-primary w-full disabled:opacity-60"
            >
              {useRecovery ? 'Verify Recovery Code & Unlock' : 'Unlock Vault'}
            </button>

            {security.totpEnabled && (
              <button
                type="button"
                onClick={() => {
                  setUseRecovery((v) => !v);
                  setError(null);
                }}
                className="curb-btn-ghost w-full text-xs text-[#7C5CE0]"
              >
                {useRecovery ? 'Use 6-digit Authenticator code instead' : 'Use a one-time recovery code'}
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={() => void signOutVault()}
            className="curb-btn-secondary w-full text-xs"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-curb-flat="true"
      className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--fg)]"
    >
      {/* Public Site Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 md:px-6">
          <a href="#hero" className="flex items-center gap-2.5 shrink-0">
            <CurbShieldMark className="h-8 w-8" variant="tile" />
            <span className="text-lg font-bold tracking-tight text-[var(--fg)]">Curb</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--fg-muted)]">
            <a href="#features" className="text-[var(--fg)]">
              Features
            </a>
            <a href="#security" className="text-[var(--fg)]">
              Security
            </a>
            <a href="#faq" className="text-[var(--fg)]">
              FAQ
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              className="curb-btn-secondary text-sm"
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => void handleGoogleLogin()}
              className="curb-btn-primary text-sm"
            >
              Get started
            </button>
          </div>

          {/* Mobile Hamburger Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
            className="flex md:hidden h-11 w-11 items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--fg)]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" strokeWidth={1.75} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {/* Mobile Hamburger Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-1">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-[6px] px-2 text-sm font-medium text-[var(--fg)]"
              >
                Features
              </a>
              <a
                href="#security"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-[6px] px-2 text-sm font-medium text-[var(--fg)]"
              >
                Security
              </a>
              <a
                href="#faq"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-[6px] px-2 text-sm font-medium text-[var(--fg)]"
              >
                FAQ
              </a>
            </div>
            <div className="border-t border-[var(--border)] pt-3">
              <ThemeToggle fullWidth />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void handleGoogleLogin();
                }}
                className="curb-btn-secondary w-full"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void handleGoogleLogin();
                }}
                className="curb-btn-primary w-full"
              >
                Get started
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section
          id="hero"
          className="mx-auto grid max-w-[1440px] grid-cols-1 items-center gap-10 px-4 py-12 md:grid-cols-12 md:px-6 md:py-20"
        >
          <div className="md:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-[4px] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-1 text-xs font-medium text-[var(--fg)]">
              <Lock className="h-3.5 w-3.5 text-[#7C5CE0]" strokeWidth={1.75} />
              {LOGIN_SECURITY_ENABLED
                ? 'Private personal finance vault · INR'
                : 'Reference login page · Security paused'}
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-[var(--fg)] sm:text-5xl leading-[1.08]">
              Discipline, but{' '}
              <span className="text-[#7C5CE0]">smarter.</span>
            </h1>

            <p className="max-w-lg text-base text-[var(--fg-muted)] leading-relaxed">
              Track Indian Rupee bank accounts, salary, spending calendar, loan EMIs, family bills,
              and savings goals in one distraction-free flat workspace.
            </p>

            {/* Clean Login Card */}
            <div className="bento-card max-w-md p-5 space-y-3">
              {authTab === 'google' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGoogleLogin()}
                  className="curb-btn-primary w-full disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
                  )}
                  {busy ? 'Opening Curb…' : 'Continue with Google'}
                </button>
              ) : (
                <form onSubmit={handleEmailLogin} className="space-y-3">
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]"
                      strokeWidth={1.75}
                    />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Registered email"
                      className="curb-input w-full pl-9 pr-3 text-sm"
                    />
                  </div>
                  <div className="relative">
                    <KeyRound
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]"
                      strokeWidth={1.75}
                    />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required={LOGIN_SECURITY_ENABLED}
                      placeholder="Password"
                      className="curb-input w-full pl-9 pr-3 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="curb-btn-primary w-full disabled:opacity-60"
                  >
                    {hasOwner ? 'Log in' : 'Get started'}
                  </button>
                </form>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab((t) => (t === 'google' ? 'email' : 'google'));
                    setError(null);
                  }}
                  className="curb-btn-ghost px-0 text-xs text-[#7C5CE0]"
                >
                  {authTab === 'google' ? 'Use email + password' : 'Back to Google Sign-In'}
                </button>
                {hasOwner && ownerHint && (
                  <span className="truncate text-[11px] text-[var(--fg-muted)]">{ownerHint}</span>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-2.5 text-xs text-[var(--fg)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{error}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Flat Phone Mockup */}
          <div className="md:col-span-6">
            <PhoneMockup />
          </div>
        </section>

        {/* 3 Feature Screenshots */}
        <section
          id="features"
          className="border-t border-[var(--border)] bg-[var(--surface)] py-14"
        >
          <div className="mx-auto max-w-[1440px] space-y-8 px-4 md:px-6">
            <div className="max-w-xl">
              <h2 className="text-2xl font-bold tracking-tight text-[var(--fg)]">
                Built for calm money habits
              </h2>
              <p className="mt-2 text-sm text-[var(--fg-muted)]">
                One 3-color flat interface across desktop, tablet, and mobile. Zero visual clutter.
              </p>
            </div>
            <FeatureScreenshots />
          </div>
        </section>

        {/* Security Section */}
        <section
          id="security"
          className="border-t border-[var(--border)] py-14"
        >
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 md:grid-cols-3 md:px-6">
            {[
              {
                icon: ShieldCheck,
                title: 'Google Sign-In + New-Device 2FA',
                desc: 'Streamlined primary login with 6-digit TOTP only on new devices or sensitive actions.',
              },
              {
                icon: Lock,
                title: 'Masked & Encrypted Data',
                desc: 'Only masked digits (XXXX1234) are stored. Local ledger state is encrypted via AES-GCM.',
              },
              {
                icon: Sparkles,
                title: 'Server-Side AI with Consent',
                desc: 'All Gemini requests run strictly on the server after explicit first-use consent.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="bento-card p-6 space-y-2.5">
                  <Icon className="h-5 w-5 text-[#7C5CE0]" strokeWidth={1.75} />
                  <h3 className="text-sm font-semibold text-[var(--fg)]">{item.title}</h3>
                  <p className="text-xs text-[var(--fg-muted)] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="border-t border-[var(--border)] py-14">
          <div className="mx-auto max-w-3xl space-y-6 px-4 md:px-6">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--fg)]">
              Frequently asked questions
            </h2>
            <div className="divide-y divide-[var(--border)] rounded-[12px] border border-[var(--border)]">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      aria-expanded={open}
                      className="flex min-h-[52px] w-full items-center justify-between gap-4 px-5 py-3 text-left text-sm font-medium text-[var(--fg)]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[var(--fg-muted)] ${
                          open ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.75}
                      />
                    </button>
                    {open && (
                      <div className="px-5 pb-4 text-xs text-[var(--fg-muted)] leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] py-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 text-xs text-[var(--fg-muted)] md:px-6">
          <div className="flex items-center gap-2">
            <CurbShieldMark className="h-5 w-5" variant="mono" />
            <span>Curb · Personal Finance &amp; Self-Control (INR)</span>
          </div>
          <span>Demo data only · No bank passwords or CVVs stored</span>
        </div>
      </footer>
    </div>
  );
};

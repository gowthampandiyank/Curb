import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Edit3,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { useSecurity, type SecurityState } from '../../context/SecurityContext';
import { ThemeToggle } from '../../context/ThemeContext';
import { CurbAvatar } from './CurbMotionPrimitives';

interface AuditRow {
  id: string;
  eventType: string;
  severity: 'info' | 'warning' | 'critical';
  detail: string;
  deviceSummary: string;
  createdAt: string;
}

const FILTER_CHIPS = [
  { id: 'all', label: 'All Events' },
  { id: 'warnings', label: 'Warnings & Critical' },
  { id: 'blocked', label: 'Blocked Sessions' },
  { id: '2fa', label: '2FA & Vault' },
  { id: 'logins', label: 'Logins' },
] as const;

const SEVERITY_STYLE: Record<AuditRow['severity'], string> = {
  info: 'curb-badge-paid',
  warning: 'curb-badge-due',
  critical: 'curb-badge-overdue',
};

export const CurbAuditLogTab: React.FC = () => {
  const {
    security,
    securityFetch,
    requireStepUp,
    applySessionUpdate,
    signOutVault,
    isElevated,
    idleSecondsLeft,
  } = useSecurity();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<(typeof FILTER_CHIPS)[number]['id']>('all');
  const [query, setQuery] = useState('');

  const [editingBankEmail, setEditingBankEmail] = useState(false);
  const [bankEmailDraft, setBankEmailDraft] = useState(security?.expectedBankAccountEmail || '');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);

  const [recoveryRemaining, setRecoveryRemaining] = useState<number | null>(null);
  const [generatedCodes, setGeneratedCodes] = useState<string[] | null>(null);
  const [generatingCodes, setGeneratingCodes] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await securityFetch('/api/security/audit-logs');
      if (!res.ok) {
        setError('Could not load server audit logs.');
        return;
      }
      const data = (await res.json()) as { logs: AuditRow[] };
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch {
      setError('Network error loading audit logs.');
    } finally {
      setLoading(false);
    }
  }, [securityFetch]);

  const fetchRecoveryStatus = useCallback(async () => {
    try {
      const res = await securityFetch('/api/security/recovery/status');
      if (res.ok) {
        const data = (await res.json()) as { remaining: number };
        setRecoveryRemaining(data.remaining);
      }
    } catch {
      // ignore
    }
  }, [securityFetch]);

  useEffect(() => {
    void fetchLogs();
    void fetchRecoveryStatus();
  }, [fetchLogs, fetchRecoveryStatus]);

  const handleGenerateRecoveryCodes = () => {
    requireStepUp('generate one-time 2FA recovery codes', async () => {
      setGeneratingCodes(true);
      setCopiedCodes(false);
      try {
        const res = await securityFetch('/api/security/recovery/generate', { method: 'POST' });
        if (res.ok) {
          const data = (await res.json()) as { codes: string[]; remaining: number };
          setGeneratedCodes(data.codes);
          setRecoveryRemaining(data.remaining);
          void fetchLogs();
        }
      } finally {
        setGeneratingCodes(false);
      }
    });
  };

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((row) => {
      if (filter === 'warnings' && row.severity === 'info') return false;
      if (
        filter === 'blocked' &&
        !row.eventType.includes('blocked') &&
        !row.eventType.includes('mismatch')
      ) {
        return false;
      }
      if (
        filter === '2fa' &&
        !row.eventType.includes('totp') &&
        !row.eventType.includes('vault') &&
        !row.eventType.includes('reveal') &&
        !row.eventType.includes('security_q')
      ) {
        return false;
      }
      if (filter === 'logins' && !row.eventType.includes('login') && !row.eventType.includes('captcha')) {
        return false;
      }
      if (q) {
        return `${row.eventType} ${row.detail} ${row.deviceSummary}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [logs, filter, query]);

  const counts = useMemo(() => {
    return {
      total: logs.length,
      critical: logs.filter((l) => l.severity === 'critical').length,
      blocked: logs.filter((l) => l.eventType.includes('blocked')).length,
      mismatches: logs.filter((l) => l.eventType.includes('mismatch')).length,
    };
  }, [logs]);

  const handleSaveBankEmail = async () => {
    setSavingEmail(true);
    setEmailMsg(null);
    try {
      const res = await securityFetch('/api/security/bank-email', {
        method: 'POST',
        body: JSON.stringify({ email: bankEmailDraft }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        state?: SecurityState;
        error?: string;
      };
      if (!res.ok || !data.state) {
        setEmailMsg(data.error || 'Failed to update expected bank email.');
        return;
      }
      applySessionUpdate(data.state);
      setEditingBankEmail(false);
      setEmailMsg('Updated expectedBankAccountEmail.');
      void fetchLogs();
    } finally {
      setSavingEmail(false);
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Profile & Theme Preference */}
      <section className="bento-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <CurbAvatar name={security?.registeredLoginEmail || 'Curb User'} size="lg" />
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--fg)]">Profile &amp; Appearance</h2>
            <p className="truncate text-xs text-[var(--fg-muted)]">
              {security?.registeredLoginEmail || 'Preview mode'} · Same flat layout in Light &amp; Dark
            </p>
          </div>
        </div>
        <div className="w-full sm:w-auto">
          <ThemeToggle />
        </div>
      </section>

      {/* Security Posture Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="bento-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#5EE3A1]/15 text-[#5EE3A1]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-[#F5F5F7]">Identity & Single-Device Profile</h2>
                <p className="text-xs text-[#9A9AA6]">
                  Enforced server-side via PostgreSQL session registry &amp; TOTP step-up.
                </p>
              </div>
            </div>
            <span className="rounded-full border border-[#5EE3A1]/30 bg-[#5EE3A1]/10 px-3 py-1 text-[11px] font-semibold text-[#5EE3A1]">
              singleDeviceOnly: true
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3.5">
              <span className="text-[11px] text-[#9A9AA6]">Registered Login Email</span>
              <p className="mt-1 truncate text-sm font-semibold text-[#F5F5F7]">
                {security?.registeredLoginEmail || '—'}
              </p>
              <p className="mt-0.5 text-[10px] text-[#5EE3A1]">Social OAuth providers blocked</p>
            </div>

            <div className="rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-[#9A9AA6]">Expected Bank Account Email</span>
                {!editingBankEmail && (
                  <button
                    type="button"
                    onClick={() => {
                      requireStepUp('update expected bank account email', () => {
                        setBankEmailDraft(security?.expectedBankAccountEmail || '');
                        setEditingBankEmail(true);
                      });
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#C4A5F5] hover:underline"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                )}
              </div>
              {editingBankEmail ? (
                <div className="mt-1.5 flex items-center gap-1.5">
                  <input
                    type="email"
                    value={bankEmailDraft}
                    onChange={(e) => setBankEmailDraft(e.target.value)}
                    className="w-full rounded-lg border border-[#24242C] bg-[#0F0F12] px-2.5 py-1 text-xs text-[#F5F5F7] outline-none focus:border-[#C4A5F5]"
                  />
                  <button
                    type="button"
                    disabled={savingEmail}
                    onClick={() => void handleSaveBankEmail()}
                    className="rounded-lg bg-[#5EE3A1] p-1.5 text-[#09090B]"
                    aria-label="Save"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBankEmail(false)}
                    className="rounded-lg border border-[#24242C] p-1.5 text-[#9A9AA6]"
                    aria-label="Cancel"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <p className="mt-1 truncate text-sm font-semibold text-[#F5F5F7]">
                  {security?.expectedBankAccountEmail || '—'}
                </p>
              )}
              {emailMsg && <p className="mt-1 text-[10px] text-[#F7D469]">{emailMsg}</p>}
            </div>
          </div>
        </section>

        <section className="bento-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#9A9AA6]">
            <Smartphone className="h-4 w-4 text-[#C4A5F5]" />
            Active Session Binding
          </div>
          <div className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#9A9AA6]">Device</span>
              <span className="font-medium text-[#F5F5F7]">{security?.userAgentSummary}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9A9AA6]">Device ID</span>
              <span className="font-mono text-[#C4A5F5] tabular-nums">
                {security?.deviceId.slice(0, 12)}…
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9A9AA6]">Step-Up 2FA</span>
              <span className={isElevated ? 'font-semibold text-[#5EE3A1]' : 'text-[#F7D469]'}>
                {isElevated ? 'Active (5m window)' : 'Code required for actions'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9A9AA6]">Auto-Lock Timer</span>
              <span className="font-mono text-[#F5F5F7] tabular-nums">
                {formatTimer(idleSecondsLeft)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* One-Time 2FA Recovery Codes */}
      <section className="bento-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F7]">
              <KeyRound className="h-4 w-4 text-[#F7D469]" />
              One-Time 2FA Recovery Codes
            </h3>
            <p className="text-xs text-[#9A9AA6]">
              Single-use backup codes stored as salted cryptographic hashes on the server.{' '}
              {recoveryRemaining !== null && (
                <strong className="text-[#5EE3A1] tabular-nums">
                  {recoveryRemaining} unused
                </strong>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {generatedCodes && (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(generatedCodes.join('\n'));
                  setCopiedCodes(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#24242C] bg-[#1A1A20] px-3 py-1.5 text-xs font-semibold text-[#F5F5F7]"
              >
                {copiedCodes ? <Check className="h-3.5 w-3.5 text-[#5EE3A1]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCodes ? 'Copied' : 'Copy All'}
              </button>
            )}
            <button
              type="button"
              disabled={generatingCodes}
              onClick={handleGenerateRecoveryCodes}
              className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#09090B] hover:opacity-90 disabled:opacity-60"
            >
              {generatingCodes ? 'Generating…' : recoveryRemaining ? 'Regenerate 8 Codes' : 'Generate 8 Codes'}
            </button>
          </div>
        </div>

        {generatedCodes && (
          <div className="rounded-2xl border border-[#F7D469]/35 bg-[#F7D469]/[0.07] p-4 space-y-2">
            <p className="text-[11px] font-medium text-[#F7D469]">
              Save these codes now — they are shown only once and cannot be retrieved later.
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {generatedCodes.map((c) => (
                <code
                  key={c}
                  className="rounded-xl border border-[#24242C] bg-[#0F0F12] px-3 py-1.5 text-center font-mono text-xs font-semibold text-[#F5F5F7] select-all"
                >
                  {c}
                </code>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="bento-card p-4">
          <span className="text-[11px] text-[#9A9AA6]">Logged Events</span>
          <p className="mt-1 text-2xl font-bold text-[#F5F5F7] tabular-nums">{counts.total}</p>
        </div>
        <div className="bento-card p-4">
          <span className="text-[11px] text-[#9A9AA6]">Critical Alerts</span>
          <p className="mt-1 text-2xl font-bold text-red-300 tabular-nums">{counts.critical}</p>
        </div>
        <div className="bento-card p-4">
          <span className="text-[11px] text-[#9A9AA6]">Blocked Sessions</span>
          <p className="mt-1 text-2xl font-bold text-[#F7D469] tabular-nums">{counts.blocked}</p>
        </div>
        <div className="bento-card p-4">
          <span className="text-[11px] text-[#9A9AA6]">Email Mismatches</span>
          <p className="mt-1 text-2xl font-bold text-[#C4A5F5] tabular-nums">{counts.mismatches}</p>
        </div>
      </div>

      {/* Audit Log Feed */}
      <section className="bento-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#F5F5F7]">
              <KeyRound className="h-4 w-4 text-[#C4A5F5]" />
              Security Audit Log
            </h3>
            <p className="text-xs text-[#9A9AA6]">
              Redacted trail of logins, CAPTCHA/question failures, email mismatches, 2FA checks, and blocked browsers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchLogs()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#24242C] bg-[#1A1A20] px-3.5 py-1.5 text-xs font-semibold text-[#F5F5F7] hover:bg-[#24242C]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A9AA6]" />
            <input
              type="text"
              placeholder="Filter events, device, or detail..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] py-2 pl-9 pr-3 text-xs text-[#F5F5F7] placeholder-[#9A9AA6] outline-none focus:border-[#C4A5F5]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FILTER_CHIPS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilter(c.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  filter === c.id
                    ? 'bg-white text-[#09090B]'
                    : 'border border-[#24242C] bg-[#1A1A20] text-[#9A9AA6] hover:text-[#F5F5F7]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-3 flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/[0.08] px-3 py-2 text-xs text-red-200">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {loading && logs.length === 0 ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-[#1A1A20]" />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#9A9AA6]">
            No security events match this filter yet.
          </div>
        ) : (
          <div className="divide-y divide-[#24242C]">
            {filteredLogs.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${SEVERITY_STYLE[row.severity]}`}
                  >
                    {row.severity === 'critical' ? (
                      <ShieldAlert className="h-4 w-4" />
                    ) : row.eventType.includes('lock') ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-mono text-[11px] font-semibold text-[#F5F5F7]">
                        {row.eventType}
                      </code>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${SEVERITY_STYLE[row.severity]}`}
                      >
                        {row.severity}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#9A9AA6]">{row.detail}</p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-[11px] text-[#F5F5F7] tabular-nums">
                    {new Date(row.createdAt).toLocaleString('en-IN')}
                  </p>
                  <p className="text-[10px] text-[#9A9AA6]">{row.deviceSummary}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sensitive Action: Delete Account & Data (requires 2FA step-up) */}
      <section className="bento-card border-[#FB7185]/35 bg-[#FB7185]/[0.04] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F7]">
              <AlertTriangle className="h-4 w-4 text-[#FB7185]" />
              Delete Account &amp; Data
            </h3>
            <p className="mt-1 text-xs text-[#9A9AA6]">
              Permanently deletes your server profile, sessions, and encrypted local cache. Protected by 6-digit TOTP 2FA.
            </p>
          </div>
          {!confirmDeleteOpen ? (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#FB7185]/45 bg-[#FB7185]/15 px-4 py-2 text-xs font-semibold text-[#FB7185] transition hover:bg-[#FB7185]/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Account
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => {
                  requireStepUp('permanently delete your account and data', () => {
                    void (async () => {
                      setDeletingAccount(true);
                      try {
                        const res = await securityFetch('/api/security/account', {
                          method: 'DELETE',
                        });
                        if (res.ok) {
                          localStorage.removeItem('curb_finance_state_v1');
                          localStorage.removeItem('curb_finance_state_enc_v1');
                          localStorage.removeItem('curb_ai_consent_v1');
                          await signOutVault();
                        }
                      } finally {
                        setDeletingAccount(false);
                        setConfirmDeleteOpen(false);
                      }
                    })();
                  });
                }}
                className="min-h-[44px] rounded-full bg-[#FB7185] px-4 py-2 text-xs font-semibold text-[#09090B] disabled:opacity-60"
              >
                {deletingAccount ? 'Deleting…' : 'Confirm Delete (2FA)'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[44px] rounded-full border border-[#24242C] px-4 py-2 text-xs text-[#9A9AA6]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

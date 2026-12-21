import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { logOut, signInWithGoogle } from '../lib/firebase';
import { LOGIN_SECURITY_ENABLED } from '../lib/securityConfig';

export const IDLE_LOCK_MS = 5 * 60 * 1000; // 5 minutes idle auto-lock
const LOCK_CHANNEL_NAME = 'curb_single_device_lock';
const LOCK_PING_KEY = 'curb_active_tab_beacon';
const DEVICE_ID_KEY = 'curb_device_id';

export interface SecurityState {
  authenticated: boolean;
  sessionId: string;
  email: string;
  registeredLoginEmail: string;
  expectedBankAccountEmail: string;
  authProvider: string;
  status: 'pending_checks' | 'active' | 'locked' | 'revoked' | 'blocked';
  captchaVerified: boolean;
  questionVerified: boolean;
  totpVerified: boolean;
  securityQuestionConfigured: boolean;
  securityQuestion: string | null;
  totpEnabled: boolean;
  singleDeviceOnly: boolean;
  elevatedUntil: string | null;
  deviceId: string;
  browserSessionId: string;
  userAgentSummary: string;
}

export interface MismatchAlertPreview {
  delivered: boolean;
  mode: 'webhook' | 'preview';
  to: string;
  subject: string;
  body: string;
  mailtoHref?: string;
  note?: string;
}

interface SecurityContextValue {
  booting: boolean;
  security: SecurityState | null;
  deviceBlocked: boolean;
  deviceBlockReason: string;
  isVaultUnlocked: boolean;
  isElevated: boolean;
  isRevealed: boolean;
  idleSecondsLeft: number;
  deviceId: string;
  browserSessionId: string;

  securityFetch: (url: string, init?: RequestInit) => Promise<Response>;
  applySessionUpdate: (next: SecurityState, token?: string) => void;
  loginWithGoogle: (captchaPayload: Record<string, string>) => Promise<{ ok: boolean; error?: string; blocked?: boolean }>;
  loginWithEmail: (
    email: string,
    password: string,
    captchaPayload: Record<string, string>,
  ) => Promise<{ ok: boolean; error?: string; blocked?: boolean }>;
  lockVault: (reason?: string) => Promise<void>;
  signOutVault: () => Promise<void>;
  clearDeviceBlock: () => void;

  // Step-up 2FA
  stepUpOpen: boolean;
  stepUpLabel: string;
  requireStepUp: (actionLabel: string, onAuthorized: () => void) => void;
  closeStepUp: () => void;
  completeStepUp: (code: string) => Promise<{ ok: boolean; error?: string }>;
  toggleRevealSensitive: () => void;

  // Bank email mismatch alert preview
  alertPreview: MismatchAlertPreview | null;
  clearAlertPreview: () => void;
  sendMismatchWarningAlert: (params: {
    accountName: string;
    lastFour: string;
    bankEmail: string;
  }) => Promise<MismatchAlertPreview | null>;

  // Audit helper
  logAuditEvent: (
    eventType:
      | 'login_blocked_social'
      | 'multi_device_blocked'
      | 'sensitive_reveal'
      | 'csv_export'
      | 'loan_updated'
      | 'bank_email_mismatch',
    severity: 'info' | 'warning' | 'critical',
    detail: string,
  ) => Promise<void>;
}

const SecurityContext = createContext<SecurityContextValue | null>(null);

function safeUuid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // fallback below
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length >= 8) return existing;
    const id = `dev_${safeUuid()}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return `dev_${safeUuid()}`;
  }
}

export const SecurityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const deviceIdRef = useRef<string>(getOrCreateDeviceId());
  const browserSessionIdRef = useRef<string>(`tab_${safeUuid()}`);
  // Session token held ONLY in JS memory (never written to localStorage/sessionStorage)
  const sessionTokenRef = useRef<string | null>(null);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const channelRef = useRef<BroadcastChannel | null>(null);

  const [booting, setBooting] = useState(LOGIN_SECURITY_ENABLED);
  const [security, setSecurity] = useState<SecurityState | null>(null);
  const [deviceBlocked, setDeviceBlocked] = useState(false);
  const [deviceBlockReason, setDeviceBlockReason] = useState('');
  const [isRevealed, setIsRevealed] = useState(!LOGIN_SECURITY_ENABLED);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState(Math.floor(IDLE_LOCK_MS / 1000));
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const [stepUpLabel, setStepUpLabel] = useState('');
  const [alertPreview, setAlertPreview] = useState<MismatchAlertPreview | null>(null);

  const buildPreviewState = useCallback(
    (email = 'gowthampandiyan7@gmail.com'): SecurityState => {
      const normalized = email.trim().toLowerCase() || 'gowthampandiyan7@gmail.com';
      return {
        authenticated: true,
        sessionId: 'preview_session',
        email: normalized,
        registeredLoginEmail: normalized,
        expectedBankAccountEmail: normalized,
        authProvider: 'preview',
        status: 'active',
        captchaVerified: true,
        questionVerified: true,
        totpVerified: true,
        securityQuestionConfigured: false,
        securityQuestion: null,
        totpEnabled: false,
        singleDeviceOnly: false,
        elevatedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        deviceId: deviceIdRef.current,
        browserSessionId: browserSessionIdRef.current,
        userAgentSummary: 'Preview Mode',
      };
    },
    [],
  );

  const securityFetch = useCallback(async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    headers.set('X-Requested-With', 'CurbApp');
    if (sessionTokenRef.current) {
      headers.set('X-Curb-Session', sessionTokenRef.current);
    }
    if (typeof init.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(url, { ...init, headers, credentials: 'include' });
  }, []);

  const broadcastBeacon = useCallback((type: 'CLAIM' | 'PING' | 'RELEASE') => {
    const payload = {
      type,
      browserSessionId: browserSessionIdRef.current,
      ts: Date.now(),
    };
    try {
      channelRef.current?.postMessage(payload);
    } catch {
      // ignore unsupported
    }
    try {
      if (type === 'RELEASE') {
        const cur = localStorage.getItem(LOCK_PING_KEY);
        if (cur && cur.includes(browserSessionIdRef.current)) {
          localStorage.removeItem(LOCK_PING_KEY);
        }
      } else {
        localStorage.setItem(LOCK_PING_KEY, JSON.stringify(payload));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const applySessionUpdate = useCallback(
    (next: SecurityState, token?: string) => {
      if (token) sessionTokenRef.current = token;
      setSecurity(next);
      lastActivityRef.current = Date.now();
      setIdleSecondsLeft(Math.floor(IDLE_LOCK_MS / 1000));
      if (next.status === 'active') {
        broadcastBeacon('CLAIM');
      } else {
        setIsRevealed(false);
      }
    },
    [broadcastBeacon],
  );

  const lockVault = useCallback(
    async (reason = 'Manual lock') => {
      if (!LOGIN_SECURITY_ENABLED) {
        setSecurity(null);
        setStepUpOpen(false);
        pendingActionRef.current = null;
        return;
      }
      setIsRevealed(false);
      pendingActionRef.current = null;
      setStepUpOpen(false);
      if (!security) return;
      try {
        const res = await securityFetch('/api/security/session/lock', {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
        if (res.ok) {
          const data = (await res.json()) as { state: SecurityState };
          setSecurity(data.state);
          return;
        }
      } catch {
        // local fallback lock
      }
      setSecurity((prev) =>
        prev ? { ...prev, status: 'locked', totpVerified: false, elevatedUntil: null } : null,
      );
    },
    [security, securityFetch],
  );

  const signOutVault = useCallback(async () => {
    if (!LOGIN_SECURITY_ENABLED) {
      setSecurity(null);
      setDeviceBlocked(false);
      setStepUpOpen(false);
      pendingActionRef.current = null;
      return;
    }
    try {
      await securityFetch('/api/security/session/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    try {
      await logOut();
    } catch {
      // ignore
    }
    broadcastBeacon('RELEASE');
    sessionTokenRef.current = null;
    pendingActionRef.current = null;
    setIsRevealed(false);
    setStepUpOpen(false);
    setSecurity(null);
    setDeviceBlocked(false);
  }, [broadcastBeacon, securityFetch]);

  const clearDeviceBlock = useCallback(() => {
    setDeviceBlocked(false);
    setDeviceBlockReason('');
  }, []);

  // Boot check via HttpOnly cookie
  useEffect(() => {
    if (!LOGIN_SECURITY_ENABLED) {
      setBooting(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await securityFetch('/api/security/state');
        if (!cancelled && res.ok) {
          const data = (await res.json()) as { state: SecurityState };
          // Respect single-device tab lock even on page refresh
          setSecurity(data.state);
          if (data.state.status === 'active') {
            broadcastBeacon('CLAIM');
          }
        } else if (!cancelled && res.status === 409) {
          setDeviceBlocked(true);
          setDeviceBlockReason('Another browser/app session was detected and this view is locked.');
        }
      } catch {
        // offline or unauthenticated
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [broadcastBeacon, securityFetch]);

  // Cross-tab BroadcastChannel + storage single-device enforcement
  useEffect(() => {
    if (!LOGIN_SECURITY_ENABLED) return;
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(LOCK_CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event) => {
        const msg = event.data as { type?: string; browserSessionId?: string; ts?: number };
        if (!msg || !msg.browserSessionId) return;
        if (msg.browserSessionId === browserSessionIdRef.current) return;

        if (msg.type === 'CLAIM') {
          setDeviceBlocked(true);
          setDeviceBlockReason(
            'Single-Device Lock Active — Another tab/browser session claimed the vault lock.',
          );
          setIsRevealed(false);
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key !== LOCK_PING_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as { type?: string; browserSessionId?: string; ts?: number };
        if (
          parsed.browserSessionId &&
          parsed.browserSessionId !== browserSessionIdRef.current &&
          parsed.type === 'CLAIM'
        ) {
          setDeviceBlocked(true);
          setDeviceBlockReason(
            'Single-Device Lock Active — Another browser tab opened Curb while this session was active.',
          );
          setIsRevealed(false);
        }
      } catch {
        // ignore malformed beacon
      }
    };

    window.addEventListener('storage', onStorage);

    // Check if another tab already holds a fresh beacon (last 10 seconds)
    try {
      const existing = localStorage.getItem(LOCK_PING_KEY);
      if (existing) {
        const parsed = JSON.parse(existing) as { type?: string; browserSessionId?: string; ts?: number };
        if (
          parsed.type === 'CLAIM' &&
          parsed.browserSessionId !== browserSessionIdRef.current &&
          parsed.ts &&
          Date.now() - parsed.ts < 12000
        ) {
          setDeviceBlocked(true);
          setDeviceBlockReason(
            'Single-Device Lock Active — Another active browser tab already holds the Curb vault lock.',
          );
        }
      }
    } catch {
      // ignore
    }

    const onBeforeUnload = () => {
      broadcastBeacon('RELEASE');
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('beforeunload', onBeforeUnload);
      channel?.close();
    };
  }, [broadcastBeacon]);

  const isVaultUnlocked = LOGIN_SECURITY_ENABLED
    ? Boolean(security && security.status === 'active' && security.totpVerified && !deviceBlocked)
    : Boolean(security && security.status === 'active');

  const isElevated = useMemo(() => {
    if (!LOGIN_SECURITY_ENABLED) return isVaultUnlocked;
    if (!isVaultUnlocked || !security?.elevatedUntil) return false;
    return new Date(security.elevatedUntil).getTime() > Date.now();
  }, [isVaultUnlocked, security?.elevatedUntil]);

  // Immediate lock on tab switch (visibilitychange) + 5 min idle timeout + heartbeat
  useEffect(() => {
    if (!LOGIN_SECURITY_ENABLED || !isVaultUnlocked) return;

    const resetActivity = () => {
      lastActivityRef.current = Date.now();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        void lockVault('Auto-locked on tab switch');
      }
    };

    window.addEventListener('pointerdown', resetActivity, { passive: true });
    window.addEventListener('keydown', resetActivity, { passive: true });
    window.addEventListener('scroll', resetActivity, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    const idleInterval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const left = Math.max(0, Math.floor((IDLE_LOCK_MS - elapsed) / 1000));
      setIdleSecondsLeft(left);
      if (elapsed >= IDLE_LOCK_MS) {
        void lockVault('5-minute idle timeout');
      }
    }, 1000);

    const heartbeatInterval = window.setInterval(async () => {
      broadcastBeacon('CLAIM');
      try {
        const res = await securityFetch('/api/security/session/heartbeat', { method: 'POST' });
        if (res.status === 409) {
          setDeviceBlocked(true);
          setDeviceBlockReason('Another browser/device revoked this session lock.');
          setIsRevealed(false);
        } else if (res.ok) {
          const data = (await res.json()) as { state: SecurityState };
          setSecurity(data.state);
        }
      } catch {
        // ignore transient network drop
      }
    }, 8000);

    return () => {
      window.removeEventListener('pointerdown', resetActivity);
      window.removeEventListener('keydown', resetActivity);
      window.removeEventListener('scroll', resetActivity);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(idleInterval);
      window.clearInterval(heartbeatInterval);
    };
  }, [broadcastBeacon, isVaultUnlocked, lockVault, securityFetch]);

  const loginWithGoogle = useCallback(
    async (captchaPayload: Record<string, string>) => {
      if (!LOGIN_SECURITY_ENABLED) {
        setDeviceBlocked(false);
        setIsRevealed(true);
        setSecurity(buildPreviewState(captchaPayload.email || 'gowthampandiyan7@gmail.com'));
        return { ok: true };
      }
      try {
        const cred = await signInWithGoogle();
        const idToken = await cred.user.getIdToken();
        const res = await securityFetch('/api/security/login/google', {
          method: 'POST',
          body: JSON.stringify({
            idToken,
            deviceId: deviceIdRef.current,
            browserSessionId: browserSessionIdRef.current,
            ...captchaPayload,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          state?: SecurityState;
          sessionToken?: string;
          error?: string;
          code?: string;
        };
        if (res.status === 409 || data.code === 'MULTI_DEVICE_LOCK') {
          setDeviceBlocked(true);
          setDeviceBlockReason(
            data.error || 'Single-Device Lock Active — Another browser/app session was blocked.',
          );
          return { ok: false, blocked: true, error: data.error };
        }
        if (!res.ok || !data.state) {
          return { ok: false, error: data.error || 'Google Sign-In verification failed.' };
        }
        applySessionUpdate(data.state, data.sessionToken);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled or blocked.';
        return { ok: false, error: msg };
      }
    },
    [applySessionUpdate, buildPreviewState, securityFetch],
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string, captchaPayload: Record<string, string>) => {
      if (!LOGIN_SECURITY_ENABLED) {
        setDeviceBlocked(false);
        setIsRevealed(true);
        setSecurity(buildPreviewState(email || 'gowthampandiyan7@gmail.com'));
        return { ok: true };
      }
      const res = await securityFetch('/api/security/login/email', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          deviceId: deviceIdRef.current,
          browserSessionId: browserSessionIdRef.current,
          ...captchaPayload,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        state?: SecurityState;
        sessionToken?: string;
        error?: string;
        code?: string;
      };
      if (res.status === 409 || data.code === 'MULTI_DEVICE_LOCK') {
        setDeviceBlocked(true);
        setDeviceBlockReason(
          data.error || 'Single-Device Lock Active — Another browser/app session was blocked.',
        );
        return { ok: false, blocked: true, error: data.error };
      }
      if (!res.ok || !data.state) {
        return { ok: false, error: data.error || 'Email sign-in failed.' };
      }
      applySessionUpdate(data.state, data.sessionToken);
      return { ok: true };
    },
    [applySessionUpdate, buildPreviewState, securityFetch],
  );

  const requireStepUp = useCallback(
    (actionLabel: string, onAuthorized: () => void) => {
      if (!LOGIN_SECURITY_ENABLED || isElevated) {
        onAuthorized();
        return;
      }
      pendingActionRef.current = onAuthorized;
      setStepUpLabel(actionLabel);
      setStepUpOpen(true);
    },
    [isElevated],
  );

  const closeStepUp = useCallback(() => {
    pendingActionRef.current = null;
    setStepUpOpen(false);
  }, []);

  const completeStepUp = useCallback(
    async (code: string) => {
      const res = await securityFetch('/api/security/totp/verify', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        state?: SecurityState;
        error?: string;
      };
      if (!res.ok || !data.state) {
        return { ok: false, error: data.error || 'Invalid 6-digit code.' };
      }
      applySessionUpdate(data.state);
      setStepUpOpen(false);
      const action = pendingActionRef.current;
      pendingActionRef.current = null;
      if (action) action();
      return { ok: true };
    },
    [applySessionUpdate, securityFetch],
  );

  const logAuditEvent = useCallback(
    async (
      eventType:
        | 'login_blocked_social'
        | 'multi_device_blocked'
        | 'sensitive_reveal'
        | 'csv_export'
        | 'loan_updated'
        | 'bank_email_mismatch',
      severity: 'info' | 'warning' | 'critical',
      detail: string,
    ) => {
      if (!LOGIN_SECURITY_ENABLED) return;
      try {
        await securityFetch('/api/security/audit', {
          method: 'POST',
          body: JSON.stringify({ eventType, severity, detail }),
        });
      } catch {
        // non-blocking
      }
    },
    [securityFetch],
  );

  const toggleRevealSensitive = useCallback(() => {
    if (isRevealed) {
      setIsRevealed(false);
      return;
    }
    requireStepUp('reveal full balances and masked account digits', () => {
      setIsRevealed(true);
      void logAuditEvent('sensitive_reveal', 'info', 'Owner unmasked account details after 2FA step-up.');
    });
  }, [isRevealed, logAuditEvent, requireStepUp]);

  const sendMismatchWarningAlert = useCallback(
    async (params: { accountName: string; lastFour: string; bankEmail: string }) => {
      try {
        const res = await securityFetch('/api/security/alerts/mismatch', {
          method: 'POST',
          body: JSON.stringify(params),
        });
        const data = (await res.json()) as MismatchAlertPreview;
        setAlertPreview(data);
        return data;
      } catch {
        return null;
      }
    },
    [securityFetch],
  );

  const value: SecurityContextValue = {
    booting,
    security,
    deviceBlocked,
    deviceBlockReason,
    isVaultUnlocked,
    isElevated,
    isRevealed,
    idleSecondsLeft,
    deviceId: deviceIdRef.current,
    browserSessionId: browserSessionIdRef.current,
    securityFetch,
    applySessionUpdate,
    loginWithGoogle,
    loginWithEmail,
    lockVault,
    signOutVault,
    clearDeviceBlock,
    stepUpOpen,
    stepUpLabel,
    requireStepUp,
    closeStepUp,
    completeStepUp,
    toggleRevealSensitive,
    alertPreview,
    clearAlertPreview: () => setAlertPreview(null),
    sendMismatchWarningAlert,
    logAuditEvent,
  };

  return <SecurityContext.Provider value={value}>{children}</SecurityContext.Provider>;
};

export function useSecurity() {
  const ctx = useContext(SecurityContext);
  if (!ctx) throw new Error('useSecurity must be used inside SecurityProvider');
  return ctx;
}

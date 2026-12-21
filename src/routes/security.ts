import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { and, eq, ne } from 'drizzle-orm';
import QRCode from 'qrcode';
import { adminAuth } from '../lib/firebase-admin.ts';
import { LOGIN_SECURITY_ENABLED } from '../lib/securityConfig.ts';
import { db } from '../db/index.ts';
import {
  activeSessions,
  auditLogs,
  bankAccounts,
  salaryEntries,
  transactions,
  userSecurityProfiles,
  users,
} from '../db/schema.ts';
import {
  ensureSecurityProfile,
  findActiveConflictSession,
  findSessionByTokenHash,
  getAnyOwnerProfile,
  getAuditLogs,
  getSecurityProfileByEmail,
  getSecurityProfileByUserId,
  recordAuditLog,
  type SecurityEventType,
} from '../db/security.ts';
import {
  buildOtpAuthUri,
  createCodeCaptcha,
  decryptText,
  encryptText,
  generateOpaqueToken,
  generateTotpSecret,
  hashSecret,
  hashToken,
  isSafeWebhookUrl,
  maskAccountNumber,
  normalizeSecretText,
  redactLogDetail,
  summarizeUserAgent,
  verifyCodeCaptcha,
  verifySecret,
  verifyTotpCode,
} from '../lib/securityCrypto.ts';

const COOKIE_NAME = 'curb_session';
const STEP_UP_WINDOW_MS = 5 * 60 * 1000;
const BLOCKED_PROVIDERS = new Set([
  'github',
  'github.com',
  'apple',
  'apple.com',
  'facebook',
  'facebook.com',
  'twitter',
  'twitter.com',
  'x',
  'x.com',
  'microsoft',
  'microsoft.com',
]);

const CLIENT_AUDIT_ALLOWLIST = new Set<SecurityEventType>([
  'login_blocked_social',
  'multi_device_blocked',
  'sensitive_reveal',
  'csv_export',
  'loan_updated',
  'bank_email_mismatch',
]);

export interface CurbSessionRequest extends Request {
  curbSession?: typeof activeSessions.$inferSelect;
  curbProfile?: typeof userSecurityProfiles.$inferSelect;
}

function parseCookies(header: string | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    if (k) map[k] = v;
  }
  return map;
}

function extractSessionToken(req: Request): string | null {
  const headerToken = req.headers['x-curb-session'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME] || null;
}

function setSessionCookie(res: Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${60 * 60 * 12}`,
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`,
  );
}

function verifyCsrf(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] === 'CurbApp') return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function verifyCaptchaToken(params: {
  turnstileToken?: string;
  captchaToken?: string;
  captchaAnswer?: string;
}): Promise<boolean> {
  const turnstileSecret = process.env['TURNSTILE_SECRET_KEY'];
  if (turnstileSecret && params.turnstileToken) {
    try {
      const form = new URLSearchParams({
        secret: turnstileSecret,
        response: params.turnstileToken,
      });
      const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: form,
      });
      const data = (await r.json()) as { success?: boolean };
      return Boolean(data.success);
    } catch {
      return false;
    }
  }
  const recaptchaSecret = process.env['RECAPTCHA_SECRET_KEY'];
  if (recaptchaSecret && params.turnstileToken) {
    try {
      const form = new URLSearchParams({
        secret: recaptchaSecret,
        response: params.turnstileToken,
      });
      const r = await fetch('https://www.google.com/recaptcha/api/siteverify', {
        method: 'POST',
        body: form,
      });
      const data = (await r.json()) as { success?: boolean };
      return Boolean(data.success);
    } catch {
      return false;
    }
  }
  if (!params.captchaToken || typeof params.captchaAnswer !== 'string') {
    return false;
  }
  return verifyCodeCaptcha(params.captchaToken, params.captchaAnswer);
}

export async function requireCurbSession(
  req: CurbSessionRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!verifyCsrf(req)) {
    res.status(403).json({ error: 'Cross-origin request rejected.' });
    return;
  }
  const rawToken = extractSessionToken(req);
  if (!rawToken) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  const session = await findSessionByTokenHash(hashToken(rawToken));
  if (!session) {
    res.status(401).json({ error: 'Session expired or invalid.' });
    return;
  }
  if (session.status === 'revoked' || session.status === 'blocked') {
    res.status(409).json({
      error: 'Single-Device Lock Active — Another browser/app session was blocked or superseded.',
      code: 'SESSION_BLOCKED',
    });
    return;
  }
  const profile = await getSecurityProfileByUserId(session.userId);
  if (!profile) {
    res.status(401).json({ error: 'Security profile not found.' });
    return;
  }
  req.curbSession = session;
  req.curbProfile = profile;
  next();
}

export async function requireStepUp2FA(
  req: CurbSessionRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!LOGIN_SECURITY_ENABLED) {
    next();
    return;
  }
  await requireCurbSession(req, res, () => {
    const s = req.curbSession;
    if (!s || s.status !== 'active' || !s.totpVerified) {
      res.status(403).json({
        error: 'Vault is locked. Complete 6-digit TOTP verification first.',
        code: 'STEP_UP_REQUIRED',
      });
      return;
    }
    const elevatedMs = s.elevatedUntil ? new Date(s.elevatedUntil).getTime() : 0;
    if (elevatedMs < Date.now()) {
      res.status(403).json({
        error: 'Step-up 2FA verification expired. Enter your 6-digit authenticator code to continue.',
        code: 'STEP_UP_REQUIRED',
      });
      return;
    }
    next();
  });
}

function sanitizeStateResponse(
  session: typeof activeSessions.$inferSelect,
  profile: typeof userSecurityProfiles.$inferSelect,
) {
  const elevatedUntilIso =
    session.elevatedUntil && new Date(session.elevatedUntil).getTime() > Date.now()
      ? new Date(session.elevatedUntil).toISOString()
      : null;
  return {
    authenticated: true,
    sessionId: session.id,
    email: session.email,
    registeredLoginEmail: profile.registeredLoginEmail,
    expectedBankAccountEmail: profile.expectedBankAccountEmail,
    authProvider: profile.authProvider,
    status: session.status,
    captchaVerified: session.captchaVerified,
    questionVerified: session.questionVerified,
    totpVerified: session.totpVerified,
    securityQuestionConfigured: Boolean(profile.securityQuestion && profile.securityAnswerHash),
    securityQuestion: profile.securityQuestion || null,
    totpEnabled: profile.totpEnabled,
    singleDeviceOnly: profile.singleDeviceOnly,
    elevatedUntil: elevatedUntilIso,
    deviceId: session.deviceId,
    browserSessionId: session.browserSessionId,
    userAgentSummary: session.userAgentSummary,
  };
}

export function createSecurityRouter() {
  const router = express.Router();

  // Public CAPTCHA challenge
  router.get('/captcha', (_req, res) => {
    const turnstileSiteKey = process.env['VITE_TURNSTILE_SITE_KEY'] || '';
    const turnstileSecret = process.env['TURNSTILE_SECRET_KEY'] || '';
    if (turnstileSiteKey && turnstileSecret) {
      res.json({ mode: 'turnstile', siteKey: turnstileSiteKey });
      return;
    }
    const challenge = createCodeCaptcha();
    res.json({
      mode: 'code',
      prompt: challenge.prompt,
      svgDataUrl: challenge.svgDataUrl,
      token: challenge.token,
    });
  });

  // Public status check: whether an owner account is already registered
  router.get('/owner-status', async (_req, res) => {
    const owner = await getAnyOwnerProfile();
    res.json({
      hasOwner: Boolean(owner),
      maskedOwnerEmail: owner
        ? owner.registeredLoginEmail.replace(/(^.).*(@.*$)/, '$1***$2')
        : null,
      singleDeviceOnly: true,
    });
  });

  // Explicit social provider block audit hook
  router.post('/blocked-social', async (req, res) => {
    const provider = String(req.body?.provider || 'unknown').toLowerCase();
    const owner = await getAnyOwnerProfile();
    if (owner) {
      await recordAuditLog({
        userId: owner.userId,
        eventType: 'login_blocked_social',
        severity: 'warning',
        detail: `Blocked unsupported social OAuth attempt (${provider.slice(0, 32)}).`,
        deviceSummary: summarizeUserAgent(req.headers['user-agent']),
      });
    }
    res.status(403).json({
      error: `Social OAuth provider "${provider}" is disabled. Use email-bound Google Sign-In or verified email/password only.`,
    });
  });

  // Step 1A: Google Sign-In (Firebase ID token verified on server)
  router.post('/login/google', async (req, res) => {
    if (!verifyCsrf(req)) {
      res.status(403).json({ error: 'Cross-origin request rejected.' });
      return;
    }
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.slice(0, 80) : '';
    const browserSessionId =
      typeof req.body?.browserSessionId === 'string' ? req.body.browserSessionId.slice(0, 80) : '';
    const uaSummary = summarizeUserAgent(req.headers['user-agent']);

    if (!idToken || !deviceId || !browserSessionId) {
      res.status(400).json({ error: 'Missing Google token or device identity.' });
      return;
    }

    // Default flow uses Google Sign-In directly (no CAPTCHA or security-question step).

    try {
      const decoded = await adminAuth.verifyIdToken(idToken);
      const signInProvider = String(decoded.firebase?.sign_in_provider || '').toLowerCase();
      if (BLOCKED_PROVIDERS.has(signInProvider) || signInProvider !== 'google.com') {
        const owner = await getAnyOwnerProfile();
        if (owner) {
          await recordAuditLog({
            userId: owner.userId,
            eventType: 'login_blocked_social',
            severity: 'critical',
            detail: `Rejected non-Google provider token (${signInProvider || 'unknown'}).`,
            deviceSummary: uaSummary,
          });
        }
        res.status(403).json({
          error: 'Only email-bound Google Sign-In is permitted. Social logins are blocked.',
        });
        return;
      }

      const email = String(decoded.email || '').trim().toLowerCase();
      if (!email || decoded.email_verified === false) {
        res.status(403).json({ error: 'A verified Google email address is required.' });
        return;
      }

      const profile = await ensureSecurityProfile({
        userId: decoded.uid,
        email,
        authProvider: 'google',
      });
      if (!profile) {
        const owner = await getAnyOwnerProfile();
        if (owner) {
          await recordAuditLog({
            userId: owner.userId,
            eventType: 'login_failed',
            severity: 'critical',
            detail: `Unauthorized Google email blocked (${email.replace(/(^.).*(@.*$)/, '$1***$2')}).`,
            deviceSummary: uaSummary,
          });
        }
        res.status(403).json({
          error: 'Single-user vault lock: this Google email does not match the registered owner.',
        });
        return;
      }

      // Single-device check
      const conflict = await findActiveConflictSession({
        userId: profile.userId,
        deviceId,
        browserSessionId,
      });
      if (conflict && profile.singleDeviceOnly) {
        await recordAuditLog({
          userId: profile.userId,
          eventType: 'multi_device_blocked',
          severity: 'critical',
          detail: `Blocked concurrent Google login from ${uaSummary}; active lock held by ${conflict.userAgentSummary}.`,
          deviceSummary: uaSummary,
        });
        res.status(409).json({
          code: 'MULTI_DEVICE_LOCK',
          error: 'Single-Device Lock Active — Another browser/app session is already unlocked.',
          activeDeviceSummary: conflict.userAgentSummary,
        });
        return;
      }

      // Determine if this device was previously verified via 6-digit TOTP 2FA
      const priorTrusted = await db
        .select({ id: activeSessions.id })
        .from(activeSessions)
        .where(
          and(
            eq(activeSessions.userId, profile.userId),
            eq(activeSessions.deviceId, deviceId),
            eq(activeSessions.totpVerified, true),
          ),
        )
        .limit(1);

      const isKnownTrustedDevice = priorTrusted.length > 0 && profile.totpEnabled;
      const isNewDevice = !isKnownTrustedDevice;

      const opaqueToken = generateOpaqueToken();
      const [session] = await db
        .insert(activeSessions)
        .values({
          id: `ses_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
          userId: profile.userId,
          email: profile.registeredLoginEmail,
          deviceId,
          browserSessionId,
          tokenHash: hashToken(opaqueToken),
          status: isKnownTrustedDevice ? 'active' : 'pending_checks',
          captchaVerified: true,
          questionVerified: true,
          totpVerified: isKnownTrustedDevice,
          elevatedUntil: isKnownTrustedDevice ? new Date(Date.now() + 5 * 60 * 1000) : null,
          userAgentSummary: uaSummary,
        })
        .returning();

      await recordAuditLog({
        userId: profile.userId,
        eventType: 'captcha_passed',
        severity: isNewDevice ? 'warning' : 'info',
        detail: isNewDevice
          ? `Google Sign-In verified on a new/unrecognized device (${uaSummary}) — 6-digit TOTP 2FA required.`
          : `Google Sign-In verified on trusted device (${uaSummary}).`,
        deviceSummary: uaSummary,
      });

      setSessionCookie(res, opaqueToken);
      res.json({
        state: sanitizeStateResponse(session!, profile),
        sessionToken: opaqueToken,
        isNewDevice,
      });
    } catch (err) {
      console.error('Google login verification error:', err);
      res.status(401).json({ error: 'Unable to verify Google Sign-In token.' });
    }
  });

  // Step 1B: Email + Password (tied to the single verified owner email)
  router.post('/login/email', async (req, res) => {
    if (!verifyCsrf(req)) {
      res.status(403).json({ error: 'Cross-origin request rejected.' });
      return;
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const providerHint = String(req.body?.provider || 'email').toLowerCase();
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.slice(0, 80) : '';
    const browserSessionId =
      typeof req.body?.browserSessionId === 'string' ? req.body.browserSessionId.slice(0, 80) : '';
    const uaSummary = summarizeUserAgent(req.headers['user-agent']);

    if (BLOCKED_PROVIDERS.has(providerHint)) {
      const owner = await getAnyOwnerProfile();
      if (owner) {
        await recordAuditLog({
          userId: owner.userId,
          eventType: 'login_blocked_social',
          severity: 'critical',
          detail: `Blocked disallowed social provider (${providerHint}).`,
          deviceSummary: uaSummary,
        });
      }
      res.status(403).json({ error: 'Social OAuth providers are explicitly blocked.' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
      res.status(400).json({ error: 'Enter a valid email address and password (min 8 chars).' });
      return;
    }
    if (!deviceId || !browserSessionId) {
      res.status(400).json({ error: 'Device session metadata is required.' });
      return;
    }

    const captchaOk = await verifyCaptchaToken({
      turnstileToken: req.body?.turnstileToken,
      captchaToken: req.body?.captchaToken,
      captchaAnswer: req.body?.captchaAnswer,
    });
    if (!captchaOk) {
      const owner = await getAnyOwnerProfile();
      if (owner) {
        await recordAuditLog({
          userId: owner.userId,
          eventType: 'captcha_failed',
          severity: 'warning',
          detail: 'CAPTCHA verification failed during email login.',
          deviceSummary: uaSummary,
        });
      }
      res.status(400).json({ error: 'CAPTCHA verification failed. Please try again.' });
      return;
    }

    let profile = await getSecurityProfileByEmail(email);
    const anyOwner = await getAnyOwnerProfile();

    if (!profile && anyOwner) {
      await recordAuditLog({
        userId: anyOwner.userId,
        eventType: 'login_failed',
        severity: 'critical',
        detail: `Rejected login attempt for non-owner email (${email.replace(/(^.).*(@.*$)/, '$1***$2')}).`,
        deviceSummary: uaSummary,
      });
      res.status(403).json({
        error: 'Single-user vault lock: this email does not match the registered owner email.',
      });
      return;
    }

    if (!profile) {
      // First-run single-owner registration
      const userId = `owner_${crypto.createHash('sha256').update(email).digest('hex').slice(0, 16)}`;
      const createdProfile = await ensureSecurityProfile({
        userId,
        email,
        authProvider: 'email',
        passwordHash: hashSecret(password),
      });
      if (!createdProfile) {
        res.status(403).json({ error: 'Vault owner already registered.' });
        return;
      }
      profile = createdProfile;
    } else if (!profile.passwordHash) {
      // Owner previously signed in with Google; bind password to the same verified email
      const [updated] = await db
        .update(userSecurityProfiles)
        .set({ passwordHash: hashSecret(password), updatedAt: new Date() })
        .where(eq(userSecurityProfiles.userId, profile.userId))
        .returning();
      profile = updated!;
    } else if (!verifySecret(password, profile.passwordHash)) {
      await recordAuditLog({
        userId: profile.userId,
        eventType: 'login_failed',
        severity: 'warning',
        detail: 'Invalid password attempt for registered owner email.',
        deviceSummary: uaSummary,
      });
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    // Single-device enforcement
    const conflict = await findActiveConflictSession({
      userId: profile.userId,
      deviceId,
      browserSessionId,
    });
    if (conflict && profile.singleDeviceOnly) {
      await recordAuditLog({
        userId: profile.userId,
        eventType: 'multi_device_blocked',
        severity: 'critical',
        detail: `Blocked concurrent email login from ${uaSummary}; active lock held by ${conflict.userAgentSummary}.`,
        deviceSummary: uaSummary,
      });
      res.status(409).json({
        code: 'MULTI_DEVICE_LOCK',
        error: 'Single-Device Lock Active — Another browser/app session is already unlocked.',
        activeDeviceSummary: conflict.userAgentSummary,
      });
      return;
    }

    const opaqueToken = generateOpaqueToken();
    const [session] = await db
      .insert(activeSessions)
      .values({
        id: `ses_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
        userId: profile.userId,
        email: profile.registeredLoginEmail,
        deviceId,
        browserSessionId,
        tokenHash: hashToken(opaqueToken),
        status: 'pending_checks',
        captchaVerified: true,
        questionVerified: false,
        totpVerified: false,
        userAgentSummary: uaSummary,
      })
      .returning();

    await recordAuditLog({
      userId: profile.userId,
      eventType: 'captcha_passed',
      severity: 'info',
      detail: 'Step 1 email/password and CAPTCHA verified.',
      deviceSummary: uaSummary,
    });

    setSessionCookie(res, opaqueToken);
    res.json({
      state: sanitizeStateResponse(session!, profile),
      sessionToken: opaqueToken,
    });
  });

  // Explicit single-device takeover (requires owner credentials + security answer + 6-digit TOTP)
  router.post('/session/takeover', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const answer = typeof req.body?.securityAnswer === 'string' ? req.body.securityAnswer : '';
    const code = typeof req.body?.totpCode === 'string' ? req.body.totpCode : '';
    const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId.slice(0, 80) : '';
    const browserSessionId =
      typeof req.body?.browserSessionId === 'string' ? req.body.browserSessionId.slice(0, 80) : '';
    const uaSummary = summarizeUserAgent(req.headers['user-agent']);

    const profile = await getSecurityProfileByEmail(email);
    if (!profile || !profile.securityAnswerHash || !profile.totpSecretEnc) {
      res.status(403).json({
        error: 'Session takeover requires configured security question and TOTP authenticator.',
      });
      return;
    }
    const ansOk = verifySecret(normalizeSecretText(answer), profile.securityAnswerHash);
    const secret = decryptText(profile.totpSecretEnc);
    const totpOk = secret ? verifyTotpCode(secret, code) : false;

    if (!ansOk || !totpOk) {
      await recordAuditLog({
        userId: profile.userId,
        eventType: 'multi_device_blocked',
        severity: 'critical',
        detail: 'Rejected unauthorized session takeover attempt (failed Q/A or TOTP).',
        deviceSummary: uaSummary,
      });
      res.status(403).json({ error: 'Security answer or 6-digit TOTP code did not match.' });
      return;
    }

    await db
      .update(activeSessions)
      .set({ status: 'revoked' })
      .where(
        and(eq(activeSessions.userId, profile.userId), eq(activeSessions.status, 'active')),
      );

    const opaqueToken = generateOpaqueToken();
    const elevatedUntil = new Date(Date.now() + STEP_UP_WINDOW_MS);
    const [session] = await db
      .insert(activeSessions)
      .values({
        id: `ses_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
        userId: profile.userId,
        email: profile.registeredLoginEmail,
        deviceId,
        browserSessionId,
        tokenHash: hashToken(opaqueToken),
        status: 'active',
        captchaVerified: true,
        questionVerified: true,
        totpVerified: true,
        elevatedUntil,
        userAgentSummary: uaSummary,
      })
      .returning();

    await recordAuditLog({
      userId: profile.userId,
      eventType: 'session_released',
      severity: 'warning',
      detail: `Owner revoked prior device lock and claimed session on ${uaSummary}.`,
      deviceSummary: uaSummary,
    });

    setSessionCookie(res, opaqueToken);
    res.json({
      state: sanitizeStateResponse(session!, profile),
      sessionToken: opaqueToken,
    });
  });

  // Fetch current session & profile status
  router.get('/state', requireCurbSession, async (req: CurbSessionRequest, res) => {
    res.json({ state: sanitizeStateResponse(req.curbSession!, req.curbProfile!) });
  });

  // Step 2A: First-time setup of hashed Security Question
  router.post('/question/setup', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const answer = typeof req.body?.answer === 'string' ? req.body.answer : '';
    if (question.length < 8 || question.length > 160 || answer.trim().length < 2) {
      res.status(400).json({ error: 'Provide a clear security question and answer.' });
      return;
    }

    const answerHash = hashSecret(normalizeSecretText(answer));
    const [updatedProfile] = await db
      .update(userSecurityProfiles)
      .set({
        securityQuestion: question,
        securityAnswerHash: answerHash,
        updatedAt: new Date(),
      })
      .where(eq(userSecurityProfiles.userId, req.curbProfile!.userId))
      .returning();

    const [updatedSession] = await db
      .update(activeSessions)
      .set({ questionVerified: true, lastActiveAt: new Date() })
      .where(eq(activeSessions.id, req.curbSession!.id))
      .returning();

    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType: 'security_q_configured',
      severity: 'info',
      detail: 'Personalized security question configured (salted hash stored).',
      deviceSummary: req.curbSession!.userAgentSummary,
    });

    res.json({ state: sanitizeStateResponse(updatedSession!, updatedProfile!) });
  });

  // Step 2B: Verify hashed Security Question answer
  router.post('/question/verify', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const answer = typeof req.body?.answer === 'string' ? req.body.answer : '';
    const ok = verifySecret(normalizeSecretText(answer), req.curbProfile!.securityAnswerHash);
    if (!ok) {
      await recordAuditLog({
        userId: req.curbProfile!.userId,
        eventType: 'security_q_failed',
        severity: 'warning',
        detail: 'Incorrect security question answer submitted.',
        deviceSummary: req.curbSession!.userAgentSummary,
      });
      res.status(401).json({ error: 'Security answer did not match.' });
      return;
    }

    const [updatedSession] = await db
      .update(activeSessions)
      .set({ questionVerified: true, lastActiveAt: new Date() })
      .where(eq(activeSessions.id, req.curbSession!.id))
      .returning();

    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType: 'security_q_verified',
      severity: 'info',
      detail: 'Step 2 security question verified.',
      deviceSummary: req.curbSession!.userAgentSummary,
    });

    res.json({ state: sanitizeStateResponse(updatedSession!, req.curbProfile!) });
  });

  // Step 3A: Generate TOTP secret + QR code for enrollment
  router.post('/totp/enroll', requireCurbSession, async (req: CurbSessionRequest, res) => {
    if (!req.curbSession!.questionVerified) {
      res.status(403).json({ error: 'Verify your security question first.' });
      return;
    }
    const secret = generateTotpSecret(20);
    const enc = encryptText(secret);
    await db
      .update(userSecurityProfiles)
      .set({ totpPendingSecretEnc: enc, updatedAt: new Date() })
      .where(eq(userSecurityProfiles.userId, req.curbProfile!.userId));

    const otpauthUri = buildOtpAuthUri(secret, req.curbProfile!.registeredLoginEmail, 'Curb Vault');
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
      margin: 2,
      width: 220,
      color: { dark: '#050507', light: '#F5F5F7' },
    });

    res.json({
      qrDataUrl,
      manualKey: secret,
      issuer: 'Curb Vault',
      email: req.curbProfile!.registeredLoginEmail,
    });
  });

  // Step 3B: Verify 6-digit TOTP code (unlocks vault or grants 5-min step-up elevation)
  router.post('/totp/verify', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code : '';
    const profile = req.curbProfile!;
    const isEnrolling = !profile.totpEnabled && Boolean(profile.totpPendingSecretEnc);
    const secretEnc = isEnrolling ? profile.totpPendingSecretEnc : profile.totpSecretEnc;

    if (!secretEnc) {
      res.status(400).json({ error: 'Start TOTP enrollment first.' });
      return;
    }
    const secret = decryptText(secretEnc);
    if (!secret || !verifyTotpCode(secret, code)) {
      await recordAuditLog({
        userId: profile.userId,
        eventType: 'totp_failed',
        severity: 'warning',
        detail: 'Invalid 6-digit TOTP authenticator code entered.',
        deviceSummary: req.curbSession!.userAgentSummary,
      });
      res.status(401).json({ error: 'Invalid 6-digit authenticator code. Try the current code.' });
      return;
    }

    // Before activating this session, revoke any stale conflicting sessions ONLY if already owned by same browserSessionId
    let nextProfile = profile;
    if (isEnrolling) {
      const [updatedProfile] = await db
        .update(userSecurityProfiles)
        .set({
          totpSecretEnc: profile.totpPendingSecretEnc,
          totpPendingSecretEnc: null,
          totpEnabled: true,
          updatedAt: new Date(),
        })
        .where(eq(userSecurityProfiles.userId, profile.userId))
        .returning();
      nextProfile = updatedProfile!;
    }

    // Check single-device conflict right before unlocking
    const conflict = await findActiveConflictSession({
      userId: profile.userId,
      deviceId: req.curbSession!.deviceId,
      browserSessionId: req.curbSession!.browserSessionId,
    });
    if (conflict && nextProfile.singleDeviceOnly) {
      await db
        .update(activeSessions)
        .set({ status: 'blocked' })
        .where(eq(activeSessions.id, req.curbSession!.id));
      await recordAuditLog({
        userId: profile.userId,
        eventType: 'multi_device_blocked',
        severity: 'critical',
        detail: `Blocked vault unlock because another active session (${conflict.userAgentSummary}) holds the lock.`,
        deviceSummary: req.curbSession!.userAgentSummary,
      });
      res.status(409).json({
        code: 'MULTI_DEVICE_LOCK',
        error: 'Single-Device Lock Active — Another browser/app session is already unlocked.',
      });
      return;
    }

    // Revoke any other pending/locked sessions on different tabs
    await db
      .update(activeSessions)
      .set({ status: 'revoked' })
      .where(
        and(
          eq(activeSessions.userId, profile.userId),
          ne(activeSessions.id, req.curbSession!.id),
          eq(activeSessions.status, 'locked'),
        ),
      );

    const elevatedUntil = new Date(Date.now() + STEP_UP_WINDOW_MS);
    const [updatedSession] = await db
      .update(activeSessions)
      .set({
        status: 'active',
        totpVerified: true,
        elevatedUntil,
        lastActiveAt: new Date(),
      })
      .where(eq(activeSessions.id, req.curbSession!.id))
      .returning();

    await recordAuditLog({
      userId: profile.userId,
      eventType: isEnrolling ? 'totp_enrolled' : 'totp_verified',
      severity: 'info',
      detail: isEnrolling
        ? 'TOTP 6-digit authenticator enrolled and vault unlocked.'
        : 'TOTP 6-digit verification passed (5-minute step-up granted).',
      deviceSummary: req.curbSession!.userAgentSummary,
    });
    if (isEnrolling || req.curbSession!.status !== 'active') {
      await recordAuditLog({
        userId: profile.userId,
        eventType: 'login_success',
        severity: 'info',
        detail: `Vault unlocked on ${req.curbSession!.userAgentSummary} (single-device lock claimed).`,
        deviceSummary: req.curbSession!.userAgentSummary,
      });
    }

    res.json({ state: sanitizeStateResponse(updatedSession!, nextProfile) });
  });

  // Heartbeat for single-device lock integrity
  router.post('/session/heartbeat', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const [updated] = await db
      .update(activeSessions)
      .set({ lastActiveAt: new Date() })
      .where(eq(activeSessions.id, req.curbSession!.id))
      .returning();
    res.json({ state: sanitizeStateResponse(updated!, req.curbProfile!) });
  });

  // Manual Lock / Auto-Lock on idle or tab switch
  router.post('/session/lock', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 80) : 'Manual lock';
    const [updated] = await db
      .update(activeSessions)
      .set({ status: 'locked', totpVerified: false, elevatedUntil: null, lastActiveAt: new Date() })
      .where(eq(activeSessions.id, req.curbSession!.id))
      .returning();

    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType: 'vault_locked',
      severity: 'info',
      detail: `Vault locked (${reason}).`,
      deviceSummary: req.curbSession!.userAgentSummary,
    });

    res.json({ state: sanitizeStateResponse(updated!, req.curbProfile!) });
  });

  // Full sign out (releases single-device lock)
  router.post('/session/logout', requireCurbSession, async (req: CurbSessionRequest, res) => {
    await db
      .update(activeSessions)
      .set({ status: 'revoked', elevatedUntil: null })
      .where(eq(activeSessions.id, req.curbSession!.id));

    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType: 'session_released',
      severity: 'info',
      detail: 'Owner signed out and released single-device session lock.',
      deviceSummary: req.curbSession!.userAgentSummary,
    });

    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Update expected bank account email (requires active step-up 2FA)
  router.post('/bank-email', requireStepUp2FA, async (req: CurbSessionRequest, res) => {
    const nextEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      res.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    const [updated] = await db
      .update(userSecurityProfiles)
      .set({ expectedBankAccountEmail: nextEmail, updatedAt: new Date() })
      .where(eq(userSecurityProfiles.userId, req.curbProfile!.userId))
      .returning();

    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType: 'bank_email_updated',
      severity: 'warning',
      detail: `Updated expectedBankAccountEmail to ${nextEmail.replace(/(^.).*(@.*$)/, '$1***$2')}.`,
      deviceSummary: req.curbSession!.userAgentSummary,
    });

    res.json({ state: sanitizeStateResponse(req.curbSession!, updated!) });
  });

  // Delete authenticated user's own account & data (requires active 2FA step-up)
  router.delete('/account', requireStepUp2FA, async (req: CurbSessionRequest, res) => {
    const uid = req.curbProfile!.userId;
    await db.transaction(async (tx) => {
      await tx.delete(auditLogs).where(eq(auditLogs.userId, uid));
      await tx.delete(activeSessions).where(eq(activeSessions.userId, uid));
      await tx.delete(transactions).where(eq(transactions.userId, uid));
      await tx.delete(salaryEntries).where(eq(salaryEntries.userId, uid));
      await tx.delete(bankAccounts).where(eq(bankAccounts.userId, uid));
      await tx.delete(userSecurityProfiles).where(eq(userSecurityProfiles.userId, uid));
      await tx.delete(users).where(eq(users.uid, uid));
    });
    clearSessionCookie(res);
    res.json({ ok: true, deleted: true });
  });

  // Safe allowlisted client audit log recording
  router.post('/audit', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const eventType = String(req.body?.eventType || '') as SecurityEventType;
    const severity =
      req.body?.severity === 'critical' || req.body?.severity === 'warning'
        ? req.body.severity
        : 'info';
    const detail = typeof req.body?.detail === 'string' ? req.body.detail : '';
    if (!CLIENT_AUDIT_ALLOWLIST.has(eventType)) {
      res.status(400).json({ error: 'Unsupported audit event type.' });
      return;
    }
    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType,
      severity,
      detail,
      deviceSummary: req.curbSession!.userAgentSummary,
    });
    res.json({ ok: true });
  });

  // Read owner audit logs
  router.get('/audit-logs', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const logs = await getAuditLogs(req.curbProfile!.userId, 150);
    res.json({ logs });
  });

  // Bank Email Mismatch Warning Email Alert Hook (Webhook or honest mailto preview fallback)
  router.post('/alerts/mismatch', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const accountName = String(req.body?.accountName || 'Bank Account').slice(0, 60);
    const maskedAcc = maskAccountNumber(String(req.body?.lastFour || '0000'));
    const bankEmail = String(req.body?.bankEmail || '').trim().toLowerCase() || '(none set)';
    const loginEmail = req.curbProfile!.registeredLoginEmail;

    const subject = `[Curb Security Alert] Bank Email Mismatch Detected — ${accountName}`;
    const body = [
      `Security alert from Curb Vault:`,
      ``,
      `Account: ${accountName} (${maskedAcc})`,
      `Active Login Email: ${loginEmail}`,
      `Expected Bank-Linked Email: ${bankEmail}`,
      `Device: ${req.curbSession!.userAgentSummary}`,
      `Time: ${new Date().toISOString()}`,
      ``,
      `Direct linking and sync were blocked automatically. If you did not attempt this change, lock your vault immediately.`,
    ].join('\n');

    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType: 'bank_email_mismatch',
      severity: 'critical',
      detail: redactLogDetail(
        `Email mismatch on ${accountName} (${maskedAcc}): login email != expected bank email.`,
      ),
      deviceSummary: req.curbSession!.userAgentSummary,
    });

    const webhookUrl = process.env['ALERT_WEBHOOK_URL'] || '';
    if (webhookUrl && isSafeWebhookUrl(webhookUrl)) {
      try {
        const hookRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: loginEmail,
            subject,
            text: body,
            severity: 'critical',
            event: 'bank_email_mismatch',
          }),
        });
        if (hookRes.ok) {
          await recordAuditLog({
            userId: req.curbProfile!.userId,
            eventType: 'warning_email_sent',
            severity: 'warning',
            detail: `Dispatched mismatch warning alert via configured webhook for ${accountName} (${maskedAcc}).`,
            deviceSummary: req.curbSession!.userAgentSummary,
          });
          res.json({ delivered: true, mode: 'webhook', subject, body, to: loginEmail });
          return;
        }
      } catch (err) {
        console.error('Mismatch alert webhook error:', err);
      }
    }

    const mailtoHref = `mailto:${encodeURIComponent(loginEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    res.json({
      delivered: false,
      mode: 'preview',
      to: loginEmail,
      subject,
      body,
      mailtoHref,
      note: 'No ALERT_WEBHOOK_URL secret is configured on the server. Review the alert preview below or open your mail client draft.',
    });
  });

  // One-time 2FA Recovery Codes: generate 8 salted scrypt-hashed single-use codes
  router.post('/recovery/generate', requireStepUp2FA, async (req: CurbSessionRequest, res) => {
    const plainCodes: string[] = [];
    const hashes: string[] = [];
    for (let i = 0; i < 8; i++) {
      const a = crypto.randomBytes(2).toString('hex').toUpperCase();
      const b = crypto.randomBytes(2).toString('hex').toUpperCase();
      const code = `${a}-${b}`;
      plainCodes.push(code);
      hashes.push(hashSecret(code));
    }

    await db
      .update(userSecurityProfiles)
      .set({ recoveryCodeHashes: JSON.stringify(hashes), updatedAt: new Date() })
      .where(eq(userSecurityProfiles.userId, req.curbProfile!.userId));

    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType: 'totp_enrolled',
      severity: 'warning',
      detail: 'Generated 8 new one-time 2FA recovery codes (old codes invalidated).',
      deviceSummary: req.curbSession!.userAgentSummary,
    });

    res.json({ codes: plainCodes, remaining: plainCodes.length });
  });

  router.get('/recovery/status', requireCurbSession, async (req: CurbSessionRequest, res) => {
    let remaining = 0;
    try {
      const arr = JSON.parse(req.curbProfile!.recoveryCodeHashes || '[]');
      if (Array.isArray(arr)) remaining = arr.length;
    } catch {
      remaining = 0;
    }
    res.json({ remaining });
  });

  router.post('/recovery/consume', requireCurbSession, async (req: CurbSessionRequest, res) => {
    const candidate = String(req.body?.code || '').trim().toUpperCase();
    if (!candidate) {
      res.status(400).json({ error: 'Enter a recovery code.' });
      return;
    }
    let hashes: string[] = [];
    try {
      const parsed = JSON.parse(req.curbProfile!.recoveryCodeHashes || '[]');
      if (Array.isArray(parsed)) hashes = parsed;
    } catch {
      hashes = [];
    }
    const matchIndex = hashes.findIndex((h) => verifySecret(candidate, h));
    if (matchIndex === -1) {
      await recordAuditLog({
        userId: req.curbProfile!.userId,
        eventType: 'totp_failed',
        severity: 'warning',
        detail: 'Invalid one-time recovery code submitted.',
        deviceSummary: req.curbSession!.userAgentSummary,
      });
      res.status(401).json({ error: 'Invalid or already-used recovery code.' });
      return;
    }

    hashes.splice(matchIndex, 1);
    await db
      .update(userSecurityProfiles)
      .set({ recoveryCodeHashes: JSON.stringify(hashes), updatedAt: new Date() })
      .where(eq(userSecurityProfiles.userId, req.curbProfile!.userId));

    const elevatedUntil = new Date(Date.now() + STEP_UP_WINDOW_MS);
    const [updatedSession] = await db
      .update(activeSessions)
      .set({
        status: 'active',
        totpVerified: true,
        elevatedUntil,
        lastActiveAt: new Date(),
      })
      .where(eq(activeSessions.id, req.curbSession!.id))
      .returning();

    await recordAuditLog({
      userId: req.curbProfile!.userId,
      eventType: 'totp_verified',
      severity: 'warning',
      detail: `Consumed 1 one-time 2FA recovery code (${hashes.length} remaining).`,
      deviceSummary: req.curbSession!.userAgentSummary,
    });

    res.json({
      state: sanitizeStateResponse(updatedSession!, req.curbProfile!),
      remaining: hashes.length,
    });
  });

  return router;
}

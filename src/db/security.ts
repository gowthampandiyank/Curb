import crypto from 'crypto';
import { and, desc, eq, ne } from 'drizzle-orm';
import { db } from './index.ts';
import { activeSessions, auditLogs, userSecurityProfiles } from './schema.ts';
import { redactLogDetail } from '../lib/securityCrypto.ts';

export type SecurityEventType =
  | 'login_success'
  | 'login_blocked_social'
  | 'login_failed'
  | 'captcha_passed'
  | 'captcha_failed'
  | 'security_q_configured'
  | 'security_q_verified'
  | 'security_q_failed'
  | 'totp_enrolled'
  | 'totp_verified'
  | 'totp_failed'
  | 'bank_email_mismatch'
  | 'bank_email_updated'
  | 'warning_email_sent'
  | 'multi_device_blocked'
  | 'session_released'
  | 'vault_locked'
  | 'sensitive_reveal'
  | 'csv_export'
  | 'loan_updated'
  | 'ai_query';

export type AuditSeverity = 'info' | 'warning' | 'critical';

export async function recordAuditLog(params: {
  userId: string;
  eventType: SecurityEventType;
  severity: AuditSeverity;
  detail: string;
  deviceSummary?: string;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      id: `aud_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
      userId: params.userId,
      eventType: params.eventType,
      severity: params.severity,
      detail: redactLogDetail(params.detail),
      deviceSummary: (params.deviceSummary || 'Unknown').slice(0, 80),
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}

export async function getAuditLogs(userId: string, limit = 150) {
  return db
    .select({
      id: auditLogs.id,
      eventType: auditLogs.eventType,
      severity: auditLogs.severity,
      detail: auditLogs.detail,
      deviceSummary: auditLogs.deviceSummary,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .where(eq(auditLogs.userId, userId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}

export async function getSecurityProfileByUserId(userId: string) {
  const rows = await db
    .select()
    .from(userSecurityProfiles)
    .where(eq(userSecurityProfiles.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

export async function getSecurityProfileByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  const rows = await db
    .select()
    .from(userSecurityProfiles)
    .where(eq(userSecurityProfiles.registeredLoginEmail, normalized))
    .limit(1);
  return rows[0] ?? null;
}

export async function ensureSecurityProfile(params: {
  userId: string;
  email: string;
  authProvider: 'google' | 'email';
  passwordHash?: string;
}) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = await getSecurityProfileByUserId(params.userId);
  if (existing) {
    return existing;
  }

  // Single-user enforcement: if another owner profile already exists, reject mismatched email
  const anyExisting = await db.select().from(userSecurityProfiles).limit(1);
  if (anyExisting.length > 0 && anyExisting[0]!.registeredLoginEmail !== normalizedEmail) {
    return null;
  }

  const [created] = await db
    .insert(userSecurityProfiles)
    .values({
      userId: params.userId,
      registeredLoginEmail: normalizedEmail,
      expectedBankAccountEmail: normalizedEmail,
      authProvider: params.authProvider,
      passwordHash: params.passwordHash ?? null,
      singleDeviceOnly: true,
    })
    .returning();
  return created ?? null;
}

export async function getAnyOwnerProfile() {
  const rows = await db.select().from(userSecurityProfiles).limit(1);
  return rows[0] ?? null;
}

export async function findActiveConflictSession(params: {
  userId: string;
  deviceId: string;
  browserSessionId: string;
}) {
  const now = Date.now();
  const staleCutoffMs = 15 * 60 * 1000; // 15 min stale session auto-expiry

  const rows = await db
    .select()
    .from(activeSessions)
    .where(
      and(
        eq(activeSessions.userId, params.userId),
        eq(activeSessions.status, 'active'),
        ne(activeSessions.browserSessionId, params.browserSessionId),
      ),
    )
    .orderBy(desc(activeSessions.lastActiveAt))
    .limit(5);

  for (const row of rows) {
    const age = now - new Date(row.lastActiveAt).getTime();
    if (age < staleCutoffMs) {
      return row;
    }
    // Auto-expire abandoned session
    await db
      .update(activeSessions)
      .set({ status: 'revoked' })
      .where(eq(activeSessions.id, row.id));
  }
  return null;
}

export async function findSessionByTokenHash(tokenHash: string) {
  const rows = await db
    .select()
    .from(activeSessions)
    .where(eq(activeSessions.tokenHash, tokenHash))
    .limit(1);
  return rows[0] ?? null;
}

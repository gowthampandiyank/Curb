import crypto from 'crypto';

// Runtime-generated fallback keys (never hardcoded secrets)
const EPHEMERAL_SIGNING_KEY = crypto.randomBytes(32);

function getTotpKey(): Buffer {
  const raw = process.env['CURB_TOTP_ENCRYPTION_KEY'];
  if (raw && raw.trim().length >= 16) {
    return crypto.createHash('sha256').update(raw.trim()).digest();
  }
  const dbSecret = process.env['SQL_ADMIN_PASSWORD'] || process.env['DATABASE_URL'] || '';
  if (dbSecret) {
    return crypto.createHash('sha256').update(`curb-totp-kdf:${dbSecret}`).digest();
  }
  return EPHEMERAL_SIGNING_KEY;
}

function getChallengeSigningKey(): Buffer {
  const raw = process.env['CURB_SESSION_SIGNING_KEY'];
  if (raw && raw.trim().length >= 16) {
    return crypto.createHash('sha256').update(raw.trim()).digest();
  }
  const dbSecret = process.env['SQL_ADMIN_PASSWORD'] || process.env['DATABASE_URL'] || '';
  if (dbSecret) {
    return crypto.createHash('sha256').update(`curb-challenge-kdf:${dbSecret}`).digest();
  }
  return EPHEMERAL_SIGNING_KEY;
}

export function normalizeSecretText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(plain: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function encryptText(plain: string): string {
  const key = getTotpKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptText(payload: string): string | null {
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    if (!ivHex || !tagHex || !dataHex) return null;
    const key = getTotpKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

// RFC 4648 Base32 for TOTP
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(byteLength = 20): string {
  const buf = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i]!;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function base32Decode(encoded: string): Buffer {
  const clean = encoded.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]!);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(base32Secret: string, stepOffset = 0): string {
  const key = base32Decode(base32Secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + stepOffset;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const codeInt =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(codeInt % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(base32Secret: string, candidateCode: string): boolean {
  const clean = candidateCode.replace(/\D/g, '');
  if (clean.length !== 6) return false;
  const a = Buffer.from(clean);
  for (const offset of [-1, 0, 1]) {
    const expected = Buffer.from(generateTotpCode(base32Secret, offset));
    if (a.length === expected.length && crypto.timingSafeEqual(a, expected)) {
      return true;
    }
  }
  return false;
}

export function buildOtpAuthUri(secret: string, email: string, issuer = 'Curb Vault'): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

// Non-math visual 5-character code CAPTCHA challenge (signed HMAC token, no plain answer returned)
const CAPTCHA_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function renderCodeCaptchaSvg(code: string): string {
  const bg = '#0F0F12';
  const accents = ['#C4A5F5', '#5EE3A1', '#F7D469', '#63C5F2', '#F5F5F7'];
  const lines = Array.from({ length: 4 }, (_, i) => {
    const y1 = crypto.randomInt(6, 38);
    const y2 = crypto.randomInt(6, 38);
    const cx = crypto.randomInt(45, 115);
    const cy = crypto.randomInt(4, 40);
    const color = accents[i % accents.length]!;
    return `<path d="M 4 ${y1} Q ${cx} ${cy} 156 ${y2}" stroke="${color}" stroke-opacity="0.28" stroke-width="1.5" fill="none"/>`;
  }).join('');
  const dots = Array.from({ length: 14 }, () => {
    const cx = crypto.randomInt(6, 154);
    const cy = crypto.randomInt(6, 38);
    return `<circle cx="${cx}" cy="${cy}" r="1.1" fill="#9A9AA6" fill-opacity="0.35"/>`;
  }).join('');
  const chars = code
    .split('')
    .map((ch, idx) => {
      const x = 22 + idx * 28;
      const y = 29 + crypto.randomInt(-3, 4);
      const rot = crypto.randomInt(-18, 19);
      const color = accents[idx % accents.length]!;
      return `<text x="${x}" y="${y}" fill="${color}" font-family="ui-monospace, SFMono-Regular, monospace" font-size="22" font-weight="800" text-anchor="middle" transform="rotate(${rot} ${x} ${y})">${ch}</text>`;
    })
    .join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="44" viewBox="0 0 160 44"><rect width="160" height="44" rx="10" fill="${bg}" stroke="#24242C" stroke-width="1"/>${lines}${dots}${chars}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

export function createCodeCaptcha(): { prompt: string; svgDataUrl: string; token: string } {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CAPTCHA_CHARS[crypto.randomInt(0, CAPTCHA_CHARS.length)]!;
  }
  const expiresAt = Date.now() + 5 * 60 * 1000;
  const nonce = crypto.randomBytes(6).toString('hex');
  const payload = `${expiresAt}.${nonce}.${code}`;
  const sig = crypto
    .createHmac('sha256', getChallengeSigningKey())
    .update(payload)
    .digest('hex');
  const token = Buffer.from(`${expiresAt}.${nonce}.${sig}`).toString('base64url');
  return {
    prompt: 'Type the 5-character code',
    svgDataUrl: renderCodeCaptchaSvg(code),
    token,
  };
}

export function verifyCodeCaptcha(token: string, answer: string): boolean {
  try {
    const decoded = Buffer.from(token, 'base64url').toString('utf8');
    const [expStr, nonce, sig] = decoded.split('.');
    const expiresAt = Number(expStr);
    if (!Number.isFinite(expiresAt) || expiresAt < Date.now() || !nonce || !sig) {
      return false;
    }
    const cleanAns = answer.trim().replace(/\s+/g, '').toUpperCase();
    if (!cleanAns) return false;
    const payload = `${expiresAt}.${nonce}.${cleanAns}`;
    const expectedSig = crypto
      .createHmac('sha256', getChallengeSigningKey())
      .update(payload)
      .digest('hex');
    const a = Buffer.from(sig, 'hex');
    const b = Buffer.from(expectedSig, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function maskAccountNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 'XXXX0000';
  return `XXXX${digits.slice(-4).padStart(4, '0')}`;
}

export function redactLogDetail(detail: string): string {
  return detail
    .replace(/\b\d{9,18}\b/g, (m) => `XXXX${m.slice(-4)}`)
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
    .slice(0, 280);
}

export function summarizeUserAgent(ua: string | undefined): string {
  if (!ua) return 'Unknown Browser';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Safari\//.test(ua) && !/Chrome\//.test(ua)
        ? 'Safari'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : 'Browser';
  const os = /Mac OS X/.test(ua)
    ? 'macOS'
    : /Windows/.test(ua)
      ? 'Windows'
      : /Android/.test(ua)
        ? 'Android'
        : /iPhone|iPad/.test(ua)
          ? 'iOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Device';
  return `${browser} · ${os}`;
}

export function isSafeWebhookUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

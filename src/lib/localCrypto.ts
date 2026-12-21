/**
 * Client-side AES-GCM (256-bit) encryption helper for sensitive local cache entries.
 * Never stores full card/account numbers; masks values to XXXX1234.
 *
 * Uses a non-extractable Web Crypto key persisted inside IndexedDB (`curb_crypto_db`)
 * so ciphertext in `localStorage` is not readable as plaintext.
 */

const DB_NAME = 'curb_crypto_db';
const STORE_NAME = 'keys';
const KEY_ID = 'curb_local_aes_v1';
const ENC_PREFIX = 'enc:v1:';

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getOrCreateAesKey(): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle || typeof indexedDB === 'undefined') {
    return null;
  }
  try {
    const db = await openKeyDb();
    const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(KEY_ID);
      getReq.onsuccess = () => resolve(getReq.result as CryptoKey | undefined);
      getReq.onerror = () => reject(getReq.error);
    });
    if (existing) {
      db.close();
      return existing;
    }
    const key = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false, // non-extractable
      ['encrypt', 'decrypt'],
    );
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const putReq = tx.objectStore(STORE_NAME).put(key, KEY_ID);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
    db.close();
    return key;
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export async function encryptLocalPayload(plaintext: string): Promise<string> {
  const key = await getOrCreateAesKey();
  if (!key) return plaintext;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return `${ENC_PREFIX}${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipher))}`;
}

export async function decryptLocalPayload(raw: string): Promise<string | null> {
  if (!raw.startsWith(ENC_PREFIX)) return raw; // seamless migration from legacy plain JSON
  const key = await getOrCreateAesKey();
  if (!key) return null;
  try {
    const body = raw.slice(ENC_PREFIX.length);
    const [ivB64, ctB64] = body.split('.');
    if (!ivB64 || !ctB64) return null;
    const iv = base64ToBytes(ivB64) as BufferSource;
    const ct = base64ToBytes(ctB64) as BufferSource;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}

/** Always mask bank/card numbers to XXXX1234 — never keep full numbers. */
export function maskLastFour(input: string): string {
  const digits = input.replace(/\D/g, '').slice(-4);
  return `XXXX${(digits || '0000').padStart(4, '0')}`;
}

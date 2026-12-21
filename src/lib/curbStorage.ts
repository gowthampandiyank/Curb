import type { CurbState, CurbTransaction, CurbCategory, CurbPaymentMethod } from '../types/curb';
import { createDemoCurbState } from '../data/curbSeed';
import { decryptLocalPayload, encryptLocalPayload, maskLastFour } from './localCrypto';

export const CURB_STORAGE_KEY = 'curb_finance_state_v1';
export const CURB_STORAGE_ENC_KEY = 'curb_finance_state_enc_v1';

function sanitizeCurbState(parsed: Partial<CurbState>): CurbState {
  const fallback = createDemoCurbState();
  return {
    ...fallback,
    ...parsed,
    accounts: Array.isArray(parsed.accounts)
      ? parsed.accounts.map((a) => ({ ...a, lastFour: maskLastFour(a.lastFour || '').slice(-4) }))
      : fallback.accounts,
    creditCards: Array.isArray(parsed.creditCards)
      ? parsed.creditCards.map((c) => ({ ...c, lastFour: maskLastFour(c.lastFour || '').slice(-4) }))
      : [],
    loans: Array.isArray(parsed.loans) ? parsed.loans : [],
    familyMembers: Array.isArray(parsed.familyMembers) ? parsed.familyMembers : fallback.familyMembers,
    bills: Array.isArray(parsed.bills) ? parsed.bills : [],
    dismissedReminderIds: Array.isArray(parsed.dismissedReminderIds) ? parsed.dismissedReminderIds : [],
    chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
  };
}

export function loadCurbState(): CurbState {
  try {
    const raw = localStorage.getItem(CURB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CurbState>;
      if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.transactions)) {
        return sanitizeCurbState(parsed);
      }
    }
  } catch (err) {
    console.error('Failed to read Curb localStorage state:', err);
  }
  return createDemoCurbState();
}

export async function loadCurbStateAsync(): Promise<CurbState | null> {
  try {
    const encRaw = localStorage.getItem(CURB_STORAGE_ENC_KEY);
    if (encRaw) {
      const plain = await decryptLocalPayload(encRaw);
      if (plain) {
        const parsed = JSON.parse(plain) as Partial<CurbState>;
        if (parsed && Array.isArray(parsed.accounts) && Array.isArray(parsed.transactions)) {
          return sanitizeCurbState(parsed);
        }
      }
    }
  } catch (err) {
    console.error('Failed to decrypt Curb local state:', err);
  }
  return null;
}

export function saveCurbState(state: CurbState): void {
  const masked: CurbState = {
    ...state,
    accounts: state.accounts.map((a) => ({ ...a, lastFour: maskLastFour(a.lastFour || '').slice(-4) })),
    creditCards: state.creditCards.map((c) => ({ ...c, lastFour: maskLastFour(c.lastFour || '').slice(-4) })),
  };
  const json = JSON.stringify(masked);
  void encryptLocalPayload(json)
    .then((cipher) => {
      try {
        localStorage.setItem(CURB_STORAGE_ENC_KEY, cipher);
        // Remove legacy plaintext key once AES-GCM copy is stored
        if (cipher.startsWith('enc:v1:')) {
          localStorage.removeItem(CURB_STORAGE_KEY);
        }
      } catch (err) {
        console.error('Failed to save encrypted Curb state:', err);
      }
    })
    .catch(() => {
      // ignore encryption failure in restricted browser contexts
    });
}

export function daysBetween(fromDateStr: string, toDateStr: string): number {
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toDateStr.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function exportCurbJson(state: CurbState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `curb-backup-${state.referenceDate}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportCurbCsv(
  transactions: CurbTransaction[],
  accountMap: Record<string, string>,
  cardMap: Record<string, string>,
  memberMap: Record<string, string>,
  filename = 'curb-statement.csv',
): void {
  const headers = [
    'Date',
    'Title',
    'Merchant',
    'Type',
    'Category',
    'Payment Method',
    'Account',
    'Credit Card',
    'Family Member',
    'Amount (INR)',
    'Note',
  ];
  const esc = (v: string | number | undefined) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((tx) =>
      [
        tx.date,
        tx.title,
        tx.merchant,
        tx.type,
        tx.category,
        tx.paymentMethod,
        accountMap[tx.accountId] || '',
        tx.cardId ? cardMap[tx.cardId] || '' : '',
        tx.familyMemberId ? memberMap[tx.familyMemberId] || '' : '',
        tx.amount,
        tx.note,
      ]
        .map(esc)
        .join(','),
    );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvStatement(
  csvText: string,
  defaultAccountId: string,
): CurbTransaction[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (names: string[]) => header.findIndex((h) => names.some((n) => h.includes(n)));

  const dateIdx = idx(['date']);
  const titleIdx = idx(['title', 'description', 'narration', 'particular']);
  const merchantIdx = idx(['merchant', 'payee']);
  const typeIdx = idx(['type', 'cr/dr']);
  const catIdx = idx(['category']);
  const methodIdx = idx(['method', 'mode']);
  const amtIdx = idx(['amount', 'inr', 'debit', 'value']);
  const noteIdx = idx(['note', 'remark']);

  const parsed: CurbTransaction[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rawAmt = Number((cols[amtIdx >= 0 ? amtIdx : 1] || '').replace(/[₹,\s]/g, ''));
    if (!Number.isFinite(rawAmt) || rawAmt === 0) continue;

    const rawDate = cols[dateIdx >= 0 ? dateIdx : 0] || '2026-12-20';
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '2026-12-20';
    const rawType = (cols[typeIdx >= 0 ? typeIdx : -1] || '').toLowerCase();
    const type: 'income' | 'expense' =
      rawType.includes('income') || rawType.includes('cr') || rawAmt < 0 && rawType.includes('credit')
        ? 'income'
        : 'expense';

    const title = (cols[titleIdx >= 0 ? titleIdx : 1] || 'Imported Statement Entry').slice(0, 80);
    const merchant = (cols[merchantIdx >= 0 ? merchantIdx : -1] || title).slice(0, 60);
    const category = (cols[catIdx >= 0 ? catIdx : -1] || (type === 'income' ? 'Salary' : 'Misc')) as CurbCategory;
    const method = (cols[methodIdx >= 0 ? methodIdx : -1] || 'Bank Transfer') as CurbPaymentMethod;
    const note = (cols[noteIdx >= 0 ? noteIdx : -1] || 'Imported via CSV').slice(0, 200);

    parsed.push({
      id: `imp_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      merchant,
      amount: Math.abs(rawAmt),
      type,
      category,
      paymentMethod: method,
      accountId: defaultAccountId,
      date: validDate,
      monthKey: validDate.slice(0, 7),
      note,
    });
  }
  return parsed;
}

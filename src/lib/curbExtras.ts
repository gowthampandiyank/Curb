import type { CurbTransaction, GlobalFilterState } from '../types/curb';

export type RiskStage = 'low' | 'caution' | 'high' | 'opportunity';

export function buildUpiDeepLink(params: {
  pa: string;
  pn?: string;
  am: number;
  tn?: string;
}): string {
  const safeVpa = params.pa.trim().replace(/[^a-zA-Z0-9._@-]/g, '');
  const safeAmount = Math.max(0, Number(params.am) || 0).toFixed(2);
  const query = new URLSearchParams();
  query.set('pa', safeVpa || 'merchant@upi');
  if (params.pn?.trim()) query.set('pn', params.pn.trim().slice(0, 48));
  query.set('am', safeAmount);
  query.set('cu', 'INR');
  if (params.tn?.trim()) query.set('tn', params.tn.trim().slice(0, 60));
  return `upi://pay?${query.toString()}`;
}

export function exportTransactionsExcel(
  transactions: CurbTransaction[],
  accountMap: Record<string, string>,
  cardMap: Record<string, string>,
  memberMap: Record<string, string>,
  filename = 'curb-statement.xls',
): void {
  const esc = (v: string | number | undefined) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(
      (tx) =>
        `<tr><td>${esc(tx.date)}</td><td>${esc(tx.title)}</td><td>${esc(tx.merchant)}</td><td>${esc(tx.type)}</td><td>${esc(tx.category)}</td><td>${esc(tx.paymentMethod)}</td><td>${esc(accountMap[tx.accountId])}</td><td>${esc(tx.cardId ? cardMap[tx.cardId] : '')}</td><td>${esc(tx.familyMemberId ? memberMap[tx.familyMemberId] : '')}</td><td>${esc(tx.amount)}</td><td>${esc(tx.note)}</td></tr>`,
    )
    .join('');

  const html = `<html><head><meta charset="utf-8" /></head><body><table border="1"><thead><tr><th>Date</th><th>Title</th><th>Merchant</th><th>Type</th><th>Category</th><th>Payment Method</th><th>Account</th><th>Card</th><th>Member</th><th>Amount (INR)</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getWeekdayShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return '';
  return WEEKDAY_NAMES[new Date(y, m - 1, d).getDay()] || '';
}

function getPseudoTxMinutes(tx: CurbTransaction): number {
  let h = 0;
  for (let i = 0; i < tx.id.length; i++) h = (h * 31 + tx.id.charCodeAt(i)) % 1440;
  return h;
}

export function matchesGlobalFilter(
  dateStr: string,
  filters: GlobalFilterState,
  referenceDate: string,
  opts?: { accountId?: string; paymentMethod?: string; timeSourceTx?: CurbTransaction },
): boolean {
  if (filters.specificDate && dateStr !== filters.specificDate) return false;
  if (filters.yearFilter !== 'all' && dateStr.slice(0, 4) !== filters.yearFilter) return false;
  if (filters.monthFilter !== 'all' && dateStr.slice(5, 7) !== filters.monthFilter) return false;

  if (filters.dayFilter === 'today' && dateStr !== referenceDate) return false;
  if (
    filters.dayFilter !== 'all' &&
    filters.dayFilter !== 'today' &&
    getWeekdayShort(dateStr) !== filters.dayFilter
  ) {
    return false;
  }

  if (filters.accountFilter !== 'all' && opts) {
    if (filters.accountFilter === 'card') {
      if (opts.paymentMethod !== 'Credit Card') return false;
    } else if (filters.accountFilter === 'cash_upi') {
      if (opts.paymentMethod !== 'UPI/QR' && opts.paymentMethod !== 'Cash') return false;
    } else if (opts.accountId && opts.accountId !== filters.accountFilter) {
      return false;
    }
  }

  if (filters.timeRange !== 'all' && opts?.timeSourceTx) {
    const mins = getPseudoTxMinutes(opts.timeSourceTx);
    if (filters.timeRange === 'morning' && (mins < 300 || mins >= 720)) return false;
    if (filters.timeRange === 'afternoon' && (mins < 720 || mins >= 1020)) return false;
    if (filters.timeRange === 'evening' && (mins < 1020 || mins >= 1440)) return false;
    if (filters.timeRange === 'custom') {
      const [sh, sm] = (filters.customTimeStart || '00:00').split(':').map(Number);
      const [eh, em] = (filters.customTimeEnd || '23:59').split(':').map(Number);
      const startM = (sh || 0) * 60 + (sm || 0);
      const endM = (eh || 23) * 60 + (em || 59);
      if (mins < startM || mins > endM) return false;
    }
  }

  return true;
}

export function hasActiveGlobalFilter(filters: GlobalFilterState): boolean {
  return (
    Boolean(filters.specificDate) ||
    filters.timeRange !== 'all' ||
    filters.dayFilter !== 'all' ||
    filters.monthFilter !== 'all' ||
    filters.yearFilter !== 'all' ||
    filters.accountFilter !== 'all'
  );
}

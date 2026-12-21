import React, { useMemo, useState } from 'react';
import {
  Camera,
  Download,
  Edit3,
  Plus,
  QrCode,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { useSecurity } from '../../context/SecurityContext';
import { exportTransactionsExcel, hasActiveGlobalFilter, matchesGlobalFilter } from '../../lib/curbExtras';
import { formatDisplayDate, formatINR, getMonthLabel } from '../../lib/format';
import {
  CURB_CATEGORIES,
  CURB_CATEGORY_COLORS,
  CURB_PAYMENT_METHODS,
  type CurbTransaction,
} from '../../types/curb';

interface CurbExpensesQrTabProps {
  onOpenAdd: (presetQr?: boolean) => void;
  onEditTx: (tx: CurbTransaction) => void;
}

export const CurbExpensesQrTab: React.FC<CurbExpensesQrTabProps> = ({
  onOpenAdd,
  onEditTx,
}) => {
  const {
    state,
    selectedMonth,
    setSelectedMonth,
    selectedDate,
    setSelectedDate,
    deleteTransaction,
    restoreTransaction,
    showToast,
  } = useCurb();
  const { filters, pushUndo } = useCurbExtras();
  const { requireStepUp, logAuditEvent } = useSecurity();
  const globalFilterActive = hasActiveGlobalFilter(filters);

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [memberFilter, setMemberFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income' | 'qr'>('all');
  const [monthScope, setMonthScope] = useState<'selected' | 'all'>('selected');
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);
  const [lightboxImg, setLightboxImg] = useState<{ src: string; title: string } | null>(null);

  const accountMap = useMemo(
    () => Object.fromEntries(state.accounts.map((a) => [a.id, a.name])),
    [state.accounts],
  );
  const cardMap = useMemo(
    () => Object.fromEntries(state.creditCards.map((c) => [c.id, c.name])),
    [state.creditCards],
  );
  const memberMap = useMemo(
    () => Object.fromEntries(state.familyMembers.map((m) => [m.id, m.name])),
    [state.familyMembers],
  );

  const availableMonths = useMemo(() => {
    const keys = new Set<string>([selectedMonth]);
    state.transactions.forEach((t) => keys.add(t.monthKey));
    return Array.from(keys).sort().reverse();
  }, [state.transactions, selectedMonth]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.transactions
      .filter((tx) => {
        if (!globalFilterActive && monthScope === 'selected' && tx.monthKey !== selectedMonth) {
          return false;
        }
        if (
          globalFilterActive &&
          !matchesGlobalFilter(tx.date, filters, state.referenceDate, {
            accountId: tx.accountId,
            paymentMethod: tx.paymentMethod,
            timeSourceTx: tx,
          })
        ) {
          return false;
        }
        if (selectedDate && tx.date !== selectedDate) return false;
        if (catFilter !== 'all' && tx.category !== catFilter) return false;
        if (methodFilter !== 'all' && tx.paymentMethod !== methodFilter) return false;
        if (memberFilter !== 'all' && tx.familyMemberId !== memberFilter) return false;
        if (typeFilter === 'expense' && tx.type !== 'expense') return false;
        if (typeFilter === 'income' && tx.type !== 'income') return false;
        if (typeFilter === 'qr' && !tx.isQrPayment && tx.paymentMethod !== 'UPI/QR') return false;
        if (q) {
          const hay = `${tx.title} ${tx.merchant} ${tx.category} ${tx.note} ${tx.paymentMethod}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [
    state.transactions,
    state.referenceDate,
    globalFilterActive,
    filters,
    monthScope,
    selectedMonth,
    selectedDate,
    catFilter,
    methodFilter,
    memberFilter,
    typeFilter,
    query,
  ]);

  const expenseSum = filtered
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const incomeSum = filtered
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const qrCount = filtered.filter((t) => t.isQrPayment || t.paymentMethod === 'UPI/QR').length;

  return (
    <div className="space-y-4">
      {/* Header + Quick Log */}
      <section className="bento-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Expenses, UPI & QR Receipts</h2>
            <p className="text-xs text-[#8E8E9A]">
              Log fast scanner payments with merchant notes, receipt photo previews, and member tags.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                requireStepUp('export Excel statement', () => {
                  exportTransactionsExcel(filtered, accountMap, cardMap, memberMap);
                  void logAuditEvent('csv_export', 'info', 'Exported Excel (.xls) ledger after 2FA.');
                  showToast('Exported Excel (.xls) statement.');
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[#24242C] bg-[#1A1A20] px-3.5 py-2 text-xs font-semibold text-[#5EE3A1] hover:bg-[#24242C]"
            >
              <Download className="h-3.5 w-3.5" />
              Excel (.xls)
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C4A5F5] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#D4C8FE]"
            >
              <QrCode className="h-3.5 w-3.5" />
              Log QR Payment
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd(false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Entry
            </button>
          </div>
        </div>

        {/* Summary pills */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#24242C] bg-[#1A1A20] px-4 py-3">
            <span className="text-[11px] text-[#8E8E9A]">Filtered Expenses</span>
            <p className="mt-0.5 text-xl font-bold text-white tabular-nums">
              {formatINR(expenseSum)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#24242C] bg-[#1A1A20] px-4 py-3">
            <span className="text-[11px] text-[#8E8E9A]">Filtered Credits</span>
            <p className="mt-0.5 text-xl font-bold text-[#5EE3A1] tabular-nums">
              {formatINR(incomeSum)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#24242C] bg-[#1A1A20] px-4 py-3">
            <span className="text-[11px] text-[#8E8E9A]">UPI / QR Entries</span>
            <p className="mt-0.5 text-xl font-bold text-[#C4A5F5] tabular-nums">
              {qrCount} <span className="text-xs font-normal text-[#7F7F8A]">of {filtered.length}</span>
            </p>
          </div>
        </div>

        {/* Filter bar */}
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
            <input
              type="text"
              placeholder="Search merchant, note, category..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] py-2 pl-9 pr-3 text-sm text-white placeholder-[#686875] outline-none focus:border-[#C4A5F5]"
            />
          </div>

          <select
            value={monthScope === 'all' ? 'ALL' : selectedMonth}
            onChange={(e) => {
              if (e.target.value === 'ALL') {
                setMonthScope('all');
                setSelectedDate(null);
              } else {
                setMonthScope('selected');
                setSelectedMonth(e.target.value);
              }
            }}
            className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-xs text-white outline-none"
          >
            <option value="ALL">All Months</option>
            {availableMonths.map((mk) => (
              <option key={mk} value={mk}>
                {getMonthLabel(mk)}
              </option>
            ))}
          </select>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-xs text-white outline-none"
          >
            <option value="all">All Categories</option>
            {CURB_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-xs text-white outline-none"
          >
            <option value="all">All Modes</option>
            {CURB_PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-xs text-white outline-none"
          >
            <option value="all">All Members</option>
            {state.familyMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        {/* Type chips + active date filter */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'qr', label: 'UPI / QR Only' },
              { id: 'expense', label: 'Expenses' },
              { id: 'income', label: 'Credits' },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setTypeFilter(chip.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                typeFilter === chip.id
                  ? 'bg-white text-[#09090B]'
                  : 'border border-[#24242C] bg-[#1A1A20] text-[#9A9AA6] hover:text-white'
              }`}
            >
              {chip.label}
            </button>
          ))}

          {selectedDate && (
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="inline-flex items-center gap-1 rounded-full bg-[#C4A5F5]/15 px-3 py-1 text-xs font-medium text-[#C4A5F5]"
            >
              Date: {formatDisplayDate(selectedDate)}
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </section>

      {/* Transactions List */}
      <section className="bento-card p-5 sm:p-6">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#8E8E9A]">
            No entries match your filters. Log a QR payment or clear filters to view transactions.
          </div>
        ) : (
          <div className="divide-y divide-[#24242C]">
            {filtered.map((tx) => {
              const catColor = CURB_CATEGORY_COLORS[tx.category] || '#C4A5F5';
              const sourceLabel =
                tx.paymentMethod === 'Credit Card' && tx.cardId
                  ? cardMap[tx.cardId] || 'Credit Card'
                  : accountMap[tx.accountId] || 'Account';
              return (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {tx.receiptDataUrl ? (
                      <button
                        type="button"
                        onClick={() => setLightboxImg({ src: tx.receiptDataUrl!, title: tx.title })}
                        className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#24242C]"
                        aria-label={`View receipt for ${tx.title}`}
                      >
                        <img
                          src={tx.receiptDataUrl}
                          alt={tx.title}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 p-0.5">
                          <Camera className="h-2.5 w-2.5 text-white" />
                        </span>
                      </button>
                    ) : (
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#09090B]"
                        style={{ backgroundColor: catColor }}
                      >
                        <QrCode className="h-4.5 w-4.5" />
                      </span>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-white">{tx.title}</p>
                        {(tx.isQrPayment || tx.paymentMethod === 'UPI/QR') && (
                          <span className="rounded-full bg-[#C4A5F5]/15 px-2 py-0.5 text-[10px] font-semibold text-[#C4A5F5]">
                            UPI/QR
                          </span>
                        )}
                        {tx.familyMemberId && memberMap[tx.familyMemberId] && (
                          <span className="rounded-full bg-[#1E1E26] px-2 py-0.5 text-[10px] text-[#D4D4D8]">
                            {memberMap[tx.familyMemberId]}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-[#8E8E9A]">
                        {tx.merchant} · {tx.category} · {sourceLabel} · {formatDisplayDate(tx.date)}
                      </p>
                      {tx.note && (
                        <p className="mt-0.5 truncate text-[11px] text-[#71717A]">{tx.note}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`mr-1 text-base font-bold tabular-nums ${
                        tx.type === 'income' ? 'text-[#5EE3A1]' : 'text-white'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTx(tx)}
                      className="rounded-lg p-1.5 text-[#8E8E9A] hover:bg-[#1E1E24] hover:text-white"
                      aria-label={`Edit ${tx.title}`}
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {confirmDelId === tx.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const snap = { ...tx };
                            deleteTransaction(tx.id);
                            pushUndo(`Deleted "${tx.title}"`, () => restoreTransaction(snap));
                            setConfirmDelId(null);
                          }}
                          className="rounded-lg bg-[#FB7185]/20 px-2 py-1 text-[11px] font-semibold text-[#FB7185]"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelId(null)}
                          className="text-[11px] text-[#8E8E9A]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelId(tx.id)}
                        className="rounded-lg p-1.5 text-[#8E8E9A] hover:bg-red-500/10 hover:text-red-300"
                        aria-label={`Delete ${tx.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Receipt Photo Lightbox */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[24px] border border-[#24242C] bg-[#0F0F12] p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="truncate text-sm font-semibold text-white">{lightboxImg.title}</h3>
              <button
                type="button"
                onClick={() => setLightboxImg(null)}
                className="rounded-lg p-1 text-[#9A9AA6] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={lightboxImg.src}
              alt={lightboxImg.title}
              className="max-h-[70vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};

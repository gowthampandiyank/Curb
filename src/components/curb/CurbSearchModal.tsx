import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Command,
  CreditCard,
  KeyRound,
  Landmark,
  LayoutGrid,
  PlusCircle,
  QrCode,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { formatDisplayDate, formatINR } from '../../lib/format';
import type { CurbCategory, CurbTabId, CurbTransaction } from '../../types/curb';

interface CurbSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEditTx: (tx: CurbTransaction) => void;
  onNavigate: (tab: CurbTabId) => void;
}

const NAV_COMMANDS: { id: CurbTabId; label: string; keywords: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Go to Overview', keywords: 'home dashboard kpi', icon: LayoutGrid },
  { id: 'accounts', label: 'Go to Accounts & Cards', keywords: 'bank hdfc sbi icici csv card', icon: CreditCard },
  { id: 'loans', label: 'Go to Loans & EMIs', keywords: 'debt emi overdue', icon: Landmark },
  { id: 'bills', label: 'Go to Bills & Family', keywords: 'subscriptions radar recharge electricity', icon: Users },
  { id: 'expenses', label: 'Go to Expenses & QR', keywords: 'upi transactions log', icon: QrCode },
  { id: 'reminders', label: 'Go to Reminders', keywords: 'alerts due', icon: Bell },
  { id: 'advisor', label: 'Go to AI Advisor', keywords: 'gemini coach plan', icon: Sparkles },
  { id: 'audit', label: 'Go to Audit Log & Recovery Codes', keywords: 'security 2fa logs', icon: KeyRound },
];

function guessQuickCategory(text: string): CurbCategory {
  const l = text.toLowerCase();
  if (/lunch|dinner|breakfast|food|coffee|tea|swiggy|zomato|snack/.test(l)) return 'Food';
  if (/uber|ola|auto|cab|bus|metro|fuel|petrol|travel/.test(l)) return 'Travel';
  if (/amazon|flipkart|shop|clothes|shoes/.test(l)) return 'Shopping';
  if (/bill|electricity|power|gas|water|eb/.test(l)) return 'Bills';
  if (/recharge|jio|airtel|wifi|broadband/.test(l)) return 'Recharge';
  if (/rent/.test(l)) return 'Rent';
  if (/med|doctor|hospital|tablet/.test(l)) return 'Health';
  if (/emi|loan/.test(l)) return 'Loan EMI';
  return 'Misc';
}

function parseQuickExpenseCommand(raw: string): { title: string; amount: number; category: CurbCategory } | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(?:add|log|spent|spend)?\s*₹?\s*(\d+(?:\.\d{1,2})?)\s+(.+)$/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const titleRaw = match[2]!.trim();
  if (!Number.isFinite(amount) || amount <= 0 || titleRaw.length < 2) return null;
  return {
    amount,
    title: titleRaw.charAt(0).toUpperCase() + titleRaw.slice(1),
    category: guessQuickCategory(titleRaw),
  };
}

export const CurbSearchModal: React.FC<CurbSearchModalProps> = ({
  isOpen,
  onClose,
  onEditTx,
  onNavigate,
}) => {
  const { state, addTransaction } = useCurb();
  const { celebrate } = useCurbExtras();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const quickExpense = useMemo(() => parseQuickExpenseCommand(query), [query]);

  const navMatches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_COMMANDS.slice(0, 5);
    return NAV_COMMANDS.filter(
      (c) => c.label.toLowerCase().includes(q) || c.keywords.includes(q),
    );
  }, [query]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const txHits = state.transactions
      .filter((t) =>
        !q
          ? true
          : t.title.toLowerCase().includes(q) ||
            t.merchant.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q) ||
            t.paymentMethod.toLowerCase().includes(q) ||
            t.note.toLowerCase().includes(q),
      )
      .slice(0, 6);
    const billHits = q
      ? state.bills.filter(
          (b) => b.title.toLowerCase().includes(q) || b.category.toLowerCase().includes(q),
        )
      : [];
    const loanHits = q
      ? state.loans.filter(
          (l) => l.name.toLowerCase().includes(q) || l.lender.toLowerCase().includes(q),
        )
      : [];
    return { txHits, billHits, loanHits };
  }, [query, state.transactions, state.bills, state.loans]);

  if (!isOpen) return null;

  const handleRunQuickLog = () => {
    if (!quickExpense) return;
    addTransaction({
      title: quickExpense.title,
      merchant: quickExpense.title,
      amount: quickExpense.amount,
      type: 'expense',
      category: quickExpense.category,
      paymentMethod: 'UPI/QR',
      accountId: state.accounts[0]?.id || '',
      date: state.referenceDate,
      note: 'Logged via Ctrl+K Quick Command',
      isQrPayment: true,
    });
    celebrate(`Logged ${formatINR(quickExpense.amount)} for ${quickExpense.title}!`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-16 sm:pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="curb-modal-enter w-full max-w-xl rounded-[24px] border border-[#24242C] bg-[#0F0F12] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#24242C] px-5 py-3.5">
          <Search className="h-4 w-4 text-[#C4A5F5]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && quickExpense) {
                e.preventDefault();
                handleRunQuickLog();
              }
            }}
            placeholder='Try "Add ₹250 lunch" or jump to a tab…'
            className="flex-1 bg-transparent text-sm text-[#F5F5F7] placeholder-[#9A9AA6] outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-[#24242C] bg-[#1A1A20] px-1.5 py-0.5 text-[10px] text-[#9A9AA6]">
            <Command className="h-2.5 w-2.5" />K
          </kbd>
          <button type="button" onClick={onClose} className="text-[#9A9AA6] hover:text-[#F5F5F7]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[440px] overflow-y-auto p-3 space-y-3">
          {/* Quick Expense Action */}
          {quickExpense && (
            <button
              type="button"
              onClick={handleRunQuickLog}
              className="flex w-full items-center justify-between rounded-2xl border border-[#5EE3A1]/40 bg-[#5EE3A1]/10 px-4 py-3 text-left transition hover:bg-[#5EE3A1]/15"
            >
              <div className="flex items-center gap-2.5">
                <PlusCircle className="h-4 w-4 text-[#5EE3A1]" />
                <div>
                  <p className="text-xs font-semibold text-[#F5F5F7]">
                    Quick Log Expense: {quickExpense.title}
                  </p>
                  <p className="text-[10px] text-[#5EE3A1]">
                    Category: {quickExpense.category} · Press Enter to log instantly
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold text-[#5EE3A1] tabular-nums">
                -{formatINR(quickExpense.amount)}
              </span>
            </button>
          )}

          {/* Jump to Tab Commands */}
          {navMatches.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-medium text-[#9A9AA6]">Quick Jump</p>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {navMatches.map((cmd) => {
                  const Icon = cmd.icon;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onClick={() => {
                        onNavigate(cmd.id);
                        onClose();
                      }}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs text-[#F5F5F7] hover:bg-[#1A1A20]"
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-3.5 w-3.5 text-[#C4A5F5]" />
                        {cmd.label}
                      </span>
                      <ArrowRight className="h-3 w-3 text-[#9A9AA6]" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results.loanHits.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-medium text-[#9A9AA6]">Loans</p>
              {results.loanHits.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    onNavigate('loans');
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[#1A1A20]"
                >
                  <span className="text-[#F5F5F7]">{l.name}</span>
                  <span className="tabular-nums text-[#F7D469]">{formatINR(l.emiAmount)} EMI</span>
                </button>
              ))}
            </div>
          )}

          {results.billHits.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-medium text-[#9A9AA6]">Bills &amp; Recharges</p>
              {results.billHits.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onNavigate('bills');
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[#1A1A20]"
                >
                  <span className="text-[#F5F5F7]">{b.title}</span>
                  <span className="tabular-nums text-[#63C5F2]">{formatINR(b.amount)}</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <p className="px-2 pb-1 text-[11px] font-medium text-[#9A9AA6]">Transactions</p>
            {results.txHits.length === 0 ? (
              <p className="py-5 text-center text-xs text-[#9A9AA6]">
                No matches. Try typing <strong className="text-[#F5F5F7]">Add ₹250 lunch</strong>.
              </p>
            ) : (
              results.txHits.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => {
                    onEditTx(tx);
                    onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left hover:bg-[#1A1A20]"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-medium text-[#F5F5F7]">{tx.title}</p>
                    <p className="text-[11px] text-[#9A9AA6] truncate">
                      {formatDisplayDate(tx.date)} · {tx.paymentMethod} · {tx.category}
                    </p>
                  </div>
                  <span
                    className={`money-value tabular-nums shrink-0 text-sm font-semibold ${
                      tx.type === 'income' ? 'text-[#5EE3A1]' : 'text-[#F5F5F7]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatINR(tx.amount)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

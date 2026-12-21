import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { getTodayDateStr } from '../lib/format';
import {
  ALL_CATEGORIES,
  EXPENSE_CATEGORIES,
  FIELD_LIMITS,
  PAYMENT_MODES,
  type CategoryName,
  type PaymentMode,
  type Transaction,
  type TransactionType,
} from '../types';

interface TransactionModalProps {
  isOpen: boolean;
  editingTransaction: Transaction | null;
  defaultDate?: string;
  onClose: () => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  editingTransaction,
  defaultDate,
  onClose,
}) => {
  const { accounts, addTransaction, editTransaction, selectedMonth } = useFinance();

  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryName>('Food');
  const [accountId, setAccountId] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('UPI');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmount(String(editingTransaction.amount));
      setTitle(editingTransaction.title);
      setCategory(editingTransaction.category);
      setAccountId(editingTransaction.accountId);
      setPaymentMode(editingTransaction.paymentMode);
      setDate(editingTransaction.date);
      setNote(editingTransaction.note);
    } else {
      setType('expense');
      setAmount('');
      setTitle('');
      setCategory('Food');
      setAccountId(accounts[0]?.id ?? '');
      setPaymentMode('UPI');
      setDate(defaultDate || (selectedMonth === getTodayDateStr().slice(0, 7) ? getTodayDateStr() : `${selectedMonth}-20`));
      setNote('');
    }
    setError('');
  }, [isOpen, editingTransaction, accounts, defaultDate, selectedMonth]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const availableCategories = type === 'income' ? ALL_CATEGORIES : EXPENSE_CATEGORIES;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    const trimmedTitle = title.trim();
    const trimmedNote = note.trim();

    if (!accountId) {
      setError('Please create a bank account first in the Accounts tab.');
      return;
    }
    if (!trimmedTitle || trimmedTitle.length > FIELD_LIMITS.txTitleMax) {
      setError(`Title must be between 1 and ${FIELD_LIMITS.txTitleMax} characters.`);
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > FIELD_LIMITS.maxAmount) {
      setError('Please enter a valid positive amount in ₹.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Please choose a valid date.');
      return;
    }
    if (trimmedNote.length > FIELD_LIMITS.txNoteMax) {
      setError(`Note must be ${FIELD_LIMITS.txNoteMax} characters or fewer.`);
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const payload = {
        accountId,
        title: trimmedTitle,
        amount: numericAmount,
        type,
        category,
        paymentMode,
        date,
        note: trimmedNote,
      };
      if (editingTransaction) {
        await editTransaction(editingTransaction.id, payload);
      } else {
        await addTransaction(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save transaction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[24px] border border-[#232329] bg-[#141416] p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">
            {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2a2a32] text-zinc-400 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-full border border-[#232329] bg-[#0e0e11] p-1">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  if (t === 'income') setCategory('Salary');
                  else if (category === 'Salary') setCategory('Food');
                }}
                className={`rounded-full py-2 text-sm font-semibold capitalize transition ${
                  type === t
                    ? t === 'expense'
                      ? 'bg-[#C4B5FD] text-[#09090B]'
                      : 'bg-[#6EE7B7] text-[#052e16]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Amount (₹)</label>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="1"
              required
              placeholder="e.g. 1250"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-4 py-3 text-xl font-bold tabular-nums text-white placeholder-zinc-600 outline-none focus:border-[#C4B5FD]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Title</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.txTitleMax}
              placeholder="e.g. Grocery & Food"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-[#C4B5FD]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#C4B5FD] [color-scheme:dark]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryName)}
                className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#C4B5FD]"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c} className="bg-[#141416]">
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Account</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#C4B5FD]"
              >
                {accounts.length === 0 ? (
                  <option value="">No accounts yet</option>
                ) : (
                  accounts.map((a) => (
                    <option key={a.id} value={a.id} className="bg-[#141416]">
                      {a.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Payment Mode</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#C4B5FD]"
              >
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m} className="bg-[#141416]">
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Note (optional)</label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.txNoteMax}
              placeholder="Add any context or merchant note..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-4 py-2.5 text-sm text-white placeholder-zinc-600 outline-none focus:border-[#C4B5FD] resize-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-[#FDE047]/30 bg-[#FDE047]/10 px-3 py-2 text-xs text-[#FDE047]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#2a2a32] px-5 py-2.5 text-sm font-medium text-zinc-300 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#09090B] transition hover:bg-zinc-200 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editingTransaction ? 'Save Changes' : 'Add Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

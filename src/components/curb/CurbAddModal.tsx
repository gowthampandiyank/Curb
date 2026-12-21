import React, { useEffect, useState } from 'react';
import { Camera, QrCode, X } from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import {
  CURB_CATEGORIES,
  CURB_EXPENSE_CATEGORIES,
  CURB_PAYMENT_METHODS,
  type CurbCategory,
  type CurbPaymentMethod,
  type CurbTransaction,
  type CurbTxType,
} from '../../types/curb';

interface CurbAddModalProps {
  isOpen: boolean;
  editingTx: CurbTransaction | null;
  presetQr?: boolean;
  defaultDate?: string;
  onClose: () => void;
}

export const CurbAddModal: React.FC<CurbAddModalProps> = ({
  isOpen,
  editingTx,
  presetQr = false,
  defaultDate,
  onClose,
}) => {
  const { state, addTransaction, updateTransaction } = useCurb();

  const [type, setType] = useState<CurbTxType>('expense');
  const [title, setTitle] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<CurbCategory>('Food');
  const [paymentMethod, setPaymentMethod] = useState<CurbPaymentMethod>('UPI/QR');
  const [accountId, setAccountId] = useState('');
  const [cardId, setCardId] = useState('');
  const [familyMemberId, setFamilyMemberId] = useState('');
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [isQr, setIsQr] = useState(false);
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTx) {
      setType(editingTx.type);
      setTitle(editingTx.title);
      setMerchant(editingTx.merchant);
      setAmount(String(editingTx.amount));
      setCategory(editingTx.category);
      setPaymentMethod(editingTx.paymentMethod);
      setAccountId(editingTx.accountId);
      setCardId(editingTx.cardId || state.creditCards[0]?.id || '');
      setFamilyMemberId(editingTx.familyMemberId || state.familyMembers[0]?.id || '');
      setDate(editingTx.date);
      setNote(editingTx.note);
      setIsQr(Boolean(editingTx.isQrPayment));
      setReceiptDataUrl(editingTx.receiptDataUrl);
    } else {
      setType('expense');
      setTitle(presetQr ? 'QR Merchant Payment' : '');
      setMerchant('');
      setAmount('');
      setCategory(presetQr ? 'Shopping' : 'Food');
      setPaymentMethod('UPI/QR');
      setAccountId(state.accounts[0]?.id || '');
      setCardId(state.creditCards[0]?.id || '');
      setFamilyMemberId(state.familyMembers[0]?.id || '');
      setDate(defaultDate || state.referenceDate);
      setNote('');
      setIsQr(presetQr);
      setReceiptDataUrl(undefined);
    }
    setError('');
  }, [isOpen, editingTx, presetQr, defaultDate, state.accounts, state.creditCards, state.familyMembers, state.referenceDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_200_000) {
      setError('Receipt image should be under 1.2 MB so it fits safely in local storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptDataUrl(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!title.trim()) {
      setError('Enter a short title or description.');
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Amount must be greater than ₹0.');
      return;
    }
    if (paymentMethod === 'Credit Card' && !cardId) {
      setError('Add a credit card in Accounts & Cards first.');
      return;
    }
    if (paymentMethod !== 'Credit Card' && !accountId && state.accounts.length > 0) {
      setError('Choose a linked bank account.');
      return;
    }

    const payload = {
      title: title.trim().slice(0, 80),
      merchant: (merchant.trim() || title.trim()).slice(0, 60),
      amount: numeric,
      type,
      category,
      paymentMethod,
      accountId: accountId || state.accounts[0]?.id || '',
      cardId: paymentMethod === 'Credit Card' ? cardId : undefined,
      familyMemberId: familyMemberId || undefined,
      date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : state.referenceDate,
      note: note.trim().slice(0, 240),
      receiptDataUrl,
      isQrPayment: isQr || paymentMethod === 'UPI/QR',
    };

    if (editingTx) updateTransaction(editingTx.id, payload);
    else addTransaction(payload);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingTx ? 'Edit entry' : 'Add entry'}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl rounded-t-[28px] sm:rounded-[24px] border border-[#24242C] bg-[#0F0F12] p-6 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isQr && <QrCode className="h-5 w-5 text-[#F7D469]" />}
            <h2 className="text-lg font-semibold text-white">
              {editingTx ? 'Edit Entry' : isQr ? 'Log UPI / QR Payment' : 'Quick Log Entry'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#24242C] text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-full border border-[#24242C] bg-[#050507] p-1">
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
                      ? 'bg-[#C4A5F5] text-[#09090B]'
                      : 'bg-[#5EE3A1] text-[#052e16]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Amount (₹)</label>
              <input
                type="number"
                step="any"
                min="1"
                required
                placeholder="e.g. 640"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-4 py-2.5 text-lg font-bold tabular-nums text-white outline-none focus:border-[#C4A5F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#C4A5F5] [color-scheme:dark]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Reliance Fresh QR"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#C4A5F5]"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Merchant / Payee</label>
              <input
                type="text"
                placeholder="Optional store or UPI ID"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#C4A5F5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CurbCategory)}
                className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3 py-2.5 text-sm text-white outline-none focus:border-[#C4A5F5]"
              >
                {(type === 'income' ? CURB_CATEGORIES : CURB_EXPENSE_CATEGORIES).map((c) => (
                  <option key={c} value={c} className="bg-[#0F0F12]">{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as CurbPaymentMethod)}
                className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3 py-2.5 text-sm text-white outline-none focus:border-[#C4A5F5]"
              >
                {CURB_PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m} className="bg-[#0F0F12]">{m}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {paymentMethod === 'Credit Card' ? (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Credit Card</label>
                <select
                  value={cardId}
                  onChange={(e) => setCardId(e.target.value)}
                  className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3 py-2.5 text-sm text-white outline-none focus:border-[#F7D469]"
                >
                  {state.creditCards.length === 0 ? (
                    <option value="">No cards yet</option>
                  ) : (
                    state.creditCards.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#0F0F12]">
                        {c.name} (••{c.lastFour})
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Linked Bank Account</label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3 py-2.5 text-sm text-white outline-none focus:border-[#C4A5F5]"
                >
                  {state.accounts.length === 0 ? (
                    <option value="">No accounts yet</option>
                  ) : (
                    state.accounts.map((a) => (
                      <option key={a.id} value={a.id} className="bg-[#0F0F12]">
                        {a.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Family Member</label>
              <select
                value={familyMemberId}
                onChange={(e) => setFamilyMemberId(e.target.value)}
                className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3 py-2.5 text-sm text-white outline-none focus:border-[#C4A5F5]"
              >
                {state.familyMembers.map((m) => (
                  <option key={m.id} value={m.id} className="bg-[#0F0F12]">
                    {m.name} ({m.relation})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">Scanner / Receipt Note</label>
            <textarea
              rows={2}
              placeholder="UTR ref, QR note, or why this purchase was needed..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3.5 py-2 text-sm text-white outline-none focus:border-[#C4A5F5] resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[#24242C] bg-[#18181c] px-4 py-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-300 hover:text-white">
              <Camera className="h-4 w-4 text-[#63C5F2]" />
              <span>{receiptDataUrl ? 'Replace receipt photo' : 'Attach receipt / QR photo'}</span>
              <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
            </label>
            {receiptDataUrl && (
              <div className="flex items-center gap-2">
                <img
                  src={receiptDataUrl}
                  alt="Receipt preview"
                  className="h-10 w-10 rounded-lg object-cover border border-[#24242C]"
                />
                <button
                  type="button"
                  onClick={() => setReceiptDataUrl(undefined)}
                  className="text-xs text-zinc-400 hover:text-red-400"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          {error && <p className="text-xs text-[#F7D469]">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#24242C] px-5 py-2.5 text-sm text-zinc-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#09090B] hover:bg-zinc-200"
            >
              {editingTx ? 'Save Changes' : 'Log Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

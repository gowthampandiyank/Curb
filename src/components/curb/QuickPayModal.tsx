import React, { useEffect, useState } from 'react';
import { Building2, CheckCircle2, QrCode, Smartphone, X } from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { buildUpiDeepLink } from '../../lib/curbExtras';
import { formatINR } from '../../lib/format';

export const QuickPayModal: React.FC = () => {
  const { state, accountSummaries, addTransaction, payLoanEmi, toggleBillPaid } = useCurb();
  const { quickPayPreset, closeQuickPay, celebrate, queueOfflineEntry } = useCurbExtras();

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [vpa, setVpa] = useState('merchant@okaxis');
  const [accountId, setAccountId] = useState('');
  const [transferMode, setTransferMode] = useState<'IMPS' | 'NEFT' | 'Debit'>('IMPS');
  const [referenceNo, setReferenceNo] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!quickPayPreset) return;
    setTitle(quickPayPreset.title);
    setAmount(quickPayPreset.amount > 0 ? String(quickPayPreset.amount) : '');
    setVpa(quickPayPreset.vpa || 'merchant@okaxis');
    setAccountId(quickPayPreset.accountId || state.accounts[0]?.id || '');
    setReferenceNo('');
    setNote(
      quickPayPreset.sourceType === 'loan'
        ? 'EMI settlement'
        : quickPayPreset.sourceType === 'bill'
          ? 'Bill settlement'
          : 'Curb Quick Pay',
    );
  }, [quickPayPreset, state.accounts]);

  if (!quickPayPreset) return null;

  const isUpi = quickPayPreset.mode === 'upi';
  const numericAmount = Math.max(0, Number(amount) || 0);
  const upiHref = buildUpiDeepLink({
    pa: vpa,
    pn: title || 'Merchant',
    am: numericAmount,
    tn: note || title,
  });

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!numericAmount || (!isUpi && !accountId)) return;

    const chosenAccount = accountId || state.accounts[0]?.id || '';
    if (!navigator.onLine) {
      queueOfflineEntry(title || 'Offline Payment', numericAmount);
    }

    if (quickPayPreset.sourceType === 'loan' && quickPayPreset.sourceId) {
      payLoanEmi(quickPayPreset.sourceId, numericAmount, chosenAccount, state.referenceDate);
      celebrate(`EMI paid (${formatINR(numericAmount)}) — great discipline staying on track!`);
    } else if (quickPayPreset.sourceType === 'bill' && quickPayPreset.sourceId) {
      const existing = state.bills.find((b) => b.id === quickPayPreset.sourceId);
      if (existing && !existing.paid) {
        toggleBillPaid(existing.id, chosenAccount, state.referenceDate);
      } else {
        addTransaction({
          title: title || 'Bill Payment',
          merchant: isUpi ? vpa : transferMode,
          amount: numericAmount,
          type: 'expense',
          category: 'Bills',
          paymentMethod: isUpi ? 'UPI/QR' : 'Bank Transfer',
          accountId: chosenAccount,
          date: state.referenceDate,
          note: `${isUpi ? 'UPI' : transferMode}${referenceNo ? ` · Ref ${referenceNo}` : ''}`,
          isQrPayment: isUpi,
        });
      }
      celebrate(`Bill settled (${formatINR(numericAmount)}) — one less worry this month!`);
    } else {
      addTransaction({
        title: title.trim() || (isUpi ? 'UPI App Payment' : `${transferMode} Bank Transfer`),
        merchant: isUpi ? vpa.trim() || 'UPI Merchant' : transferMode,
        amount: numericAmount,
        type: 'expense',
        category: 'Misc',
        paymentMethod: isUpi ? 'UPI/QR' : 'Bank Transfer',
        accountId: chosenAccount,
        date: state.referenceDate,
        note: `${note.trim()}${referenceNo.trim() ? ` · Ref: ${referenceNo.trim()}` : ''}`.trim(),
        isQrPayment: isUpi,
      });
      celebrate(
        isUpi
          ? `UPI payment of ${formatINR(numericAmount)} logged cleanly.`
          : `${transferMode} transfer of ${formatINR(numericAmount)} recorded.`,
      );
    }

    closeQuickPay();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isUpi ? 'UPI App Pay' : 'Bank Transfer Drawer'}
    >
      <div className="curb-modal-enter w-full max-w-md rounded-3xl border border-[#24242C] bg-[#0F0F12] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#24242C] bg-[#1A1A20]">
              {isUpi ? (
                <Smartphone className="h-5 w-5 text-[#C4A5F5]" />
              ) : (
                <Building2 className="h-5 w-5 text-[#63C5F2]" />
              )}
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#F5F5F7]">
                {isUpi ? 'UPI App Pay' : 'Bank Transfer'}
              </h3>
              <p className="text-xs text-[#9A9AA6]">
                {isUpi
                  ? 'Deep-link GPay / PhonePe / Paytm & confirm'
                  : 'NEFT / IMPS / Debit settlement drawer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeQuickPay}
            aria-label="Close payment modal"
            className="rounded-full p-1.5 text-[#9A9AA6] hover:bg-[#1A1A20] hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs text-[#9A9AA6]">Payment Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., BESCOM Electricity or Car EMI"
              className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-[#F5F5F7] outline-none focus:border-[#C4A5F5]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-[#9A9AA6]">Amount (₹)</label>
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1500"
                className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-[#F5F5F7] tabular-nums outline-none focus:border-[#C4A5F5]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#9A9AA6]">
                {isUpi ? 'Linked Account' : 'From Bank Account'}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-[#F5F5F7] outline-none focus:border-[#C4A5F5]"
              >
                {accountSummaries.map((a) => (
                  <option key={a.id} value={a.id} className="bg-[#0F0F12]">
                    {a.name} ({formatINR(a.currentBalance)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isUpi ? (
            <>
              <div>
                <label className="mb-1 block text-xs text-[#9A9AA6]">UPI ID / VPA</label>
                <input
                  type="text"
                  required
                  value={vpa}
                  onChange={(e) => setVpa(e.target.value)}
                  placeholder="merchant@okicici"
                  className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-[#F5F5F7] outline-none focus:border-[#C4A5F5]"
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3">
                <div className="flex items-center gap-2.5 text-xs text-[#9A9AA6]">
                  <QrCode className="h-5 w-5 shrink-0 text-[#C4A5F5]" />
                  <span>
                    Opens your installed UPI app via sanitized <code className="text-[#F5F5F7]">upi://pay</code> link.
                  </span>
                </div>
                <a
                  href={upiHref}
                  className="shrink-0 rounded-full bg-[#C4A5F5] px-3 py-1.5 text-xs font-semibold text-[#09090B] transition hover:opacity-90"
                >
                  Open UPI App
                </a>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#9A9AA6]">Transfer Mode</label>
                <select
                  value={transferMode}
                  onChange={(e) => setTransferMode(e.target.value as 'IMPS' | 'NEFT' | 'Debit')}
                  className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-[#F5F5F7] outline-none focus:border-[#63C5F2]"
                >
                  <option value="IMPS" className="bg-[#0F0F12]">
                    IMPS
                  </option>
                  <option value="NEFT" className="bg-[#0F0F12]">
                    NEFT
                  </option>
                  <option value="Debit" className="bg-[#0F0F12]">
                    Debit Card
                  </option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9A9AA6]">Reference / UTR</label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Optional UTR"
                  className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-[#F5F5F7] outline-none focus:border-[#63C5F2]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-[#9A9AA6]">Note</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note"
              className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-[#F5F5F7] outline-none focus:border-[#C4A5F5]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={closeQuickPay}
              className="rounded-full border border-[#24242C] px-4 py-2 text-xs font-medium text-[#9A9AA6] hover:text-[#F5F5F7]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:opacity-90"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm Payment Logged
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

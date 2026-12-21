import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Landmark,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { useSecurity } from '../../context/SecurityContext';
import { matchesGlobalFilter } from '../../lib/curbExtras';
import { daysBetween } from '../../lib/curbStorage';
import { formatDisplayDate, formatINR } from '../../lib/format';
import type { CurbLoan, ObligationStatus } from '../../types/curb';
import { RiskBadge } from './RiskBadge';

function getLiveStatus(loan: CurbLoan, refDate: string): ObligationStatus {
  if (loan.remainingBalance <= 0) return 'paid';
  if (loan.paidAmountThisCycle >= loan.emiAmount) return 'paid';
  const diff = daysBetween(refDate, loan.nextDueDate);
  if (diff < 0) return 'overdue';
  if (diff <= 5) return 'due_soon';
  return 'upcoming';
}

interface CurbLoansTabProps {
  defaultPendingOnly?: boolean;
  onClearPendingOnly?: () => void;
}

export const CurbLoansTab: React.FC<CurbLoansTabProps> = ({
  defaultPendingOnly = false,
  onClearPendingOnly,
}) => {
  const { state, addLoan, deleteLoan, restoreLoan, payLoanEmi } = useCurb();
  const { filters, openQuickPay, celebrate, pushUndo } = useCurbExtras();
  const { requireStepUp, logAuditEvent } = useSecurity();
  const [pendingOnly, setPendingOnly] = useState(defaultPendingOnly);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [lender, setLender] = useState('');
  const [principal, setPrincipal] = useState('');
  const [remainingBalance, setRemainingBalance] = useState('');
  const [interestRate, setInterestRate] = useState('9.5');
  const [emiAmount, setEmiAmount] = useState('');
  const [tenureMonths, setTenureMonths] = useState('36');
  const [paidEmis, setPaidEmis] = useState('0');
  const [linkedAccountId, setLinkedAccountId] = useState(state.accounts[0]?.id || '');
  const [nextDueDate, setNextDueDate] = useState(state.referenceDate);

  // Partial payment inline UI
  const [partialLoanId, setPartialLoanId] = useState<string | null>(null);
  const [partialAmount, setPartialAmount] = useState('');
  const [partialAccId, setPartialAccId] = useState(state.accounts[0]?.id || '');
  const [confirmDelId, setConfirmDelId] = useState<string | null>(null);

  const enrichedLoans = useMemo(() => {
    return state.loans
      .filter((l) =>
        matchesGlobalFilter(l.nextDueDate, filters, state.referenceDate, {
          accountId: l.linkedAccountId,
        }),
      )
      .map((l) => {
        const liveStatus = getLiveStatus(l, state.referenceDate);
        const diff = daysBetween(state.referenceDate, l.nextDueDate);
        const dueThisCycle = Math.max(0, l.emiAmount - l.paidAmountThisCycle);
        return { ...l, liveStatus, daysUntilDue: diff, dueThisCycle };
      })
      .filter((l) => (!pendingOnly ? true : l.liveStatus !== 'paid'));
  }, [state.loans, state.referenceDate, filters, pendingOnly]);

  const queueLoans = useMemo(
    () =>
      enrichedLoans
        .filter((l) => l.remainingBalance > 0)
        .sort((a, b) => a.daysUntilDue - b.daysUntilDue),
    [enrichedLoans],
  );

  const totalRemaining = enrichedLoans.reduce((s, l) => s + l.remainingBalance, 0);
  const totalMonthlyEmi = queueLoans.reduce((s, l) => s + l.emiAmount, 0);
  const overdueLoans = queueLoans.filter((l) => l.liveStatus === 'overdue');

  const accountMap = useMemo(
    () => Object.fromEntries(state.accounts.map((a) => [a.id, a.name])),
    [state.accounts],
  );

  const handleAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const p = Math.max(0, Number(principal) || 0);
    const rem = remainingBalance === '' ? p : Math.max(0, Number(remainingBalance) || 0);
    const payload = {
      name: name.trim(),
      lender: lender.trim() || 'Lender',
      principal: p,
      remainingBalance: rem,
      interestRate: Math.max(0, Number(interestRate) || 0),
      emiAmount: Math.max(0, Number(emiAmount) || 0),
      tenureMonths: Math.max(1, Number(tenureMonths) || 12),
      paidEmis: Math.max(0, Number(paidEmis) || 0),
      linkedAccountId: linkedAccountId || state.accounts[0]?.id || '',
      nextDueDate: nextDueDate || state.referenceDate,
    };
    requireStepUp('add a loan obligation', () => {
      addLoan(payload);
      void logAuditEvent('loan_updated', 'info', `Added loan "${payload.name}" after 2FA step-up.`);
      setName('');
      setLender('');
      setPrincipal('');
      setRemainingBalance('');
      setEmiAmount('');
      setShowForm(false);
    });
  };

  const handlePartialSubmit = (e: React.FormEvent, loanId: string) => {
    e.preventDefault();
    const amt = Number(partialAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    requireStepUp('log a partial loan payment', () => {
      payLoanEmi(loanId, amt, partialAccId || state.accounts[0]?.id || '', state.referenceDate);
      void logAuditEvent('loan_updated', 'info', 'Logged partial loan payment after 2FA step-up.');
      setPartialLoanId(null);
      setPartialAmount('');
    });
  };

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="bento-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9A9AA6]">Total Loan Balance</span>
            <Landmark className="h-4 w-4 text-[#C4B5FD]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-white tabular-nums">{formatINR(totalRemaining)}</p>
          <p className="mt-1 text-xs text-[#7F7F8A]">{queueLoans.length} active loans</p>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9A9AA6]">Monthly EMI Commitment</span>
            <Clock className="h-4 w-4 text-[#7DD3FC]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-white tabular-nums">{formatINR(totalMonthlyEmi)}</p>
          <p className="mt-1 text-xs text-[#7F7F8A]">Auto-deducted only when marked paid</p>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9A9AA6]">Missed / Overdue EMIs</span>
            <AlertTriangle
              className={`h-4 w-4 ${overdueLoans.length > 0 ? 'text-red-400' : 'text-[#6EE7B7]'}`}
            />
          </div>
          <p
            className={`mt-2 text-3xl font-bold tabular-nums ${
              overdueLoans.length > 0 ? 'text-red-300' : 'text-[#6EE7B7]'
            }`}
          >
            {formatINR(overdueLoans.reduce((s, l) => s + l.dueThisCycle, 0))}
          </p>
          <p className="mt-1 text-xs text-[#7F7F8A]">
            {overdueLoans.length === 0
              ? 'All EMIs on schedule'
              : `${overdueLoans.length} overdue obligation${overdueLoans.length > 1 ? 's' : ''}`}
          </p>
        </div>
      </div>

      {/* Add Loan Form Header */}
      <section className="bento-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Unpaid / Pending Obligations Queue</h2>
            <p className="text-xs text-[#8E8E9A]">
              Sorted by urgency. Clearing an EMI records a debit transaction and advances the next due date.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingOnly((v) => !v);
                if (pendingOnly && onClearPendingOnly) onClearPendingOnly();
              }}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                pendingOnly
                  ? 'bg-[#FB7185]/20 text-[#FB7185] border border-[#FB7185]/40'
                  : 'border border-[#24242C] bg-[#1A1A20] text-[#9A9AA6] hover:text-[#F5F5F7]'
              }`}
            >
              {pendingOnly ? 'Showing Pending / Overdue' : 'Filter Pending Only'}
            </button>
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7]"
            >
              {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {showForm ? 'Close Form' : 'Add Loan'}
            </button>
          </div>
        </div>

        {showForm && (
          <form
            onSubmit={handleAddLoan}
            className="mb-5 rounded-[20px] border border-[#2D2D36] bg-[#0F0F13] p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Loan Name (e.g. Car Loan)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none focus:border-[#C4B5FD]"
              />
              <input
                type="text"
                placeholder="Lender (e.g. HDFC, SBI)"
                value={lender}
                onChange={(e) => setLender(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none focus:border-[#C4B5FD]"
              />
              <input
                type="number"
                min="0"
                required
                placeholder="Principal Amount (₹)"
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none"
              />
              <input
                type="number"
                min="0"
                placeholder="Remaining Balance (₹)"
                value={remainingBalance}
                onChange={(e) => setRemainingBalance(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none"
              />
              <input
                type="number"
                min="0"
                required
                placeholder="Monthly EMI (₹)"
                value={emiAmount}
                onChange={(e) => setEmiAmount(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none"
              />
              <input
                type="number"
                step="0.1"
                min="0"
                placeholder="Interest Rate (% p.a.)"
                value={interestRate}
                onChange={(e) => setInterestRate(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none"
              />
              <input
                type="number"
                min="1"
                placeholder="Tenure (months)"
                value={tenureMonths}
                onChange={(e) => setTenureMonths(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none"
              />
              <input
                type="number"
                min="0"
                placeholder="EMIs Already Paid"
                value={paidEmis}
                onChange={(e) => setPaidEmis(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none"
              />
              <select
                value={linkedAccountId || state.accounts[0]?.id || ''}
                onChange={(e) => setLinkedAccountId(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white outline-none"
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="rounded-xl border border-[#2A2A32] bg-[#16161A] px-3 py-2 text-sm text-white outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#C4B5FD] px-4 py-2 text-sm font-semibold text-[#09090B] hover:bg-[#D4C8FE] sm:col-span-2"
              >
                Save Loan
              </button>
            </div>
          </form>
        )}

        {enrichedLoans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2A2A32] p-8 text-center text-sm text-[#8E8E9A]">
            No loans tracked yet. Add a loan above to monitor EMIs, interest rates, and overdue dates.
          </div>
        ) : (
          <div className="space-y-3">
            {enrichedLoans
              .slice()
              .sort((a, b) => a.daysUntilDue - b.daysUntilDue)
              .map((loan) => {
                const progressPct =
                  loan.tenureMonths > 0
                    ? Math.min(100, Math.round((loan.paidEmis / loan.tenureMonths) * 100))
                    : 0;
                const isOverdue = loan.liveStatus === 'overdue';
                const riskStage =
                  loan.liveStatus === 'paid'
                    ? 'low'
                    : loan.liveStatus === 'overdue'
                      ? 'high'
                      : loan.liveStatus === 'due_soon'
                        ? 'caution'
                        : 'low';
                const riskLabel =
                  loan.liveStatus === 'paid'
                    ? 'Paid'
                    : loan.liveStatus === 'overdue'
                      ? 'Missed / Overdue'
                      : loan.liveStatus === 'due_soon'
                        ? 'Due Soon'
                        : 'On Track';
                return (
                  <div
                    key={loan.id}
                    className={`rounded-[20px] border p-4 ${
                      isOverdue
                        ? 'border-[#FB7185]/40 bg-[#FB7185]/[0.05]'
                        : 'border-[#24242C] bg-[#1A1A20]/50'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-[#F5F5F7]">{loan.name}</h3>
                          <RiskBadge stage={riskStage} label={riskLabel} compact />
                        </div>
                        <p className="text-xs text-[#8E8E9A]">
                          {loan.lender} · {loan.interestRate}% p.a. · Linked:{' '}
                          {accountMap[loan.linkedAccountId] || 'Bank'} · Next due:{' '}
                          <span className={isOverdue ? 'font-semibold text-red-300' : 'text-[#D4D4D8]'}>
                            {formatDisplayDate(loan.nextDueDate)}
                          </span>{' '}
                          (
                          {loan.daysUntilDue < 0
                            ? `${Math.abs(loan.daysUntilDue)}d overdue`
                            : loan.daysUntilDue === 0
                              ? 'Due today'
                              : `in ${loan.daysUntilDue}d`}
                          )
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <p className="text-[11px] text-[#8E8E9A]">EMI Due</p>
                          <p className="text-xl font-bold text-white tabular-nums">
                            {formatINR(loan.dueThisCycle)}
                          </p>
                          {loan.paidAmountThisCycle > 0 && (
                            <p className="text-[11px] text-[#6EE7B7] tabular-nums">
                              Paid {formatINR(loan.paidAmountThisCycle)} this cycle
                            </p>
                          )}
                        </div>
                        {confirmDelId === loan.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                requireStepUp('delete a loan obligation', () => {
                                  const snapshot: CurbLoan = { ...loan };
                                  deleteLoan(loan.id);
                                  pushUndo(`Removed "${loan.name}"`, () => restoreLoan(snapshot));
                                  void logAuditEvent(
                                    'loan_updated',
                                    'warning',
                                    `Deleted loan "${loan.name}" after 2FA step-up.`,
                                  );
                                  setConfirmDelId(null);
                                });
                              }}
                              className="rounded-lg bg-red-500/20 px-2 py-1 text-[11px] font-semibold text-red-300"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelId(null)}
                              className="rounded-lg px-1.5 py-1 text-[11px] text-[#8E8E9A]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelId(loan.id)}
                            className="rounded-lg p-1.5 text-[#8E8E9A] hover:bg-red-500/10 hover:text-red-300"
                            aria-label={`Delete ${loan.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-[#7F7F8A]">Principal</span>
                        <p className="font-semibold text-[#D4D4D8] tabular-nums">
                          {formatINR(loan.principal)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#7F7F8A]">Remaining</span>
                        <p className="font-semibold text-[#FDE047] tabular-nums">
                          {formatINR(loan.remainingBalance)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#7F7F8A]">EMIs Paid</span>
                        <p className="font-semibold text-white tabular-nums">
                          {loan.paidEmis} / {loan.tenureMonths}
                        </p>
                      </div>
                      <div>
                        <span className="text-[#7F7F8A]">Last Paid</span>
                        <p className="font-semibold text-[#D4D4D8]">
                          {loan.lastPaidDate ? formatDisplayDate(loan.lastPaidDate) : '—'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#1E1E24]">
                      <div
                        className="h-full rounded-full bg-[#C4B5FD] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    {loan.remainingBalance > 0 && (
                      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                        {partialLoanId === loan.id ? (
                          <form
                            onSubmit={(e) => handlePartialSubmit(e, loan.id)}
                            className="flex w-full flex-wrap items-center gap-2 rounded-xl border border-[#2D2D36] bg-[#16161B] p-2.5 sm:w-auto"
                          >
                            <input
                              type="number"
                              min="1"
                              max={loan.remainingBalance}
                              required
                              placeholder="Partial ₹"
                              value={partialAmount}
                              onChange={(e) => setPartialAmount(e.target.value)}
                              className="w-28 rounded-lg border border-[#2A2A32] bg-[#0F0F13] px-2.5 py-1.5 text-xs text-white tabular-nums outline-none"
                            />
                            <select
                              value={partialAccId || loan.linkedAccountId || state.accounts[0]?.id || ''}
                              onChange={(e) => setPartialAccId(e.target.value)}
                              className="rounded-lg border border-[#2A2A32] bg-[#0F0F13] px-2.5 py-1.5 text-xs text-white outline-none"
                            >
                              {state.accounts.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.name}
                                </option>
                              ))}
                            </select>
                            <button
                              type="submit"
                              className="rounded-lg bg-[#FDE047] px-3 py-1.5 text-xs font-semibold text-[#09090B]"
                            >
                              Log Partial
                            </button>
                            <button
                              type="button"
                              onClick={() => setPartialLoanId(null)}
                              className="px-2 py-1 text-xs text-[#9A9AA6]"
                            >
                              Cancel
                            </button>
                          </form>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                openQuickPay({
                                  mode: 'bank',
                                  title: `${loan.name} EMI`,
                                  amount: loan.dueThisCycle,
                                  accountId: loan.linkedAccountId || state.accounts[0]?.id || '',
                                  sourceType: 'loan',
                                  sourceId: loan.id,
                                })
                              }
                              className="rounded-full border border-[#63C5F2]/40 bg-[#63C5F2]/12 px-3.5 py-1.5 text-xs font-semibold text-[#63C5F2] hover:bg-[#63C5F2]/20"
                            >
                              Pay
                            </button>
                            <button
                              type="button"
                              disabled={state.accounts.length === 0}
                              onClick={() => {
                                setPartialLoanId(loan.id);
                                setPartialAmount(String(Math.round(loan.dueThisCycle / 2)));
                                setPartialAccId(loan.linkedAccountId || state.accounts[0]?.id || '');
                              }}
                              className="rounded-full border border-[#24242C] bg-[#1A1A20] px-3.5 py-1.5 text-xs font-semibold text-[#F7D469] hover:bg-[#24242C] disabled:opacity-40"
                            >
                              Log Partial Payment
                            </button>
                            <button
                              type="button"
                              disabled={state.accounts.length === 0 || loan.dueThisCycle <= 0}
                              onClick={() =>
                                requireStepUp('mark loan EMI paid', () => {
                                  payLoanEmi(
                                    loan.id,
                                    loan.dueThisCycle,
                                    loan.linkedAccountId || state.accounts[0]?.id || '',
                                    state.referenceDate,
                                  );
                                  celebrate(`EMI paid for "${loan.name}" — awesome financial discipline!`);
                                  void logAuditEvent(
                                    'loan_updated',
                                    'info',
                                    `Marked EMI paid for "${loan.name}" after 2FA step-up.`,
                                  );
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#5EE3A1] px-4 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-[#7EEAB5] disabled:opacity-40"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Paid
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        )}
      </section>
    </div>
  );
};

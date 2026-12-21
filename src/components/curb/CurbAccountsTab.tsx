import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CreditCard,
  Download,
  Edit3,
  FileSpreadsheet,
  Landmark,
  Lock,
  Mail,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useSecurity } from '../../context/SecurityContext';
import { exportTransactionsExcel } from '../../lib/curbExtras';
import {
  exportCurbCsv,
  exportCurbJson,
  parseCsvStatement,
} from '../../lib/curbStorage';
import { formatDisplayDate, formatINR } from '../../lib/format';
import {
  ACCENT_HEX,
  type AccentTone,
  type BankAccountType,
  type CurbAccountSummary,
  type CurbCardSummary,
  type CurbState,
} from '../../types/curb';
import { CurbEmptyState, VirtualBankCard } from './CurbMotionPrimitives';
import { IndianCsvImportModal } from './IndianCsvImportModal';
import { RiskBadge } from './RiskBadge';

const ACCENT_OPTIONS: AccentTone[] = ['lavender', 'yellow', 'mint', 'sky'];
const ACCOUNT_TYPES: { id: BankAccountType; label: string }[] = [
  { id: 'salary', label: 'Salary' },
  { id: 'savings', label: 'Savings' },
  { id: 'current', label: 'Current' },
  { id: 'wallet', label: 'Wallet' },
];

export const CurbAccountsTab: React.FC = () => {
  const {
    state,
    accountSummaries,
    cardSummaries,
    totalBankBalance,
    totalCreditOutstanding,
    monthSalary,
    updateMonthlySalary,
    addAccount,
    updateAccount,
    deleteAccount,
    addCreditCard,
    updateCreditCard,
    deleteCreditCard,
    payCreditCard,
    importTransactions,
    replaceState,
    showToast,
  } = useCurb();
  const {
    security,
    isRevealed,
    requireStepUp,
    sendMismatchWarningAlert,
    logAuditEvent,
  } = useSecurity();

  const activeLoginEmail = (security?.registeredLoginEmail || '').trim().toLowerCase();

  // Monthly salary inline editor
  const [editingSalary, setEditingSalary] = useState(false);
  const [salaryDraft, setSalaryDraft] = useState(String(state.monthlySalary));

  // Bank account form state
  const [showAccForm, setShowAccForm] = useState(false);
  const [editingAccId, setEditingAccId] = useState<string | null>(null);
  const [accName, setAccName] = useState('');
  const [accInst, setAccInst] = useState('');
  const [accType, setAccType] = useState<BankAccountType>('savings');
  const [accLastFour, setAccLastFour] = useState('');
  const [accExpectedEmail, setAccExpectedEmail] = useState('');
  const [accOpening, setAccOpening] = useState('');
  const [accBudget, setAccBudget] = useState('');
  const [accColor, setAccColor] = useState<AccentTone>('lavender');
  const [confirmDelAccId, setConfirmDelAccId] = useState<string | null>(null);

  // Credit card form state
  const [showCardForm, setShowCardForm] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [ccName, setCcName] = useState('');
  const [ccIssuer, setCcIssuer] = useState('');
  const [ccLastFour, setCcLastFour] = useState('');
  const [ccLimit, setCcLimit] = useState('');
  const [ccOpening, setCcOpening] = useState('');
  const [ccStmtDay, setCcStmtDay] = useState('15');
  const [ccDueDate, setCcDueDate] = useState(state.referenceDate);
  const [ccColor, setCcColor] = useState<AccentTone>('yellow');
  const [confirmDelCardId, setConfirmDelCardId] = useState<string | null>(null);

  // Pay Card inline form state
  const [payingCardId, setPayingCardId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payAccountId, setPayAccountId] = useState(state.accounts[0]?.id || '');
  const [payDate, setPayDate] = useState(state.referenceDate);

  // Statement import
  const csvInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const [importTargetAccId, setImportTargetAccId] = useState(state.accounts[0]?.id || '');
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  // Selected ledger account filter
  const [ledgerAccFilter, setLedgerAccFilter] = useState<string>('all');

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

  const ledgerTxs = useMemo(() => {
    return [...state.transactions]
      .filter((t) => (ledgerAccFilter === 'all' ? true : t.accountId === ledgerAccFilter))
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 12);
  }, [state.transactions, ledgerAccFilter]);

  const totalCreditLimit = cardSummaries.reduce((s, c) => s + c.creditLimit, 0);
  const overallUtil =
    totalCreditLimit > 0 ? Math.min(100, Math.round((totalCreditOutstanding / totalCreditLimit) * 100)) : 0;

  const openAddAccount = () => {
    setEditingAccId(null);
    setAccName('');
    setAccInst('');
    setAccType('savings');
    setAccLastFour('');
    setAccExpectedEmail(activeLoginEmail || '');
    setAccOpening('0');
    setAccBudget('25000');
    setAccColor('mint');
    setShowAccForm(true);
  };

  const openEditAccount = (acc: CurbAccountSummary) => {
    setEditingAccId(acc.id);
    setAccName(acc.name);
    setAccInst(acc.institution);
    setAccType(acc.accountType);
    setAccLastFour(acc.lastFour);
    setAccExpectedEmail(acc.expectedBankAccountEmail || '');
    setAccOpening(String(acc.openingBalance));
    setAccBudget(String(acc.monthlyBudget));
    setAccColor(acc.color);
    setShowAccForm(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const expectedClean = accExpectedEmail.trim().toLowerCase();
    const isMismatch = !expectedClean || (Boolean(activeLoginEmail) && expectedClean !== activeLoginEmail);
    const payload = {
      name: accName.trim(),
      institution: accInst.trim() || 'Bank',
      accountType: accType,
      lastFour: accLastFour.replace(/\D/g, '').slice(-4) || '0000',
      expectedBankAccountEmail: expectedClean,
      openingBalance: Number(accOpening) || 0,
      monthlyBudget: Math.max(0, Number(accBudget) || 0),
      color: accColor,
    };
    if (isMismatch) {
      void logAuditEvent(
        'bank_email_mismatch',
        'warning',
        `Saved ${payload.name} (XXXX${payload.lastFour}) with mismatched/empty bank email. Direct sync blocked.`,
      );
      showToast('Direct linking blocked: login email does not match bank-linked email.');
    }
    if (editingAccId) {
      updateAccount(editingAccId, payload);
    } else {
      addAccount(payload);
    }
    setShowAccForm(false);
    setEditingAccId(null);
  };

  const mismatchedAccounts = useMemo(
    () =>
      accountSummaries.filter((a) => {
        const expected = (a.expectedBankAccountEmail || '').trim().toLowerCase();
        return !expected || (Boolean(activeLoginEmail) && expected !== activeLoginEmail);
      }),
    [accountSummaries, activeLoginEmail],
  );

  const openAddCard = () => {
    setEditingCardId(null);
    setCcName('');
    setCcIssuer('');
    setCcLastFour('');
    setCcLimit('100000');
    setCcOpening('0');
    setCcStmtDay('15');
    setCcDueDate(state.referenceDate);
    setCcColor('yellow');
    setShowCardForm(true);
  };

  const openEditCard = (cc: CurbCardSummary) => {
    setEditingCardId(cc.id);
    setCcName(cc.name);
    setCcIssuer(cc.issuer);
    setCcLastFour(cc.lastFour);
    setCcLimit(String(cc.creditLimit));
    setCcOpening(String(cc.openingOutstanding));
    setCcStmtDay(String(cc.statementDay));
    setCcDueDate(cc.dueDate);
    setCcColor(cc.color);
    setShowCardForm(true);
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ccName.trim()) return;
    const payload = {
      name: ccName.trim(),
      issuer: ccIssuer.trim() || 'Bank Card',
      lastFour: ccLastFour.replace(/\D/g, '').slice(-4) || '0000',
      creditLimit: Math.max(0, Number(ccLimit) || 0),
      openingOutstanding: Math.max(0, Number(ccOpening) || 0),
      statementDay: Math.min(28, Math.max(1, Number(ccStmtDay) || 15)),
      dueDate: ccDueDate || state.referenceDate,
      color: ccColor,
    };
    if (editingCardId) {
      updateCreditCard(editingCardId, payload);
    } else {
      addCreditCard(payload);
    }
    setShowCardForm(false);
    setEditingCardId(null);
  };

  const handleOpenPayCard = (cc: CurbCardSummary) => {
    setPayingCardId(cc.id);
    setPayAmount(String(cc.currentOutstanding));
    setPayAccountId(state.accounts[0]?.id || '');
    setPayDate(state.referenceDate);
  };

  const handlePayCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingCardId) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0 || !payAccountId) return;
    payCreditCard(payingCardId, payAccountId, amt, payDate);
    setPayingCardId(null);
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const targetAcc = importTargetAccId || state.accounts[0]?.id || '';
    if (!targetAcc) {
      setImportFeedback('Add a bank account first before importing a CSV statement.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const parsed = parseCsvStatement(text, targetAcc);
      if (parsed.length === 0) {
        setImportFeedback('No valid rows found. Use columns: Date, Title, Type, Category, Amount.');
      } else {
        importTransactions(parsed);
        setImportFeedback(`Imported ${parsed.length} rows into ${accountMap[targetAcc] || 'account'}.`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Partial<CurbState>;
        if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.transactions)) {
          setImportFeedback('Invalid JSON backup file. Expected Curb backup format.');
          return;
        }
        replaceState({
          ...state,
          ...parsed,
          creditCards: Array.isArray(parsed.creditCards) ? parsed.creditCards : [],
          loans: Array.isArray(parsed.loans) ? parsed.loans : [],
          familyMembers: Array.isArray(parsed.familyMembers)
            ? parsed.familyMembers
            : state.familyMembers,
          bills: Array.isArray(parsed.bills) ? parsed.bills : [],
          dismissedReminderIds: Array.isArray(parsed.dismissedReminderIds)
            ? parsed.dismissedReminderIds
            : [],
          chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
        });
        setImportFeedback('Restored complete Curb backup from JSON.');
      } catch {
        setImportFeedback('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="bento-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9A9AA6]">Total Bank Balance</span>
            <Landmark className="h-4 w-4 text-[#5EE3A1]" />
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight text-white tabular-nums">
            {formatINR(totalBankBalance)}
          </p>
          <p className="mt-1 text-xs text-[#7F7F8A]">
            Across {accountSummaries.length} linked {accountSummaries.length === 1 ? 'account' : 'accounts'}
          </p>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9A9AA6]">Credit Card Outstanding</span>
            <CreditCard className="h-4 w-4 text-[#F7D469]" />
          </div>
          <p className="mt-2 text-3xl font-bold tracking-tight text-[#F7D469] tabular-nums">
            {formatINR(totalCreditOutstanding)}
          </p>
          <p className="mt-1 text-xs text-[#7F7F8A]">
            {overallUtil}% utilization of {formatINR(totalCreditLimit)} limit
          </p>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9A9AA6]">Monthly Salary Baseline</span>
            <Wallet className="h-4 w-4 text-[#C4A5F5]" />
          </div>
          {editingSalary ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(salaryDraft);
                if (Number.isFinite(val) && val >= 0) updateMonthlySalary(val);
                setEditingSalary(false);
              }}
              className="mt-2 flex items-center gap-2"
            >
              <input
                type="number"
                min="0"
                step="500"
                value={salaryDraft}
                onChange={(e) => setSalaryDraft(e.target.value)}
                className="w-full rounded-xl border border-[#24242C] bg-[#050507] px-3 py-1.5 text-lg font-bold text-white tabular-nums outline-none focus:border-[#C4A5F5]"
                autoFocus
              />
              <button
                type="submit"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5EE3A1] text-[#09090B]"
                aria-label="Save salary"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setEditingSalary(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#24242C] text-[#9A9AA6]"
                aria-label="Cancel"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-3xl font-bold tracking-tight text-white tabular-nums">
                {formatINR(monthSalary)}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSalaryDraft(String(state.monthlySalary));
                  setEditingSalary(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#24242C] bg-[#1A1A20] px-3 py-1 text-xs font-medium text-[#C4A5F5] hover:bg-[#23232B]"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>
            </div>
          )}
          <p className="mt-1 text-xs text-[#7F7F8A]">Used for savings rate & AI pacing</p>
        </div>
      </div>

      {/* Bank Accounts Section */}
      <section className="bento-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Bank Accounts & Debit Balances</h2>
            <p className="text-xs text-[#8E8E9A]">
              Debit Card, UPI/QR, Cash, and Bank Transfers deduct directly from the linked account.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddAccount}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Account
          </button>
        </div>

        {showAccForm && (
          <form
            onSubmit={handleSaveAccount}
            className="mb-5 rounded-[20px] border border-[#24242C] bg-[#050507] p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {editingAccId ? 'Edit Bank Account' : 'New Bank Account'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAccForm(false)}
                className="text-[#8E8E9A] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Account Name (e.g. HDFC Salary)"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none focus:border-[#C4A5F5]"
              />
              <input
                type="text"
                placeholder="Bank (e.g. HDFC, SBI, ICICI)"
                value={accInst}
                onChange={(e) => setAccInst(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none focus:border-[#C4A5F5]"
              />
              <select
                value={accType}
                onChange={(e) => setAccType(e.target.value as BankAccountType)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white outline-none focus:border-[#C4A5F5]"
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} Account
                  </option>
                ))}
              </select>
              <input
                type="text"
                maxLength={4}
                placeholder="Last 4 digits (optional)"
                value={accLastFour}
                onChange={(e) => setAccLastFour(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none focus:border-[#C4A5F5]"
              />
              <input
                type="number"
                placeholder="Opening Balance (₹)"
                value={accOpening}
                onChange={(e) => setAccOpening(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none focus:border-[#C4A5F5]"
              />
              <input
                type="number"
                min="0"
                placeholder="Monthly Budget (₹)"
                value={accBudget}
                onChange={(e) => setAccBudget(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none focus:border-[#C4A5F5]"
              />
              <input
                type="email"
                placeholder="Expected bank-linked email"
                value={accExpectedEmail}
                onChange={(e) => setAccExpectedEmail(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-[#F5F5F7] placeholder-[#9A9AA6] outline-none focus:border-[#C4A5F5] sm:col-span-2"
              />
              <div className="flex items-center gap-2 rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2">
                <span className="text-xs text-[#8E8E9A]">Accent</span>
                <div className="flex gap-1.5">
                  {ACCENT_OPTIONS.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setAccColor(tone)}
                      className={`h-5 w-5 rounded-full transition ${
                        accColor === tone ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1A1A20]' : ''
                      }`}
                      style={{ backgroundColor: ACCENT_HEX[tone] }}
                      aria-label={`Select ${tone} color`}
                    />
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#C4A5F5] px-4 py-2 text-sm font-semibold text-[#09090B] hover:bg-[#D4BAFA]"
              >
                {editingAccId ? 'Update Account' : 'Save Account'}
              </button>
            </div>
            {accExpectedEmail.trim().toLowerCase() !== activeLoginEmail && (
              <p className="mt-3 flex items-center gap-2 rounded-xl border border-[#F7D469]/35 bg-[#F7D469]/10 px-3 py-2 text-xs text-[#F7D469]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Warning: Expected bank email does not exactly match login email ({activeLoginEmail || 'unknown'}). Direct sync will be blocked.
              </p>
            )}
          </form>
        )}

        {mismatchedAccounts.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/40 bg-red-500/[0.07] p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="text-xs">
                <p className="font-semibold text-red-200">
                  Bank Account Email Mismatch — Direct Linking/Sync Blocked ({mismatchedAccounts.length})
                </p>
                <p className="mt-0.5 text-red-300/90">
                  Active login email (<span className="font-mono">{activeLoginEmail || 'unverified'}</span>) does not exactly match:{' '}
                  {mismatchedAccounts.map((a) => `${a.name} (${a.expectedBankAccountEmail || 'not set'})`).join(', ')}.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const target = mismatchedAccounts[0]!;
                void sendMismatchWarningAlert({
                  accountName: target.name,
                  lastFour: target.lastFour,
                  bankEmail: target.expectedBankAccountEmail || '',
                });
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#F7D469] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#FDE68A]"
            >
              <Mail className="h-3.5 w-3.5" />
              Send Warning Email Alert
            </button>
          </div>
        )}

        {accountSummaries.length === 0 ? (
          <CurbEmptyState
            title="No bank accounts linked yet"
            description="Add a local account or import a CSV statement to start tracking balances in INR."
            ctaLabel="Add Bank Account"
            onCta={openAddAccount}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {accountSummaries.map((acc) => {
              const budgetPct =
                acc.monthlyBudget > 0 ? Math.min(100, Math.round((acc.monthSpend / acc.monthlyBudget) * 100)) : 0;
              const hex = ACCENT_HEX[acc.color];
              return (
                <div
                  key={acc.id}
                  className="curb-card-interactive flex flex-col justify-between gap-3 rounded-[24px] border border-[#24242C] bg-[#0F0F12] p-3"
                >
                  <VirtualBankCard
                    title={acc.name}
                    subtitle={acc.institution}
                    lastFour={acc.lastFour}
                    tag={acc.accountType === 'wallet' ? 'Debit' : 'Bank'}
                    balanceLabel="Available Balance"
                    balanceText={isRevealed ? formatINR(acc.currentBalance) : '₹ ••••••'}
                    accentHex={hex}
                    provenanceLabel="Demo / CSV-imported"
                  />
                  <div>
                    <div className="flex items-start justify-between gap-2 px-1">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-[#9A9AA6] tabular-nums">
                          {acc.accountType} · {isRevealed ? `XXXX${acc.lastFour}` : 'XXXX••••'}
                        </p>
                        {(acc.expectedBankAccountEmail || '').trim().toLowerCase() === activeLoginEmail &&
                        Boolean(activeLoginEmail) ? (
                            <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-[#5EE3A1]">
                              <ShieldCheck className="h-3 w-3" />
                              Email verified
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                void sendMismatchWarningAlert({
                                  accountName: acc.name,
                                  lastFour: acc.lastFour,
                                  bankEmail: acc.expectedBankAccountEmail || '',
                                })
                              }
                              className="mt-1 inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-semibold text-red-300 hover:bg-red-500/25"
                            >
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Sync blocked · Alert
                            </button>
                          )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditAccount(acc)}
                          className="rounded-lg p-1.5 text-[#8E8E9A] hover:bg-[#1E1E24] hover:text-white"
                          aria-label={`Edit ${acc.name}`}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {confirmDelAccId === acc.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                deleteAccount(acc.id);
                                setConfirmDelAccId(null);
                              }}
                              className="rounded-lg bg-red-500/20 px-2 py-1 text-[11px] font-semibold text-red-300"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelAccId(null)}
                              className="rounded-lg px-1.5 py-1 text-[11px] text-[#8E8E9A]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelAccId(acc.id)}
                            className="rounded-lg p-1.5 text-[#8E8E9A] hover:bg-red-500/10 hover:text-red-300"
                            aria-label={`Delete ${acc.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-[#1A1A20] px-2.5 py-1.5">
                        <span className="text-[#7F7F8A]">Credits</span>
                        <p className="font-semibold text-[#5EE3A1] tabular-nums">
                          +{formatINR(acc.totalCredits)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#1A1A20] px-2.5 py-1.5">
                        <span className="text-[#7F7F8A]">Debits</span>
                        <p className="font-semibold text-[#FCA5A5] tabular-nums">
                          -{formatINR(acc.totalDebits)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {acc.monthlyBudget > 0 && (
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] text-[#8E8E9A]">
                        <span>Month spend vs budget</span>
                        <span className="tabular-nums">
                          {formatINR(acc.monthSpend)} / {formatINR(acc.monthlyBudget)}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#1E1E24]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${budgetPct}%`,
                            backgroundColor: budgetPct > 90 ? '#FCA5A5' : hex,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Credit Cards Section */}
      <section className="bento-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Credit Cards & Settlements</h2>
            <p className="text-xs text-[#8E8E9A]">
              Card spends increase outstanding balance separately from bank cash until you click &ldquo;Pay Card&rdquo;.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddCard}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#24242C] bg-[#1A1A20] px-4 py-2 text-xs font-semibold text-[#F7D469] hover:bg-[#23232B]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Credit Card
          </button>
        </div>

        {showCardForm && (
          <form
            onSubmit={handleSaveCard}
            className="mb-5 rounded-[20px] border border-[#24242C] bg-[#050507] p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {editingCardId ? 'Edit Credit Card' : 'New Credit Card'}
              </h3>
              <button
                type="button"
                onClick={() => setShowCardForm(false)}
                className="text-[#8E8E9A] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Card Name (e.g. HDFC Millennia)"
                value={ccName}
                onChange={(e) => setCcName(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none focus:border-[#F7D469]"
              />
              <input
                type="text"
                placeholder="Issuer (e.g. HDFC, Axis)"
                value={ccIssuer}
                onChange={(e) => setCcIssuer(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none focus:border-[#F7D469]"
              />
              <input
                type="text"
                maxLength={4}
                placeholder="Last 4 digits (no CVV)"
                value={ccLastFour}
                onChange={(e) => setCcLastFour(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none focus:border-[#F7D469]"
              />
              <input
                type="number"
                min="0"
                placeholder="Credit Limit (₹)"
                value={ccLimit}
                onChange={(e) => setCcLimit(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none focus:border-[#F7D469]"
              />
              <input
                type="number"
                min="0"
                placeholder="Opening Outstanding (₹)"
                value={ccOpening}
                onChange={(e) => setCcOpening(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none focus:border-[#F7D469]"
              />
              <input
                type="number"
                min="1"
                max="28"
                placeholder="Statement Day (1-28)"
                value={ccStmtDay}
                onChange={(e) => setCcStmtDay(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none focus:border-[#F7D469]"
              />
              <input
                type="date"
                value={ccDueDate}
                onChange={(e) => setCcDueDate(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white outline-none focus:border-[#F7D469]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#F7D469] px-4 py-2 text-sm font-semibold text-[#09090B] hover:bg-[#FEF08A]"
              >
                {editingCardId ? 'Update Card' : 'Save Card'}
              </button>
            </div>
          </form>
        )}

        {cardSummaries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#24242C] p-8 text-center text-sm text-[#8E8E9A]">
            No credit cards tracked yet. Never enter CVVs or card numbers—only a nickname and last 4 digits.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {cardSummaries.map((cc) => {
              const highUtil = cc.utilizationPct >= 70;
              return (
                <div
                  key={cc.id}
                  className="rounded-[20px] border border-[#24242C] bg-[#1A1A20] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-white">{cc.name}</h3>
                        <RiskBadge
                          stage={
                            cc.utilizationPct >= 90
                              ? 'high'
                              : cc.utilizationPct >= 75
                                ? 'caution'
                                : 'low'
                          }
                          label={
                            cc.utilizationPct >= 90
                              ? 'High Util.'
                              : cc.utilizationPct >= 75
                                ? 'Near Cap'
                                : 'Healthy'
                          }
                          compact
                        />
                      </div>
                      <p className="text-xs text-[#8E8E9A]">
                        {cc.issuer} · •••• {cc.lastFour} · Stmt day {cc.statementDay} · Due {formatDisplayDate(cc.dueDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditCard(cc)}
                        className="rounded-lg p-1.5 text-[#8E8E9A] hover:bg-[#1E1E24] hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      {confirmDelCardId === cc.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              deleteCreditCard(cc.id);
                              setConfirmDelCardId(null);
                            }}
                            className="rounded-lg bg-red-500/20 px-2 py-1 text-[11px] font-semibold text-red-300"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelCardId(null)}
                            className="rounded-lg px-1.5 py-1 text-[11px] text-[#8E8E9A]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelCardId(cc.id)}
                          className="rounded-lg p-1.5 text-[#8E8E9A] hover:bg-red-500/10 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <span className="text-[11px] text-[#8E8E9A]">Outstanding</span>
                      <p className="text-2xl font-bold text-[#F7D469] tabular-nums">
                        {formatINR(cc.currentOutstanding)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-[#8E8E9A]">Available Limit</span>
                      <p className="text-sm font-semibold text-[#5EE3A1] tabular-nums">
                        {formatINR(cc.availableLimit)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-[#8E8E9A]">Utilization</span>
                      <span className={highUtil ? 'font-semibold text-red-300' : 'text-[#D4D4D8]'}>
                        {cc.utilizationPct}% of {formatINR(cc.creditLimit)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#1E1E24]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${cc.utilizationPct}%`,
                          backgroundColor: highUtil ? '#FCA5A5' : '#F7D469',
                        }}
                      />
                    </div>
                  </div>

                  {payingCardId === cc.id ? (
                    <form
                      onSubmit={handlePayCard}
                      className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-[#24242C] bg-[#1A1A20] p-3 sm:grid-cols-3"
                    >
                      <input
                        type="number"
                        min="1"
                        max={cc.currentOutstanding}
                        required
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder="Amount ₹"
                        className="rounded-lg border border-[#24242C] bg-[#050507] px-2.5 py-1.5 text-xs text-white tabular-nums outline-none"
                      />
                      <select
                        value={payAccountId}
                        onChange={(e) => setPayAccountId(e.target.value)}
                        className="rounded-lg border border-[#24242C] bg-[#050507] px-2.5 py-1.5 text-xs text-white outline-none"
                      >
                        {state.accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5">
                        <button
                          type="submit"
                          className="flex-1 rounded-lg bg-[#5EE3A1] px-3 py-1.5 text-xs font-semibold text-[#09090B]"
                        >
                          Settle
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayingCardId(null)}
                          className="rounded-lg border border-[#24242C] px-2.5 py-1.5 text-xs text-[#9A9AA6]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="mt-4 flex justify-end">
                      <button
                        type="button"
                        disabled={cc.currentOutstanding <= 0 || state.accounts.length === 0}
                        onClick={() => handleOpenPayCard(cc)}
                        className="rounded-full bg-[#F7D469] px-4 py-1.5 text-xs font-semibold text-[#09090B] transition hover:bg-[#FEF08A] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Pay Card Bill
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Statement Import / Export + Ledger */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <section className="bento-card p-5 lg:col-span-2">
          <h2 className="text-base font-semibold text-white">Statements & Backups</h2>
          <p className="mt-1 text-xs text-[#8E8E9A]">
            Import CSV bank statements or restore a full JSON backup. Stored locally in your browser.
          </p>

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs text-[#9A9AA6]">Target account for CSV import</label>
              <select
                value={importTargetAccId || state.accounts[0]?.id || ''}
                onChange={(e) => setImportTargetAccId(e.target.value)}
                className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white outline-none"
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setCsvModalOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#C4A5F5]/40 bg-[#C4A5F5]/10 px-3 py-2.5 text-xs font-semibold text-[#C4A5F5] transition hover:bg-[#C4A5F5]/20"
            >
              <FileSpreadsheet className="h-4 w-4 shrink-0" />
              Auto-Parse CSV (HDFC / SBI / ICICI / Axis)
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#23232B]"
              >
                <Upload className="h-3.5 w-3.5 text-[#C4A5F5]" />
                Quick CSV
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#23232B]"
              >
                <Upload className="h-3.5 w-3.5 text-[#63C5F2]" />
                Restore JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  requireStepUp('export statement CSV', () => {
                    exportCurbCsv(state.transactions, accountMap, cardMap, memberMap);
                    void logAuditEvent('csv_export', 'info', 'Exported CSV transaction statement after 2FA.');
                    showToast('Exported statement CSV.');
                  });
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#24242C] bg-[#0F0F12] px-3 py-2.5 text-xs font-semibold text-[#F5F5F7] hover:bg-[#1A1A20]"
              >
                <Lock className="h-3 w-3 text-[#5EE3A1]" />
                <Download className="h-3.5 w-3.5 text-[#5EE3A1]" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  requireStepUp('export full JSON backup', () => {
                    exportCurbJson(state);
                    void logAuditEvent('csv_export', 'info', 'Exported JSON vault backup after 2FA.');
                    showToast('Exported full JSON backup.');
                  });
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#24242C] bg-[#0F0F12] px-3 py-2.5 text-xs font-semibold text-[#F5F5F7] hover:bg-[#1A1A20]"
              >
                <Lock className="h-3 w-3 text-[#F7D469]" />
                <Download className="h-3.5 w-3.5 text-[#F7D469]" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  requireStepUp('export Excel statement', () => {
                    exportTransactionsExcel(state.transactions, accountMap, cardMap, memberMap);
                    void logAuditEvent('csv_export', 'info', 'Exported Excel (.xls) statement after 2FA.');
                    showToast('Exported Excel (.xls) statement.');
                  });
                }}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#24242C] bg-[#0F0F12] px-3 py-2.5 text-xs font-semibold text-[#63C5F2] hover:bg-[#1A1A20]"
              >
                <Lock className="h-3 w-3" />
                <Download className="h-3.5 w-3.5" />
                Export Excel (.xls)
              </button>
            </div>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleCsvUpload}
            />
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleJsonUpload}
            />

            {importFeedback && (
              <p className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-xs text-[#C4A5F5]">
                {importFeedback}
              </p>
            )}
          </div>
        </section>

        <section className="bento-card p-5 lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white">Recent Account Ledger</h2>
            <select
              value={ledgerAccFilter}
              onChange={(e) => setLedgerAccFilter(e.target.value)}
              className="rounded-full border border-[#24242C] bg-[#1A1A20] px-3 py-1 text-xs text-[#D4D4D8] outline-none"
            >
              <option value="all">All Accounts</option>
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          {ledgerTxs.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#8E8E9A]">No ledger entries found.</p>
          ) : (
            <div className="divide-y divide-[#24242C]">
              {ledgerTxs.map((tx) => (
                <div key={tx.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{tx.title}</p>
                    <p className="truncate text-xs text-[#8E8E9A]">
                      {formatDisplayDate(tx.date)} · {tx.paymentMethod} ·{' '}
                      {tx.paymentMethod === 'Credit Card' && tx.cardId
                        ? cardMap[tx.cardId] || 'Card'
                        : accountMap[tx.accountId] || 'Account'}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-semibold tabular-nums ${
                      tx.type === 'income' ? 'text-[#5EE3A1]' : 'text-[#F4F4F5]'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatINR(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <IndianCsvImportModal
        isOpen={csvModalOpen}
        defaultAccountId={importTargetAccId || state.accounts[0]?.id || ''}
        onClose={() => setCsvModalOpen(false)}
      />
    </div>
  );
};

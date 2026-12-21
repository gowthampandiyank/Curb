import React, { useState } from 'react';
import { Briefcase, Pencil, Plus, Trash2, Check, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatDisplayDate, formatINR, getMonthLabel, getTodayDateStr } from '../lib/format';
import {
  ACCENT_COLORS,
  ACCOUNT_TYPES,
  FIELD_LIMITS,
  type AccentColor,
  type AccountType,
  type BankAccount,
} from '../types';
import { AccountIcon } from './CategoryIcon';

export const AccountsTab: React.FC = () => {
  const {
    accountsWithBalance,
    totalBalance,
    salaries,
    monthlySalaryTarget,
    selectedMonth,
    addAccount,
    editAccount,
    removeAccount,
    logSalaryCredit,
    removeSalaryEntry,
  } = useFinance();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('bank');
  const [openingBalance, setOpeningBalance] = useState('');
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [color, setColor] = useState<AccentColor>('lavender');
  const [accError, setAccError] = useState('');
  const [accSaving, setAccSaving] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [salAccountId, setSalAccountId] = useState('');
  const [salAmount, setSalAmount] = useState(String(monthlySalaryTarget));
  const [salDate, setSalDate] = useState(`${selectedMonth}-01`);
  const [salNote, setSalNote] = useState('Monthly salary credit');
  const [salMsg, setSalMsg] = useState('');
  const [salSaving, setSalSaving] = useState(false);

  const resetAccountForm = () => {
    setEditingId(null);
    setName('');
    setAccountType('bank');
    setOpeningBalance('');
    setMonthlyBudget('');
    setColor('lavender');
    setAccError('');
  };

  const startEdit = (acc: BankAccount) => {
    setEditingId(acc.id);
    setName(acc.name);
    setAccountType(acc.accountType);
    setOpeningBalance(String(acc.openingBalance));
    setMonthlyBudget(String(acc.monthlyBudget));
    setColor(acc.color);
    setAccError('');
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const bal = Number(openingBalance || 0);
    const bud = Number(monthlyBudget || 0);

    if (!trimmed || trimmed.length > FIELD_LIMITS.accountNameMax) {
      setAccError(`Account name must be 1-${FIELD_LIMITS.accountNameMax} characters.`);
      return;
    }
    if (!Number.isFinite(bal) || bal < FIELD_LIMITS.minOpeningBalance || bal > FIELD_LIMITS.maxAmount) {
      setAccError('Please enter a valid opening balance.');
      return;
    }
    if (!Number.isFinite(bud) || bud < 0 || bud > FIELD_LIMITS.maxAmount) {
      setAccError('Please enter a valid monthly budget.');
      return;
    }

    setAccError('');
    setAccSaving(true);
    try {
      const payload = { name: trimmed, accountType, openingBalance: bal, monthlyBudget: bud, color };
      if (editingId) {
        await editAccount(editingId, payload);
      } else {
        await addAccount(payload);
      }
      resetAccountForm();
    } catch (err) {
      setAccError(err instanceof Error ? err.message : 'Unable to save bank account.');
    } finally {
      setAccSaving(false);
    }
  };

  const handleSalarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetAccId = salAccountId || accountsWithBalance[0]?.id || '';
    const amount = Number(salAmount);
    if (!targetAccId) {
      setSalMsg('Add a bank account first before logging a salary credit.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setSalMsg('Enter a valid positive salary amount.');
      return;
    }
    const creditedDate = /^\d{4}-\d{2}-\d{2}$/.test(salDate) ? salDate : getTodayDateStr();
    setSalSaving(true);
    setSalMsg('');
    try {
      await logSalaryCredit({
        accountId: targetAccId,
        amount,
        creditedDate,
        note: salNote.trim().slice(0, FIELD_LIMITS.salaryNoteMax),
      });
      setSalMsg(`Logged ${formatINR(amount)} salary credit and updated account balance.`);
    } catch (err) {
      setSalMsg(err instanceof Error ? err.message : 'Failed to log salary credit.');
    } finally {
      setSalSaving(false);
    }
  };

  const colorHexMap: Record<AccentColor, string> = {
    lavender: '#C4B5FD',
    yellow: '#FDE047',
    mint: '#6EE7B7',
    sky: '#7DD3FC',
  };

  const accountNameMap: Record<string, string> = {};
  for (const a of accountsWithBalance) accountNameMap[a.id] = a.name;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <div className="bento-card p-6">
          <p className="text-xs text-zinc-400">Total Bank Balance</p>
          <p className="mt-2 tabular-nums text-3xl font-bold text-white">{formatINR(totalBalance)}</p>
        </div>
        <div className="bento-card p-6">
          <p className="text-xs text-zinc-400">Linked Accounts</p>
          <p className="mt-2 tabular-nums text-3xl font-bold text-white">{accountsWithBalance.length}</p>
        </div>
        <div className="bento-card p-6">
          <p className="text-xs text-zinc-400">Monthly Salary Target</p>
          <p className="mt-2 tabular-nums text-3xl font-bold text-[#6EE7B7]">
            {formatINR(monthlySalaryTarget)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="bento-card p-6 lg:col-span-7">
          <h2 className="text-lg font-semibold text-white">Your Accounts</h2>
          <p className="mt-1 text-xs text-zinc-400">
            Balances update automatically from opening balance plus logged income and expenses.
          </p>

          <div className="mt-5 space-y-3">
            {accountsWithBalance.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#2a2a32] p-8 text-center text-sm text-zinc-400">
                No accounts added yet. Use the form on the right to create your first account.
              </div>
            ) : (
              accountsWithBalance.map((acc) => {
                const budgetPct =
                  acc.monthlyBudget > 0
                    ? Math.min(100, Math.round((acc.monthSpend / acc.monthlyBudget) * 100))
                    : 0;
                const fill = colorHexMap[acc.color] || '#C4B5FD';

                return (
                  <div
                    key={acc.id}
                    className="rounded-2xl border border-[#232329] bg-[#18181c] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AccountIcon type={acc.accountType} color={acc.color} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">{acc.name}</p>
                          <p className="text-xs text-zinc-400 capitalize">
                            {ACCOUNT_TYPES.find((t) => t.value === acc.accountType)?.label || acc.accountType} · Opening{' '}
                            <span className="tabular-nums">{formatINR(acc.openingBalance)}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="tabular-nums text-base font-bold text-white">
                            {formatINR(acc.currentBalance)}
                          </p>
                          <p className="text-[11px] text-zinc-500 tabular-nums">
                            {getMonthLabel(selectedMonth)} spend: {formatINR(acc.monthSpend)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => startEdit(acc)}
                          aria-label={`Edit ${acc.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2a2a32] text-zinc-400 hover:text-white transition"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === acc.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                void removeAccount(acc.id);
                                setConfirmDeleteId(null);
                              }}
                              aria-label="Confirm delete"
                              className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-500/20 text-red-400 hover:bg-red-500/30"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label="Cancel delete"
                              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2a2a32] text-zinc-400"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(acc.id)}
                            aria-label={`Delete ${acc.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2a2a32] text-zinc-400 hover:text-red-400 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {acc.monthlyBudget > 0 && (
                      <div className="mt-3">
                        <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                          <span>Monthly budget used</span>
                          <span className="tabular-nums">
                            {budgetPct}% of {formatINR(acc.monthlyBudget)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#24242b]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${budgetPct}%`, backgroundColor: fill }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-5">
          <section className="bento-card p-6">
            <h2 className="text-lg font-semibold text-white">
              {editingId ? 'Edit Account' : 'Add Bank Account'}
            </h2>
            <form onSubmit={handleAccountSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Account Name</label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.accountNameMax}
                  placeholder="e.g. ICICI Salary Account"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-4 py-2.5 text-sm text-white outline-none focus:border-[#C4B5FD]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Type</label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as AccountType)}
                    className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3 py-2.5 text-sm text-white outline-none focus:border-[#C4B5FD]"
                  >
                    {ACCOUNT_TYPES.map((t) => (
                      <option key={t.value} value={t.value} className="bg-[#141416]">
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Accent Color</label>
                  <div className="flex items-center gap-2 h-[42px]">
                    {ACCENT_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setColor(c.value)}
                        title={c.label}
                        className={`h-7 w-7 rounded-full transition ${
                          color === c.value ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141416]' : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Opening Balance (₹)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="50000"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm tabular-nums text-white outline-none focus:border-[#C4B5FD]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Monthly Budget (₹)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="35000"
                    value={monthlyBudget}
                    onChange={(e) => setMonthlyBudget(e.target.value)}
                    className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm tabular-nums text-white outline-none focus:border-[#C4B5FD]"
                  />
                </div>
              </div>

              {accError && (
                <p className="text-xs text-[#FDE047]">{accError}</p>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={accSaving}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-white py-2.5 text-sm font-semibold text-[#09090B] transition hover:bg-zinc-200 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {accSaving ? 'Saving...' : editingId ? 'Save Account' : 'Add Account'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetAccountForm}
                    className="rounded-full border border-[#2a2a32] px-4 py-2.5 text-sm text-zinc-300 hover:text-white"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          <section className="bento-card p-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6EE7B7]/15 text-[#6EE7B7]">
                <Briefcase className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Log Monthly Salary</h2>
                <p className="text-xs text-zinc-400">Automatically updates your chosen account balance</p>
              </div>
            </div>

            <form onSubmit={handleSalarySubmit} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={salAmount}
                    onChange={(e) => setSalAmount(e.target.value)}
                    className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm tabular-nums text-white outline-none focus:border-[#6EE7B7]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Credit Date</label>
                  <input
                    type="date"
                    required
                    value={salDate}
                    onChange={(e) => setSalDate(e.target.value)}
                    className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3 py-2.5 text-sm text-white outline-none focus:border-[#6EE7B7] [color-scheme:dark]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Credit Into Account</label>
                <select
                  value={salAccountId || accountsWithBalance[0]?.id || ''}
                  onChange={(e) => setSalAccountId(e.target.value)}
                  className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#6EE7B7]"
                >
                  {accountsWithBalance.map((a) => (
                    <option key={a.id} value={a.id} className="bg-[#141416]">
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Note</label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.salaryNoteMax}
                  value={salNote}
                  onChange={(e) => setSalNote(e.target.value)}
                  className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#6EE7B7]"
                />
              </div>

              {salMsg && (
                <p className="text-xs text-[#6EE7B7]">{salMsg}</p>
              )}

              <button
                type="submit"
                disabled={salSaving || accountsWithBalance.length === 0}
                className="w-full rounded-full bg-[#6EE7B7] py-2.5 text-sm font-semibold text-[#052e16] transition hover:bg-[#86efac] disabled:opacity-50"
              >
                {salSaving ? 'Crediting...' : 'Record Salary Credit'}
              </button>
            </form>
          </section>
        </div>
      </div>

      {salaries.length > 0 && (
        <section className="bento-card p-6">
          <h2 className="text-base font-semibold text-white">Salary Credit History</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#232329] text-xs text-zinc-500">
                  <th className="py-2.5 pr-4 font-medium">Date</th>
                  <th className="py-2.5 pr-4 font-medium">Month</th>
                  <th className="py-2.5 pr-4 font-medium">Account</th>
                  <th className="py-2.5 pr-4 font-medium">Note</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Amount</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {[...salaries]
                  .sort((a, b) => b.creditedDate.localeCompare(a.creditedDate))
                  .map((s) => (
                    <tr key={s.id} className="border-b border-[#1c1c21] last:border-0">
                      <td className="py-3 pr-4 text-zinc-300 whitespace-nowrap">
                        {formatDisplayDate(s.creditedDate)}
                      </td>
                      <td className="py-3 pr-4 text-zinc-400 whitespace-nowrap">
                        {getMonthLabel(s.monthKey)}
                      </td>
                      <td className="py-3 pr-4 text-zinc-200 whitespace-nowrap">
                        {accountNameMap[s.accountId] || 'Account'}
                      </td>
                      <td className="py-3 pr-4 text-zinc-400 truncate max-w-[200px]">{s.note}</td>
                      <td className="py-3 pr-4 text-right tabular-nums font-semibold text-[#6EE7B7] whitespace-nowrap">
                        +{formatINR(s.amount)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void removeSalaryEntry(s.id)}
                          aria-label="Remove salary log"
                          className="text-zinc-500 hover:text-red-400 transition"
                        >
                          <Trash2 className="h-4 w-4 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

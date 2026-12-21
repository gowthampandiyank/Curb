import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Flame,
  Home,
  Plus,
  Radar,
  Repeat,
  Smartphone,
  Trash2,
  Tv,
  Users,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { matchesGlobalFilter } from '../../lib/curbExtras';
import { daysBetween } from '../../lib/curbStorage';
import { formatDisplayDate, formatINR } from '../../lib/format';
import {
  ACCENT_HEX,
  BILL_CATEGORIES,
  type AccentTone,
  type BillCategory,
} from '../../types/curb';
import { RiskBadge } from './RiskBadge';

const ACCENT_OPTIONS: AccentTone[] = ['lavender', 'yellow', 'mint', 'sky'];

const BILL_ICONS: Record<BillCategory, React.ComponentType<{ className?: string }>> = {
  Electricity: Zap,
  'Mobile Recharge': Smartphone,
  Broadband: Wifi,
  Gas: Flame,
  Rent: Home,
  Subscriptions: Tv,
};

export const CurbBillsFamilyTab: React.FC = () => {
  const {
    state,
    addFamilyMember,
    deleteFamilyMember,
    addBill,
    toggleBillPaid,
    deleteBill,
    restoreBill,
  } = useCurb();
  const { filters, openQuickPay, celebrate, pushUndo } = useCurbExtras();

  const [memberFilter, setMemberFilter] = useState<string>('all');
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [memName, setMemName] = useState('');
  const [memRelation, setMemRelation] = useState('Family');
  const [memColor, setMemColor] = useState<AccentTone>('lavender');

  const [showBillForm, setShowBillForm] = useState(false);
  const [billTitle, setBillTitle] = useState('');
  const [billCategory, setBillCategory] = useState<BillCategory>('Electricity');
  const [billAmount, setBillAmount] = useState('');
  const [billDue, setBillDue] = useState(state.referenceDate);
  const [billMemberId, setBillMemberId] = useState(state.familyMembers[0]?.id || '');
  const [billAccountId, setBillAccountId] = useState(state.accounts[0]?.id || '');
  const [billProvider, setBillProvider] = useState('');
  const [billRecurring, setBillRecurring] = useState(true);
  const [confirmDelBillId, setConfirmDelBillId] = useState<string | null>(null);
  const [cancelIds, setCancelIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('curb_cancel_radar_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const toggleMarkToCancel = (id: string) => {
    setCancelIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem('curb_cancel_radar_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const radarItems = useMemo(() => {
    const items: {
      id: string;
      name: string;
      source: 'Recurring Bill' | 'Repeat Debit';
      category: string;
      monthlyAmount: number;
      annualCost: number;
      occurrences: number;
    }[] = [];

    const seenNames = new Set<string>();
    for (const b of state.bills) {
      if (!b.recurring) continue;
      const key = b.title.trim().toLowerCase();
      seenNames.add(key);
      items.push({
        id: `bill:${b.id}`,
        name: b.title,
        source: 'Recurring Bill',
        category: b.category,
        monthlyAmount: b.amount,
        annualCost: Math.round(b.amount * 12),
        occurrences: 1,
      });
    }

    const txGroups = new Map<string, { label: string; category: string; amounts: number[]; months: Set<string> }>();
    for (const tx of state.transactions) {
      if (tx.type !== 'expense' || tx.category === 'Card Bill') continue;
      const norm = tx.title.trim().toLowerCase().replace(/\s+/g, ' ');
      if (!norm || seenNames.has(norm)) continue;
      const grp = txGroups.get(norm) || {
        label: tx.title.trim(),
        category: tx.category,
        amounts: [],
        months: new Set<string>(),
      };
      grp.amounts.push(tx.amount);
      grp.months.add(tx.monthKey);
      txGroups.set(norm, grp);
    }

    for (const [key, grp] of txGroups.entries()) {
      const isLikelySub = /netflix|spotify|prime|hotstar|youtube|apple|icloud|swiggy one|zomato gold|gym|cult|broadband|recharge|jio|airtel|subscription|autopay|nach|mandate/i.test(
        grp.label,
      );
      if (grp.amounts.length >= 2 || isLikelySub) {
        const avg = Math.round(grp.amounts.reduce((s, a) => s + a, 0) / grp.amounts.length);
        items.push({
          id: `tx:${key}`,
          name: grp.label,
          source: 'Repeat Debit',
          category: grp.category,
          monthlyAmount: avg,
          annualCost: avg * 12,
          occurrences: grp.amounts.length,
        });
      }
    }

    return items.sort((a, b) => b.annualCost - a.annualCost);
  }, [state.bills, state.transactions]);

  const totalAnnualLeak = useMemo(
    () => radarItems.reduce((s, it) => s + it.annualCost, 0),
    [radarItems],
  );
  const flaggedAnnualSavings = useMemo(
    () => radarItems.filter((it) => cancelIds.includes(it.id)).reduce((s, it) => s + it.annualCost, 0),
    [radarItems, cancelIds],
  );

  const memberStats = useMemo(() => {
    return state.familyMembers.map((m) => {
      const bills = state.bills.filter((b) => b.familyMemberId === m.id);
      const total = bills.reduce((s, b) => s + b.amount, 0);
      const unpaid = bills.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);
      const txSpend = state.transactions
        .filter((t) => t.familyMemberId === m.id && t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0);
      return { ...m, totalBills: total, unpaidBills: unpaid, billCount: bills.length, txSpend };
    });
  }, [state.familyMembers, state.bills, state.transactions]);

  const memberMap = useMemo(
    () => Object.fromEntries(state.familyMembers.map((m) => [m.id, m])),
    [state.familyMembers],
  );

  const filteredBills = useMemo(() => {
    return state.bills
      .filter((b) => (memberFilter === 'all' ? true : b.familyMemberId === memberFilter))
      .filter((b) =>
        matchesGlobalFilter(b.dueDate, filters, state.referenceDate, {
          accountId: b.linkedAccountId,
        }),
      )
      .slice()
      .sort((a, b) => Number(a.paid) - Number(b.paid) || a.dueDate.localeCompare(b.dueDate));
  }, [state.bills, memberFilter, filters, state.referenceDate]);

  const totalUnpaidBills = state.bills
    .filter((b) => !b.paid)
    .reduce((s, b) => s + b.amount, 0);
  const totalPaidBills = state.bills
    .filter((b) => b.paid)
    .reduce((s, b) => s + b.amount, 0);

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memName.trim()) return;
    addFamilyMember({
      name: memName.trim(),
      relation: memRelation.trim() || 'Family',
      color: memColor,
    });
    setMemName('');
    setShowMemberForm(false);
  };

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(billAmount);
    if (!billTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addBill({
      title: billTitle.trim(),
      category: billCategory,
      amount: amt,
      dueDate: billDue || state.referenceDate,
      familyMemberId: billMemberId || state.familyMembers[0]?.id || '',
      linkedAccountId: billAccountId || state.accounts[0]?.id || '',
      provider: billProvider.trim() || billCategory,
      recurring: billRecurring,
    });
    setBillTitle('');
    setBillAmount('');
    setBillProvider('');
    setShowBillForm(false);
  };

  return (
    <div className="space-y-4">
      {/* KPI row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="bento-card p-5">
          <span className="text-xs font-medium text-[#9A9AA6]">Unpaid Bills & Recharges</span>
          <p className="mt-2 text-3xl font-bold text-[#F7D469] tabular-nums">
            {formatINR(totalUnpaidBills)}
          </p>
          <p className="mt-1 text-xs text-[#7F7F8A]">
            {state.bills.filter((b) => !b.paid).length} pending across family
          </p>
        </div>

        <div className="bento-card p-5">
          <span className="text-xs font-medium text-[#9A9AA6]">Settled This Cycle</span>
          <p className="mt-2 text-3xl font-bold text-[#5EE3A1] tabular-nums">
            {formatINR(totalPaidBills)}
          </p>
          <p className="mt-1 text-xs text-[#7F7F8A]">
            {state.bills.filter((b) => b.paid).length} bills paid
          </p>
        </div>

        <div className="bento-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#9A9AA6]">Family Members</span>
            <Users className="h-4 w-4 text-[#C4A5F5]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-white tabular-nums">
            {state.familyMembers.length}
          </p>
          <p className="mt-1 text-xs text-[#7F7F8A]">Tap a member below to filter bills</p>
        </div>
      </div>

      {/* Subscription & Silent-Leak Radar */}
      <section className="bento-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Radar className="h-4 w-4 text-[#C4A5F5]" />
              <h2 className="text-base font-semibold text-[#F5F5F7]">
                Subscription &amp; Silent-Leak Radar
              </h2>
              {cancelIds.length > 0 && (
                <RiskBadge
                  stage="caution"
                  label={`${cancelIds.length} Flagged to Cancel`}
                  compact
                />
              )}
            </div>
            <p className="mt-1 text-xs text-[#9A9AA6]">
              Detects recurring monthly bills and repeat autopays with annualized cost impact.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-right">
            <div className="rounded-2xl border border-[#24242C] bg-[#1A1A20] px-3.5 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[#9A9AA6]">Annualized Drain</p>
              <p className="money-value text-sm font-bold text-[#F7D469] tabular-nums">
                {formatINR(totalAnnualLeak)}/yr
              </p>
            </div>
            {flaggedAnnualSavings > 0 && (
              <div className="rounded-2xl border border-[#5EE3A1]/35 bg-[#5EE3A1]/10 px-3.5 py-2">
                <p className="text-[10px] uppercase tracking-wider text-[#5EE3A1]">Potential Saved</p>
                <p className="money-value text-sm font-bold text-[#5EE3A1] tabular-nums">
                  {formatINR(flaggedAnnualSavings)}/yr
                </p>
              </div>
            )}
          </div>
        </div>

        {radarItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#24242C] bg-[#050507] p-6 text-center text-xs text-[#9A9AA6]">
            No recurring subscriptions or silent repeat debits detected yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {radarItems.map((item) => {
              const flagged = cancelIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 rounded-[20px] border p-4 transition ${
                    flagged
                      ? 'border-[#FB7185]/45 bg-[#FB7185]/[0.06]'
                      : 'border-[#24242C] bg-[#1A1A20]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F5F5F7]">{item.name}</p>
                      <p className="mt-0.5 text-[11px] text-[#9A9AA6]">
                        {item.source} · {item.category}
                        {item.occurrences > 1 ? ` · ${item.occurrences} charges` : ''}
                      </p>
                    </div>
                    {flagged && (
                      <RiskBadge stage="high" label="Cancel" compact />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#24242C] pt-3">
                    <p className="money-value text-xs font-semibold tabular-nums text-[#F5F5F7]">
                      {formatINR(item.monthlyAmount)}/mo{' '}
                      <span className="text-[#9A9AA6]">=</span>{' '}
                      <span className={flagged ? 'text-[#FB7185]' : 'text-[#F7D469]'}>
                        {formatINR(item.annualCost)}/yr
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => toggleMarkToCancel(item.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        flagged
                          ? 'border border-[#24242C] bg-[#0F0F12] text-[#F5F5F7] hover:bg-[#23232B]'
                          : 'bg-[#FB7185]/15 text-[#FB7185] hover:bg-[#FB7185]/25'
                      }`}
                    >
                      <Ban className="h-3 w-3" />
                      {flagged ? 'Keep' : 'Mark to Cancel'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Family Members Directory */}
      <section className="bento-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Family Members Directory</h2>
            <p className="text-xs text-[#8E8E9A]">
              Assign mobile recharges, utilities, and household bills per person.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMemberForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#24242C] bg-[#1A1A20] px-4 py-2 text-xs font-semibold text-white hover:bg-[#23232B]"
          >
            {showMemberForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showMemberForm ? 'Cancel' : 'Add Member'}
          </button>
        </div>

        {showMemberForm && (
          <form
            onSubmit={handleAddMember}
            className="mb-4 flex flex-wrap items-center gap-2 rounded-[20px] border border-[#24242C] bg-[#050507] p-4"
          >
            <input
              type="text"
              required
              placeholder="Name (e.g. Mom, Brother)"
              value={memName}
              onChange={(e) => setMemName(e.target.value)}
              className="flex-1 min-w-[160px] rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none"
            />
            <input
              type="text"
              placeholder="Relation (e.g. Parent)"
              value={memRelation}
              onChange={(e) => setMemRelation(e.target.value)}
              className="w-40 rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none"
            />
            <div className="flex items-center gap-1.5 rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2">
              {ACCENT_OPTIONS.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setMemColor(tone)}
                  className={`h-5 w-5 rounded-full ${
                    memColor === tone ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1A1A20]' : ''
                  }`}
                  style={{ backgroundColor: ACCENT_HEX[tone] }}
                  aria-label={`Pick ${tone}`}
                />
              ))}
            </div>
            <button
              type="submit"
              className="rounded-xl bg-[#C4A5F5] px-4 py-2 text-sm font-semibold text-[#09090B]"
            >
              Add
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {memberStats.map((m) => {
            const active = memberFilter === m.id;
            const hex = ACCENT_HEX[m.color];
            return (
              <div
                key={m.id}
                onClick={() => setMemberFilter(active ? 'all' : m.id)}
                className={`cursor-pointer rounded-[20px] border p-4 transition ${
                  active
                    ? 'border-white/50 bg-[#1B1B22]'
                    : 'border-[#24242C] bg-[#1A1A20] hover:border-[#34343F]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-[#09090B]"
                      style={{ backgroundColor: hex }}
                    >
                      {m.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{m.name}</p>
                      <p className="text-xs text-[#8E8E9A]">{m.relation}</p>
                    </div>
                  </div>
                  {state.familyMembers.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteFamilyMember(m.id);
                        if (memberFilter === m.id) setMemberFilter('all');
                      }}
                      className="rounded-lg p-1 text-[#71717A] hover:bg-red-500/10 hover:text-red-300"
                      aria-label={`Remove ${m.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <span className="text-[11px] text-[#7F7F8A]">Monthly Bills</span>
                    <p className="text-lg font-bold text-white tabular-nums">
                      {formatINR(m.totalBills)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] text-[#7F7F8A]">Unpaid</span>
                    <p
                      className={`text-sm font-semibold tabular-nums ${
                        m.unpaidBills > 0 ? 'text-[#F7D469]' : 'text-[#5EE3A1]'
                      }`}
                    >
                      {formatINR(m.unpaidBills)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bills & Recharges List */}
      <section className="bento-card p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white">Bills & Recharges</h2>
            {memberFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setMemberFilter('all')}
                className="inline-flex items-center gap-1 rounded-full bg-[#C4A5F5]/15 px-3 py-1 text-xs font-medium text-[#C4A5F5]"
              >
                {memberMap[memberFilter]?.name || 'Member'}
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowBillForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7]"
          >
            {showBillForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showBillForm ? 'Close' : 'Add Bill / Recharge'}
          </button>
        </div>

        {showBillForm && (
          <form
            onSubmit={handleAddBill}
            className="mb-5 rounded-[20px] border border-[#24242C] bg-[#050507] p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Bill Title (e.g. Jio 5G Recharge)"
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none"
              />
              <select
                value={billCategory}
                onChange={(e) => setBillCategory(e.target.value as BillCategory)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white outline-none"
              >
                {BILL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                required
                placeholder="Amount (₹)"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] tabular-nums outline-none"
              />
              <input
                type="date"
                value={billDue}
                onChange={(e) => setBillDue(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white outline-none"
              />
              <input
                type="text"
                placeholder="Provider (e.g. BESCOM, Airtel)"
                value={billProvider}
                onChange={(e) => setBillProvider(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white placeholder-[#686875] outline-none"
              />
              <select
                value={billMemberId || state.familyMembers[0]?.id || ''}
                onChange={(e) => setBillMemberId(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white outline-none"
              >
                {state.familyMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.relation})
                  </option>
                ))}
              </select>
              <select
                value={billAccountId || state.accounts[0]?.id || ''}
                onChange={(e) => setBillAccountId(e.target.value)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-sm text-white outline-none"
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-xs text-[#D4D4D8]">
                <input
                  type="checkbox"
                  checked={billRecurring}
                  onChange={(e) => setBillRecurring(e.target.checked)}
                  className="accent-[#C4A5F5]"
                />
                Monthly recurring
              </label>
              <button
                type="submit"
                className="rounded-xl bg-[#63C5F2] px-4 py-2 text-sm font-semibold text-[#09090B] hover:bg-[#BAE6FD] sm:col-span-2 lg:col-span-4"
              >
                Save Bill / Recharge
              </button>
            </div>
          </form>
        )}

        {filteredBills.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#8E8E9A]">No bills found for this filter.</p>
        ) : (
          <div className="divide-y divide-[#24242C]">
            {filteredBills.map((bill) => {
              const Icon = BILL_ICONS[bill.category] || Zap;
              const member = memberMap[bill.familyMemberId];
              const diff = daysBetween(state.referenceDate, bill.dueDate);
              const isOverdue = !bill.paid && diff < 0;
              const isSoon = !bill.paid && diff >= 0 && diff <= 3;

              return (
                <div
                  key={bill.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                        bill.paid
                          ? 'bg-[#5EE3A1]/15 text-[#5EE3A1]'
                          : isOverdue
                            ? 'bg-red-500/15 text-red-300'
                            : 'bg-[#63C5F2]/15 text-[#63C5F2]'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-white">{bill.title}</p>
                        <RiskBadge
                          stage={bill.paid ? 'low' : isOverdue ? 'high' : isSoon ? 'caution' : 'low'}
                          label={bill.paid ? 'Paid' : isOverdue ? 'Overdue' : isSoon ? 'Due Soon' : 'On Track'}
                          compact
                        />
                        {bill.recurring && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#1E1E26] px-2 py-0.5 text-[10px] text-[#A1A1AA]">
                            <Repeat className="h-2.5 w-2.5" />
                            Recurring
                          </span>
                        )}
                        {member && (
                          <span
                            className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-[#09090B]"
                            style={{ backgroundColor: ACCENT_HEX[member.color] }}
                          >
                            {member.name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#8E8E9A]">
                        {bill.provider} · Due {formatDisplayDate(bill.dueDate)}
                        {bill.paid && bill.paidDate
                          ? ` · Paid ${formatDisplayDate(bill.paidDate)}`
                          : isOverdue
                            ? ` · ${Math.abs(diff)}d overdue`
                            : isSoon
                              ? ` · Due in ${diff}d`
                              : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="money-value mr-1 text-base font-bold text-white tabular-nums">
                      {formatINR(bill.amount)}
                    </span>
                    {!bill.paid && (
                      <button
                        type="button"
                        onClick={() =>
                          openQuickPay({
                            mode: 'upi',
                            title: bill.title,
                            amount: bill.amount,
                            vpa: `${bill.provider.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bill'}@upi`,
                            accountId: bill.linkedAccountId || state.accounts[0]?.id || '',
                            sourceType: 'bill',
                            sourceId: bill.id,
                          })
                        }
                        className="rounded-full border border-[#C4A5F5]/40 bg-[#C4A5F5]/12 px-3 py-1.5 text-xs font-semibold text-[#C4A5F5] hover:bg-[#C4A5F5]/20"
                      >
                        Pay
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const markingPaid = !bill.paid;
                        toggleBillPaid(bill.id);
                        if (markingPaid) {
                          celebrate(`Bill "${bill.title}" settled — smooth sailing!`);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        bill.paid
                          ? 'border border-[#24242C] bg-[#1A1A20] text-[#9A9AA6] hover:text-white'
                          : 'bg-[#5EE3A1] text-[#09090B] hover:bg-[#86EFAC]'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {bill.paid ? 'Undo' : 'Mark Paid'}
                    </button>
                    {confirmDelBillId === bill.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const snap = { ...bill };
                            deleteBill(bill.id);
                            pushUndo(`Removed "${bill.title}"`, () => restoreBill(snap));
                            setConfirmDelBillId(null);
                          }}
                          className="rounded-lg bg-[#FB7185]/20 px-2 py-1 text-[11px] font-semibold text-[#FB7185]"
                        >
                          Del
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelBillId(null)}
                          className="text-[11px] text-[#8E8E9A]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelBillId(bill.id)}
                        className="rounded-lg p-1.5 text-[#71717A] hover:bg-red-500/10 hover:text-red-300"
                        aria-label={`Delete ${bill.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

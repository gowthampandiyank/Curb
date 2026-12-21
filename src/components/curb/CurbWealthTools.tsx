import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Handshake,
  PiggyBank,
  Plus,
  Repeat,
  Shield,
  Sliders,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { formatINR, makeId } from '../../lib/format';
import {
  CURB_EXPENSE_CATEGORIES,
  type CurbCategory,
  type CurbInvestment,
} from '../../types/curb';
import { RiskBadge } from './RiskBadge';

type SectionTab = 'wealth' | 'control';

export const CurbWealthTools: React.FC = () => {
  const { state, selectedMonth, monthSalary, mtdSpend, patchState, addTransaction, showToast } =
    useCurb();
  const { celebrate } = useCurbExtras();
  const [section, setSection] = useState<SectionTab>('wealth');

  // Salary breakdown form
  const sb = state.salaryBreakdown || {
    grossSalary: state.monthlySalary,
    pfDeduction: 0,
    professionalTax: 0,
    tdsDeduction: 0,
  };
  const [gross, setGross] = useState(String(sb.grossSalary));
  const [pf, setPf] = useState(String(sb.pfDeduction));
  const [pt, setPt] = useState(String(sb.professionalTax));
  const [tds, setTds] = useState(String(sb.tdsDeduction));

  // Investment form
  const [invName, setInvName] = useState('');
  const [invType, setInvType] = useState<CurbInvestment['type']>('SIP');
  const [invCost, setInvCost] = useState('');
  const [invVal, setInvVal] = useState('');

  // Goal form
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDate, setGoalDate] = useState('2027-06-30');

  // Cool-off form
  const [coolTitle, setCoolTitle] = useState('');
  const [coolAmt, setCoolAmt] = useState('');
  const [coolHours, setCoolHours] = useState<24 | 48>(24);

  // IOU form
  const [iouPerson, setIouPerson] = useState('');
  const [iouAmt, setIouAmt] = useState('');
  const [iouDir, setIouDir] = useState<'owed_to_me' | 'i_owe'>('owed_to_me');
  const [iouReason, setIouReason] = useState('');

  const investments = state.investments || [];
  const goals = state.savingsGoals || [];
  const caps = state.categoryCaps || {};
  const coolOffs = state.coolOffItems || [];
  const ious = state.ious || [];
  const recurringRules = state.recurringRules || [];

  const totalInvested = investments.reduce((s, i) => s + i.investedAmount, 0);
  const totalInvValue = investments.reduce((s, i) => s + i.currentValue, 0);
  const monthlySipTotal = investments.reduce((s, i) => s + (i.monthlySip || 0), 0);
  const monthCloseSurplus = monthSalary - mtdSpend - monthlySipTotal;

  const categorySpendMap = useMemo(() => {
    const map: Partial<Record<CurbCategory, number>> = {};
    for (const tx of state.transactions) {
      if (tx.monthKey !== selectedMonth || tx.type !== 'expense') continue;
      map[tx.category] = (map[tx.category] || 0) + tx.amount;
    }
    return map;
  }, [state.transactions, selectedMonth]);

  const handleSaveSalaryBreakdown = (e: React.FormEvent) => {
    e.preventDefault();
    const g = Math.max(0, Number(gross) || 0);
    const p = Math.max(0, Number(pf) || 0);
    const t = Math.max(0, Number(pt) || 0);
    const d = Math.max(0, Number(tds) || 0);
    const net = Math.max(0, g - p - t - d);
    patchState((prev) => ({
      ...prev,
      monthlySalary: net,
      salaryBreakdown: { grossSalary: g, pfDeduction: p, professionalTax: t, tdsDeduction: d },
    }));
    showToast(`Saved net take-home salary: ${formatINR(net)}`);
  };

  const handleApplyRecurring = () => {
    const pending = recurringRules.filter((r) => r.lastAppliedMonth !== selectedMonth);
    if (pending.length === 0) {
      showToast('All recurring rules already applied for this month.');
      return;
    }
    pending.forEach((r) => {
      const date = `${selectedMonth}-${String(Math.min(28, r.dayOfMonth)).padStart(2, '0')}`;
      addTransaction({
        title: r.title,
        merchant: 'Auto-Log Rule',
        amount: r.amount,
        type: r.type,
        category: r.category,
        paymentMethod: r.paymentMethod,
        accountId: r.accountId || state.accounts[0]?.id || '',
        date,
        note: 'Applied via recurring rule',
      });
    });
    patchState((prev) => ({
      ...prev,
      recurringRules: (prev.recurringRules || []).map((r) => ({
        ...r,
        lastAppliedMonth: selectedMonth,
      })),
    }));
    celebrate(`Applied ${pending.length} recurring entries cleanly.`);
  };

  const handleAddInvestment = (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Math.max(0, Number(invCost) || 0);
    const val = Math.max(0, Number(invVal) || cost);
    if (!invName.trim() || !cost) return;
    patchState((prev) => ({
      ...prev,
      investments: [
        ...(prev.investments || []),
        {
          id: makeId('inv'),
          name: invName.trim(),
          type: invType,
          investedAmount: cost,
          currentValue: val,
          monthlySip: invType === 'SIP' ? Math.round(cost / 12) : undefined,
          institution: 'Portfolio',
        },
      ],
    }));
    setInvName('');
    setInvCost('');
    setInvVal('');
    showToast('Added investment (excluded from lost-cash spend).');
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Math.max(0, Number(goalTarget) || 0);
    if (!goalName.trim() || !target) return;
    patchState((prev) => ({
      ...prev,
      savingsGoals: [
        ...(prev.savingsGoals || []),
        {
          id: makeId('goal'),
          name: goalName.trim(),
          targetAmount: target,
          savedAmount: 0,
          targetDate: goalDate,
          color: 'mint',
        },
      ],
    }));
    setGoalName('');
    setGoalTarget('');
    showToast('Created savings goal bucket.');
  };

  const handleTopUpGoal = (goalId: string, delta: number) => {
    patchState((prev) => ({
      ...prev,
      savingsGoals: (prev.savingsGoals || []).map((g) =>
        g.id === goalId ? { ...g, savedAmount: Math.max(0, g.savedAmount + delta) } : g,
      ),
    }));
    celebrate(`Added ${formatINR(delta)} toward your goal!`);
  };

  const handleAddCoolOff = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(coolAmt) || 0);
    if (!coolTitle.trim() || !amt) return;
    patchState((prev) => ({
      ...prev,
      coolOffItems: [
        {
          id: makeId('cool'),
          title: coolTitle.trim(),
          amount: amt,
          category: 'Shopping',
          note: 'Impulse cool-off check',
          addedAt: new Date().toISOString(),
          coolOffHours: coolHours,
          status: 'cooling',
        },
        ...(prev.coolOffItems || []),
      ],
    }));
    setCoolTitle('');
    setCoolAmt('');
    showToast(`Added to ${coolHours}h cool-off queue.`);
  };

  const handleResolveCoolOff = (id: string, action: 'skip' | 'buy') => {
    const item = coolOffs.find((c) => c.id === id);
    if (!item) return;
    if (action === 'buy') {
      addTransaction({
        title: item.title,
        merchant: 'Wishlist Purchase',
        amount: item.amount,
        type: 'expense',
        category: item.category,
        paymentMethod: 'UPI/QR',
        accountId: state.accounts[0]?.id || '',
        date: state.referenceDate,
        note: 'Purchased after cool-off',
      });
    } else {
      celebrate(`Skipped "${item.title}" — saved ${formatINR(item.amount)}!`);
    }
    patchState((prev) => ({
      ...prev,
      coolOffItems: (prev.coolOffItems || []).map((c) =>
        c.id === id ? { ...c, status: action === 'buy' ? 'purchased' : 'skipped' } : c,
      ),
    }));
  };

  const handleAddIou = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(iouAmt) || 0);
    if (!iouPerson.trim() || !amt) return;
    patchState((prev) => ({
      ...prev,
      ious: [
        {
          id: makeId('iou'),
          person: iouPerson.trim(),
          direction: iouDir,
          amount: amt,
          reason: iouReason.trim() || 'Split expense',
          dueDate: state.referenceDate,
          settled: false,
        },
        ...(prev.ious || []),
      ],
    }));
    setIouPerson('');
    setIouAmt('');
    setIouReason('');
    showToast('Logged split / IOU entry.');
  };

  const netPreview = Math.max(
    0,
    (Number(gross) || 0) - (Number(pf) || 0) - (Number(pt) || 0) - (Number(tds) || 0),
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-[#F5F5F7]">Wealth, Goals & Self-Control</h2>
          <p className="text-xs text-[#9A9AA6]">
            Net salary math, investments, goals, spending caps, impulse cool-off & split IOUs
          </p>
        </div>
        <div className="inline-flex rounded-full border border-[#24242C] bg-[#0F0F12] p-1">
          <button
            type="button"
            onClick={() => setSection('wealth')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              section === 'wealth' ? 'bg-white text-[#09090B]' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
            }`}
          >
            Salary, Net Worth & Goals
          </button>
          <button
            type="button"
            onClick={() => setSection('control')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              section === 'control' ? 'bg-white text-[#09090B]' : 'text-[#9A9AA6] hover:text-[#F5F5F7]'
            }`}
          >
            Caps, Cool-Off & IOUs
          </button>
        </div>
      </div>

      {section === 'wealth' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Month-End Close + Gross/Net Salary */}
          <div className="bento-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#C4A5F5]" />
                <h3 className="text-sm font-semibold text-[#F5F5F7]">
                  Gross vs. Net Salary & Month-End Close
                </h3>
              </div>
              <RiskBadge
                stage={monthCloseSurplus >= 0 ? 'opportunity' : 'high'}
                label={monthCloseSurplus >= 0 ? 'Surplus Ready' : 'Deficit'}
                tone="sky"
                compact
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="elevated-panel p-3">
                <p className="text-[11px] text-[#9A9AA6]">Net Income</p>
                <p className="money-value mt-1 text-sm font-bold text-[#5EE3A1] tabular-nums">
                  {formatINR(monthSalary)}
                </p>
              </div>
              <div className="elevated-panel p-3">
                <p className="text-[11px] text-[#9A9AA6]">Expenses</p>
                <p className="money-value mt-1 text-sm font-bold text-[#F5F5F7] tabular-nums">
                  {formatINR(mtdSpend)}
                </p>
              </div>
              <div className="elevated-panel p-3">
                <p className="text-[11px] text-[#9A9AA6]">SIPs (Saved)</p>
                <p className="money-value mt-1 text-sm font-bold text-[#C4A5F5] tabular-nums">
                  {formatINR(monthlySipTotal)}
                </p>
              </div>
              <div className="elevated-panel p-3">
                <p className="text-[11px] text-[#9A9AA6]">Close Surplus</p>
                <p
                  className={`money-value mt-1 text-sm font-bold tabular-nums ${
                    monthCloseSurplus >= 0 ? 'text-[#63C5F2]' : 'text-[#FB7185]'
                  }`}
                >
                  {formatINR(monthCloseSurplus)}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveSalaryBreakdown} className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <input
                type="number"
                value={gross}
                onChange={(e) => setGross(e.target.value)}
                placeholder="Gross ₹"
                aria-label="Gross salary"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] tabular-nums outline-none"
              />
              <input
                type="number"
                value={pf}
                onChange={(e) => setPf(e.target.value)}
                placeholder="PF ₹"
                aria-label="PF deduction"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] tabular-nums outline-none"
              />
              <input
                type="number"
                value={pt}
                onChange={(e) => setPt(e.target.value)}
                placeholder="Prof. Tax ₹"
                aria-label="Professional tax"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] tabular-nums outline-none"
              />
              <input
                type="number"
                value={tds}
                onChange={(e) => setTds(e.target.value)}
                placeholder="TDS ₹"
                aria-label="TDS deduction"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] tabular-nums outline-none"
              />
              <div className="col-span-2 sm:col-span-4 flex items-center justify-between pt-1">
                <span className="text-xs text-[#9A9AA6]">
                  Calculated take-home:{' '}
                  <strong className="money-value text-[#F5F5F7] tabular-nums">
                    {formatINR(netPreview)}
                  </strong>
                </span>
                <button
                  type="submit"
                  className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#09090B] hover:opacity-90"
                >
                  Save Net Salary
                </button>
              </div>
            </form>
          </div>

          {/* Recurring Auto-Log Rules */}
          <div className="bento-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Repeat className="h-4 w-4 text-[#F7D469]" />
                <h3 className="text-sm font-semibold text-[#F5F5F7]">Recurring Auto-Log Rules</h3>
              </div>
              <button
                type="button"
                onClick={handleApplyRecurring}
                className="rounded-full bg-[#F7D469] px-3 py-1.5 text-xs font-semibold text-[#09090B] hover:opacity-90"
              >
                Apply Due Rules
              </button>
            </div>
            <div className="space-y-2">
              {recurringRules.length === 0 ? (
                <p className="text-xs text-[#9A9AA6]">No recurring rules yet.</p>
              ) : (
                recurringRules.map((r) => {
                  const applied = r.lastAppliedMonth === selectedMonth;
                  return (
                    <div
                      key={r.id}
                      className="elevated-panel flex items-center justify-between px-3.5 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-medium text-[#F5F5F7]">{r.title}</p>
                        <p className="text-[11px] text-[#9A9AA6]">
                          Day {r.dayOfMonth} · {r.category} · {r.paymentMethod}
                        </p>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="money-value text-xs font-semibold text-[#F5F5F7] tabular-nums">
                          {formatINR(r.amount)}
                        </span>
                        <RiskBadge
                          stage={applied ? 'low' : 'caution'}
                          label={applied ? 'Logged' : 'Pending'}
                          compact
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Investments / SIPs / FD / Gold */}
          <div className="bento-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#5EE3A1]" />
                <h3 className="text-sm font-semibold text-[#F5F5F7]">
                  Investments, SIPs, FD & Gold
                </h3>
              </div>
              <RiskBadge
                stage="opportunity"
                label={`+${formatINR(Math.max(0, totalInvValue - totalInvested))}`}
                tone="lavender"
                compact
              />
            </div>
            <p className="text-[11px] text-[#9A9AA6]">
              Tracked separately so invested wealth is never counted as lost cash.
            </p>
            <div className="space-y-2">
              {investments.map((inv) => {
                const gain = inv.currentValue - inv.investedAmount;
                return (
                  <div
                    key={inv.id}
                    className="elevated-panel flex items-center justify-between px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#F5F5F7]">{inv.name}</p>
                      <p className="text-[11px] text-[#9A9AA6]">
                        {inv.type} · Cost{' '}
                        <span className="money-value tabular-nums">{formatINR(inv.investedAmount)}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="text-right">
                        <p className="money-value text-xs font-bold text-[#F5F5F7] tabular-nums">
                          {formatINR(inv.currentValue)}
                        </p>
                        <p
                          className={`money-value text-[10px] font-medium tabular-nums ${
                            gain >= 0 ? 'text-[#5EE3A1]' : 'text-[#FB7185]'
                          }`}
                        >
                          {gain >= 0 ? '+' : ''}
                          {formatINR(gain)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          patchState((prev) => ({
                            ...prev,
                            investments: (prev.investments || []).filter((x) => x.id !== inv.id),
                          }))
                        }
                        aria-label={`Remove ${inv.name}`}
                        className="text-[#9A9AA6] hover:text-[#FB7185]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={handleAddInvestment} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <input
                type="text"
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Name"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] outline-none"
              />
              <select
                value={invType}
                onChange={(e) => setInvType(e.target.value as CurbInvestment['type'])}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] outline-none"
              >
                {['SIP', 'FD', 'Gold', 'PPF', 'Stocks'].map((t) => (
                  <option key={t} value={t} className="bg-[#0F0F12]">
                    {t}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={invCost}
                onChange={(e) => setInvCost(e.target.value)}
                placeholder="Invested ₹"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] tabular-nums outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B]"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
          </div>

          {/* Emergency Fund & Savings Goals */}
          <div className="bento-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <PiggyBank className="h-4 w-4 text-[#63C5F2]" />
              <h3 className="text-sm font-semibold text-[#F5F5F7]">
                Emergency Fund & Savings Goals
              </h3>
            </div>
            <div className="space-y-3">
              {goals.map((g) => {
                const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
                return (
                  <div key={g.id} className="elevated-panel p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#F5F5F7]">{g.name}</p>
                        <p className="text-[11px] text-[#9A9AA6]">Target {g.targetDate}</p>
                      </div>
                      <RiskBadge
                        stage={pct >= 75 ? 'low' : pct >= 40 ? 'opportunity' : 'caution'}
                        label={`${pct}%`}
                        compact
                      />
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#0F0F12]">
                      <div
                        className="h-full rounded-full bg-[#5EE3A1] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="money-value text-[#F5F5F7] tabular-nums">
                        {formatINR(g.savedAmount)} / {formatINR(g.targetAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleTopUpGoal(g.id, 5000)}
                        className="rounded-full border border-[#24242C] px-2.5 py-0.5 text-[11px] font-medium text-[#5EE3A1] hover:bg-[#5EE3A1]/10"
                      >
                        +₹5,000
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={handleAddGoal} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="Goal name"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] outline-none"
              />
              <input
                type="number"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder="Target ₹"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] tabular-nums outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Goal
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Monthly Category Spending Caps */}
          <div className="bento-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#F7D469]" />
              <h3 className="text-sm font-semibold text-[#F5F5F7]">Category Spending Caps</h3>
            </div>
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {CURB_EXPENSE_CATEGORIES.filter((c) => c !== 'Card Bill').map((cat) => {
                const cap = caps[cat] || 0;
                const spent = categorySpendMap[cat] || 0;
                const pct = cap > 0 ? Math.round((spent / cap) * 100) : 0;
                const stage =
                  cap > 0 && pct >= 100 ? 'high' : cap > 0 && pct >= 75 ? 'caution' : 'low';
                return (
                  <div key={cat} className="elevated-panel p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#F5F5F7]">{cat}</span>
                      <div className="flex items-center gap-2">
                        {cap > 0 && (
                          <RiskBadge
                            stage={stage}
                            label={pct >= 100 ? 'Exceeded' : pct >= 75 ? `${pct}%` : 'Safe'}
                            compact
                          />
                        )}
                        <input
                          type="number"
                          value={cap || ''}
                          onChange={(e) =>
                            patchState((prev) => ({
                              ...prev,
                              categoryCaps: {
                                ...(prev.categoryCaps || {}),
                                [cat]: Math.max(0, Number(e.target.value) || 0),
                              },
                            }))
                          }
                          placeholder="Cap ₹"
                          aria-label={`${cat} monthly cap`}
                          className="w-20 rounded-lg border border-[#24242C] bg-[#0F0F12] px-2 py-0.5 text-right text-[11px] text-[#F5F5F7] tabular-nums outline-none"
                        />
                      </div>
                    </div>
                    {cap > 0 && (
                      <>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0F0F12]">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.min(100, pct)}%`,
                              backgroundColor:
                                stage === 'high'
                                  ? '#FB7185'
                                  : stage === 'caution'
                                    ? '#F7D469'
                                    : '#5EE3A1',
                            }}
                          />
                        </div>
                        <p className="money-value text-[10px] text-[#9A9AA6] tabular-nums">
                          {formatINR(spent)} of {formatINR(cap)}
                        </p>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 24-48h Impulse Cool-Off Wishlist */}
          <div className="bento-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#C4A5F5]" />
              <h3 className="text-sm font-semibold text-[#F5F5F7]">24–48h Impulse Cool-Off</h3>
            </div>
            <form onSubmit={handleAddCoolOff} className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={coolTitle}
                onChange={(e) => setCoolTitle(e.target.value)}
                placeholder="Want to buy..."
                className="col-span-2 rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] outline-none"
              />
              <input
                type="number"
                value={coolAmt}
                onChange={(e) => setCoolAmt(e.target.value)}
                placeholder="₹"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] tabular-nums outline-none"
              />
              <select
                value={coolHours}
                onChange={(e) => setCoolHours(Number(e.target.value) as 24 | 48)}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2 py-1.5 text-xs text-[#F5F5F7] outline-none"
              >
                <option value={24} className="bg-[#0F0F12]">
                  24h Wait
                </option>
                <option value={48} className="bg-[#0F0F12]">
                  48h Wait
                </option>
              </select>
              <button
                type="submit"
                className="col-span-2 rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B]"
              >
                Pause Purchase
              </button>
            </form>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {coolOffs.map((c) => (
                <div key={c.id} className="elevated-panel p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-[#F5F5F7]">{c.title}</p>
                      <p className="money-value text-[11px] text-[#9A9AA6] tabular-nums">
                        {formatINR(c.amount)} · {c.coolOffHours}h hold
                      </p>
                    </div>
                    {c.status !== 'cooling' && (
                      <RiskBadge
                        stage={c.status === 'skipped' ? 'low' : 'caution'}
                        label={c.status === 'skipped' ? 'Saved!' : 'Bought'}
                        compact
                      />
                    )}
                  </div>
                  {c.status === 'cooling' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleResolveCoolOff(c.id, 'skip')}
                        className="flex-1 rounded-full bg-[#5EE3A1]/15 py-1 text-[11px] font-semibold text-[#5EE3A1]"
                      >
                        Skip & Save
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveCoolOff(c.id, 'buy')}
                        className="flex-1 rounded-full border border-[#24242C] py-1 text-[11px] font-medium text-[#9A9AA6] hover:text-[#F5F5F7]"
                      >
                        Buy Anyway
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Split Expenses / IOUs */}
          <div className="bento-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Handshake className="h-4 w-4 text-[#63C5F2]" />
              <h3 className="text-sm font-semibold text-[#F5F5F7]">Split Expenses & IOUs</h3>
            </div>
            <form onSubmit={handleAddIou} className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={iouPerson}
                onChange={(e) => setIouPerson(e.target.value)}
                placeholder="Person"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] outline-none"
              />
              <input
                type="number"
                value={iouAmt}
                onChange={(e) => setIouAmt(e.target.value)}
                placeholder="₹"
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2.5 py-1.5 text-xs text-[#F5F5F7] tabular-nums outline-none"
              />
              <select
                value={iouDir}
                onChange={(e) => setIouDir(e.target.value as 'owed_to_me' | 'i_owe')}
                className="rounded-xl border border-[#24242C] bg-[#1A1A20] px-2 py-1.5 text-xs text-[#F5F5F7] outline-none"
              >
                <option value="owed_to_me" className="bg-[#0F0F12]">
                  Owed to me
                </option>
                <option value="i_owe" className="bg-[#0F0F12]">
                  I owe
                </option>
              </select>
              <button
                type="submit"
                className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-semibold text-[#09090B]"
              >
                Add IOU
              </button>
            </form>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {ious.map((iou) => (
                <div
                  key={iou.id}
                  className="elevated-panel flex items-center justify-between gap-2 px-3 py-2.5"
                >
                  <div>
                    <p className="text-xs font-medium text-[#F5F5F7]">{iou.person}</p>
                    <p className="text-[11px] text-[#9A9AA6]">
                      {iou.direction === 'owed_to_me' ? 'Owed to me' : 'I owe'} · {iou.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`money-value text-xs font-bold tabular-nums ${
                        iou.direction === 'owed_to_me' ? 'text-[#5EE3A1]' : 'text-[#F7D469]'
                      }`}
                    >
                      {formatINR(iou.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        patchState((prev) => ({
                          ...prev,
                          ious: (prev.ious || []).map((x) =>
                            x.id === iou.id ? { ...x, settled: !x.settled } : x,
                          ),
                        }));
                        if (!iou.settled) celebrate(`IOU with ${iou.person} settled!`);
                      }}
                      aria-label={`Settle IOU with ${iou.person}`}
                      className={`rounded-full p-1 ${
                        iou.settled
                          ? 'bg-[#5EE3A1]/20 text-[#5EE3A1]'
                          : 'border border-[#24242C] text-[#9A9AA6] hover:text-[#5EE3A1]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

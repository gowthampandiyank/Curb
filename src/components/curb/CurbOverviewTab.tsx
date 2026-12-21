import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CreditCard,
  Gauge,
  Landmark,
  QrCode,
  Receipt,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { useSecurity } from '../../context/SecurityContext';
import { hasActiveGlobalFilter, matchesGlobalFilter } from '../../lib/curbExtras';
import {
  formatINR,
  formatINRCompact,
  formatShortDate,
  getDaysInMonth,
  getMonthLabel,
  getMonthStartWeekday,
} from '../../lib/format';
import {
  CURB_CATEGORY_COLORS,
  type CurbPaymentMethod,
  type CurbTabId,
  type CurbTransaction,
  type Timeframe,
} from '../../types/curb';
import {
  BankShield3D,
  DeviceLockShield3D,
  GrowthOrb3D,
  WalletVault3D,
} from './Curb3DIcons';
import {
  AnimatedINRCounter,
  AnimatedProgressRing,
  CoinAndShieldSvg,
} from './CurbMotionPrimitives';
import { CurbWealthTools } from './CurbWealthTools';
import { RiskBadge } from './RiskBadge';

interface CurbOverviewTabProps {
  onNavigate: (tab: CurbTabId) => void;
  onNavigatePendingLoans: () => void;
  onEditTx: (tx: CurbTransaction) => void;
  onOpenQr: () => void;
}

const TIMEFRAMES: { id: Timeframe; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'range', label: 'Range' },
];

export const CurbOverviewTab: React.FC<CurbOverviewTabProps> = ({
  onNavigate,
  onNavigatePendingLoans,
  onEditTx,
  onOpenQr,
}) => {
  const { isRevealed, toggleRevealSensitive } = useSecurity();
  const { filters, openQuickPay } = useCurbExtras();
  const {
    state,
    selectedMonth,
    selectedDate,
    setSelectedDate,
    totalBankBalance,
    totalCreditOutstanding,
    monthSalary,
    mtdSpend,
    netSavings,
    upcomingDues7d,
    overdueCount,
    overdueAmount,
    reminders,
    accountSummaries,
  } = useCurb();

  const [timeframe, setTimeframe] = useState<Timeframe>('month');
  const filterActive = hasActiveGlobalFilter(filters);

  const scopedTransactions = useMemo(() => {
    if (!filterActive) return state.transactions;
    return state.transactions.filter((tx) =>
      matchesGlobalFilter(tx.date, filters, state.referenceDate, {
        accountId: tx.accountId,
        paymentMethod: tx.paymentMethod,
        timeSourceTx: tx,
      }),
    );
  }, [state.transactions, filters, state.referenceDate, filterActive]);

  const displayedSpend = useMemo(() => {
    if (!filterActive) return mtdSpend;
    return scopedTransactions
      .filter((tx) => tx.type === 'expense' && tx.category !== 'Card Bill')
      .reduce((s, tx) => s + tx.amount, 0);
  }, [filterActive, mtdSpend, scopedTransactions]);

  const displayedSavings = filterActive ? monthSalary - displayedSpend : netSavings;
  const savingsPct =
    monthSalary > 0 ? Math.max(0, Math.min(100, Math.round((displayedSavings / monthSalary) * 100))) : 0;
  const streakDays = state.spendingStreakDays ?? 24;

  const safeToSpend = useMemo(() => {
    const daysInMonth = getDaysInMonth(selectedMonth);
    const refDay = Number(state.referenceDate.slice(8, 10)) || 1;
    const currentDay =
      selectedMonth === state.referenceDate.slice(0, 7) ? Math.min(daysInMonth, Math.max(1, refDay)) : 1;
    const daysLeft = Math.max(1, daysInMonth - currentDay + 1);
    const monthlyBudget =
      state.accounts.reduce((s, a) => s + (a.monthlyBudget || 0), 0) || monthSalary;
    const remainingBudget = monthlyBudget - mtdSpend;
    const unpaidBills = state.bills
      .filter((b) => !b.paid && b.dueDate.slice(0, 7) === selectedMonth)
      .reduce((s, b) => s + b.amount, 0);
    const unpaidEmis = state.loans
      .filter((l) => l.status !== 'paid' && l.nextDueDate.slice(0, 7) === selectedMonth)
      .reduce((s, l) => s + Math.max(0, l.emiAmount - (l.paidAmountThisCycle || 0)), 0);
    const upcomingUnpaid = unpaidBills + unpaidEmis;
    const dailyLimit = Math.floor((remainingBudget - upcomingUnpaid) / daysLeft);
    const status: 'healthy' | 'tight' | 'over' =
      dailyLimit >= 500 ? 'healthy' : dailyLimit >= 0 ? 'tight' : 'over';
    return {
      dailyLimit,
      daysLeft,
      monthlyBudget,
      remainingBudget,
      upcomingUnpaid,
      unpaidBills,
      unpaidEmis,
      status,
    };
  }, [selectedMonth, state.referenceDate, state.accounts, state.bills, state.loans, monthSalary, mtdSpend]);

  const chartData = useMemo(() => {
    const days = getDaysInMonth(selectedMonth);
    const dailySpend = new Array(days + 1).fill(0) as number[];
    for (const tx of scopedTransactions) {
      if ((!filterActive && tx.monthKey !== selectedMonth) || tx.type !== 'expense' || tx.category === 'Card Bill') continue;
      const d = Number(tx.date.slice(8, 10));
      if (d >= 1 && d <= days) dailySpend[d] += tx.amount;
    }

    if (timeframe === 'today') {
      const target = Number(state.referenceDate.slice(8, 10)) || 20;
      const dayTotal = dailySpend[Math.min(days, target)] || 640;
      return ['8a', '11a', '2p', '5p', '8p', '11p'].map((label, i) => ({
        label,
        salary: Math.round((monthSalary / 30) * ((i + 1) / 6)),
        spend: Math.round(dayTotal * ((i + 1) / 6)),
      }));
    }

    if (timeframe === 'week') {
      let cum = 0;
      return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((label, i) => {
        const d = Math.min(days, 14 + i);
        cum += dailySpend[d] || 0;
        return {
          label,
          salary: Math.round((monthSalary / 4) * ((i + 1) / 7)),
          spend: Math.round(cum),
        };
      });
    }

    if (timeframe === 'range') {
      const keys = ['2026-10', '2026-11', '2026-12'];
      return keys.map((mk) => {
        const inc = state.transactions
          .filter((t) => t.monthKey === mk && t.type === 'income')
          .reduce((s, t) => s + t.amount, 0);
        const exp = state.transactions
          .filter((t) => t.monthKey === mk && t.type === 'expense' && t.category !== 'Card Bill')
          .reduce((s, t) => s + t.amount, 0);
        return {
          label: mk.slice(5) === '10' ? 'Oct' : mk.slice(5) === '11' ? 'Nov' : 'Dec',
          salary: inc || monthSalary,
          spend: exp,
        };
      });
    }

    const pts: { label: string; salary: number; spend: number }[] = [];
    let cum = 0;
    const pace = monthSalary / days;
    for (let d = 1; d <= days; d++) {
      cum += dailySpend[d] || 0;
      if (d === 1 || d % 3 === 0 || d === 20 || d === days) {
        pts.push({
          label: String(d),
          salary: Math.round(pace * d),
          spend: Math.round(cum),
        });
      }
    }
    return pts;
  }, [selectedMonth, scopedTransactions, filterActive, state.referenceDate, monthSalary, timeframe]);

  const calendarMeta = useMemo(() => {
    const count = getDaysInMonth(selectedMonth);
    const offset = getMonthStartWeekday(selectedMonth);
    const spendByDay = new Map<number, number>();
    const dueDays = new Set<number>();
    const overdueDays = new Set<number>();

    for (const tx of scopedTransactions) {
      if ((!filterActive && tx.monthKey !== selectedMonth) || tx.type !== 'expense') continue;
      const d = Number(tx.date.slice(8, 10));
      spendByDay.set(d, (spendByDay.get(d) ?? 0) + tx.amount);
    }

    for (const rem of reminders) {
      if (rem.dueDate.slice(0, 7) !== selectedMonth) continue;
      const d = Number(rem.dueDate.slice(8, 10));
      if (rem.severity === 'overdue') overdueDays.add(d);
      else dueDays.add(d);
    }

    return { count, offset, spendByDay, dueDays, overdueDays };
  }, [selectedMonth, scopedTransactions, filterActive, reminders]);

  const paymentBreakdown = useMemo(() => {
    const buckets: Record<string, { label: string; amount: number; color: string }> = {
      'UPI/QR': { label: 'UPI / Scanner', amount: 0, color: '#7C5CE0' },
      'Debit Card': { label: 'Debit Card', amount: 0, color: 'var(--fg)' },
      'Credit Card': { label: 'Credit Card', amount: 0, color: 'rgba(124, 92, 224, 0.40)' },
      Cash: { label: 'Cash & Bank', amount: 0, color: 'var(--fg-muted)' },
    };
    for (const tx of scopedTransactions) {
      if ((!filterActive && tx.monthKey !== selectedMonth) || tx.type !== 'expense' || tx.category === 'Card Bill') continue;
      const m: CurbPaymentMethod = tx.paymentMethod;
      if (m === 'UPI/QR') buckets['UPI/QR'].amount += tx.amount;
      else if (m === 'Debit Card') buckets['Debit Card'].amount += tx.amount;
      else if (m === 'Credit Card') buckets['Credit Card'].amount += tx.amount;
      else buckets.Cash.amount += tx.amount;
    }
    return Object.values(buckets);
  }, [selectedMonth, scopedTransactions, filterActive]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of scopedTransactions) {
      if ((!filterActive && tx.monthKey !== selectedMonth) || tx.type !== 'expense' || tx.category === 'Card Bill') continue;
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
    }
    return [...map.entries()]
      .map(([cat, amount]) => ({
        category: cat,
        amount,
        pct: displayedSpend > 0 ? Math.round((amount / displayedSpend) * 100) : 0,
        color: CURB_CATEGORY_COLORS[cat as keyof typeof CURB_CATEGORY_COLORS] || '#C4A5F5',
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [selectedMonth, scopedTransactions, filterActive, displayedSpend]);

  const recentTxs = useMemo(() => {
    return scopedTransactions
      .filter((tx) =>
        selectedDate ? tx.date === selectedDate : filterActive ? true : tx.monthKey === selectedMonth,
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [scopedTransactions, selectedDate, selectedMonth, filterActive]);

  return (
    <div className="space-y-5 curb-fade-up">
      {/* Quick Pay & Positivity Hero + Savings Goal & Streak */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="bento-card curb-card-interactive relative overflow-hidden p-5 sm:p-6 lg:col-span-8 flex flex-col justify-between gap-4">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] curb-shimmer-line" />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5 max-w-md">
              <div className="flex flex-wrap items-center gap-2">
                <RiskBadge
                  stage={overdueCount > 0 ? 'high' : 'low'}
                  label={overdueCount > 0 ? `${overdueCount} Overdue Alert` : 'All Safe & On Track'}
                  compact
                />
                <RiskBadge
                  stage="opportunity"
                  label={displayedSavings > 0 ? 'Surplus Ready to Grow' : 'Stay Within Pace'}
                  tone="lavender"
                  compact
                />
              </div>
              <h2 className="text-xl font-bold text-[#F5F5F7]">Quick Pay &amp; Positivity Hub</h2>
              <p className="text-xs text-[#9A9AA6]">
                One tap to settle EMIs, pay household bills, launch a UPI app deep-link, or log a bank transfer.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <BankShield3D className="hidden sm:block h-14 w-14 curb-float-slow drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]" />
              <CoinAndShieldSvg className="h-20 w-20 sm:h-24 sm:w-24 shrink-0" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <button
              type="button"
              onClick={onNavigatePendingLoans}
              className="flex flex-col items-start gap-2 rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3.5 text-left transition hover:border-[#FB7185]/50"
            >
              <Landmark className="h-4 w-4 text-[#FB7185]" />
              <span className="text-xs font-semibold text-[#F5F5F7]">Pay Loan EMI</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('bills')}
              className="flex flex-col items-start gap-2 rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3.5 text-left transition hover:border-[#F7D469]/50"
            >
              <Receipt className="h-4 w-4 text-[#F7D469]" />
              <span className="text-xs font-semibold text-[#F5F5F7]">Pay Bills</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openQuickPay({
                  mode: 'upi',
                  title: 'Quick UPI Payment',
                  amount: 0,
                  sourceType: 'general',
                })
              }
              className="flex flex-col items-start gap-2 rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3.5 text-left transition hover:border-[#C4A5F5]/60"
            >
              <Smartphone className="h-4 w-4 text-[#C4A5F5]" />
              <span className="text-xs font-semibold text-[#F5F5F7]">UPI App Pay</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openQuickPay({
                  mode: 'bank',
                  title: 'Bank Transfer',
                  amount: 0,
                  accountId: state.accounts[0]?.id || '',
                  sourceType: 'general',
                })
              }
              className="flex flex-col items-start gap-2 rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3.5 text-left transition hover:border-[#63C5F2]/60"
            >
              <Building2 className="h-4 w-4 text-[#63C5F2]" />
              <span className="text-xs font-semibold text-[#F5F5F7]">Bank Transfer</span>
            </button>
          </div>
        </section>

        <section className="bento-card curb-card-interactive relative overflow-hidden p-5 sm:p-6 lg:col-span-4 flex items-center gap-4">
          <GrowthOrb3D className="pointer-events-none absolute -right-4 -top-4 h-16 w-16 opacity-35 curb-float-reverse" />
          <AnimatedProgressRing
            percent={Math.max(10, savingsPct)}
            label={`${savingsPct}%`}
            sublabel="Saved"
            color="#7C5CE0"
            size={84}
            strokeWidth={7}
          />
          <div className="min-w-0 space-y-2">
            <h3 className="text-sm font-semibold text-[#F5F5F7]">Savings Goal &amp; Emergency</h3>
            <p className="text-xs text-[#9A9AA6]">
              Small daily wins compound into real peace of mind.
            </p>
            <div className="flex flex-wrap gap-1.5">
              <RiskBadge stage="low" label={`${streakDays}-Day Streak`} compact />
              <RiskBadge stage="opportunity" label={`${Math.max(0, savingsPct)}% Saved`} tone="sky" compact />
            </div>
          </div>
        </section>
      </div>

      {/* 6 KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <button
          type="button"
          onClick={toggleRevealSensitive}
          className="bento-card curb-card-interactive p-4 text-left"
          title={isRevealed ? 'Click to mask balance' : 'Click to reveal via 2FA'}
        >
          <div className="flex items-center justify-between text-[#9A9AA6] text-[11px]">
            <span>Bank Balance</span>
            <WalletVault3D className="h-6 w-6 shrink-0" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#F5F5F7]">
            <AnimatedINRCounter value={totalBankBalance} masked={!isRevealed} />
          </p>
        </button>

        {/* Safe-to-Spend Daily Limit KPI Card directly beneath Bank Balance on mobile/grid, full strip row below */}
        <div
          className={`bento-card order-last col-span-2 p-4 sm:col-span-3 xl:col-span-6 ${
            safeToSpend.status === 'over'
              ? 'border-[#FB7185]/45 bg-[#FB7185]/[0.06]'
              : safeToSpend.status === 'tight'
                ? 'border-[#F7D469]/35 bg-[#F7D469]/[0.05]'
                : 'border-[#5EE3A1]/30 bg-[#5EE3A1]/[0.04]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Gauge
                  className={`h-4 w-4 shrink-0 ${
                    safeToSpend.status === 'over'
                      ? 'text-[#FB7185]'
                      : safeToSpend.status === 'tight'
                        ? 'text-[#F7D469]'
                        : 'text-[#5EE3A1]'
                  }`}
                />
                <span className="text-xs font-semibold text-[#F5F5F7]">
                  Safe-to-Spend Daily Limit
                </span>
                <RiskBadge
                  stage={
                    safeToSpend.status === 'over'
                      ? 'high'
                      : safeToSpend.status === 'tight'
                        ? 'caution'
                        : 'low'
                  }
                  label={
                    safeToSpend.status === 'over'
                      ? 'Over Budget'
                      : safeToSpend.status === 'tight'
                        ? 'Tight Pace'
                        : 'Healthy Pace'
                  }
                  compact
                />
              </div>
              <p className="mt-1 text-[11px] text-[#9A9AA6]">
                (Remaining Budget{' '}
                <span className="money-value tabular-nums text-[#F5F5F7]">
                  {formatINR(safeToSpend.remainingBudget)}
                </span>{' '}
                − Upcoming Bills &amp; EMIs{' '}
                <span className="money-value tabular-nums text-[#F5F5F7]">
                  {formatINR(safeToSpend.upcomingUnpaid)}
                </span>
                ) ÷ <span className="tabular-nums text-[#F5F5F7]">{safeToSpend.daysLeft}</span> days left in month
              </p>
            </div>
            <div className="flex items-center gap-3 text-left sm:text-right">
              <AnimatedProgressRing
                percent={
                  safeToSpend.monthlyBudget > 0
                    ? Math.max(0, Math.min(100, Math.round((safeToSpend.remainingBudget / safeToSpend.monthlyBudget) * 100)))
                    : 0
                }
                label={`${safeToSpend.daysLeft}d`}
                sublabel="left"
                color={safeToSpend.status === 'over' ? 'var(--fg)' : '#7C5CE0'}
                size={60}
                strokeWidth={5}
              />
              <div>
                <p className="text-2xl font-bold text-[var(--fg)]">
                  <AnimatedINRCounter value={safeToSpend.dailyLimit} suffix=" / day" />
                </p>
                <p className="text-[10px] text-[var(--fg-muted)]">
                  Budget basis:{' '}
                  <span className="money-value tabular-nums">{formatINR(safeToSpend.monthlyBudget)}</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bento-card curb-card-interactive p-4">
          <div className="flex items-center justify-between text-[#9A9AA6] text-[11px]">
            <span>Monthly Salary</span>
            <ShieldCheck className="h-3.5 w-3.5 text-[#5EE3A1]" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#5EE3A1]">
            <AnimatedINRCounter value={monthSalary} />
          </p>
        </div>

        <div className="bento-card curb-card-interactive p-4">
          <div className="flex items-center justify-between text-[#9A9AA6] text-[11px]">
            <span>{filterActive ? 'Filtered Spend' : 'MTD Spend'}</span>
            <QrCode className="h-3.5 w-3.5 text-[#F7D469]" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#F7D469]">
            <AnimatedINRCounter value={displayedSpend} />
          </p>
        </div>

        <div className="bento-card curb-card-interactive p-4">
          <div className="flex items-center justify-between text-[#9A9AA6] text-[11px]">
            <span>Net Savings</span>
            <DeviceLockShield3D className="h-5 w-5 shrink-0" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#F5F5F7]">
            <AnimatedINRCounter value={displayedSavings} />
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('reminders')}
          className="bento-card curb-card-interactive p-4 text-left"
        >
          <div className="flex items-center justify-between text-[#9A9AA6] text-[11px]">
            <span>Upcoming (7d)</span>
            <CalendarClock className="h-3.5 w-3.5 text-[#63C5F2]" />
          </div>
          <p className="mt-2 text-lg sm:text-xl font-bold text-[#63C5F2]">
            <AnimatedINRCounter value={upcomingDues7d} />
          </p>
        </button>

        <button
          type="button"
          onClick={onNavigatePendingLoans}
          className={`bento-card curb-card-interactive p-4 text-left ${
            overdueCount > 0 ? 'border-[#FB7185]/45 bg-[#FB7185]/[0.06]' : ''
          }`}
        >
          <div className="flex items-center justify-between text-[#9A9AA6] text-[11px]">
            <span>{overdueCount > 0 ? `Overdue (${overdueCount})` : 'Overdue (0)'}</span>
            <AlertTriangle
              className={`h-3.5 w-3.5 ${
                overdueCount > 0 ? 'text-[#FB7185] curb-shake-once' : 'text-[#5EE3A1]'
              }`}
            />
          </div>
          <p className={`mt-2 text-lg sm:text-xl font-bold ${overdueCount > 0 ? 'text-[#FB7185]' : 'text-[#5EE3A1]'}`}>
            <AnimatedINRCounter value={overdueAmount} />
          </p>
        </button>
      </div>

      {/* Main Row: Dual-Line Chart + Spending Calendar + Payment Modes */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <section className="bento-card p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">Salary vs. Cumulative Spend</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                {getMonthLabel(selectedMonth)} pacing guardrail
              </p>
            </div>
            <div className="flex items-center gap-0.5 rounded-full border border-[#24242C] bg-[#050507] p-1">
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    timeframe === tf.id ? 'bg-white text-[#09090B] font-semibold' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'var(--fg-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: 'var(--fg-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: 'var(--fg)',
                  }}
                  formatter={(v: unknown) => formatINR(Number(v ?? 0))}
                />
                <Area
                  type="monotone"
                  dataKey="salary"
                  name="Salary Pace"
                  stroke="var(--fg)"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  fill="none"
                />
                <Area
                  type="monotone"
                  dataKey="spend"
                  name="Cumulative Spend"
                  stroke="#7C5CE0"
                  strokeWidth={2.25}
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bento-card p-5 sm:p-6 lg:col-span-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">Spending &amp; Due Calendar</h2>
              <span className="text-xs text-zinc-400">{getMonthLabel(selectedMonth)}</span>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1.5">
              {Array.from({ length: calendarMeta.offset }).map((_, i) => (
                <div key={`p-${i}`} className="h-8" />
              ))}
              {Array.from({ length: calendarMeta.count }).map((_, i) => {
                const day = i + 1;
                const ds = `${selectedMonth}-${String(day).padStart(2, '0')}`;
                const spend = calendarMeta.spendByDay.get(day) ?? 0;
                const isOverdue = calendarMeta.overdueDays.has(day);
                const isDue = calendarMeta.dueDays.has(day);
                const isSelected = selectedDate === ds;

                return (
                  <button
                    key={ds}
                    type="button"
                    onClick={() => setSelectedDate(isSelected ? null : ds)}
                    title={`${ds}${spend ? ` · Spend ${formatINR(spend)}` : ''}${isOverdue ? ' · Overdue due!' : isDue ? ' · Bill/EMI due' : ''}`}
                    className={`relative flex h-8 flex-col items-center justify-center rounded-[10px] text-xs font-medium tabular-nums transition ${
                      isSelected
                        ? 'bg-white text-[#09090B] font-bold ring-2 ring-[#C4A5F5]'
                        : isOverdue
                          ? 'bg-red-500/25 text-red-300 ring-1 ring-red-400/60'
                          : isDue
                            ? 'bg-[#F7D469]/20 text-[#F7D469] ring-1 ring-[#F7D469]/40'
                            : spend > 0
                              ? 'bg-[#C4A5F5]/25 text-white hover:bg-[#C4A5F5]/40'
                              : 'bg-[#1A1A20] text-zinc-400 hover:bg-[#24242b]'
                    }`}
                  >
                    {day}
                    {spend > 0 && !isSelected && (
                      <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#C4A5F5]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 text-[11px] text-zinc-400 border-t border-[#24242C] pt-3">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#C4A5F5]" />Expense</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#F7D469]" />Due Date</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-400" />Overdue</span>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="ml-auto text-[#C4A5F5] hover:underline font-medium"
              >
                Clear {formatShortDate(selectedDate)}
              </button>
            )}
          </div>
        </section>

        <section className="bento-card p-5 sm:p-6 lg:col-span-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Payment Modes</h2>
              <button
                type="button"
                onClick={onOpenQr}
                className="inline-flex items-center gap-1 rounded-full bg-[#C4A5F5]/15 px-2.5 py-1 text-[11px] font-semibold text-[#C4A5F5] hover:bg-[#C4A5F5]/25"
              >
                <Smartphone className="h-3 w-3" />
                Log QR
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {paymentBreakdown.map((item) => {
                const pct = mtdSpend > 0 ? Math.round((item.amount / mtdSpend) * 100) : 0;
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-zinc-300">{item.label}</span>
                      <span className="tabular-nums font-semibold text-white">{formatINR(item.amount)}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#24242b]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(item.amount > 0 ? 6 : 0, pct)}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-[#24242C] bg-[#18181c] p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-zinc-400">
                <CreditCard className="h-3.5 w-3.5 text-[#F7D469]" />
                Card Outstanding
              </span>
              <span className="tabular-nums font-bold text-[#F7D469]">
                {formatINR(totalCreditOutstanding)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Transactions + Category Mix + Accounts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <section className="bento-card p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {selectedDate ? `Activity · ${formatShortDate(selectedDate)}` : 'Recent Activity'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('expenses')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#C4A5F5] hover:underline"
            >
              View all <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 space-y-2 max-h-[240px] overflow-y-auto pr-1">
            {recentTxs.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">
                {selectedDate ? 'No entries logged on this date.' : 'No transactions yet.'}
              </p>
            ) : (
              recentTxs.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTx(tx)}
                  className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left transition hover:bg-[#1A1A20]"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-medium text-zinc-100">{tx.title}</p>
                    <p className="text-[11px] text-zinc-500">
                      {formatShortDate(tx.date)} · {tx.paymentMethod} · {tx.category}
                    </p>
                  </div>
                  <span
                    className={`tabular-nums shrink-0 text-sm font-semibold ${
                      tx.type === 'income' ? 'text-[#5EE3A1]' : 'text-white'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatINR(tx.amount)}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="bento-card p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Category Mix</h2>
            <span className="tabular-nums text-xs text-zinc-400">{formatINRCompact(mtdSpend)} total</span>
          </div>
          <div className="mt-4 space-y-3">
            {categoryBreakdown.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500">Log expenses to see categories.</p>
            ) : (
              categoryBreakdown.map((item) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-zinc-200">{item.category}</span>
                    <span className="tabular-nums text-zinc-400">
                      <strong className="text-white">{formatINR(item.amount)}</strong> ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#24242b]">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.max(4, item.pct)}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="bento-card p-5 sm:p-6 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Linked Accounts</h2>
            <button
              type="button"
              onClick={() => onNavigate('accounts')}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#24242C] text-zinc-300 hover:text-white"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {accountSummaries.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">No bank accounts added.</p>
            ) : (
              accountSummaries.map((acc) => {
                const share =
                  totalBankBalance > 0
                    ? Math.min(100, Math.max(8, (Math.max(0, acc.currentBalance) / totalBankBalance) * 100))
                    : 0;
                const fill =
                  acc.color === 'sky' ? '#63C5F2' : acc.color === 'mint' ? '#5EE3A1' : acc.color === 'yellow' ? '#F7D469' : '#C4A5F5';
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => onNavigate('accounts')}
                    className="w-full rounded-2xl border border-[#24242C] bg-[#18181c] p-3 text-left transition hover:border-zinc-500"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-200 truncate">{acc.name}</span>
                      <span className="tabular-nums font-semibold text-white">{formatINR(acc.currentBalance)}</span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#24242b]">
                      <div className="h-full rounded-full" style={{ width: `${share}%`, backgroundColor: fill }} />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      <CurbWealthTools />
    </div>
  );
};

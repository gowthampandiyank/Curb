import React, { useMemo, useState } from 'react';
import { CreditCard, Zap } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { formatINR, getDaysInMonth } from '../../lib/format';
import type { Timeframe } from '../../types';

const TIMEFRAMES: { id: Timeframe; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'range', label: 'Range' },
];

interface DayBar {
  key: string;
  label: string;
  upi: number;
  card: number;
  total: number;
}

export const DailyExpensesCard: React.FC = () => {
  const { selectedMonth, transactions } = useFinance();
  const [timeframe, setTimeframe] = useState<Timeframe>('week');
  const [activeKey, setActiveKey] = useState<string>('Fri');

  const { bars, totalSpend, upiTotal, cardTotal } = useMemo(() => {
    const monthTxs = transactions.filter(
      (t) => t.monthKey === selectedMonth && t.type === 'expense',
    );

    const buildBars = (): DayBar[] => {
      if (timeframe === 'month' || timeframe === 'range') {
        const daysInMonth = getDaysInMonth(selectedMonth);
        const buckets: DayBar[] = [1, 2, 3, 4].map((w) => ({
          key: `W${w}`,
          label: `W${w}`,
          upi: 0,
          card: 0,
          total: 0,
        }));
        for (const tx of monthTxs) {
          const day = Number(tx.date.slice(8, 10));
          const bIdx = Math.min(3, Math.floor((day - 1) / Math.ceil(daysInMonth / 4)));
          if (tx.paymentMode === 'Card') buckets[bIdx].card += tx.amount;
          else buckets[bIdx].upi += tx.amount;
          buckets[bIdx].total += tx.amount;
        }
        return buckets;
      }

      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const map = new Map<string, DayBar>();
      for (const name of dayNames) {
        map.set(name, { key: name, label: name, upi: 0, card: 0, total: 0 });
      }
      for (const tx of monthTxs) {
        const [y, m, d] = tx.date.split('-').map(Number);
        const jsDay = new Date(y, m - 1, d).getDay();
        const name = dayNames[(jsDay + 6) % 7];
        const entry = map.get(name)!;
        if (tx.paymentMode === 'Card') entry.card += tx.amount;
        else entry.upi += tx.amount;
        entry.total += tx.amount;
      }
      return dayNames.map((n) => map.get(n)!);
    };

    const computedBars = buildBars();
    const filteredBars =
      timeframe === 'today' ? computedBars.filter((b) => b.key === 'Fri') : computedBars;

    const u = filteredBars.reduce((s, b) => s + b.upi, 0);
    const c = filteredBars.reduce((s, b) => s + b.card, 0);

    return {
      bars: computedBars,
      totalSpend: u + c,
      upiTotal: u,
      cardTotal: c,
    };
  }, [selectedMonth, transactions, timeframe]);

  const maxBar = useMemo(() => Math.max(...bars.map((b) => b.total), 100), [bars]);

  const resolvedActiveKey = useMemo(() => {
    if (bars.some((b) => b.key === activeKey && b.total > 0)) return activeKey;
    const richest = [...bars].sort((a, b) => b.total - a.total)[0];
    return richest?.key ?? bars[0]?.key ?? '';
  }, [bars, activeKey]);

  return (
    <section className="bento-card flex flex-col justify-between p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-[17px] font-semibold text-white leading-tight">
          Daily
          <br className="hidden sm:inline" /> Expenses
        </h2>
        <div className="flex items-center gap-0.5 rounded-full border border-[#232329] bg-[#0e0e11] p-1">
          {TIMEFRAMES.map((tf) => {
            const active = timeframe === tf.id;
            return (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-white text-[#09090B] font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="tabular-nums text-[28px] font-bold tracking-tight text-white leading-none">
            {formatINR(totalSpend)}
          </p>
          <p className="mt-1.5 text-xs text-zinc-400">
            {timeframe === 'today'
              ? 'Today'
              : timeframe === 'week'
                ? 'This week'
                : 'This period'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-2xl border border-[#26262e] bg-[#1a1a20] px-3 py-2 min-w-[84px]">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <Zap className="h-3 w-3 text-[#C4B5FD]" />
              <span>UPI</span>
            </div>
            <p className="mt-1 tabular-nums text-xs font-bold text-white">
              {formatINR(upiTotal)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#26262e] bg-[#1a1a20] px-3 py-2 min-w-[84px]">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
              <CreditCard className="h-3 w-3 text-[#FDE047]" />
              <span>Card</span>
            </div>
            <p className="mt-1 tabular-nums text-xs font-bold text-white">
              {formatINR(cardTotal)}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-end justify-between gap-2 h-[176px] pt-4">
        {bars.map((bar) => {
          const isActive = bar.key === resolvedActiveKey;
          const upiPct = Math.max(bar.upi > 0 ? 18 : 6, (bar.upi / maxBar) * 66);
          const cardPct = Math.max(bar.card > 0 ? 14 : 6, (bar.card / maxBar) * 48);

          return (
            <button
              key={bar.key}
              type="button"
              onClick={() => setActiveKey(bar.key)}
              className="group flex flex-1 flex-col items-center justify-end gap-2 h-full focus-visible:outline-none"
              title={`${bar.label}: UPI ${formatINR(bar.upi)} · Card ${formatINR(bar.card)}`}
            >
              <div className="flex w-full max-w-[44px] flex-1 flex-col items-center justify-end gap-1.5">
                <div
                  className={`relative flex w-full items-start justify-center rounded-[12px] transition-all duration-200 ${
                    isActive
                      ? 'bg-[#C4B5FD] shadow-sm shadow-[#C4B5FD]/25'
                      : 'bg-[#2a2a31] group-hover:bg-[#34343e]'
                  }`}
                  style={{ height: `${Math.min(62, Math.max(16, upiPct))}%` }}
                >
                  {isActive && bar.upi > 0 && (
                    <span className="mt-1.5 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#09090B] leading-none">
                      {bar.upi >= 1000 ? `${(bar.upi / 1000).toFixed(1)}k` : Math.round(bar.upi)}
                    </span>
                  )}
                </div>
                <div
                  className={`relative flex w-full items-start justify-center rounded-[12px] transition-all duration-200 ${
                    isActive
                      ? 'bg-[#FDE047] shadow-sm shadow-[#FDE047]/20'
                      : 'striped-bar border border-[#24242b] group-hover:border-zinc-600'
                  }`}
                  style={{ height: `${Math.min(44, Math.max(14, cardPct))}%` }}
                >
                  {isActive && bar.card > 0 && (
                    <span className="mt-1.5 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#09090B] leading-none">
                      {bar.card >= 1000 ? `${(bar.card / 1000).toFixed(1)}k` : Math.round(bar.card)}
                    </span>
                  )}
                </div>
              </div>
              <span
                className={`text-[11px] font-medium ${
                  isActive ? 'text-white font-semibold' : 'text-zinc-500'
                }`}
              >
                {bar.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

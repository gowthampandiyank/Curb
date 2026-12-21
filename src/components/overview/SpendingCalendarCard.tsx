import React, { useMemo } from 'react';
import { ArrowUpRight, ChevronDown, TrendingUp } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AVAILABLE_MONTHS } from '../../data/sampleData';
import {
  formatINR,
  getDaysInMonth,
  getMonthLabel,
  getMonthStartWeekday,
} from '../../lib/format';

interface SpendingCalendarCardProps {
  onExpandExpenses: () => void;
}

export const SpendingCalendarCard: React.FC<SpendingCalendarCardProps> = ({
  onExpandExpenses,
}) => {
  const {
    selectedMonth,
    setSelectedMonth,
    selectedDate,
    setSelectedDate,
    transactions,
    monthExpense,
  } = useFinance();

  const { dayCount, startOffset, spendByDay, streakDays } = useMemo(() => {
    const count = getDaysInMonth(selectedMonth);
    const offset = getMonthStartWeekday(selectedMonth);
    const totals = new Map<number, number>();

    for (const tx of transactions) {
      if (tx.monthKey !== selectedMonth || tx.type !== 'expense') continue;
      const day = Number(tx.date.slice(8, 10));
      totals.set(day, (totals.get(day) ?? 0) + tx.amount);
    }

    const activeDays = [...totals.keys()].sort((a, b) => a - b);
    let bestRun: number[] = [];
    let currentRun: number[] = [];
    for (const d of activeDays) {
      if (currentRun.length === 0 || d === currentRun[currentRun.length - 1] + 1) {
        currentRun.push(d);
      } else {
        if (currentRun.length > bestRun.length) bestRun = currentRun;
        currentRun = [d];
      }
    }
    if (currentRun.length > bestRun.length) bestRun = currentRun;

    return {
      dayCount: count,
      startOffset: offset,
      spendByDay: totals,
      streakDays: new Set(bestRun.length >= 2 ? bestRun : activeDays.slice(-4)),
    };
  }, [selectedMonth, transactions]);

  const monthOptions = useMemo(() => {
    const set = new Set([selectedMonth, ...AVAILABLE_MONTHS]);
    for (const tx of transactions) {
      if (tx.monthKey) set.add(tx.monthKey);
    }
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [selectedMonth, transactions]);

  return (
    <section className="bento-card flex flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="relative">
            <select
              aria-label="Select month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="appearance-none rounded-full border border-[#2a2a32] bg-[#1a1a1f] py-1.5 pl-4 pr-9 text-xs font-medium text-white outline-none transition hover:border-zinc-500 focus-visible:ring-2 focus-visible:ring-[#C4B5FD] cursor-pointer"
            >
              {monthOptions.map((mk) => (
                <option key={mk} value={mk} className="bg-[#141416] text-white">
                  {getMonthLabel(mk)}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          </div>

          <button
            type="button"
            onClick={onExpandExpenses}
            aria-label="Open expenses ledger"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2a2a32] bg-[#1a1a1f] text-zinc-300 transition hover:border-zinc-500 hover:text-white"
          >
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-1.5">
          {Array.from({ length: startOffset }).map((_, idx) => (
            <div key={`pad-${idx}`} className="h-8" />
          ))}
          {Array.from({ length: dayCount }).map((_, idx) => {
            const day = idx + 1;
            const dateStr = `${selectedMonth}-${String(day).padStart(2, '0')}`;
            const spend = spendByDay.get(day) ?? 0;
            const isStreak = streakDays.has(day) && spend > 0;
            const isSelected = selectedDate === dateStr;

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                title={spend > 0 ? `${dateStr}: ${formatINR(spend)}` : dateStr}
                className={`relative flex h-8 flex-col items-center justify-center rounded-[11px] text-xs font-medium tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD] ${
                  isSelected
                    ? 'bg-white text-[#09090B] font-bold ring-2 ring-[#C4B5FD]'
                    : isStreak
                      ? 'bg-[#C4B5FD] text-[#09090B] font-semibold hover:bg-[#d5c9fe]'
                      : spend > 0
                        ? 'bg-[#25252d] text-zinc-100 hover:bg-[#31313c]'
                        : 'bg-[#1a1a1f] text-zinc-400 hover:bg-[#23232a] hover:text-zinc-200'
                }`}
              >
                <span>{day}</span>
                {spend > 0 && !isSelected && (
                  <span
                    className={`absolute bottom-1 h-1 w-1 rounded-full ${
                      isStreak ? 'bg-[#09090B]/70' : 'bg-[#FDE047]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {selectedDate && (
          <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-400">
            <span>Filtered to {selectedDate}</span>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="text-[#C4B5FD] hover:underline font-medium"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between rounded-[18px] border border-[#232329] bg-[#1a1a1f] px-4 py-3">
        <div>
          <p className="tabular-nums text-xl font-bold text-white leading-tight">
            {formatINR(monthExpense)}
          </p>
          <p className="text-[11px] text-zinc-400 mt-0.5">Total month&apos;s spend</p>
        </div>
        <button
          type="button"
          onClick={onExpandExpenses}
          aria-label="Inspect spending breakdown"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2a2a32] bg-[#141416] text-zinc-300 hover:text-white transition"
        >
          <TrendingUp className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
};

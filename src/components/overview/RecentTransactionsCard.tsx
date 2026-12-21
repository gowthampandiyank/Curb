import React, { useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AVAILABLE_MONTHS } from '../../data/sampleData';
import { formatINR, formatShortDate, getShortMonthLabel } from '../../lib/format';
import { CategoryIcon } from '../CategoryIcon';
import type { Transaction } from '../../types';

interface RecentTransactionsCardProps {
  onSelectTransaction: (tx: Transaction) => void;
  onViewAll: () => void;
}

export const RecentTransactionsCard: React.FC<RecentTransactionsCardProps> = ({
  onSelectTransaction,
  onViewAll,
}) => {
  const {
    selectedMonth,
    setSelectedMonth,
    selectedDate,
    setSelectedDate,
    transactions,
  } = useFinance();

  const filtered = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (selectedDate) return tx.date === selectedDate;
        return tx.monthKey === selectedMonth && tx.type === 'expense';
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount)
      .slice(0, 6);
  }, [transactions, selectedMonth, selectedDate]);

  const monthOptions = useMemo(() => {
    const set = new Set([selectedMonth, ...AVAILABLE_MONTHS]);
    for (const tx of transactions) {
      if (tx.monthKey) set.add(tx.monthKey);
    }
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [selectedMonth, transactions]);

  return (
    <section className="bento-card flex flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="text-[17px] font-semibold text-white truncate">
            Recent Transactions
          </h2>
        </div>

        <div className="relative shrink-0">
          <select
            aria-label="Filter recent transactions by month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="appearance-none rounded-full border border-[#2a2a32] bg-[#1a1a1f] py-1.5 pl-3.5 pr-8 text-xs font-medium text-zinc-200 outline-none hover:border-zinc-500 cursor-pointer"
          >
            {monthOptions.map((mk) => (
              <option key={mk} value={mk} className="bg-[#141416] text-white">
                {getShortMonthLabel(mk)}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
        </div>
      </div>

      {selectedDate && (
        <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-400">
          <span>Showing {formatShortDate(selectedDate)}</span>
          <button
            type="button"
            onClick={() => setSelectedDate(null)}
            className="text-[#C4B5FD] hover:underline"
          >
            Show month
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-1 flex-col gap-2 overflow-y-auto max-h-[250px] pr-1">
        {filtered.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#2a2a32] py-8 text-center">
            <p className="text-sm text-zinc-400">
              {selectedDate ? 'No entries on this day' : 'No expenses logged yet'}
            </p>
            <button
              type="button"
              onClick={onViewAll}
              className="mt-2 text-xs font-semibold text-[#C4B5FD] hover:underline"
            >
              Open ledger
            </button>
          </div>
        ) : (
          filtered.map((tx) => (
            <button
              key={tx.id}
              type="button"
              onClick={() => onSelectTransaction(tx)}
              className="flex items-center justify-between gap-3 rounded-2xl px-2.5 py-2.5 text-left transition hover:bg-[#1c1c21]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <CategoryIcon category={tx.category} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-100">{tx.title}</p>
                  <p className="text-[11px] text-zinc-500">
                    {formatShortDate(tx.date)} · {tx.paymentMode}
                  </p>
                </div>
              </div>
              <span
                className={`tabular-nums shrink-0 text-sm font-semibold ${
                  tx.type === 'income' ? 'text-[#6EE7B7]' : 'text-white'
                }`}
              >
                {tx.type === 'income' ? '+' : ''}
                {formatINR(tx.amount)}
              </span>
            </button>
          ))
        )}
      </div>
    </section>
  );
};

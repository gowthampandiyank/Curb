import React, { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { formatINRCompact } from '../../lib/format';
import type { CategoryName } from '../../types';

interface ExpenseCategoriesCardProps {
  onSelectCategory: (category: CategoryName) => void;
}

interface BubbleDatum {
  category: CategoryName;
  label: string;
  amount: number;
  pct: number;
  fill: string;
  cx: number;
  cy: number;
  r: number;
}

export const ExpenseCategoriesCard: React.FC<ExpenseCategoriesCardProps> = ({
  onSelectCategory,
}) => {
  const { selectedMonth, transactions } = useFinance();
  const [showAmounts, setShowAmounts] = useState(false);

  const bubbles = useMemo<BubbleDatum[]>(() => {
    const totals: Record<'Rent' | 'Food' | 'Bills' | 'Misc', number> = {
      Rent: 0,
      Food: 0,
      Bills: 0,
      Misc: 0,
    };

    for (const tx of transactions) {
      if (tx.monthKey !== selectedMonth || tx.type !== 'expense') continue;
      if (tx.category === 'Rent') totals.Rent += tx.amount;
      else if (tx.category === 'Food') totals.Food += tx.amount;
      else if (tx.category === 'Bills') totals.Bills += tx.amount;
      else totals.Misc += tx.amount;
    }

    const total = totals.Rent + totals.Food + totals.Bills + totals.Misc;
    const raw: { key: 'Rent' | 'Food' | 'Bills' | 'Misc'; fill: string; amount: number }[] = [
      { key: 'Rent', fill: '#C4B5FD', amount: totals.Rent },
      { key: 'Food', fill: '#FDE047', amount: totals.Food },
      { key: 'Bills', fill: '#7DD3FC', amount: totals.Bills },
      { key: 'Misc', fill: '#6EE7B7', amount: totals.Misc },
    ];

    const fallback = [46, 32, 18, 4];
    const withPct = raw.map((item, idx) => ({
      ...item,
      pct: total > 0 ? Math.round((item.amount / total) * 100) : fallback[idx],
    }));

    const layout: { cx: number; cy: number; r: number }[] = [
      { cx: 122, cy: 118, r: 62 },
      { cx: 196, cy: 148, r: 48 },
      { cx: 158, cy: 56, r: 34 },
      { cx: 218, cy: 64, r: 19 },
    ];

    return withPct.map((item, idx) => ({
      category: item.key,
      label: item.key,
      amount: item.amount,
      pct: item.pct,
      fill: item.fill,
      ...layout[idx],
    }));
  }, [selectedMonth, transactions]);

  return (
    <section className="bento-card flex flex-col justify-between p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold text-white">Expense Categories</h2>
        <button
          type="button"
          onClick={() => setShowAmounts((s) => !s)}
          aria-label="Toggle percentage or rupee amounts"
          title={showAmounts ? 'Show percentages' : 'Show ₹ amounts'}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-[#2a2a32] bg-[#1a1a1f] text-zinc-400 transition hover:border-zinc-500 hover:text-white"
        >
          <Info className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2 flex flex-1 items-center justify-center">
        <svg
          viewBox="0 0 280 212"
          className="w-full max-w-[290px] h-auto select-none"
          role="img"
          aria-label="Expense category breakdown bubbles"
        >
          {bubbles.map((b) => (
            <g
              key={b.category}
              onClick={() => onSelectCategory(b.category)}
              className="cursor-pointer transition-transform duration-200 hover:opacity-95"
              style={{ transformOrigin: `${b.cx}px ${b.cy}px` }}
            >
              <circle
                cx={b.cx}
                cy={b.cy}
                r={b.r}
                fill={b.fill}
                className="transition-all duration-200"
              />
              <text
                x={b.cx}
                y={b.r < 28 ? b.cy + 4 : b.cy - 2}
                textAnchor="middle"
                fill="#09090B"
                fontSize={b.r >= 55 ? 24 : b.r >= 42 ? 19 : b.r >= 28 ? 15 : 10}
                fontWeight="700"
                className="tabular-nums"
              >
                {showAmounts ? formatINRCompact(b.amount) : `${b.pct}%`}
              </text>
              {b.r >= 28 && (
                <text
                  x={b.cx}
                  y={b.cy + (b.r >= 55 ? 18 : 14)}
                  textAnchor="middle"
                  fill="#09090B"
                  fillOpacity={0.78}
                  fontSize={b.r >= 55 ? 12 : 11}
                  fontWeight="600"
                >
                  {b.label}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
};

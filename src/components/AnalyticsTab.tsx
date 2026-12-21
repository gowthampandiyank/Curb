import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import {
  exportTransactionsToCsv,
  formatINR,
  getMonthLabel,
  getPrevMonthKey,
  getShortMonthLabel,
} from '../lib/format';
import { CATEGORY_META, type CategoryName, type PaymentMode } from '../types';

const MODE_COLORS: Record<PaymentMode, string> = {
  UPI: '#C4B5FD',
  Card: '#FDE047',
  Bank: '#7DD3FC',
  Cash: '#6EE7B7',
};

export const AnalyticsTab: React.FC = () => {
  const { transactions, accounts, selectedMonth, monthSalary, monthExpense } = useFinance();

  const accountNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of accounts) map[a.id] = a.name;
    return map;
  }, [accounts]);

  const momData = useMemo(() => {
    const keys: string[] = [];
    for (let i = 5; i >= 0; i--) {
      keys.push(getPrevMonthKey(selectedMonth, i));
    }
    return keys.map((mk) => {
      const txs = transactions.filter((t) => t.monthKey === mk);
      const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      return {
        month: getShortMonthLabel(mk),
        income,
        expense,
        savings: Math.max(0, income - expense),
      };
    });
  }, [transactions, selectedMonth]);

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<CategoryName, number>();
    for (const tx of transactions) {
      if (tx.monthKey !== selectedMonth || tx.type !== 'expense') continue;
      totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount);
    }
    return [...totals.entries()]
      .map(([category, amount]) => ({
        category,
        amount,
        pct: monthExpense > 0 ? Math.round((amount / monthExpense) * 100) : 0,
        color: CATEGORY_META[category]?.hex || '#C4B5FD',
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, selectedMonth, monthExpense]);

  const modeBreakdown = useMemo(() => {
    const map: Record<PaymentMode, number> = { UPI: 0, Card: 0, Bank: 0, Cash: 0 };
    for (const tx of transactions) {
      if (tx.monthKey !== selectedMonth || tx.type !== 'expense') continue;
      map[tx.paymentMode] = (map[tx.paymentMode] ?? 0) + tx.amount;
    }
    return (Object.entries(map) as [PaymentMode, number][])
      .filter(([, v]) => v > 0)
      .map(([name, value]) => ({ name, value, color: MODE_COLORS[name] }));
  }, [transactions, selectedMonth]);

  const savingsRate =
    monthSalary > 0 ? Math.max(0, ((monthSalary - monthExpense) / monthSalary) * 100) : 0;

  const avgIncome =
    momData.length > 0
      ? momData.reduce((s, m) => s + m.income, 0) / Math.max(1, momData.filter((m) => m.income > 0).length)
      : 0;
  const avgSpend =
    momData.length > 0
      ? momData.reduce((s, m) => s + m.expense, 0) / Math.max(1, momData.filter((m) => m.expense > 0).length)
      : 0;

  const handleExport = () => {
    exportTransactionsToCsv(transactions, accountNameMap, `finflow-${selectedMonth}.csv`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Analytics &amp; Insights</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Trends centered on {getMonthLabel(selectedMonth)}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={transactions.length === 0}
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#09090B] transition hover:bg-zinc-200 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bento-card p-5">
          <p className="text-xs text-zinc-400">Savings Rate</p>
          <p className="mt-1.5 tabular-nums text-3xl font-bold text-[#6EE7B7]">
            {savingsRate.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-zinc-500">Of monthly salary</p>
        </div>
        <div className="bento-card p-5">
          <p className="text-xs text-zinc-400">Avg Monthly Income</p>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-white">
            {formatINR(avgIncome)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Across active months</p>
        </div>
        <div className="bento-card p-5">
          <p className="text-xs text-zinc-400">Avg Monthly Spend</p>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-[#FDE047]">
            {formatINR(avgSpend)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Across active months</p>
        </div>
        <div className="bento-card p-5">
          <p className="text-xs text-zinc-400">Top Category</p>
          <p className="mt-1.5 text-2xl font-bold text-[#C4B5FD]">
            {categoryBreakdown[0]?.category || '—'}
          </p>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums">
            {categoryBreakdown[0] ? formatINR(categoryBreakdown[0].amount) : 'No expenses yet'}
          </p>
        </div>
      </div>

      <section className="bento-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-white">Month-over-Month Comparison</h2>
          <div className="flex items-center gap-4 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#C4B5FD]" />
              Income
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FDE047]" />
              Expenses
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#6EE7B7]" />
              Savings
            </span>
          </div>
        </div>

        <div className="mt-5 h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={momData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#202026" strokeDasharray="3 4" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#a1a1aa', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#71717a', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
              />
              <Tooltip
                cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                contentStyle={{
                  backgroundColor: '#18181d',
                  border: '1px solid #2c2c35',
                  borderRadius: '14px',
                  color: '#fff',
                  fontSize: '12px',
                }}
                formatter={(val: unknown) => formatINR(Number(val ?? 0))}
              />
              <Bar dataKey="income" name="Income" fill="#C4B5FD" radius={[8, 8, 4, 4]} />
              <Bar dataKey="expense" name="Expenses" fill="#FDE047" radius={[8, 8, 4, 4]} />
              <Bar dataKey="savings" name="Savings" fill="#6EE7B7" radius={[8, 8, 4, 4]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="bento-card p-6 lg:col-span-7">
          <h2 className="text-lg font-semibold text-white">Category Breakdown</h2>
          <div className="mt-4 space-y-3.5">
            {categoryBreakdown.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-400">
                No expenses recorded for {getMonthLabel(selectedMonth)}.
              </p>
            ) : (
              categoryBreakdown.map((item) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-medium text-zinc-200">{item.category}</span>
                    <span className="tabular-nums text-zinc-300">
                      <strong className="text-white">{formatINR(item.amount)}</strong>{' '}
                      <span className="text-xs text-zinc-500">({item.pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#24242b]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="bento-card p-6 lg:col-span-5">
          <h2 className="text-lg font-semibold text-white">Payment Mode Split</h2>
          {modeBreakdown.length === 0 ? (
            <p className="py-16 text-center text-sm text-zinc-400">No expense data yet.</p>
          ) : (
            <>
              <div className="mt-2 h-[180px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={modeBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {modeBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#18181d',
                        border: '1px solid #2c2c35',
                        borderRadius: '14px',
                        color: '#fff',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown) => formatINR(Number(val ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {modeBreakdown.map((m) => (
                  <div
                    key={m.name}
                    className="flex items-center justify-between rounded-xl border border-[#232329] bg-[#18181c] px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 text-zinc-300">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: m.color }}
                      />
                      {m.name}
                    </span>
                    <span className="tabular-nums font-semibold text-white">
                      {formatINR(m.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

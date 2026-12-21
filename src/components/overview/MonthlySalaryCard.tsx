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
import { TrendingUp } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { formatINR, getDaysInMonth, getShortMonthLabel } from '../../lib/format';
import type { Timeframe } from '../../types';

const TIMEFRAMES: { id: Timeframe; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'range', label: 'Range' },
];

interface ChartPoint {
  label: string;
  incomeCurve: number;
  expenseCurve: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: { value?: number; dataKey?: string }[];
  label?: string;
}

const DarkChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  const inc = payload.find((p) => p.dataKey === 'incomeCurve')?.value ?? 0;
  const exp = payload.find((p) => p.dataKey === 'expenseCurve')?.value ?? 0;

  return (
    <div className="flex flex-col gap-1.5 rounded-2xl border border-[#2c2c35] bg-[#18181d]/95 px-3 py-2 shadow-xl backdrop-blur">
      <span className="text-[11px] font-medium text-zinc-400">Day {label}</span>
      <div className="flex items-center gap-3 tabular-nums text-xs">
        <span className="flex items-center gap-1.5 text-zinc-100 font-semibold">
          <span className="h-2 w-2 rounded-full bg-[#C4B5FD]" />
          {formatINR(inc)}
        </span>
        <span className="flex items-center gap-1.5 text-zinc-100 font-semibold">
          <span className="h-2 w-2 rounded-full bg-[#FDE047]" />
          {formatINR(exp)}
        </span>
      </div>
    </div>
  );
};

export const MonthlySalaryCard: React.FC = () => {
  const {
    selectedMonth,
    transactions,
    monthSalary,
    netSavings,
    salaryGrowthPct,
  } = useFinance();
  const [timeframe, setTimeframe] = useState<Timeframe>('month');

  const chartData = useMemo<ChartPoint[]>(() => {
    const daysInMonth = getDaysInMonth(selectedMonth);
    const monthTxs = transactions.filter((t) => t.monthKey === selectedMonth);

    const dailyExpense = new Array(daysInMonth + 1).fill(0) as number[];
    const dailyIncome = new Array(daysInMonth + 1).fill(0) as number[];

    for (const tx of monthTxs) {
      const day = Number(tx.date.slice(8, 10));
      if (day >= 1 && day <= daysInMonth) {
        if (tx.type === 'expense') dailyExpense[day] += tx.amount;
        else dailyIncome[day] += tx.amount;
      }
    }

    if (timeframe === 'today') {
      const targetDay = 20;
      const slots = ['6a', '9a', '12p', '3p', '6p', '9p', '11p'];
      const daySpend = dailyExpense[Math.min(targetDay, daysInMonth)] || 830;
      const hourlyBase = monthSalary / 30;
      return slots.map((label, idx) => ({
        label,
        incomeCurve: Math.round(hourlyBase * (0.4 + idx * 0.1)),
        expenseCurve: Math.round(daySpend * ((idx + 1) / slots.length)),
      }));
    }

    if (timeframe === 'week') {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      let cumExp = 0;
      return days.map((label, idx) => {
        const dayIdx = Math.min(daysInMonth, 14 + idx);
        cumExp += dailyExpense[dayIdx] || 0;
        return {
          label,
          incomeCurve: Math.round((monthSalary / 4) * ((idx + 1) / 7)),
          expenseCurve: Math.round(cumExp),
        };
      });
    }

    if (timeframe === 'range') {
      const monthKeys: string[] = [];
      const [y, m] = selectedMonth.split('-').map(Number);
      for (let i = 5; i >= 0; i--) {
        const d = new Date(y, m - 1 - i, 1);
        monthKeys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
      }
      return monthKeys.map((mk) => {
        const txs = transactions.filter((t) => t.monthKey === mk);
        const inc = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
        const exp = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
        return {
          label: getShortMonthLabel(mk),
          incomeCurve: Math.round(inc || monthSalary * 0.92),
          expenseCurve: Math.round(exp),
        };
      });
    }

    const points: ChartPoint[] = [];
    let cumExp = 0;
    const pacePerDay = monthSalary / daysInMonth;
    for (let day = 1; day <= daysInMonth; day++) {
      cumExp += dailyExpense[day] || 0;
      if (day === 1 || day % 3 === 0 || day === 20 || day === daysInMonth) {
        points.push({
          label: String(day),
          incomeCurve: Math.round(pacePerDay * day + (dailyIncome[day] > 0 && day > 1 ? dailyIncome[day] * 0.15 : 0)),
          expenseCurve: Math.round(cumExp),
        });
      }
    }
    return points;
  }, [selectedMonth, transactions, monthSalary, timeframe]);

  const growthPositive = salaryGrowthPct >= 0;

  return (
    <section className="bento-card flex flex-col justify-between p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold text-white">Monthly Salary &amp; Balance</h2>
        <div className="flex items-center gap-0.5 rounded-full border border-[#232329] bg-[#0e0e11] p-1">
          {TIMEFRAMES.map((tf) => {
            const active = timeframe === tf.id;
            return (
              <button
                key={tf.id}
                type="button"
                onClick={() => setTimeframe(tf.id)}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition ${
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

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="tabular-nums text-[30px] sm:text-[34px] font-bold tracking-tight text-white leading-none">
              {formatINR(monthSalary)}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                growthPositive
                  ? 'bg-[#6EE7B7] text-[#052e16]'
                  : 'bg-[#FDE047] text-[#422006]'
              }`}
            >
              <TrendingUp className="h-3 w-3" />
              {growthPositive ? '+' : ''}
              {salaryGrowthPct.toFixed(1)}%
            </span>
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">This month salary</p>
        </div>

        <div>
          <span className="tabular-nums text-[30px] sm:text-[34px] font-bold tracking-tight text-white leading-none">
            {formatINR(netSavings)}
          </span>
          <p className="mt-1.5 text-xs text-zinc-400">Savings this month</p>
        </div>
      </div>

      <div className="mt-5 h-[196px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C4B5FD" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#C4B5FD" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FDE047" stopOpacity={0.16} />
                <stop offset="100%" stopColor="#FDE047" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#202026" strokeDasharray="3 4" vertical={false} />
            <XAxis
              dataKey="label"
              stroke="#52525b"
              tick={{ fill: '#71717a', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              stroke="#52525b"
              tick={{ fill: '#71717a', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
            />
            <Tooltip
              content={<DarkChartTooltip />}
              cursor={{ stroke: '#52525b', strokeDasharray: '4 4', strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="incomeCurve"
              stroke="#C4B5FD"
              strokeWidth={2.5}
              fill="url(#incomeGrad)"
              activeDot={{ r: 5, fill: '#C4B5FD', stroke: '#141416', strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="expenseCurve"
              stroke="#FDE047"
              strokeWidth={2.2}
              fill="url(#expenseGrad)"
              activeDot={{ r: 5, fill: '#FDE047', stroke: '#141416', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

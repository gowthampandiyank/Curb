import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  HelpCircle,
  Keyboard,
  Lock,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { formatINR } from '../../lib/format';
import type { CurbTabId } from '../../types/curb';
import { AnimatedProgressRing, CurbEmptyState } from './CurbMotionPrimitives';
import { CurbWealthTools } from './CurbWealthTools';
import { RiskBadge } from './RiskBadge';

/**
 * Analysis View: Month-by-month spend & income comparison,
 * SIP/FD/Gold Wealth Tracker, Subscription Radar & Month-End Close.
 */
export const CurbAnalysisTab: React.FC = () => {
  const { state, selectedMonth, mtdSpend, monthSalary } = useCurb();

  const categoryRows = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of state.transactions) {
      if (tx.monthKey !== selectedMonth || tx.type !== 'expense' || tx.category === 'Card Bill') {
        continue;
      }
      totals.set(tx.category, (totals.get(tx.category) ?? 0) + tx.amount);
    }
    return Array.from(totals.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [state.transactions, selectedMonth]);

  const monthSeries = useMemo(() => {
    const keys = Array.from(new Set(state.transactions.map((t) => t.monthKey))).sort();
    const list = keys.length > 0 ? keys : [selectedMonth];
    return list.slice(-6).map((mk) => {
      const income = state.transactions
        .filter((t) => t.monthKey === mk && t.type === 'income')
        .reduce((s, t) => s + t.amount, 0);
      const spend = state.transactions
        .filter((t) => t.monthKey === mk && t.type === 'expense' && t.category !== 'Card Bill')
        .reduce((s, t) => s + t.amount, 0);
      return {
        month: mk.slice(5),
        income: income || monthSalary,
        spend,
      };
    });
  }, [state.transactions, selectedMonth, monthSalary]);

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 gap-6 md:grid-cols-8 min-[1200px]:grid-cols-12">
        <div className="bento-card p-5 md:col-span-5 min-[1200px]:col-span-8">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Income vs. Spend</h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Lavender = Spend · Ink/White = Income (₹ / en-IN)
              </p>
            </div>
            <span className="money-value tabular-nums text-sm font-semibold text-[var(--fg)]">
              {formatINR(mtdSpend)}
            </span>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="var(--fg-muted)" fontSize={12} tickLine={false} />
                <YAxis stroke="var(--fg-muted)" fontSize={12} tickLine={false} width={52} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderRadius: '6px',
                    color: 'var(--fg)',
                  }}
                />
                <Bar dataKey="income" name="Income" fill="var(--fg)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spend" name="Spend" fill="#7C5CE0" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bento-card p-5 md:col-span-3 min-[1200px]:col-span-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">Top Spend Categories</h2>
          <p className="text-xs text-[var(--fg-muted)] mb-4">Selected month breakdown</p>
          <div className="space-y-3">
            {categoryRows.slice(0, 6).map((row) => {
              const pct = mtdSpend > 0 ? Math.min(100, Math.round((row.amount / mtdSpend) * 100)) : 0;
              return (
                <div key={row.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--fg)]">{row.category}</span>
                    <span className="money-value tabular-nums text-[var(--fg-muted)]">
                      {formatINR(row.amount)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[var(--surface-subtle)] border border-[var(--border)]">
                    <div className="h-full bg-[#7C5CE0]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {categoryRows.length === 0 && (
              <p className="text-xs text-[var(--fg-muted)]">No expenses logged for this month yet.</p>
            )}
          </div>
        </div>
      </section>

      {/* Reuses existing SIP/FD/Gold tracker, Subscription Radar, Impulse Cool-Off & Month-End Close */}
      <CurbWealthTools />
    </div>
  );
};

/**
 * Goals View: Savings Goals, Emergency Fund, and upcoming obligation highlights.
 */
export const CurbGoalsTab: React.FC<{ onNavigate: (tab: CurbTabId) => void }> = ({ onNavigate }) => {
  const { state, reminders } = useCurb();
  const goals = state.savingsGoals || [];

  return (
    <div className="space-y-6">
      <section className="bento-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)] flex items-center gap-2">
              <Target className="h-4 w-4 text-[#7C5CE0]" strokeWidth={1.75} />
              Savings Goals &amp; Emergency Fund
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Track progress in Indian Rupees across your active targets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('analysis')}
            className="curb-btn-secondary text-xs"
          >
            Manage in Analysis
          </button>
        </div>

        {goals.length === 0 ? (
          <CurbEmptyState
            title="No savings goals yet"
            description="Add an emergency fund or target inside the wealth tools to start tracking."
            ctaLabel="Open Wealth Tools"
            onCta={() => onNavigate('analysis')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 min-[1200px]:grid-cols-3">
            {goals.map((g) => {
              const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
              return (
                <div
                  key={g.id}
                  className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-4"
                >
                  <AnimatedProgressRing
                    percent={pct}
                    label={`${pct}%`}
                    color={g.isEmergencyFund ? '#7C5CE0' : 'var(--fg)'}
                    size={72}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--fg)]">{g.name}</p>
                      {g.isEmergencyFund && (
                        <RiskBadge stage="opportunity" label="Core" compact />
                      )}
                    </div>
                    <p className="money-value tabular-nums text-xs font-semibold text-[var(--fg)]">
                      {formatINR(g.savedAmount)} / {formatINR(g.targetAmount)}
                    </p>
                    <p className="text-[11px] text-[var(--fg-muted)]">Target: {g.targetDate}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="bento-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-semibold text-[var(--fg)]">Upcoming Due Watchlist</h2>
          <button
            type="button"
            onClick={() => onNavigate('reminders')}
            className="curb-btn-ghost text-xs text-[#7C5CE0]"
          >
            View all notifications
          </button>
        </div>
        <div className="space-y-2.5">
          {reminders.slice(0, 5).map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-[var(--border)] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--fg)]">{r.title}</p>
                <p className="text-xs text-[var(--fg-muted)]">
                  {r.subtitle} · Due {r.dueDate}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="money-value tabular-nums text-sm font-semibold text-[var(--fg)]">
                  {formatINR(r.amount)}
                </span>
                <RiskBadge
                  stage={r.severity === 'overdue' ? 'high' : r.severity === 'soon' || r.severity === 'today' ? 'caution' : 'low'}
                  label={
                    r.severity === 'overdue'
                      ? 'Overdue'
                      : r.severity === 'soon' || r.severity === 'today'
                        ? 'Due soon'
                        : 'Upcoming'
                  }
                  compact
                />
              </div>
            </div>
          ))}
          {reminders.length === 0 && (
            <p className="text-xs text-[var(--fg-muted)]">No pending obligations right now.</p>
          )}
        </div>
      </section>
    </div>
  );
};

/**
 * Help View: Keyboard Shortcuts, Demo Disclaimer, Security Info & AI Notice.
 */
export const CurbHelpTab: React.FC<{ onNavigate: (tab: CurbTabId) => void }> = ({ onNavigate }) => {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-8 min-[1200px]:grid-cols-12">
      <section className="bento-card p-6 md:col-span-4 min-[1200px]:col-span-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Keyboard className="h-5 w-5 text-[#7C5CE0]" strokeWidth={1.75} />
          <h2 className="text-base font-semibold text-[var(--fg)]">Keyboard Shortcuts</h2>
        </div>
        <div className="space-y-2.5 text-sm">
          {[
            { key: 'Ctrl + K / ⌘K', desc: 'Open quick Command Palette search' },
            { key: 'Tab', desc: 'Navigate controls with 2px lavender focus outline' },
            { key: 'Esc', desc: 'Close active modal or sheet' },
          ].map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 rounded-[6px] border border-[var(--border)] px-3.5 py-3"
            >
              <span className="text-[var(--fg-muted)]">{item.desc}</span>
              <kbd className="shrink-0 rounded-[4px] border border-[var(--border-strong)] px-2 py-1 font-mono text-xs font-medium text-[var(--fg)]">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      <section className="bento-card p-6 md:col-span-4 min-[1200px]:col-span-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <HelpCircle className="h-5 w-5 text-[#7C5CE0]" strokeWidth={1.75} />
          <h2 className="text-base font-semibold text-[var(--fg)]">About This Demo &amp; Safety</h2>
        </div>
        <ul className="space-y-3 text-sm text-[var(--fg-muted)]">
          <li className="flex items-start gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#7C5CE0]" strokeWidth={1.75} />
            <span>Bank accounts and card digits are demo/CSV-imported and masked (XXXX1234). No raw CVVs or bank passwords are stored.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#7C5CE0]" strokeWidth={1.75} />
            <span>Sensitive local ledger state is encrypted in your browser with AES-GCM via Web Crypto.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#7C5CE0]" strokeWidth={1.75} />
            <span>AI Advisor calls run strictly on the server and require consent. Output is not financial advice.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#7C5CE0]" strokeWidth={1.75} />
            <span>Login security is currently paused while finishing the site — toggle it anytime in Settings when ready.</span>
          </li>
        </ul>
        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="curb-btn-primary text-xs"
          >
            Open Settings
          </button>
          <button
            type="button"
            onClick={() => onNavigate('advisor')}
            className="curb-btn-secondary text-xs"
          >
            Open AI Advisor
          </button>
        </div>
      </section>
    </div>
  );
};

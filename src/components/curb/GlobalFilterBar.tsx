import React from 'react';
import { Calendar, Clock, Filter, RotateCcw, Wallet } from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { hasActiveGlobalFilter } from '../../lib/curbExtras';
import type { DayFilter, TimeOfDay } from '../../types/curb';

const MONTHS = [
  { value: 'all', label: 'All Months' },
  { value: '01', label: 'Jan' },
  { value: '02', label: 'Feb' },
  { value: '03', label: 'Mar' },
  { value: '04', label: 'Apr' },
  { value: '05', label: 'May' },
  { value: '06', label: 'Jun' },
  { value: '07', label: 'Jul' },
  { value: '08', label: 'Aug' },
  { value: '09', label: 'Sep' },
  { value: '10', label: 'Oct' },
  { value: '11', label: 'Nov' },
  { value: '12', label: 'Dec' },
];

const YEARS = ['all', '2024', '2025', '2026'];
const DAYS: { value: DayFilter; label: string }[] = [
  { value: 'all', label: 'All Days' },
  { value: 'today', label: 'Today' },
  { value: 'Mon', label: 'Mon' },
  { value: 'Tue', label: 'Tue' },
  { value: 'Wed', label: 'Wed' },
  { value: 'Thu', label: 'Thu' },
  { value: 'Fri', label: 'Fri' },
  { value: 'Sat', label: 'Sat' },
  { value: 'Sun', label: 'Sun' },
];

export const GlobalFilterBar: React.FC = () => {
  const { state } = useCurb();
  const { filters, setFilters, clearFilters } = useCurbExtras();
  const active = hasActiveGlobalFilter(filters);

  return (
    <div className="border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 py-2.5 md:px-6">
        <span className="inline-flex items-center gap-1.5 pr-1 text-xs font-medium text-[var(--fg-muted)]">
          <Filter className="h-3.5 w-3.5 text-[#7C5CE0]" strokeWidth={1.75} />
          Filters
        </span>

        <label className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)]">
          <Calendar className="h-3.5 w-3.5 text-[var(--fg-muted)]" strokeWidth={1.75} />
          <input
            type="date"
            value={filters.specificDate}
            onChange={(e) => setFilters((f) => ({ ...f, specificDate: e.target.value }))}
            aria-label="Filter by specific date"
            className="bg-transparent text-xs text-[var(--fg)] outline-none"
          />
        </label>

        <label className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)]">
          <Clock className="h-3.5 w-3.5 text-[var(--fg-muted)]" strokeWidth={1.75} />
          <select
            value={filters.timeRange}
            onChange={(e) =>
              setFilters((f) => ({ ...f, timeRange: e.target.value as 'all' | TimeOfDay }))
            }
            aria-label="Filter by time range"
            className="bg-transparent text-xs text-[var(--fg)] outline-none"
          >
            <option value="all">All Times</option>
            <option value="morning">Morning</option>
            <option value="afternoon">Afternoon</option>
            <option value="evening">Evening</option>
            <option value="custom">Custom Time</option>
          </select>
        </label>

        {filters.timeRange === 'custom' && (
          <div className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)]">
            <input
              type="time"
              value={filters.customTimeStart}
              onChange={(e) => setFilters((f) => ({ ...f, customTimeStart: e.target.value }))}
              aria-label="Custom start time"
              className="bg-transparent text-xs text-[var(--fg)] outline-none"
            />
            <span className="text-[var(--fg-muted)]">–</span>
            <input
              type="time"
              value={filters.customTimeEnd}
              onChange={(e) => setFilters((f) => ({ ...f, customTimeEnd: e.target.value }))}
              aria-label="Custom end time"
              className="bg-transparent text-xs text-[var(--fg)] outline-none"
            />
          </div>
        )}

        <select
          value={filters.dayFilter}
          onChange={(e) => setFilters((f) => ({ ...f, dayFilter: e.target.value as DayFilter }))}
          aria-label="Filter by day"
          className="min-h-[44px] rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none"
        >
          {DAYS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>

        <select
          value={filters.monthFilter}
          onChange={(e) => setFilters((f) => ({ ...f, monthFilter: e.target.value }))}
          aria-label="Filter by month"
          className="min-h-[44px] rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none"
        >
          {MONTHS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>

        <select
          value={filters.yearFilter}
          onChange={(e) => setFilters((f) => ({ ...f, yearFilter: e.target.value }))}
          aria-label="Filter by year"
          className="min-h-[44px] rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none"
        >
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y === 'all' ? 'All Years' : y}
            </option>
          ))}
        </select>

        <label className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)]">
          <Wallet className="h-3.5 w-3.5 text-[var(--fg-muted)]" strokeWidth={1.75} />
          <select
            value={filters.accountFilter}
            onChange={(e) => setFilters((f) => ({ ...f, accountFilter: e.target.value }))}
            aria-label="Filter by account"
            className="bg-transparent text-xs text-[var(--fg)] outline-none"
          >
            <option value="all">All Accounts</option>
            {state.accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
            <option value="card">Credit Card</option>
            <option value="cash_upi">Cash / UPI</option>
          </select>
        </label>

        {active && (
          <button
            type="button"
            onClick={clearFilters}
            className="curb-btn-primary ml-auto text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            Clear Filters
          </button>
        )}
      </div>
    </div>
  );
};

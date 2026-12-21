import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { AVAILABLE_MONTHS } from '../data/sampleData';
import { formatDisplayDate, formatINR, getMonthLabel } from '../lib/format';
import {
  ALL_CATEGORIES,
  PAYMENT_MODES,
  type CategoryName,
  type PaymentMode,
  type Transaction,
  type TransactionType,
} from '../types';
import { CategoryIcon } from './CategoryIcon';

interface ExpensesTabProps {
  initialCategoryFilter: CategoryName | 'all';
  onClearCategoryFilter: () => void;
  onOpenAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

export const ExpensesTab: React.FC<ExpensesTabProps> = ({
  initialCategoryFilter,
  onClearCategoryFilter,
  onOpenAdd,
  onEditTransaction,
}) => {
  const {
    transactions,
    accounts,
    selectedMonth,
    setSelectedMonth,
    selectedDate,
    setSelectedDate,
    removeTransaction,
  } = useFinance();

  const [query, setQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>(selectedMonth);
  const [categoryFilter, setCategoryFilter] = useState<CategoryName | 'all'>(initialCategoryFilter);
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<PaymentMode | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  React.useEffect(() => {
    setCategoryFilter(initialCategoryFilter);
  }, [initialCategoryFilter]);

  React.useEffect(() => {
    setMonthFilter(selectedMonth);
  }, [selectedMonth]);

  const accountNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of accounts) map[a.id] = a.name;
    return map;
  }, [accounts]);

  const monthOptions = useMemo(() => {
    const set = new Set([...AVAILABLE_MONTHS, selectedMonth]);
    for (const tx of transactions) {
      if (tx.monthKey) set.add(tx.monthKey);
    }
    return [...set].sort((a, b) => b.localeCompare(a));
  }, [selectedMonth, transactions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (selectedDate && tx.date !== selectedDate) return false;
        if (!selectedDate && monthFilter !== 'all' && tx.monthKey !== monthFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (accountFilter !== 'all' && tx.accountId !== accountFilter) return false;
        if (modeFilter !== 'all' && tx.paymentMode !== modeFilter) return false;
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (q) {
          const hit =
            tx.title.toLowerCase().includes(q) ||
            tx.category.toLowerCase().includes(q) ||
            tx.note.toLowerCase().includes(q) ||
            tx.paymentMode.toLowerCase().includes(q) ||
            (accountNameMap[tx.accountId] || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
  }, [
    transactions,
    selectedDate,
    monthFilter,
    categoryFilter,
    accountFilter,
    modeFilter,
    typeFilter,
    query,
    accountNameMap,
  ]);

  const summary = useMemo(() => {
    const income = filtered.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = filtered.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return { income, expense, net: income - expense };
  }, [filtered]);

  const resetFilters = () => {
    setQuery('');
    setMonthFilter('all');
    setCategoryFilter('all');
    setAccountFilter('all');
    setModeFilter('all');
    setTypeFilter('all');
    setSelectedDate(null);
    onClearCategoryFilter();
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="bento-card p-5">
          <p className="text-xs text-zinc-400">Filtered Income</p>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-[#6EE7B7]">
            {formatINR(summary.income)}
          </p>
        </div>
        <div className="bento-card p-5">
          <p className="text-xs text-zinc-400">Filtered Expenses</p>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-[#FDE047]">
            {formatINR(summary.expense)}
          </p>
        </div>
        <div className="bento-card p-5">
          <p className="text-xs text-zinc-400">Net Cash Flow ({filtered.length} entries)</p>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-white">
            {formatINR(summary.net)}
          </p>
        </div>
      </div>

      <section className="bento-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Transactions Ledger</h2>
            {selectedDate && (
              <p className="mt-0.5 text-xs text-[#C4B5FD]">
                Filtered to {formatDisplayDate(selectedDate)}{' '}
                <button
                  type="button"
                  onClick={() => setSelectedDate(null)}
                  className="underline ml-1"
                >
                  clear day
                </button>
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-full border border-[#2a2a32] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:text-white transition"
            >
              Reset Filters
            </button>
            <button
              type="button"
              onClick={onOpenAdd}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-200 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Entry
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Search title, note, or mode..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] py-2 pl-10 pr-3.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-[#C4B5FD]"
            />
          </div>

          <select
            aria-label="Filter by month"
            value={monthFilter}
            onChange={(e) => {
              const v = e.target.value;
              setMonthFilter(v);
              setSelectedDate(null);
              if (v !== 'all') setSelectedMonth(v);
            }}
            className="rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#C4B5FD]"
          >
            <option value="all" className="bg-[#141416]">All Months</option>
            {monthOptions.map((mk) => (
              <option key={mk} value={mk} className="bg-[#141416]">
                {getMonthLabel(mk)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              const val = e.target.value as CategoryName | 'all';
              setCategoryFilter(val);
              if (val === 'all') onClearCategoryFilter();
            }}
            className="rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#C4B5FD]"
          >
            <option value="all" className="bg-[#141416]">All Categories</option>
            {ALL_CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-[#141416]">{c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by account"
            value={accountFilter}
            onChange={(e) => setAccountFilter(e.target.value)}
            className="rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-3 py-2 text-xs text-white outline-none focus:border-[#C4B5FD]"
          >
            <option value="all" className="bg-[#141416]">All Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id} className="bg-[#141416]">{a.name}</option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Filter by payment mode"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as PaymentMode | 'all')}
              className="w-1/2 rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-2.5 py-2 text-xs text-white outline-none focus:border-[#C4B5FD]"
            >
              <option value="all" className="bg-[#141416]">Mode</option>
              {PAYMENT_MODES.map((m) => (
                <option key={m} value={m} className="bg-[#141416]">{m}</option>
              ))}
            </select>
            <select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TransactionType | 'all')}
              className="w-1/2 rounded-2xl border border-[#2a2a32] bg-[#1a1a1f] px-2.5 py-2 text-xs text-white outline-none focus:border-[#C4B5FD]"
            >
              <option value="all" className="bg-[#141416]">Type</option>
              <option value="expense" className="bg-[#141416]">Expense</option>
              <option value="income" className="bg-[#141416]">Income</option>
            </select>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#2a2a32] py-14 text-center">
              <p className="text-sm text-zinc-400">No transactions match your current filters.</p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2.5 text-xs font-semibold text-[#C4B5FD] hover:underline"
              >
                Show all transactions
              </button>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#232329] text-xs text-zinc-500">
                  <th className="py-3 pr-4 font-medium">Transaction</th>
                  <th className="py-3 pr-4 font-medium">Date</th>
                  <th className="py-3 pr-4 font-medium">Account</th>
                  <th className="py-3 pr-4 font-medium">Mode</th>
                  <th className="py-3 pr-4 font-medium text-right">Amount</th>
                  <th className="py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className="border-b border-[#1c1c21] last:border-0 hover:bg-[#1a1a1f]/70 transition"
                  >
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3 min-w-[190px]">
                        <CategoryIcon category={tx.category} size="sm" />
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-100 truncate">{tx.title}</p>
                          <p className="text-xs text-zinc-500 truncate max-w-[240px]">
                            {tx.category}
                            {tx.note ? ` · ${tx.note}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-400 whitespace-nowrap tabular-nums">
                      {formatDisplayDate(tx.date)}
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-300 whitespace-nowrap">
                      {accountNameMap[tx.accountId] || 'Account'}
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-400 whitespace-nowrap">
                      {tx.paymentMode}
                    </td>
                    <td
                      className={`py-3 pr-4 text-right tabular-nums font-semibold whitespace-nowrap ${
                        tx.type === 'income' ? 'text-[#6EE7B7]' : 'text-white'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label={`Edit ${tx.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2a2a32] text-zinc-400 hover:text-white transition"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === tx.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                void removeTransaction(tx.id);
                                setConfirmDeleteId(null);
                              }}
                              aria-label="Confirm delete"
                              className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-500/20 text-red-400 hover:bg-red-500/30"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              aria-label="Cancel delete"
                              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2a2a32] text-zinc-400"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(tx.id)}
                            aria-label={`Delete ${tx.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2a2a32] text-zinc-400 hover:text-red-400 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};

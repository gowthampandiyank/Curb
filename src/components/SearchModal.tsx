import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { formatDisplayDate, formatINR } from '../lib/format';
import { CategoryIcon } from './CategoryIcon';
import type { Transaction } from '../types';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTransaction: (tx: Transaction) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectTransaction,
}) => {
  const { transactions, accounts } = useFinance();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const accountMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const a of accounts) map[a.id] = a.name;
    return map;
  }, [accounts]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = transactions.filter((tx) => {
      if (!q) return true;
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        tx.paymentMode.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        (accountMap[tx.accountId] || '').toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  }, [query, transactions, accountMap]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search transactions"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-20 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-[24px] border border-[#232329] bg-[#141416] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#232329] px-5 py-4">
          <Search className="h-4 w-4 text-zinc-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search transactions, categories, accounts, or UPI..."
            className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="text-zinc-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {matches.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-400">
              No matching transactions found.
            </p>
          ) : (
            matches.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => {
                  onSelectTransaction(tx);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-[#1c1c21]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CategoryIcon category={tx.category} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{tx.title}</p>
                    <p className="text-xs text-zinc-500 truncate">
                      {formatDisplayDate(tx.date)} · {tx.category} ·{' '}
                      {accountMap[tx.accountId] || 'Account'} · {tx.paymentMode}
                    </p>
                  </div>
                </div>
                <span
                  className={`tabular-nums shrink-0 text-sm font-semibold ${
                    tx.type === 'income' ? 'text-[#6EE7B7]' : 'text-zinc-100'
                  }`}
                >
                  {tx.type === 'income' ? '+' : ''}
                  {formatINR(tx.amount)}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

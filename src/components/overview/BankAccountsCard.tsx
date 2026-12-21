import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { formatINR } from '../../lib/format';
import { AccountIcon } from '../CategoryIcon';
import type { AccentColor } from '../../types';

const BAR_COLORS: Record<AccentColor, string> = {
  lavender: '#C4B5FD',
  yellow: '#FDE047',
  mint: '#6EE7B7',
  sky: '#7DD3FC',
};

interface BankAccountsCardProps {
  onOpenAccounts: () => void;
}

export const BankAccountsCard: React.FC<BankAccountsCardProps> = ({ onOpenAccounts }) => {
  const { accountsWithBalance, totalBalance } = useFinance();

  return (
    <section className="bento-card flex flex-col justify-between p-5 sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold text-white">Bank Accounts &amp; Budgets</h2>
          <button
            type="button"
            onClick={onOpenAccounts}
            aria-label="Manage bank accounts"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2a2a32] bg-[#1a1a1f] text-zinc-300 transition hover:border-zinc-500 hover:text-white"
          >
            <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
          <span className="tabular-nums text-[30px] font-bold tracking-tight text-white leading-none">
            {formatINR(totalBalance)}
          </span>
          <span className="text-xs text-zinc-400">Total Bank Balance</span>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3.5">
        {accountsWithBalance.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2a2a32] p-5 text-center">
            <p className="text-sm text-zinc-400">No linked accounts yet</p>
            <button
              type="button"
              onClick={onOpenAccounts}
              className="mt-2 text-xs font-semibold text-[#C4B5FD] hover:underline"
            >
              Add your first bank account
            </button>
          </div>
        ) : (
          accountsWithBalance.slice(0, 4).map((acc) => {
            const sharePct =
              totalBalance > 0
                ? Math.min(100, Math.max(6, (Math.max(0, acc.currentBalance) / totalBalance) * 100))
                : 12;
            const fillColor = BAR_COLORS[acc.color] || '#C4B5FD';

            return (
              <button
                key={acc.id}
                type="button"
                onClick={onOpenAccounts}
                className="group rounded-2xl border border-[#22222a] bg-[#18181c] p-3 text-left transition hover:border-zinc-600"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AccountIcon type={acc.accountType} color={acc.color} size="sm" />
                    <span className="truncate text-sm font-medium text-zinc-200 group-hover:text-white">
                      {acc.name}
                    </span>
                  </div>
                  <span className="tabular-nums shrink-0 text-sm font-semibold text-white">
                    {formatINR(acc.currentBalance)}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#24242b]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${sharePct}%`, backgroundColor: fillColor }}
                  />
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
};

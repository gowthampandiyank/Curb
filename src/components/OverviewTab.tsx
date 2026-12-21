import React from 'react';
import { Cloud, Sparkles } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { MonthlySalaryCard } from './overview/MonthlySalaryCard';
import { SpendingCalendarCard } from './overview/SpendingCalendarCard';
import { DailyExpensesCard } from './overview/DailyExpensesCard';
import { RecentTransactionsCard } from './overview/RecentTransactionsCard';
import { ExpenseCategoriesCard } from './overview/ExpenseCategoriesCard';
import { BankAccountsCard } from './overview/BankAccountsCard';
import type { CategoryName, TabId, Transaction } from '../types';

interface OverviewTabProps {
  onTabChange: (tab: TabId) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onSelectCategory: (category: CategoryName) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  onTabChange,
  onSelectTransaction,
  onSelectCategory,
}) => {
  const { isCloudMode, accounts, loadingData, signIn, loadSampleData } = useFinance();

  return (
    <div className="space-y-5">
      {!isCloudMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#232329] bg-[#141416] px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm text-zinc-300">
            <Cloud className="h-4 w-4 text-[#C4B5FD] shrink-0" />
            <span>
              Viewing local sample INR data. Sign in with Google to sync your finances to PostgreSQL.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void signIn()}
            className="whitespace-nowrap rounded-full bg-[#C4B5FD] px-4 py-1.5 text-xs font-semibold text-[#09090B] transition hover:bg-[#d6cafe]"
          >
            Sign in with Google
          </button>
        </div>
      )}

      {isCloudMode && !loadingData && accounts.length === 0 && (
        <div className="bento-card flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="text-lg font-semibold text-white">Welcome to FinFlow</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Your PostgreSQL ledger is empty. Load realistic December 2026 sample INR data or add your own bank accounts.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onTabChange('accounts')}
              className="rounded-full border border-[#2e2e38] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-500 transition"
            >
              Add Account
            </button>
            <button
              type="button"
              onClick={() => void loadSampleData()}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-zinc-200 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load sample INR data
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <MonthlySalaryCard />
          </div>
        </div>
        <div className="lg:col-span-3 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <SpendingCalendarCard onExpandExpenses={() => onTabChange('expenses')} />
          </div>
        </div>
        <div className="lg:col-span-4 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <DailyExpensesCard />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-4 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <RecentTransactionsCard
              onSelectTransaction={onSelectTransaction}
              onViewAll={() => onTabChange('expenses')}
            />
          </div>
        </div>
        <div className="lg:col-span-4 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <ExpenseCategoriesCard onSelectCategory={onSelectCategory} />
          </div>
        </div>
        <div className="lg:col-span-4 flex flex-col">
          <div className="flex-1 flex flex-col [&>section]:flex-1">
            <BankAccountsCard onOpenAccounts={() => onTabChange('accounts')} />
          </div>
        </div>
      </div>
    </div>
  );
};

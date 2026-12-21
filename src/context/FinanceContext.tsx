import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, logOut, signInWithGoogle } from '../lib/firebase';
import {
  DEFAULT_MONTH_KEY,
  DEFAULT_SALARY_TARGET,
  createSampleData,
} from '../data/sampleData';
import { makeId } from '../lib/format';
import type {
  AccentColor,
  AccountType,
  AccountWithBalance,
  BankAccount,
  CategoryName,
  PaymentMode,
  SalaryEntry,
  Transaction,
  TransactionType,
} from '../types';

const GUEST_STORAGE_KEY = 'finflow_guest_state_v1';
const CACHE_STORAGE_PREFIX = 'finflow_cloud_cache_';

interface PersistedState {
  monthlySalaryTarget: number;
  accounts: BankAccount[];
  transactions: Transaction[];
  salaries: SalaryEntry[];
}

export interface AccountFormPayload {
  name: string;
  accountType: AccountType;
  openingBalance: number;
  monthlyBudget: number;
  color: AccentColor;
}

export interface TransactionFormPayload {
  accountId: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: CategoryName;
  paymentMode: PaymentMode;
  date: string;
  note: string;
}

export interface SalaryFormPayload {
  accountId: string;
  amount: number;
  creditedDate: string;
  note: string;
}

interface FinanceContextValue {
  user: User | null;
  authReady: boolean;
  loadingData: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  isCloudMode: boolean;

  selectedMonth: string;
  setSelectedMonth: (monthKey: string) => void;
  selectedDate: string | null;
  setSelectedDate: (date: string | null) => void;

  monthlySalaryTarget: number;
  accounts: BankAccount[];
  accountsWithBalance: AccountWithBalance[];
  transactions: Transaction[];
  salaries: SalaryEntry[];

  totalBalance: number;
  monthIncome: number;
  monthExpense: number;
  monthSalary: number;
  prevMonthSalary: number;
  salaryGrowthPct: number;
  netSavings: number;

  saveSalaryTarget: (amount: number) => Promise<void>;
  loadSampleData: () => Promise<void>;
  addAccount: (payload: AccountFormPayload) => Promise<void>;
  editAccount: (id: string, payload: AccountFormPayload) => Promise<void>;
  removeAccount: (id: string) => Promise<void>;
  addTransaction: (payload: TransactionFormPayload) => Promise<void>;
  editTransaction: (id: string, payload: TransactionFormPayload) => Promise<void>;
  removeTransaction: (id: string) => Promise<void>;
  logSalaryCredit: (payload: SalaryFormPayload) => Promise<void>;
  removeSalaryEntry: (id: string) => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function loadGuestState(): PersistedState {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (Array.isArray(parsed.accounts) && Array.isArray(parsed.transactions)) {
        return {
          monthlySalaryTarget:
            typeof parsed.monthlySalaryTarget === 'number'
              ? parsed.monthlySalaryTarget
              : DEFAULT_SALARY_TARGET,
          accounts: parsed.accounts,
          transactions: parsed.transactions,
          salaries: Array.isArray(parsed.salaries) ? parsed.salaries : [],
        };
      }
    }
  } catch (err) {
    console.error('Failed to read local guest state:', err);
  }
  const sample = createSampleData('local');
  return {
    monthlySalaryTarget: DEFAULT_SALARY_TARGET,
    accounts: sample.accounts,
    transactions: sample.transactions,
    salaries: sample.salaries,
  };
}

function saveGuestState(state: PersistedState): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to persist local guest state:', err);
  }
}

function saveCloudCache(uid: string, state: PersistedState): void {
  try {
    localStorage.setItem(`${CACHE_STORAGE_PREFIX}${uid}`, JSON.stringify(state));
  } catch {
    // Non-fatal offline cache write failure
  }
}

function loadCloudCache(uid: string): PersistedState | null {
  try {
    const raw = localStorage.getItem(`${CACHE_STORAGE_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedState;
  } catch {
    return null;
  }
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [selectedMonth, setSelectedMonthState] = useState(DEFAULT_MONTH_KEY);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [state, setState] = useState<PersistedState>(() => loadGuestState());

  const setSelectedMonth = useCallback((monthKey: string) => {
    setSelectedMonthState(monthKey);
    setSelectedDate(null);
  }, []);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const fetchCloudBootstrap = useCallback(async (uid: string) => {
    setLoadingData(true);
    setSyncError(null);
    const cached = loadCloudCache(uid);
    if (cached) {
      setState(cached);
    }
    try {
      const res = await authFetch('/api/bootstrap');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not load your saved data.');
      }
      const data = (await res.json()) as PersistedState;
      setState(data);
      saveCloudCache(uid, data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sync with database.';
      setSyncError(msg);
      if (!cached) {
        setState({
          monthlySalaryTarget: DEFAULT_SALARY_TARGET,
          accounts: [],
          transactions: [],
          salaries: [],
        });
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void fetchCloudBootstrap(firebaseUser.uid);
      } else {
        setState(loadGuestState());
        setSyncError(null);
        setLoadingData(false);
      }
    });
    return unsubscribe;
  }, [fetchCloudBootstrap]);

  const commitState = useCallback(
    (updater: (prev: PersistedState) => PersistedState) => {
      setState((prev) => {
        const next = updater(prev);
        if (user) {
          saveCloudCache(user.uid, next);
        } else {
          saveGuestState(next);
        }
        return next;
      });
    },
    [user],
  );

  const signIn = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled.';
      setSyncError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setSyncError(null);
    await logOut();
  }, []);

  const saveSalaryTarget = useCallback(
    async (amount: number) => {
      setSyncError(null);
      if (user) {
        const res = await authFetch('/api/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ monthlySalaryTarget: amount }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to update salary target.';
          setSyncError(msg);
          throw new Error(msg);
        }
      }
      commitState((prev) => ({ ...prev, monthlySalaryTarget: amount }));
    },
    [user, commitState],
  );

  const loadSampleData = useCallback(async () => {
    setSyncError(null);
    if (user) {
      setLoadingData(true);
      try {
        const res = await authFetch('/api/seed', { method: 'POST' });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to load sample data.');
        }
        const data = (await res.json()) as PersistedState;
        setState(data);
        saveCloudCache(user.uid, data);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load sample data.';
        setSyncError(msg);
        throw err;
      } finally {
        setLoadingData(false);
      }
      return;
    }
    const sample = createSampleData('local');
    commitState(() => ({
      monthlySalaryTarget: DEFAULT_SALARY_TARGET,
      accounts: sample.accounts,
      transactions: sample.transactions,
      salaries: sample.salaries,
    }));
  }, [user, commitState]);

  const addAccount = useCallback(
    async (payload: AccountFormPayload) => {
      setSyncError(null);
      if (user) {
        const res = await authFetch('/api/accounts', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to add bank account.';
          setSyncError(msg);
          throw new Error(msg);
        }
        const { account } = (await res.json()) as { account: BankAccount };
        commitState((prev) => ({ ...prev, accounts: [...prev.accounts, account] }));
        return;
      }
      const account: BankAccount = { id: makeId('acc'), ownerId: 'local', ...payload };
      commitState((prev) => ({ ...prev, accounts: [...prev.accounts, account] }));
    },
    [user, commitState],
  );

  const editAccount = useCallback(
    async (id: string, payload: AccountFormPayload) => {
      setSyncError(null);
      if (user) {
        const res = await authFetch(`/api/accounts/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to update bank account.';
          setSyncError(msg);
          throw new Error(msg);
        }
        const { account } = (await res.json()) as { account: BankAccount };
        commitState((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) => (a.id === id ? account : a)),
        }));
        return;
      }
      commitState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === id ? { ...a, ...payload } : a)),
      }));
    },
    [user, commitState],
  );

  const removeAccount = useCallback(
    async (id: string) => {
      setSyncError(null);
      if (user) {
        const res = await authFetch(`/api/accounts/${id}`, { method: 'DELETE' });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to delete bank account.';
          setSyncError(msg);
          throw new Error(msg);
        }
      }
      commitState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
        transactions: prev.transactions.filter((t) => t.accountId !== id),
        salaries: prev.salaries.filter((s) => s.accountId !== id),
      }));
    },
    [user, commitState],
  );

  const addTransaction = useCallback(
    async (payload: TransactionFormPayload) => {
      setSyncError(null);
      if (user) {
        const res = await authFetch('/api/transactions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to save transaction.';
          setSyncError(msg);
          throw new Error(msg);
        }
        const { transaction } = (await res.json()) as { transaction: Transaction };
        commitState((prev) => ({
          ...prev,
          transactions: [transaction, ...prev.transactions],
        }));
        return;
      }
      const transaction: Transaction = {
        id: makeId('tx'),
        ownerId: 'local',
        ...payload,
        monthKey: payload.date.slice(0, 7),
      };
      commitState((prev) => ({
        ...prev,
        transactions: [transaction, ...prev.transactions],
      }));
    },
    [user, commitState],
  );

  const editTransaction = useCallback(
    async (id: string, payload: TransactionFormPayload) => {
      setSyncError(null);
      if (user) {
        const res = await authFetch(`/api/transactions/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to update transaction.';
          setSyncError(msg);
          throw new Error(msg);
        }
        const { transaction } = (await res.json()) as { transaction: Transaction };
        commitState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) => (t.id === id ? transaction : t)),
        }));
        return;
      }
      commitState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === id ? { ...t, ...payload, monthKey: payload.date.slice(0, 7) } : t,
        ),
      }));
    },
    [user, commitState],
  );

  const removeTransaction = useCallback(
    async (id: string) => {
      setSyncError(null);
      if (user) {
        const res = await authFetch(`/api/transactions/${id}`, { method: 'DELETE' });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to delete transaction.';
          setSyncError(msg);
          throw new Error(msg);
        }
      }
      commitState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
    },
    [user, commitState],
  );

  const logSalaryCredit = useCallback(
    async (payload: SalaryFormPayload) => {
      setSyncError(null);
      const monthKey = payload.creditedDate.slice(0, 7);
      if (user) {
        const res = await authFetch('/api/salaries', {
          method: 'POST',
          body: JSON.stringify({ ...payload, monthKey }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to log salary credit.';
          setSyncError(msg);
          throw new Error(msg);
        }
        const { salary, transaction } = (await res.json()) as {
          salary: SalaryEntry;
          transaction: Transaction;
        };
        commitState((prev) => ({
          ...prev,
          monthlySalaryTarget: salary.amount,
          salaries: [salary, ...prev.salaries],
          transactions: [transaction, ...prev.transactions],
        }));
        return;
      }
      const salary: SalaryEntry = {
        id: makeId('sal'),
        ownerId: 'local',
        accountId: payload.accountId,
        amount: payload.amount,
        monthKey,
        creditedDate: payload.creditedDate,
        note: payload.note || 'Monthly salary credit',
      };
      const tx: Transaction = {
        id: makeId('tx'),
        ownerId: 'local',
        accountId: payload.accountId,
        title: 'Monthly Salary',
        amount: payload.amount,
        type: 'income',
        category: 'Salary',
        paymentMode: 'Bank',
        date: payload.creditedDate,
        monthKey,
        note: payload.note || 'Monthly salary credit',
      };
      commitState((prev) => ({
        ...prev,
        monthlySalaryTarget: salary.amount,
        salaries: [salary, ...prev.salaries],
        transactions: [tx, ...prev.transactions],
      }));
    },
    [user, commitState],
  );

  const removeSalaryEntry = useCallback(
    async (id: string) => {
      setSyncError(null);
      if (user) {
        const res = await authFetch(`/api/salaries/${id}`, { method: 'DELETE' });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body.error || 'Failed to remove salary entry.';
          setSyncError(msg);
          throw new Error(msg);
        }
      }
      commitState((prev) => ({
        ...prev,
        salaries: prev.salaries.filter((s) => s.id !== id),
      }));
    },
    [user, commitState],
  );

  const derived = useMemo(() => {
    const accountsWithBalance: AccountWithBalance[] = state.accounts.map((acc) => {
      let delta = 0;
      let monthSpend = 0;
      let monthIncome = 0;
      for (const tx of state.transactions) {
        if (tx.accountId !== acc.id) continue;
        if (tx.type === 'income') {
          delta += tx.amount;
          if (tx.monthKey === selectedMonth) monthIncome += tx.amount;
        } else {
          delta -= tx.amount;
          if (tx.monthKey === selectedMonth) monthSpend += tx.amount;
        }
      }
      return {
        ...acc,
        currentBalance: acc.openingBalance + delta,
        monthSpend,
        monthIncome,
      };
    });

    const totalBalance = accountsWithBalance.reduce((sum, a) => sum + a.currentBalance, 0);

    const monthTxs = state.transactions.filter((t) => t.monthKey === selectedMonth);
    const monthExpense = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const monthIncome = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const salaryForMonth = state.salaries
      .filter((s) => s.monthKey === selectedMonth)
      .reduce((sum, s) => sum + s.amount, 0);
    const monthSalary = salaryForMonth > 0 ? salaryForMonth : state.monthlySalaryTarget;

    const prevMonth = shiftMonth(selectedMonth, -1);
    const prevMonthSalarySum = state.salaries
      .filter((s) => s.monthKey === prevMonth)
      .reduce((sum, s) => sum + s.amount, 0);
    const prevMonthSalary = prevMonthSalarySum > 0 ? prevMonthSalarySum : monthSalary;
    const salaryGrowthPct =
      prevMonthSalary > 0 ? ((monthSalary - prevMonthSalary) / prevMonthSalary) * 100 : 0;

    const netSavings = monthSalary - monthExpense;

    return {
      accountsWithBalance,
      totalBalance,
      monthIncome,
      monthExpense,
      monthSalary,
      prevMonthSalary,
      salaryGrowthPct,
      netSavings,
    };
  }, [state.accounts, state.transactions, state.salaries, state.monthlySalaryTarget, selectedMonth]);

  const value: FinanceContextValue = {
    user,
    authReady,
    loadingData,
    syncError,
    clearSyncError,
    signIn,
    signOutUser,
    isCloudMode: Boolean(user),
    selectedMonth,
    setSelectedMonth,
    selectedDate,
    setSelectedDate,
    monthlySalaryTarget: state.monthlySalaryTarget,
    accounts: state.accounts,
    transactions: state.transactions,
    salaries: state.salaries,
    ...derived,
    saveSalaryTarget,
    loadSampleData,
    addAccount,
    editAccount,
    removeAccount,
    addTransaction,
    editTransaction,
    removeTransaction,
    logSalaryCredit,
    removeSalaryEntry,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
};

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used inside FinanceProvider');
  }
  return ctx;
}

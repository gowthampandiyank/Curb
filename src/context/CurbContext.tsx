import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createDemoCurbState, createZeroCurbState, CURB_DEMO_MONTH } from '../data/curbSeed';
import { daysBetween, loadCurbState, loadCurbStateAsync, saveCurbState } from '../lib/curbStorage';
import { makeId } from '../lib/format';
import type {
  CurbAccountSummary,
  CurbAdvisorPlan,
  CurbBankAccount,
  CurbBill,
  CurbCardSummary,
  CurbChatMessage,
  CurbCreditCard,
  CurbFamilyMember,
  CurbLoan,
  CurbReminderItem,
  CurbState,
  CurbTransaction,
  ObligationStatus,
} from '../types/curb';

interface CurbContextValue {
  state: CurbState;
  selectedMonth: string;
  setSelectedMonth: (monthKey: string) => void;
  selectedDate: string | null;
  setSelectedDate: (date: string | null) => void;

  accountSummaries: CurbAccountSummary[];
  cardSummaries: CurbCardSummary[];
  reminders: CurbReminderItem[];
  unreadReminderCount: number;
  toastMessage: string | null;
  clearToast: () => void;

  totalBankBalance: number;
  totalCreditOutstanding: number;
  monthSalary: number;
  mtdSpend: number;
  netSavings: number;
  upcomingDues7d: number;
  overdueCount: number;
  overdueAmount: number;

  buildAiSnapshot: () => Record<string, unknown>;

  resetDemoData: () => void;
  startFreshZero: () => void;
  updateMonthlySalary: (amount: number) => void;
  replaceState: (next: CurbState) => void;
  patchState: (updater: (prev: CurbState) => CurbState) => void;

  addAccount: (acc: Omit<CurbBankAccount, 'id'>) => void;
  updateAccount: (id: string, acc: Omit<CurbBankAccount, 'id'>) => void;
  deleteAccount: (id: string) => void;

  addCreditCard: (cc: Omit<CurbCreditCard, 'id'>) => void;
  updateCreditCard: (id: string, cc: Omit<CurbCreditCard, 'id'>) => void;
  deleteCreditCard: (id: string) => void;
  payCreditCard: (cardId: string, accountId: string, amount: number, date: string) => void;

  addTransaction: (tx: Omit<CurbTransaction, 'id' | 'monthKey'>) => void;
  updateTransaction: (id: string, tx: Omit<CurbTransaction, 'id' | 'monthKey'>) => void;
  deleteTransaction: (id: string) => void;
  restoreTransaction: (tx: CurbTransaction) => void;
  importTransactions: (txs: CurbTransaction[]) => void;

  addLoan: (loan: Omit<CurbLoan, 'id' | 'paidAmountThisCycle' | 'status'>) => void;
  deleteLoan: (id: string) => void;
  restoreLoan: (loan: CurbLoan) => void;
  payLoanEmi: (loanId: string, amount: number, accountId: string, date: string) => void;

  addFamilyMember: (member: Omit<CurbFamilyMember, 'id'>) => void;
  deleteFamilyMember: (id: string) => void;

  addBill: (bill: Omit<CurbBill, 'id' | 'paid'>) => void;
  toggleBillPaid: (billId: string, accountId?: string, date?: string) => void;
  deleteBill: (id: string) => void;
  restoreBill: (bill: CurbBill) => void;

  dismissReminder: (id: string) => void;
  restoreReminders: () => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  showToast: (msg: string) => void;

  setAdvisorPlan: (plan: CurbAdvisorPlan) => void;
  addChatMessage: (msg: Omit<CurbChatMessage, 'id' | 'createdAt'>) => void;
  clearChat: () => void;
}

const CurbContext = createContext<CurbContextValue | null>(null);

function computeLoanStatus(loan: CurbLoan, refDate: string): ObligationStatus {
  if (loan.remainingBalance <= 0) return 'paid';
  if (loan.paidAmountThisCycle >= loan.emiAmount && loan.status === 'paid') return 'paid';
  const diff = daysBetween(refDate, loan.nextDueDate);
  if (diff < 0) return 'overdue';
  if (diff <= 5) return 'due_soon';
  return 'upcoming';
}

function advanceOneMonth(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const next = new Date(y, m, Math.min(d, 28));
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(
    next.getDate(),
  ).padStart(2, '0')}`;
}

export const CurbProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CurbState>(() => loadCurbState());
  const [hydrated, setHydrated] = useState(false);
  const [selectedMonth, setSelectedMonthState] = useState<string>(CURB_DEMO_MONTH);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadCurbStateAsync().then((decrypted) => {
      if (active && decrypted) setState(decrypted);
      if (active) setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveCurbState(state);
  }, [state, hydrated]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const setSelectedMonth = useCallback((mk: string) => {
    setSelectedMonthState(mk);
    setSelectedDate(null);
  }, []);

  const clearToast = useCallback(() => setToastMessage(null), []);

  const resetDemoData = useCallback(() => {
    const fresh = createDemoCurbState();
    setState(fresh);
    setSelectedMonthState(CURB_DEMO_MONTH);
    setSelectedDate(null);
    showToast('Demo data restored.');
  }, [showToast]);

  const startFreshZero = useCallback(() => {
    const fresh = createZeroCurbState();
    setState(fresh);
    setSelectedDate(null);
    showToast('Started fresh with zeroed balances.');
  }, [showToast]);

  const replaceState = useCallback(
    (next: CurbState) => {
      setState(next);
      showToast('Imported backup successfully.');
    },
    [showToast],
  );

  const patchState = useCallback((updater: (prev: CurbState) => CurbState) => {
    setState(updater);
  }, []);

  const updateMonthlySalary = useCallback(
    (amount: number) => {
      setState((prev) => ({ ...prev, monthlySalary: Math.max(0, amount) }));
      showToast('Monthly salary updated.');
    },
    [showToast],
  );

  const addAccount = useCallback(
    (acc: Omit<CurbBankAccount, 'id'>) => {
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, { ...acc, id: makeId('bank') }],
      }));
      showToast(`Added bank account "${acc.name}".`);
    },
    [showToast],
  );

  const updateAccount = useCallback(
    (id: string, acc: Omit<CurbBankAccount, 'id'>) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === id ? { ...acc, id } : a)),
      }));
      showToast(`Updated "${acc.name}".`);
    },
    [showToast],
  );

  const deleteAccount = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
      }));
      showToast('Removed bank account.');
    },
    [showToast],
  );

  const addCreditCard = useCallback(
    (cc: Omit<CurbCreditCard, 'id'>) => {
      setState((prev) => ({
        ...prev,
        creditCards: [...prev.creditCards, { ...cc, id: makeId('cc') }],
      }));
      showToast(`Added credit card "${cc.name}".`);
    },
    [showToast],
  );

  const updateCreditCard = useCallback(
    (id: string, cc: Omit<CurbCreditCard, 'id'>) => {
      setState((prev) => ({
        ...prev,
        creditCards: prev.creditCards.map((c) => (c.id === id ? { ...cc, id } : c)),
      }));
      showToast(`Updated "${cc.name}".`);
    },
    [showToast],
  );

  const deleteCreditCard = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        creditCards: prev.creditCards.filter((c) => c.id !== id),
      }));
      showToast('Removed credit card.');
    },
    [showToast],
  );

  const payCreditCard = useCallback(
    (cardId: string, accountId: string, amount: number, date: string) => {
      if (amount <= 0) return;
      setState((prev) => {
        const card = prev.creditCards.find((c) => c.id === cardId);
        if (!card) return prev;
        const tx: CurbTransaction = {
          id: makeId('tx'),
          title: `${card.name} Bill Payment`,
          merchant: card.issuer,
          amount,
          type: 'expense',
          category: 'Card Bill',
          paymentMethod: 'Bank Transfer',
          accountId,
          cardId,
          date,
          monthKey: date.slice(0, 7),
          note: 'Credit card settlement',
        };
        return {
          ...prev,
          transactions: [tx, ...prev.transactions],
        };
      });
      showToast(`Settled credit card payment.`);
    },
    [showToast],
  );

  const addTransaction = useCallback(
    (tx: Omit<CurbTransaction, 'id' | 'monthKey'>) => {
      setState((prev) => ({
        ...prev,
        transactions: [
          { ...tx, id: makeId('tx'), monthKey: tx.date.slice(0, 7) },
          ...prev.transactions,
        ],
      }));
      showToast(`Logged ${tx.type === 'income' ? 'credit' : 'expense'}: ${tx.title}`);
    },
    [showToast],
  );

  const updateTransaction = useCallback(
    (id: string, tx: Omit<CurbTransaction, 'id' | 'monthKey'>) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((item) =>
          item.id === id ? { ...tx, id, monthKey: tx.date.slice(0, 7) } : item,
        ),
      }));
      showToast(`Updated "${tx.title}".`);
    },
    [showToast],
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      showToast('Transaction deleted.');
    },
    [showToast],
  );

  const restoreTransaction = useCallback(
    (tx: CurbTransaction) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.some((t) => t.id === tx.id)
          ? prev.transactions
          : [tx, ...prev.transactions],
      }));
      showToast(`Restored "${tx.title}".`);
    },
    [showToast],
  );

  const importTransactions = useCallback(
    (txs: CurbTransaction[]) => {
      if (txs.length === 0) return;
      setState((prev) => ({
        ...prev,
        transactions: [...txs, ...prev.transactions],
      }));
      showToast(`Imported ${txs.length} statement entries.`);
    },
    [showToast],
  );

  const addLoan = useCallback(
    (loan: Omit<CurbLoan, 'id' | 'paidAmountThisCycle' | 'status'>) => {
      setState((prev) => {
        const temp: CurbLoan = {
          ...loan,
          id: makeId('loan'),
          paidAmountThisCycle: 0,
          status: 'upcoming',
        };
        temp.status = computeLoanStatus(temp, prev.referenceDate);
        return { ...prev, loans: [...prev.loans, temp] };
      });
      showToast(`Added loan "${loan.name}".`);
    },
    [showToast],
  );

  const deleteLoan = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        loans: prev.loans.filter((l) => l.id !== id),
      }));
      showToast('Removed loan.');
    },
    [showToast],
  );

  const restoreLoan = useCallback(
    (loan: CurbLoan) => {
      setState((prev) => ({
        ...prev,
        loans: prev.loans.some((l) => l.id === loan.id) ? prev.loans : [...prev.loans, loan],
      }));
      showToast(`Restored "${loan.name}".`);
    },
    [showToast],
  );

  const payLoanEmi = useCallback(
    (loanId: string, amount: number, accountId: string, date: string) => {
      if (amount <= 0) return;
      setState((prev) => {
        const loan = prev.loans.find((l) => l.id === loanId);
        if (!loan) return prev;
        const paidTotal = loan.paidAmountThisCycle + amount;
        const clearedCycle = paidTotal >= loan.emiAmount;
        const updatedLoan: CurbLoan = {
          ...loan,
          remainingBalance: Math.max(0, loan.remainingBalance - amount),
          paidAmountThisCycle: clearedCycle ? 0 : paidTotal,
          paidEmis: clearedCycle ? loan.paidEmis + 1 : loan.paidEmis,
          lastPaidDate: date,
          nextDueDate: clearedCycle ? advanceOneMonth(loan.nextDueDate) : loan.nextDueDate,
          status: clearedCycle ? 'upcoming' : loan.status,
        };
        updatedLoan.status =
          updatedLoan.remainingBalance <= 0
            ? 'paid'
            : clearedCycle
              ? computeLoanStatus(updatedLoan, prev.referenceDate)
              : computeLoanStatus(updatedLoan, prev.referenceDate);

        const tx: CurbTransaction = {
          id: makeId('tx'),
          title: clearedCycle ? `${loan.name} Payment` : `${loan.name} (Partial)`,
          merchant: loan.lender,
          amount,
          type: 'expense',
          category: 'Loan EMI',
          paymentMethod: 'Bank Transfer',
          accountId,
          date,
          monthKey: date.slice(0, 7),
          note: clearedCycle ? 'EMI cycle cleared' : 'Partial loan payment',
        };
        return {
          ...prev,
          loans: prev.loans.map((l) => (l.id === loanId ? updatedLoan : l)),
          transactions: [tx, ...prev.transactions],
        };
      });
      showToast('Loan payment recorded and bank balance updated.');
    },
    [showToast],
  );

  const addFamilyMember = useCallback(
    (member: Omit<CurbFamilyMember, 'id'>) => {
      setState((prev) => ({
        ...prev,
        familyMembers: [...prev.familyMembers, { ...member, id: makeId('fam') }],
      }));
      showToast(`Added family member "${member.name}".`);
    },
    [showToast],
  );

  const deleteFamilyMember = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        familyMembers: prev.familyMembers.filter((m) => m.id !== id),
      }));
      showToast('Removed family member.');
    },
    [showToast],
  );

  const addBill = useCallback(
    (bill: Omit<CurbBill, 'id' | 'paid'>) => {
      setState((prev) => ({
        ...prev,
        bills: [...prev.bills, { ...bill, id: makeId('bill'), paid: false }],
      }));
      showToast(`Added bill "${bill.title}".`);
    },
    [showToast],
  );

  const toggleBillPaid = useCallback(
    (billId: string, accountId?: string, date?: string) => {
      setState((prev) => {
        const bill = prev.bills.find((b) => b.id === billId);
        if (!bill) return prev;
        const nextPaid = !bill.paid;
        const payDate = date || prev.referenceDate;
        const nextBills = prev.bills.map((b) =>
          b.id === billId ? { ...b, paid: nextPaid, paidDate: nextPaid ? payDate : undefined } : b,
        );
        if (!nextPaid) {
          return { ...prev, bills: nextBills };
        }
        const tx: CurbTransaction = {
          id: makeId('tx'),
          title: bill.title,
          merchant: bill.provider || bill.category,
          amount: bill.amount,
          type: 'expense',
          category:
            bill.category === 'Mobile Recharge'
              ? 'Recharge'
              : bill.category === 'Rent'
                ? 'Rent'
                : 'Bills',
          paymentMethod: 'UPI/QR',
          accountId: accountId || bill.linkedAccountId || prev.accounts[0]?.id || '',
          familyMemberId: bill.familyMemberId,
          date: payDate,
          monthKey: payDate.slice(0, 7),
          note: `${bill.category} bill settled`,
          isQrPayment: true,
        };
        return {
          ...prev,
          bills: nextBills,
          transactions: tx.accountId ? [tx, ...prev.transactions] : prev.transactions,
        };
      });
      showToast('Updated bill status.');
    },
    [showToast],
  );

  const deleteBill = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        bills: prev.bills.filter((b) => b.id !== id),
      }));
      showToast('Removed bill.');
    },
    [showToast],
  );

  const restoreBill = useCallback(
    (bill: CurbBill) => {
      setState((prev) => ({
        ...prev,
        bills: prev.bills.some((b) => b.id === bill.id) ? prev.bills : [...prev.bills, bill],
      }));
      showToast(`Restored "${bill.title}".`);
    },
    [showToast],
  );

  const dismissReminder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      dismissedReminderIds: [...new Set([...prev.dismissedReminderIds, id])],
    }));
  }, []);

  const restoreReminders = useCallback(() => {
    setState((prev) => ({ ...prev, dismissedReminderIds: [] }));
  }, []);

  const setNotificationsEnabled = useCallback((enabled: boolean) => {
    setState((prev) => ({ ...prev, notificationsEnabled: enabled }));
  }, []);

  const setAdvisorPlan = useCallback((plan: CurbAdvisorPlan) => {
    setState((prev) => ({ ...prev, lastAdvisorPlan: plan }));
  }, []);

  const addChatMessage = useCallback((msg: Omit<CurbChatMessage, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      chatMessages: [
        ...prev.chatMessages,
        { ...msg, id: makeId('msg'), createdAt: new Date().toISOString() },
      ],
    }));
  }, []);

  const clearChat = useCallback(() => {
    setState((prev) => ({ ...prev, chatMessages: [] }));
  }, []);

  const derived = useMemo(() => {
    // Bank accounts: debit/UPI/cash/transfer reduce balance; Credit Card charges do NOT deduct until settled
    const accountSummaries: CurbAccountSummary[] = state.accounts.map((acc) => {
      let totalCredits = 0;
      let totalDebits = 0;
      let monthSpend = 0;
      for (const tx of state.transactions) {
        if (tx.accountId !== acc.id) continue;
        if (tx.paymentMethod === 'Credit Card') continue;
        if (tx.type === 'income') {
          totalCredits += tx.amount;
        } else {
          totalDebits += tx.amount;
          if (tx.monthKey === selectedMonth) monthSpend += tx.amount;
        }
      }
      return {
        ...acc,
        totalCredits,
        totalDebits,
        monthSpend,
        currentBalance: acc.openingBalance + totalCredits - totalDebits,
      };
    });

    // Credit cards: charges raise outstanding, Card Bill settlements reduce outstanding
    const cardSummaries: CurbCardSummary[] = state.creditCards.map((cc) => {
      let charges = 0;
      let payments = 0;
      for (const tx of state.transactions) {
        if (tx.cardId !== cc.id) continue;
        if (tx.category === 'Card Bill') payments += tx.amount;
        else if (tx.paymentMethod === 'Credit Card' && tx.type === 'expense') charges += tx.amount;
      }
      const currentOutstanding = Math.max(0, cc.openingOutstanding + charges - payments);
      const utilizationPct =
        cc.creditLimit > 0 ? Math.min(100, Math.round((currentOutstanding / cc.creditLimit) * 100)) : 0;
      return {
        ...cc,
        currentOutstanding,
        utilizationPct,
        availableLimit: Math.max(0, cc.creditLimit - currentOutstanding),
      };
    });

    const totalBankBalance = accountSummaries.reduce((s, a) => s + a.currentBalance, 0);
    const totalCreditOutstanding = cardSummaries.reduce((s, c) => s + c.currentOutstanding, 0);

    const monthTxs = state.transactions.filter((t) => t.monthKey === selectedMonth);
    const mtdSpend = monthTxs
      .filter((t) => t.type === 'expense' && t.category !== 'Card Bill')
      .reduce((s, t) => s + t.amount, 0);

    const salaryTxSum = monthTxs
      .filter((t) => t.type === 'income' && t.category === 'Salary')
      .reduce((s, t) => s + t.amount, 0);
    const monthSalary = salaryTxSum > 0 ? salaryTxSum : state.monthlySalary;
    const netSavings = monthSalary - mtdSpend;

    const reminders: CurbReminderItem[] = [];
    for (const loan of state.loans) {
      if (loan.remainingBalance <= 0) continue;
      const diff = daysBetween(state.referenceDate, loan.nextDueDate);
      const dueAmt = Math.max(0, loan.emiAmount - loan.paidAmountThisCycle);
      if (dueAmt <= 0) continue;
      const severity =
        diff < 0 ? 'overdue' : diff === 0 ? 'today' : diff <= 3 ? 'soon' : 'upcoming';
      reminders.push({
        id: `rem_loan_${loan.id}`,
        sourceType: 'loan',
        sourceId: loan.id,
        title: loan.name,
        subtitle: `${loan.lender} · EMI`,
        amount: dueAmt,
        dueDate: loan.nextDueDate,
        daysUntilDue: diff,
        severity,
      });
    }

    for (const cc of cardSummaries) {
      if (cc.currentOutstanding <= 0) continue;
      const diff = daysBetween(state.referenceDate, cc.dueDate);
      const severity =
        diff < 0 ? 'overdue' : diff === 0 ? 'today' : diff <= 3 ? 'soon' : 'upcoming';
      reminders.push({
        id: `rem_card_${cc.id}`,
        sourceType: 'card',
        sourceId: cc.id,
        title: `${cc.name} Card Due`,
        subtitle: `${cc.issuer} · •••• ${cc.lastFour}`,
        amount: cc.currentOutstanding,
        dueDate: cc.dueDate,
        daysUntilDue: diff,
        severity,
      });
    }

    for (const bill of state.bills) {
      if (bill.paid) continue;
      const diff = daysBetween(state.referenceDate, bill.dueDate);
      const severity =
        diff < 0 ? 'overdue' : diff === 0 ? 'today' : diff <= 3 ? 'soon' : 'upcoming';
      reminders.push({
        id: `rem_bill_${bill.id}`,
        sourceType: 'bill',
        sourceId: bill.id,
        title: bill.title,
        subtitle: `${bill.category} · ${bill.provider}`,
        amount: bill.amount,
        dueDate: bill.dueDate,
        daysUntilDue: diff,
        severity,
      });
    }

    reminders.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

    const activeReminders = reminders.filter((r) => !state.dismissedReminderIds.includes(r.id));
    const overdueItems = reminders.filter((r) => r.daysUntilDue < 0);
    const upcomingDues7d = reminders
      .filter((r) => r.daysUntilDue >= 0 && r.daysUntilDue <= 7)
      .reduce((s, r) => s + r.amount, 0);

    return {
      accountSummaries,
      cardSummaries,
      reminders,
      unreadReminderCount: activeReminders.filter((r) => r.daysUntilDue <= 3).length,
      totalBankBalance,
      totalCreditOutstanding,
      monthSalary,
      mtdSpend,
      netSavings,
      upcomingDues7d,
      overdueCount: overdueItems.length,
      overdueAmount: overdueItems.reduce((s, r) => s + r.amount, 0),
    };
  }, [state, selectedMonth]);

  const buildAiSnapshot = useCallback(() => {
    const debitSpend = state.transactions
      .filter((t) => t.monthKey === selectedMonth && t.type === 'expense' && t.paymentMethod !== 'Credit Card')
      .reduce((s, t) => s + t.amount, 0);
    const creditSpend = state.transactions
      .filter((t) => t.monthKey === selectedMonth && t.type === 'expense' && t.paymentMethod === 'Credit Card')
      .reduce((s, t) => s + t.amount, 0);

    const unpaidLoans = state.loans
      .filter((l) => l.remainingBalance > 0)
      .map((l) => ({
        name: l.name,
        lender: l.lender,
        emiAmount: l.emiAmount,
        remainingBalance: l.remainingBalance,
        interestRate: l.interestRate,
        nextDueDate: l.nextDueDate,
        status: computeLoanStatus(l, state.referenceDate),
      }));

    const familyBills = state.familyMembers.map((m) => {
      const unpaid = state.bills
        .filter((b) => b.familyMemberId === m.id && !b.paid)
        .reduce((s, b) => s + b.amount, 0);
      const total = state.bills
        .filter((b) => b.familyMemberId === m.id)
        .reduce((s, b) => s + b.amount, 0);
      return { member: m.name, relation: m.relation, totalBillsINR: total, unpaidBillsINR: unpaid };
    });

    return {
      currency: 'INR',
      today: state.referenceDate,
      month: selectedMonth,
      monthlySalary: derived.monthSalary,
      totalBankBalance: derived.totalBankBalance,
      mtdSpend: derived.mtdSpend,
      netSavings: derived.netSavings,
      debitAndUpiSpend: debitSpend,
      creditCardSpendThisMonth: creditSpend,
      totalCreditCardOutstanding: derived.totalCreditOutstanding,
      upcomingDues7Days: derived.upcomingDues7d,
      overdueCount: derived.overdueCount,
      overdueAmount: derived.overdueAmount,
      accounts: derived.accountSummaries.map((a) => ({
        name: a.name,
        balance: a.currentBalance,
        budget: a.monthlyBudget,
      })),
      creditCards: derived.cardSummaries.map((c) => ({
        name: c.name,
        outstanding: c.currentOutstanding,
        limit: c.creditLimit,
        utilizationPct: c.utilizationPct,
        dueDate: c.dueDate,
      })),
      unpaidLoans,
      familyBills,
      missedAndDueSoon: derived.reminders.filter((r) => r.daysUntilDue <= 3),
    };
  }, [state, selectedMonth, derived]);

  const value: CurbContextValue = {
    state,
    selectedMonth,
    setSelectedMonth,
    selectedDate,
    setSelectedDate,
    ...derived,
    toastMessage,
    clearToast,
    buildAiSnapshot,
    resetDemoData,
    startFreshZero,
    updateMonthlySalary,
    replaceState,
    patchState,
    addAccount,
    updateAccount,
    deleteAccount,
    addCreditCard,
    updateCreditCard,
    deleteCreditCard,
    payCreditCard,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    restoreTransaction,
    importTransactions,
    addLoan,
    deleteLoan,
    restoreLoan,
    payLoanEmi,
    addFamilyMember,
    deleteFamilyMember,
    addBill,
    toggleBillPaid,
    deleteBill,
    restoreBill,
    dismissReminder,
    restoreReminders,
    setNotificationsEnabled,
    showToast,
    setAdvisorPlan,
    addChatMessage,
    clearChat,
  };

  return <CurbContext.Provider value={value}>{children}</CurbContext.Provider>;
};

export function useCurb() {
  const ctx = useContext(CurbContext);
  if (!ctx) throw new Error('useCurb must be used inside CurbProvider');
  return ctx;
}

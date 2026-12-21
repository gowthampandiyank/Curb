export type CurbTabId =
  | 'overview'
  | 'accounts'
  | 'expenses'
  | 'analysis'
  | 'loans'
  | 'bills'
  | 'goals'
  | 'reminders'
  | 'advisor'
  | 'audit'
  | 'help';

export type Timeframe = 'today' | 'week' | 'month' | 'range';
export type AccentTone = 'lavender' | 'yellow' | 'mint' | 'sky';
export type BankAccountType = 'salary' | 'savings' | 'current' | 'wallet';
export type CurbPaymentMethod = 'UPI/QR' | 'Debit Card' | 'Credit Card' | 'Cash' | 'Bank Transfer';
export type CurbTxType = 'expense' | 'income';

export type CurbCategory =
  | 'Rent'
  | 'Food'
  | 'Shopping'
  | 'Bills'
  | 'Recharge'
  | 'Loan EMI'
  | 'Card Bill'
  | 'Travel'
  | 'Health'
  | 'Salary'
  | 'Misc';

export type BillCategory =
  | 'Electricity'
  | 'Mobile Recharge'
  | 'Broadband'
  | 'Gas'
  | 'Rent'
  | 'Subscriptions';

export type ObligationStatus = 'paid' | 'upcoming' | 'due_soon' | 'overdue';

export const ACCENT_HEX: Record<AccentTone, string> = {
  lavender: '#7C5CE0',
  yellow: '#7C5CE0',
  mint: 'rgba(124, 92, 224, 0.40)',
  sky: 'rgba(124, 92, 224, 0.65)',
};

export const CURB_CATEGORIES: CurbCategory[] = [
  'Rent',
  'Food',
  'Shopping',
  'Bills',
  'Recharge',
  'Loan EMI',
  'Card Bill',
  'Travel',
  'Health',
  'Salary',
  'Misc',
];

export const CURB_EXPENSE_CATEGORIES: CurbCategory[] = [
  'Rent',
  'Food',
  'Shopping',
  'Bills',
  'Recharge',
  'Loan EMI',
  'Card Bill',
  'Travel',
  'Health',
  'Misc',
];

export const CURB_PAYMENT_METHODS: CurbPaymentMethod[] = [
  'UPI/QR',
  'Debit Card',
  'Credit Card',
  'Cash',
  'Bank Transfer',
];

export const BILL_CATEGORIES: BillCategory[] = [
  'Electricity',
  'Mobile Recharge',
  'Broadband',
  'Gas',
  'Rent',
  'Subscriptions',
];

export const CURB_CATEGORY_COLORS: Record<CurbCategory, string> = {
  Rent: '#7C5CE0',
  Food: 'rgba(124, 92, 224, 0.40)',
  Shopping: 'var(--fg)',
  Bills: '#7C5CE0',
  Recharge: 'rgba(124, 92, 224, 0.40)',
  'Loan EMI': 'var(--fg)',
  'Card Bill': 'rgba(124, 92, 224, 0.40)',
  Travel: 'var(--fg)',
  Health: '#7C5CE0',
  Salary: '#7C5CE0',
  Misc: 'var(--fg-muted)',
};

export interface CurbBankAccount {
  id: string;
  name: string;
  institution: string;
  accountType: BankAccountType;
  lastFour: string;
  expectedBankAccountEmail?: string;
  openingBalance: number;
  monthlyBudget: number;
  color: AccentTone;
}

export interface CurbCreditCard {
  id: string;
  name: string;
  issuer: string;
  lastFour: string;
  creditLimit: number;
  openingOutstanding: number;
  statementDay: number;
  dueDate: string; // YYYY-MM-DD
  color: AccentTone;
}

export interface CurbTransaction {
  id: string;
  title: string;
  merchant: string;
  amount: number;
  type: CurbTxType;
  category: CurbCategory;
  paymentMethod: CurbPaymentMethod;
  accountId: string; // bank account id (used for bank/debit/upi/cash)
  cardId?: string; // credit card id when paymentMethod === 'Credit Card'
  familyMemberId?: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  note: string;
  receiptDataUrl?: string; // base64 image preview for QR/receipt photo
  isQrPayment?: boolean;
}

export interface CurbLoan {
  id: string;
  name: string;
  lender: string;
  principal: number;
  remainingBalance: number;
  interestRate: number;
  emiAmount: number;
  tenureMonths: number;
  paidEmis: number;
  linkedAccountId: string;
  nextDueDate: string; // YYYY-MM-DD
  paidAmountThisCycle: number;
  lastPaidDate?: string;
  status: ObligationStatus;
}

export interface CurbFamilyMember {
  id: string;
  name: string;
  relation: string;
  color: AccentTone;
}

export interface CurbBill {
  id: string;
  title: string;
  category: BillCategory;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  familyMemberId: string;
  linkedAccountId: string;
  provider: string;
  recurring: boolean;
  paid: boolean;
  paidDate?: string;
}

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'custom';
export type DayFilter = 'all' | 'today' | 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface GlobalFilterState {
  specificDate: string; // '' or YYYY-MM-DD
  timeRange: 'all' | TimeOfDay;
  customTimeStart: string; // HH:MM
  customTimeEnd: string; // HH:MM
  dayFilter: DayFilter;
  monthFilter: 'all' | string; // '01'..'12' or 'all'
  yearFilter: 'all' | string; // '2024'|'2025'|'2026' or 'all'
  accountFilter: string; // 'all' | bank account id | 'card' | 'cash_upi'
}

export const DEFAULT_GLOBAL_FILTERS: GlobalFilterState = {
  specificDate: '',
  timeRange: 'all',
  customTimeStart: '09:00',
  customTimeEnd: '21:00',
  dayFilter: 'all',
  monthFilter: 'all',
  yearFilter: 'all',
  accountFilter: 'all',
};

export interface SalaryBreakdown {
  grossSalary: number;
  pfDeduction: number;
  professionalTax: number;
  tdsDeduction: number;
}

export interface CurbInvestment {
  id: string;
  name: string;
  type: 'SIP' | 'FD' | 'Gold' | 'PPF' | 'Stocks';
  investedAmount: number;
  currentValue: number;
  monthlySip?: number;
  institution: string;
}

export interface CurbSavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string; // YYYY-MM-DD
  isEmergencyFund?: boolean;
  color: AccentTone;
}

export interface CurbCoolOffItem {
  id: string;
  title: string;
  amount: number;
  category: CurbCategory;
  note: string;
  addedAt: string; // ISO string
  coolOffHours: 24 | 48;
  status: 'cooling' | 'purchased' | 'skipped';
}

export interface CurbIou {
  id: string;
  person: string;
  direction: 'owed_to_me' | 'i_owe';
  amount: number;
  reason: string;
  dueDate: string;
  settled: boolean;
}

export interface CurbRecurringRule {
  id: string;
  title: string;
  type: CurbTxType;
  category: CurbCategory;
  amount: number;
  dayOfMonth: number;
  accountId: string;
  paymentMethod: CurbPaymentMethod;
  lastAppliedMonth?: string; // YYYY-MM
}

export interface CurbReminderItem {
  id: string;
  sourceType: 'loan' | 'card' | 'bill';
  sourceId: string;
  title: string;
  subtitle: string;
  amount: number;
  dueDate: string;
  daysUntilDue: number;
  severity: 'overdue' | 'today' | 'soon' | 'upcoming';
}

export interface CurbAdvisorPlan {
  summary: string;
  selfControlGuardrails: { title: string; action: string; dailyLimitINR?: number }[];
  payoffOrder: { priority: number; title: string; amount: number; reason: string }[];
  salaryAllocation: { bucket: string; percentage: number; amount: number; note: string }[];
  generatedAt: string;
}

export interface CurbChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface CurbState {
  profileName: string;
  profileEmail: string;
  monthlySalary: number;
  salaryBreakdown?: SalaryBreakdown;
  referenceDate: string; // YYYY-MM-DD (used cleanly for demo/due-date math)
  accounts: CurbBankAccount[];
  creditCards: CurbCreditCard[];
  transactions: CurbTransaction[];
  loans: CurbLoan[];
  familyMembers: CurbFamilyMember[];
  bills: CurbBill[];
  investments?: CurbInvestment[];
  savingsGoals?: CurbSavingsGoal[];
  categoryCaps?: Partial<Record<CurbCategory, number>>;
  coolOffItems?: CurbCoolOffItem[];
  ious?: CurbIou[];
  recurringRules?: CurbRecurringRule[];
  spendingStreakDays?: number;
  offlineQueueCount?: number;
  dismissedReminderIds: string[];
  notificationsEnabled: boolean;
  lastAdvisorPlan: CurbAdvisorPlan | null;
  chatMessages: CurbChatMessage[];
}

export interface CurbAccountSummary extends CurbBankAccount {
  currentBalance: number;
  totalCredits: number;
  totalDebits: number;
  monthSpend: number;
}

export interface CurbCardSummary extends CurbCreditCard {
  currentOutstanding: number;
  utilizationPct: number;
  availableLimit: number;
}

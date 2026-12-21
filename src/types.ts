export type TabId = 'overview' | 'accounts' | 'expenses' | 'analytics';

export type Timeframe = 'today' | 'week' | 'month' | 'range';

export type AccountType = 'bank' | 'savings' | 'cash_upi' | 'card';

export type AccentColor = 'lavender' | 'yellow' | 'mint' | 'sky';

export type TransactionType = 'expense' | 'income';

export type CategoryName =
  | 'Rent'
  | 'Food'
  | 'Bills'
  | 'Travel'
  | 'Shopping'
  | 'Salary'
  | 'Misc';

export type PaymentMode = 'UPI' | 'Card' | 'Cash' | 'Bank';

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: 'bank', label: 'Bank Account' },
  { value: 'savings', label: 'Savings' },
  { value: 'cash_upi', label: 'Cash & UPI' },
  { value: 'card', label: 'Credit Card' },
];

export const ACCENT_COLORS: { value: AccentColor; label: string; hex: string }[] = [
  { value: 'lavender', label: 'Lavender', hex: '#C4B5FD' },
  { value: 'yellow', label: 'Yellow', hex: '#FDE047' },
  { value: 'mint', label: 'Mint', hex: '#6EE7B7' },
  { value: 'sky', label: 'Sky', hex: '#7DD3FC' },
];

export const EXPENSE_CATEGORIES: CategoryName[] = [
  'Rent',
  'Food',
  'Bills',
  'Travel',
  'Shopping',
  'Misc',
];

export const ALL_CATEGORIES: CategoryName[] = [
  'Rent',
  'Food',
  'Bills',
  'Travel',
  'Shopping',
  'Salary',
  'Misc',
];

export const PAYMENT_MODES: PaymentMode[] = ['UPI', 'Card', 'Cash', 'Bank'];

export const FIELD_LIMITS = {
  idMax: 128,
  displayNameMax: 100,
  emailMax: 254,
  photoUrlMax: 500,
  accountNameMax: 60,
  txTitleMax: 80,
  txNoteMax: 240,
  salaryNoteMax: 200,
  maxAmount: 1000000000,
  minOpeningBalance: -100000000,
} as const;

export const VALIDATION_PATTERNS = {
  id: /^[a-zA-Z0-9_\-]+$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
  monthKey: /^\d{4}-\d{2}$/,
} as const;

export const CATEGORY_META: Record<
  CategoryName,
  { hex: string; bg: string; text: string; shortLabel: string }
> = {
  Rent: {
    hex: '#C4B5FD',
    bg: 'rgba(196, 181, 253, 0.16)',
    text: '#C4B5FD',
    shortLabel: 'Rent',
  },
  Food: {
    hex: '#FDE047',
    bg: 'rgba(253, 224, 71, 0.15)',
    text: '#FDE047',
    shortLabel: 'Food',
  },
  Bills: {
    hex: '#7DD3FC',
    bg: 'rgba(125, 211, 252, 0.15)',
    text: '#7DD3FC',
    shortLabel: 'Bills',
  },
  Travel: {
    hex: '#A5B4FC',
    bg: 'rgba(165, 180, 252, 0.15)',
    text: '#A5B4FC',
    shortLabel: 'Travel',
  },
  Shopping: {
    hex: '#F9A8D4',
    bg: 'rgba(249, 168, 212, 0.15)',
    text: '#F9A8D4',
    shortLabel: 'Shop',
  },
  Salary: {
    hex: '#6EE7B7',
    bg: 'rgba(110, 231, 183, 0.15)',
    text: '#6EE7B7',
    shortLabel: 'Salary',
  },
  Misc: {
    hex: '#6EE7B7',
    bg: 'rgba(110, 231, 183, 0.15)',
    text: '#6EE7B7',
    shortLabel: 'Misc',
  },
};

export interface BankAccount {
  id: string;
  ownerId: string;
  name: string;
  accountType: AccountType;
  openingBalance: number;
  monthlyBudget: number;
  color: AccentColor;
}

export interface Transaction {
  id: string;
  ownerId: string;
  accountId: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: CategoryName;
  paymentMode: PaymentMode;
  date: string;
  monthKey: string;
  note: string;
}

export interface SalaryEntry {
  id: string;
  ownerId: string;
  accountId: string;
  amount: number;
  monthKey: string;
  creditedDate: string;
  note: string;
}

export interface AccountWithBalance extends BankAccount {
  currentBalance: number;
  monthSpend: number;
  monthIncome: number;
}

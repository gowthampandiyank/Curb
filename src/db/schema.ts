import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().default(''),
  displayName: text('display_name').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  monthlySalaryTarget: doublePrecision('monthly_salary_target').notNull().default(85000),
  currency: text('currency').notNull().default('INR'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const bankAccounts = pgTable(
  'bank_accounts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    accountType: text('account_type').notNull(),
    openingBalance: doublePrecision('opening_balance').notNull().default(0),
    monthlyBudget: doublePrecision('monthly_budget').notNull().default(0),
    color: text('color').notNull().default('lavender'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_bank_accounts_user_id').on(table.userId)],
);

export const transactions = pgTable(
  'transactions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    accountId: text('account_id')
      .notNull()
      .references(() => bankAccounts.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    amount: doublePrecision('amount').notNull(),
    type: text('type').notNull(),
    category: text('category').notNull(),
    paymentMode: text('payment_mode').notNull(),
    date: text('date').notNull(),
    monthKey: text('month_key').notNull(),
    note: text('note').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_transactions_user_id').on(table.userId),
    index('idx_transactions_user_month').on(table.userId, table.monthKey),
    index('idx_transactions_account_id').on(table.accountId),
  ],
);

export const salaryEntries = pgTable(
  'salary_entries',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.uid, { onDelete: 'cascade' }),
    accountId: text('account_id')
      .notNull()
      .references(() => bankAccounts.id, { onDelete: 'cascade' }),
    amount: doublePrecision('amount').notNull(),
    monthKey: text('month_key').notNull(),
    creditedDate: text('credited_date').notNull(),
    note: text('note').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_salary_entries_user_id').on(table.userId)],
);

export const userSecurityProfiles = pgTable('user_security_profiles', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull().unique(),
  registeredLoginEmail: text('registered_login_email').notNull(),
  expectedBankAccountEmail: text('expected_bank_account_email').notNull(),
  authProvider: text('auth_provider').notNull().default('google'),
  passwordHash: text('password_hash'),
  securityQuestion: text('security_question'),
  securityAnswerHash: text('security_answer_hash'),
  totpSecretEnc: text('totp_secret_enc'),
  totpPendingSecretEnc: text('totp_pending_secret_enc'),
  totpEnabled: boolean('totp_enabled').notNull().default(false),
  recoveryCodeHashes: text('recovery_code_hashes'),
  singleDeviceOnly: boolean('single_device_only').notNull().default(true),
  failedAttempts: integer('failed_attempts').notNull().default(0),
  lockedUntil: timestamp('locked_until'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const activeSessions = pgTable(
  'active_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    email: text('email').notNull(),
    deviceId: text('device_id').notNull(),
    browserSessionId: text('browser_session_id').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    status: text('status').notNull().default('pending_checks'), // pending_checks | active | locked | revoked | blocked
    captchaVerified: boolean('captcha_verified').notNull().default(false),
    questionVerified: boolean('question_verified').notNull().default(false),
    totpVerified: boolean('totp_verified').notNull().default(false),
    elevatedUntil: timestamp('elevated_until'),
    userAgentSummary: text('user_agent_summary').notNull().default('Browser'),
    lastActiveAt: timestamp('last_active_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_active_sessions_user_id').on(table.userId),
    index('idx_active_sessions_status').on(table.status),
  ],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    eventType: text('event_type').notNull(),
    severity: text('severity').notNull().default('info'), // info | warning | critical
    detail: text('detail').notNull(),
    deviceSummary: text('device_summary').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_audit_logs_user_id').on(table.userId),
    index('idx_audit_logs_created_at').on(table.createdAt),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  accounts: many(bankAccounts),
  transactions: many(transactions),
  salaries: many(salaryEntries),
}));

export const bankAccountsRelations = relations(bankAccounts, ({ one, many }) => ({
  user: one(users, {
    fields: [bankAccounts.userId],
    references: [users.uid],
  }),
  transactions: many(transactions),
  salaries: many(salaryEntries),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, {
    fields: [transactions.userId],
    references: [users.uid],
  }),
  account: one(bankAccounts, {
    fields: [transactions.accountId],
    references: [bankAccounts.id],
  }),
}));

export const salaryEntriesRelations = relations(salaryEntries, ({ one }) => ({
  user: one(users, {
    fields: [salaryEntries.userId],
    references: [users.uid],
  }),
  account: one(bankAccounts, {
    fields: [salaryEntries.accountId],
    references: [bankAccounts.id],
  }),
}));

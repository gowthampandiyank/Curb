import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { bankAccounts, salaryEntries, transactions, users } from './schema.ts';
import { createSampleData } from '../data/sampleData.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface UpsertUserInput {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
}

export interface AccountInput {
  id: string;
  name: string;
  accountType: string;
  openingBalance: number;
  monthlyBudget: number;
  color: string;
}

export interface TransactionInput {
  id: string;
  accountId: string;
  title: string;
  amount: number;
  type: string;
  category: string;
  paymentMode: string;
  date: string;
  monthKey: string;
  note: string;
}

export interface SalaryInput {
  id: string;
  accountId: string;
  amount: number;
  monthKey: string;
  creditedDate: string;
  note: string;
}

export async function upsertUser(input: UpsertUserInput) {
  try {
    const [row] = await db
      .insert(users)
      .values({
        uid: input.uid,
        email: input.email.slice(0, 254),
        displayName: input.displayName.slice(0, 100),
        photoUrl: input.photoUrl.slice(0, 500),
        monthlySalaryTarget: 85000,
        currency: 'INR',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: input.email.slice(0, 254),
          displayName: input.displayName.slice(0, 100),
          photoUrl: input.photoUrl.slice(0, 500),
          updatedAt: new Date(),
        },
      })
      .returning();
    return row;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to sync user profile.', { cause: error });
  }
}

export async function updateMonthlySalaryTarget(uid: string, monthlySalaryTarget: number) {
  try {
    const [row] = await db
      .update(users)
      .set({ monthlySalaryTarget, updatedAt: new Date() })
      .where(eq(users.uid, uid))
      .returning();
    return row;
  } catch (error) {
    console.error('Database preference update failed:', error);
    throw new Error('Failed to update salary target.', { cause: error });
  }
}

export async function getBootstrapData(uid: string) {
  try {
    const [userRow] = await db.select().from(users).where(eq(users.uid, uid));
    const [accountRows, transactionRows, salaryRows] = await Promise.all([
      db.select().from(bankAccounts).where(eq(bankAccounts.userId, uid)),
      db
        .select()
        .from(transactions)
        .where(eq(transactions.userId, uid))
        .orderBy(desc(transactions.date), desc(transactions.createdAt)),
      db
        .select()
        .from(salaryEntries)
        .where(eq(salaryEntries.userId, uid))
        .orderBy(desc(salaryEntries.monthKey), desc(salaryEntries.creditedDate)),
    ]);

    return {
      monthlySalaryTarget: userRow?.monthlySalaryTarget ?? 85000,
      accounts: accountRows.map((a) => ({
        id: a.id,
        ownerId: a.userId,
        name: a.name,
        accountType: a.accountType,
        openingBalance: a.openingBalance,
        monthlyBudget: a.monthlyBudget,
        color: a.color,
      })),
      transactions: transactionRows.map((t) => ({
        id: t.id,
        ownerId: t.userId,
        accountId: t.accountId,
        title: t.title,
        amount: t.amount,
        type: t.type,
        category: t.category,
        paymentMode: t.paymentMode,
        date: t.date,
        monthKey: t.monthKey,
        note: t.note,
      })),
      salaries: salaryRows.map((s) => ({
        id: s.id,
        ownerId: s.userId,
        accountId: s.accountId,
        amount: s.amount,
        monthKey: s.monthKey,
        creditedDate: s.creditedDate,
        note: s.note,
      })),
    };
  } catch (error) {
    console.error('Database bootstrap query failed:', error);
    throw new Error('Failed to load your financial data.', { cause: error });
  }
}

export async function createAccount(uid: string, input: AccountInput) {
  try {
    const [row] = await db
      .insert(bankAccounts)
      .values({
        id: input.id,
        userId: uid,
        name: input.name,
        accountType: input.accountType,
        openingBalance: input.openingBalance,
        monthlyBudget: input.monthlyBudget,
        color: input.color,
      })
      .returning();
    return {
      id: row.id,
      ownerId: row.userId,
      name: row.name,
      accountType: row.accountType,
      openingBalance: row.openingBalance,
      monthlyBudget: row.monthlyBudget,
      color: row.color,
    };
  } catch (error) {
    console.error('Database createAccount failed:', error);
    throw new Error('Failed to create bank account.', { cause: error });
  }
}

export async function updateAccount(uid: string, id: string, input: Omit<AccountInput, 'id'>) {
  try {
    const [row] = await db
      .update(bankAccounts)
      .set({
        name: input.name,
        accountType: input.accountType,
        openingBalance: input.openingBalance,
        monthlyBudget: input.monthlyBudget,
        color: input.color,
        updatedAt: new Date(),
      })
      .where(and(eq(bankAccounts.id, id), eq(bankAccounts.userId, uid)))
      .returning();
    if (!row) {
      throw new HttpError(404, 'Bank account not found.');
    }
    return {
      id: row.id,
      ownerId: row.userId,
      name: row.name,
      accountType: row.accountType,
      openingBalance: row.openingBalance,
      monthlyBudget: row.monthlyBudget,
      color: row.color,
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Database updateAccount failed:', error);
    throw new Error('Failed to update bank account.', { cause: error });
  }
}

export async function deleteAccount(uid: string, id: string) {
  try {
    const [row] = await db
      .delete(bankAccounts)
      .where(and(eq(bankAccounts.id, id), eq(bankAccounts.userId, uid)))
      .returning();
    if (!row) {
      throw new HttpError(404, 'Bank account not found.');
    }
    return { deletedId: row.id };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Database deleteAccount failed:', error);
    throw new Error('Failed to delete bank account.', { cause: error });
  }
}

async function ensureAccountOwnedByUser(uid: string, accountId: string) {
  const [acc] = await db
    .select({ id: bankAccounts.id })
    .from(bankAccounts)
    .where(and(eq(bankAccounts.id, accountId), eq(bankAccounts.userId, uid)));
  if (!acc) {
    throw new HttpError(400, 'Selected bank account does not exist.');
  }
}

export async function createTransaction(uid: string, input: TransactionInput) {
  try {
    await ensureAccountOwnedByUser(uid, input.accountId);
    const [row] = await db
      .insert(transactions)
      .values({
        id: input.id,
        userId: uid,
        accountId: input.accountId,
        title: input.title,
        amount: input.amount,
        type: input.type,
        category: input.category,
        paymentMode: input.paymentMode,
        date: input.date,
        monthKey: input.monthKey,
        note: input.note,
      })
      .returning();
    return {
      id: row.id,
      ownerId: row.userId,
      accountId: row.accountId,
      title: row.title,
      amount: row.amount,
      type: row.type,
      category: row.category,
      paymentMode: row.paymentMode,
      date: row.date,
      monthKey: row.monthKey,
      note: row.note,
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Database createTransaction failed:', error);
    throw new Error('Failed to save transaction.', { cause: error });
  }
}

export async function updateTransaction(
  uid: string,
  id: string,
  input: Omit<TransactionInput, 'id'>,
) {
  try {
    await ensureAccountOwnedByUser(uid, input.accountId);
    const [row] = await db
      .update(transactions)
      .set({
        accountId: input.accountId,
        title: input.title,
        amount: input.amount,
        type: input.type,
        category: input.category,
        paymentMode: input.paymentMode,
        date: input.date,
        monthKey: input.monthKey,
        note: input.note,
        updatedAt: new Date(),
      })
      .where(and(eq(transactions.id, id), eq(transactions.userId, uid)))
      .returning();
    if (!row) {
      throw new HttpError(404, 'Transaction not found.');
    }
    return {
      id: row.id,
      ownerId: row.userId,
      accountId: row.accountId,
      title: row.title,
      amount: row.amount,
      type: row.type,
      category: row.category,
      paymentMode: row.paymentMode,
      date: row.date,
      monthKey: row.monthKey,
      note: row.note,
    };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Database updateTransaction failed:', error);
    throw new Error('Failed to update transaction.', { cause: error });
  }
}

export async function deleteTransaction(uid: string, id: string) {
  try {
    const [row] = await db
      .delete(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, uid)))
      .returning();
    if (!row) {
      throw new HttpError(404, 'Transaction not found.');
    }
    return { deletedId: row.id };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Database deleteTransaction failed:', error);
    throw new Error('Failed to delete transaction.', { cause: error });
  }
}

export async function createSalaryCredit(
  uid: string,
  salaryInput: SalaryInput,
  txId: string,
) {
  try {
    await ensureAccountOwnedByUser(uid, salaryInput.accountId);
    return await db.transaction(async (tx) => {
      const [sal] = await tx
        .insert(salaryEntries)
        .values({
          id: salaryInput.id,
          userId: uid,
          accountId: salaryInput.accountId,
          amount: salaryInput.amount,
          monthKey: salaryInput.monthKey,
          creditedDate: salaryInput.creditedDate,
          note: salaryInput.note,
        })
        .returning();

      const [ledgerTx] = await tx
        .insert(transactions)
        .values({
          id: txId,
          userId: uid,
          accountId: salaryInput.accountId,
          title: 'Monthly Salary',
          amount: salaryInput.amount,
          type: 'income',
          category: 'Salary',
          paymentMode: 'Bank',
          date: salaryInput.creditedDate,
          monthKey: salaryInput.monthKey,
          note: salaryInput.note || 'Monthly salary credit',
        })
        .returning();

      await tx
        .update(users)
        .set({ monthlySalaryTarget: salaryInput.amount, updatedAt: new Date() })
        .where(eq(users.uid, uid));

      return {
        salary: {
          id: sal.id,
          ownerId: sal.userId,
          accountId: sal.accountId,
          amount: sal.amount,
          monthKey: sal.monthKey,
          creditedDate: sal.creditedDate,
          note: sal.note,
        },
        transaction: {
          id: ledgerTx.id,
          ownerId: ledgerTx.userId,
          accountId: ledgerTx.accountId,
          title: ledgerTx.title,
          amount: ledgerTx.amount,
          type: ledgerTx.type,
          category: ledgerTx.category,
          paymentMode: ledgerTx.paymentMode,
          date: ledgerTx.date,
          monthKey: ledgerTx.monthKey,
          note: ledgerTx.note,
        },
      };
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Database createSalaryCredit failed:', error);
    throw new Error('Failed to log salary credit.', { cause: error });
  }
}

export async function deleteSalaryEntry(uid: string, id: string) {
  try {
    const [row] = await db
      .delete(salaryEntries)
      .where(and(eq(salaryEntries.id, id), eq(salaryEntries.userId, uid)))
      .returning();
    if (!row) {
      throw new HttpError(404, 'Salary entry not found.');
    }
    return { deletedId: row.id };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error('Database deleteSalaryEntry failed:', error);
    throw new Error('Failed to delete salary entry.', { cause: error });
  }
}

export async function seedSampleDataForUser(uid: string) {
  try {
    const existingAccounts = await db
      .select({ id: bankAccounts.id })
      .from(bankAccounts)
      .where(eq(bankAccounts.userId, uid));

    if (existingAccounts.length > 0) {
      return getBootstrapData(uid);
    }

    const sample = createSampleData(uid);
    const idPrefix = uid.slice(0, 8).replace(/[^a-zA-Z0-9]/g, '');

    await db.transaction(async (tx) => {
      const accountIdMap = new Map<string, string>();
      for (const acc of sample.accounts) {
        const scopedId = `${acc.id}_${idPrefix}_${Date.now().toString(36).slice(-4)}`;
        accountIdMap.set(acc.id, scopedId);
        await tx
          .insert(bankAccounts)
          .values({
            id: scopedId,
            userId: uid,
            name: acc.name,
            accountType: acc.accountType,
            openingBalance: acc.openingBalance,
            monthlyBudget: acc.monthlyBudget,
            color: acc.color,
          })
          .onConflictDoNothing();
      }

      for (const sal of sample.salaries) {
        const scopedId = `${sal.id}_${idPrefix}`;
        await tx
          .insert(salaryEntries)
          .values({
            id: scopedId,
            userId: uid,
            accountId: accountIdMap.get(sal.accountId)!,
            amount: sal.amount,
            monthKey: sal.monthKey,
            creditedDate: sal.creditedDate,
            note: sal.note,
          })
          .onConflictDoNothing();
      }

      for (const item of sample.transactions) {
        const scopedId = `${item.id}_${idPrefix}`;
        await tx
          .insert(transactions)
          .values({
            id: scopedId,
            userId: uid,
            accountId: accountIdMap.get(item.accountId)!,
            title: item.title,
            amount: item.amount,
            type: item.type,
            category: item.category,
            paymentMode: item.paymentMode,
            date: item.date,
            monthKey: item.monthKey,
            note: item.note,
          })
          .onConflictDoNothing();
      }

      await tx
        .update(users)
        .set({ monthlySalaryTarget: 85000, updatedAt: new Date() })
        .where(eq(users.uid, uid));
    });

    return getBootstrapData(uid);
  } catch (error) {
    console.error('Database seedSampleData failed:', error);
    throw new Error('Failed to load sample data.', { cause: error });
  }
}

import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  HttpError,
  createAccount,
  createSalaryCredit,
  createTransaction,
  deleteAccount,
  deleteSalaryEntry,
  deleteTransaction,
  getBootstrapData,
  seedSampleDataForUser,
  updateAccount,
  updateMonthlySalaryTarget,
  updateTransaction,
  upsertUser,
} from './src/db/finance.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createSecurityRouter,
  requireStepUp2FA,
  type CurbSessionRequest,
} from './src/routes/security.ts';
import { recordAuditLog } from './src/db/security.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DATE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_MONTH = /^\d{4}-\d{2}$/;
const ACCOUNT_TYPES = new Set(['bank', 'savings', 'cash_upi', 'card']);
const COLORS = new Set(['lavender', 'yellow', 'mint', 'sky']);
const TX_TYPES = new Set(['expense', 'income']);
const CATEGORIES = new Set(['Rent', 'Food', 'Bills', 'Travel', 'Shopping', 'Salary', 'Misc']);
const PAYMENT_MODES = new Set(['UPI', 'Card', 'Cash', 'Bank']);

function makeScopedId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function handleApiError(res: express.Response, error: unknown, fallback: string): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const message = error instanceof Error ? error.message : fallback;
  res.status(500).json({ error: message });
}

function validateAccountPayload(body: Record<string, unknown>) {
  const name = typeof body['name'] === 'string' ? body['name'].trim() : '';
  const accountType = typeof body['accountType'] === 'string' ? body['accountType'] : '';
  const openingBalance = Number(body['openingBalance']);
  const monthlyBudget = Number(body['monthlyBudget']);
  const color = typeof body['color'] === 'string' ? body['color'] : '';

  if (!name || name.length > 60) {
    throw new HttpError(400, 'Account name must be between 1 and 60 characters.');
  }
  if (!ACCOUNT_TYPES.has(accountType)) {
    throw new HttpError(400, 'Invalid account type.');
  }
  if (!Number.isFinite(openingBalance) || openingBalance < -100000000 || openingBalance > 1000000000) {
    throw new HttpError(400, 'Invalid opening balance.');
  }
  if (!Number.isFinite(monthlyBudget) || monthlyBudget < 0 || monthlyBudget > 1000000000) {
    throw new HttpError(400, 'Invalid monthly budget.');
  }
  if (!COLORS.has(color)) {
    throw new HttpError(400, 'Invalid accent color.');
  }
  return { name, accountType, openingBalance, monthlyBudget, color };
}

function validateTransactionPayload(body: Record<string, unknown>) {
  const accountId = typeof body['accountId'] === 'string' ? body['accountId'].trim() : '';
  const title = typeof body['title'] === 'string' ? body['title'].trim() : '';
  const amount = Number(body['amount']);
  const type = typeof body['type'] === 'string' ? body['type'] : '';
  const category = typeof body['category'] === 'string' ? body['category'] : '';
  const paymentMode = typeof body['paymentMode'] === 'string' ? body['paymentMode'] : '';
  const date = typeof body['date'] === 'string' ? body['date'].trim() : '';
  const note = typeof body['note'] === 'string' ? body['note'].trim() : '';

  if (!VALID_ID.test(accountId)) {
    throw new HttpError(400, 'Please select a valid bank account.');
  }
  if (!title || title.length > 80) {
    throw new HttpError(400, 'Title must be between 1 and 80 characters.');
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
    throw new HttpError(400, 'Amount must be greater than zero.');
  }
  if (!TX_TYPES.has(type)) {
    throw new HttpError(400, 'Invalid transaction type.');
  }
  if (!CATEGORIES.has(category)) {
    throw new HttpError(400, 'Invalid category.');
  }
  if (!PAYMENT_MODES.has(paymentMode)) {
    throw new HttpError(400, 'Invalid payment mode.');
  }
  if (!VALID_DATE.test(date)) {
    throw new HttpError(400, 'Date must be in YYYY-MM-DD format.');
  }
  if (note.length > 240) {
    throw new HttpError(400, 'Note cannot exceed 240 characters.');
  }
  const monthKey = date.slice(0, 7);
  return { accountId, title, amount, type, category, paymentMode, date, monthKey, note };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/security', createSecurityRouter());

  const getGeminiClient = () => {
    const apiKey = process.env['GEMINI_API_KEY'];
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return null;
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  };

  app.post('/api/ai/advisor', requireStepUp2FA, async (req: CurbSessionRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to generate live AI financial plans.',
      });
      return;
    }

    try {
      const snapshot = req.body?.snapshot;
      if (!snapshot || typeof snapshot !== 'object') {
        res.status(400).json({ error: 'Financial summary snapshot is required.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are Curb, a calm, pragmatic Indian personal finance and spending self-control coach. ' +
          'Analyze the supplied INR JSON snapshot and return concise, actionable guidance with realistic ₹ amounts. ' +
          'Prioritize overdue/missed EMIs and high-interest credit card dues first, set concrete daily impulse-spend guardrails, ' +
          'and build a balanced salary allocation covering needs, family bills, debt payoff, and savings.',
        input: `Analyze this user financial snapshot (all currency in INR ₹):\n${JSON.stringify(snapshot)}`,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              selfControlGuardrails: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    action: { type: 'string' },
                    dailyLimitINR: { type: 'number' },
                  },
                  required: ['title', 'action'],
                },
              },
              payoffOrder: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    priority: { type: 'integer' },
                    title: { type: 'string' },
                    amount: { type: 'number' },
                    reason: { type: 'string' },
                  },
                  required: ['priority', 'title', 'amount', 'reason'],
                },
              },
              salaryAllocation: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    bucket: { type: 'string' },
                    percentage: { type: 'number' },
                    amount: { type: 'number' },
                    note: { type: 'string' },
                  },
                  required: ['bucket', 'percentage', 'amount', 'note'],
                },
              },
            },
            required: ['summary', 'selfControlGuardrails', 'payoffOrder', 'salaryAllocation'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }
      const parsed = JSON.parse(raw);
      await recordAuditLog({
        userId: req.curbProfile!.userId,
        eventType: 'ai_query',
        severity: 'info',
        detail: 'Generated structured AI Advisor financial plan (server proxy, 2FA verified).',
        deviceSummary: req.curbSession!.userAgentSummary,
      });
      res.json({
        plan: {
          ...parsed,
          generatedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error('Gemini advisor error:', error);
      const msg = error instanceof Error ? error.message : 'Unable to generate AI advice.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/chat', requireStepUp2FA, async (req: CurbSessionRequest, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to chat with Curb AI Advisor.',
      });
      return;
    }

    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const snapshot = req.body?.snapshot;
      if (!question) {
        res.status(400).json({ error: 'Please enter a question.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are Curb, a concise Indian personal finance self-control advisor. Always quote exact ₹ figures from the provided snapshot. ' +
          'Answer directly in 2-5 short, practical sentences or compact bullet lines. Warn clearly if overdue EMIs or credit card dues should be cleared before discretionary spending.',
        input: `Financial Snapshot (INR):\n${JSON.stringify(snapshot ?? {})}\n\nUser Question: ${question.slice(0, 800)}`,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Gemini returned an empty reply.' });
        return;
      }
      await recordAuditLog({
        userId: req.curbProfile!.userId,
        eventType: 'ai_query',
        severity: 'info',
        detail: 'Completed AI Advisor Q&A prompt (server proxy, redacted).',
        deviceSummary: req.curbSession!.userAgentSummary,
      });
      res.json({ reply });
    } catch (error) {
      console.error('Gemini chat error:', error);
      const msg = error instanceof Error ? error.message : 'Unable to get AI response.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      await upsertUser({
        uid,
        email: req.user!.email ?? '',
        displayName: req.user!.name ?? req.user!.email?.split('@')[0] ?? 'FinFlow User',
        photoUrl: req.user!.picture ?? '',
      });
      const data = await getBootstrapData(uid);
      res.json(data);
    } catch (error) {
      handleApiError(res, error, 'Failed to load data.');
    }
  });

  app.patch('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const target = Number(req.body?.monthlySalaryTarget);
      if (!Number.isFinite(target) || target < 0 || target > 1000000000) {
        throw new HttpError(400, 'Salary target must be a valid non-negative number.');
      }
      await upsertUser({
        uid,
        email: req.user!.email ?? '',
        displayName: req.user!.name ?? 'FinFlow User',
        photoUrl: req.user!.picture ?? '',
      });
      const row = await updateMonthlySalaryTarget(uid, target);
      res.json({ monthlySalaryTarget: row?.monthlySalaryTarget ?? target });
    } catch (error) {
      handleApiError(res, error, 'Failed to update preferences.');
    }
  });

  app.post('/api/seed', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      await upsertUser({
        uid,
        email: req.user!.email ?? '',
        displayName: req.user!.name ?? 'FinFlow User',
        photoUrl: req.user!.picture ?? '',
      });
      const data = await seedSampleDataForUser(uid);
      res.json(data);
    } catch (error) {
      handleApiError(res, error, 'Failed to load sample data.');
    }
  });

  app.post('/api/accounts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const payload = validateAccountPayload(req.body ?? {});
      const id = makeScopedId('acc');
      await upsertUser({
        uid,
        email: req.user!.email ?? '',
        displayName: req.user!.name ?? 'FinFlow User',
        photoUrl: req.user!.picture ?? '',
      });
      const account = await createAccount(uid, { id, ...payload });
      res.status(201).json({ account });
    } catch (error) {
      handleApiError(res, error, 'Failed to create bank account.');
    }
  });

  app.put('/api/accounts/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const id = req.params['id'] ?? '';
      if (!VALID_ID.test(id)) {
        throw new HttpError(400, 'Invalid account ID.');
      }
      const payload = validateAccountPayload(req.body ?? {});
      const account = await updateAccount(uid, id, payload);
      res.json({ account });
    } catch (error) {
      handleApiError(res, error, 'Failed to update bank account.');
    }
  });

  app.delete('/api/accounts/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const id = req.params['id'] ?? '';
      if (!VALID_ID.test(id)) {
        throw new HttpError(400, 'Invalid account ID.');
      }
      const result = await deleteAccount(uid, id);
      res.json(result);
    } catch (error) {
      handleApiError(res, error, 'Failed to delete bank account.');
    }
  });

  app.post('/api/transactions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const payload = validateTransactionPayload(req.body ?? {});
      const id = makeScopedId('tx');
      const transaction = await createTransaction(uid, { id, ...payload });
      res.status(201).json({ transaction });
    } catch (error) {
      handleApiError(res, error, 'Failed to create transaction.');
    }
  });

  app.put('/api/transactions/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const id = req.params['id'] ?? '';
      if (!VALID_ID.test(id)) {
        throw new HttpError(400, 'Invalid transaction ID.');
      }
      const payload = validateTransactionPayload(req.body ?? {});
      const transaction = await updateTransaction(uid, id, payload);
      res.json({ transaction });
    } catch (error) {
      handleApiError(res, error, 'Failed to update transaction.');
    }
  });

  app.delete('/api/transactions/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const id = req.params['id'] ?? '';
      if (!VALID_ID.test(id)) {
        throw new HttpError(400, 'Invalid transaction ID.');
      }
      const result = await deleteTransaction(uid, id);
      res.json(result);
    } catch (error) {
      handleApiError(res, error, 'Failed to delete transaction.');
    }
  });

  app.post('/api/salaries', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const accountId = typeof req.body?.accountId === 'string' ? req.body.accountId.trim() : '';
      const amount = Number(req.body?.amount);
      const creditedDate =
        typeof req.body?.creditedDate === 'string' ? req.body.creditedDate.trim() : '';
      const monthKey =
        typeof req.body?.monthKey === 'string' ? req.body.monthKey.trim() : creditedDate.slice(0, 7);
      const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';

      if (!VALID_ID.test(accountId)) {
        throw new HttpError(400, 'Please select a valid bank account.');
      }
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
        throw new HttpError(400, 'Salary amount must be greater than zero.');
      }
      if (!VALID_DATE.test(creditedDate) || !VALID_MONTH.test(monthKey)) {
        throw new HttpError(400, 'Please provide a valid credited date.');
      }
      if (note.length > 200) {
        throw new HttpError(400, 'Note cannot exceed 200 characters.');
      }

      const result = await createSalaryCredit(
        uid,
        {
          id: makeScopedId('sal'),
          accountId,
          amount,
          monthKey,
          creditedDate,
          note,
        },
        makeScopedId('tx'),
      );
      res.status(201).json(result);
    } catch (error) {
      handleApiError(res, error, 'Failed to log salary credit.');
    }
  });

  app.delete('/api/salaries/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const id = req.params['id'] ?? '';
      if (!VALID_ID.test(id)) {
        throw new HttpError(400, 'Invalid salary entry ID.');
      }
      const result = await deleteSalaryEntry(uid, id);
      res.json(result);
    } catch (error) {
      handleApiError(res, error, 'Failed to delete salary entry.');
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env['NODE_ENV'] === 'production' && fs.existsSync(distDir);
  const STATIC_EXT_RE = /\.(?:js|mjs|cjs|css|map|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|eot|json|webmanifest|txt)$/i;

  if (isProd) {
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest'
          ) {
            res.setHeader('Cache-Control', 'no-store, max-age=0');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );

    app.get('*', (req, res) => {
      if (
        req.path.startsWith('/assets/') ||
        req.path.startsWith('/src/') ||
        req.path.startsWith('/@vite/') ||
        STATIC_EXT_RE.test(req.path)
      ) {
        res.status(404).type('text/plain').send('Not found');
        return;
      }
      res.setHeader('Cache-Control', 'no-store, max-age=0');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env['PORT'] ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`FinFlow server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FinFlow server:', err);
  process.exit(1);
});

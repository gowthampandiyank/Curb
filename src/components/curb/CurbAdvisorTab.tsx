import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  PieChart,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useSecurity } from '../../context/SecurityContext';
import { formatINR } from '../../lib/format';
import type { CurbAdvisorPlan } from '../../types/curb';

const SUGGESTED_PROMPTS = [
  'Can I afford ₹2,500 on dining today?',
  'How should I clear my missed EMI first?',
  'Where should I cut impulse spending this month?',
  'Is my credit card utilization safe right now?',
];

const BUCKET_COLORS = ['#C4A5F5', '#F7D469', '#63C5F2', '#5EE3A1', '#F9A8D4'];

export const CurbAdvisorTab: React.FC = () => {
  const {
    state,
    monthSalary,
    mtdSpend,
    netSavings,
    totalBankBalance,
    totalCreditOutstanding,
    overdueCount,
    overdueAmount,
    buildAiSnapshot,
    setAdvisorPlan,
    addChatMessage,
    clearChat,
  } = useCurb();

  const { securityFetch, requireStepUp } = useSecurity();

  const [planLoading, setPlanLoading] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [aiConsented, setAiConsented] = useState<boolean>(() => {
    try {
      return localStorage.getItem('curb_ai_consent_v1') === 'accepted';
    } catch {
      return false;
    }
  });
  const chatEndRef = useRef<HTMLDivElement>(null);

  const acceptAiConsent = () => {
    setAiConsented(true);
    try {
      localStorage.setItem('curb_ai_consent_v1', 'accepted');
    } catch {
      // ignore
    }
  };

  const plan = state.lastAdvisorPlan;

  const runGeneratePlan = async () => {
    setPlanLoading(true);
    setPlanError(null);
    try {
      const res = await securityFetch('/api/ai/advisor', {
        method: 'POST',
        body: JSON.stringify({ snapshot: buildAiSnapshot() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        plan?: CurbAdvisorPlan;
        error?: string;
      };
      if (!res.ok || !data.plan) {
        setPlanError(
          data.error || `AI Advisor request failed (${res.status}). Check Settings > Secrets.`,
        );
        return;
      }
      setAdvisorPlan(data.plan);
    } catch {
      setPlanError('Network error while contacting Curb AI Advisor. Please try again.');
    } finally {
      setPlanLoading(false);
    }
  };

  const handleGeneratePlan = () => {
    if (!aiConsented) {
      setPlanError('Please accept the Gemini data-sharing notice above before generating a plan.');
      return;
    }
    requireStepUp('run the AI financial action plan', () => {
      void runGeneratePlan();
    });
  };

  const runSendQuestion = async (q: string) => {
    setQuestion('');
    setChatError(null);
    addChatMessage({ role: 'user', text: q });
    setChatLoading(true);
    try {
      const res = await securityFetch('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ question: q, snapshot: buildAiSnapshot() }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setChatError(
          data.error || `Chat request failed (${res.status}). Check Settings > Secrets.`,
        );
        return;
      }
      addChatMessage({ role: 'assistant', text: data.reply });
      window.setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } catch {
      setChatError('Network error while contacting Curb AI Advisor.');
    } finally {
      setChatLoading(false);
    }
  };

  const sendQuestion = (raw: string) => {
    const q = raw.trim();
    if (!q || chatLoading) return;
    if (!aiConsented) {
      setChatError('Please accept the Gemini data-sharing notice above before asking a question.');
      return;
    }
    requireStepUp('send a prompt to Curb AI Advisor', () => {
      void runSendQuestion(q);
    });
  };

  return (
    <div className="space-y-4">
      {/* Header + Snapshot Context */}
      <section className="bento-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#C4A5F5]/15 text-[#C4A5F5]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[#F5F5F7]">Curb AI Self-Control Advisor</h2>
              <p className="mt-0.5 text-xs text-[#9A9AA6]">
                Generates a structured INR payoff order, daily spending guardrails, and salary allocation from your live snapshot.
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#F7D469]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                Not financial advice
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={planLoading || !aiConsented}
            onClick={handleGeneratePlan}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-50"
          >
            {planLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {plan ? 'Regenerate Action Plan' : 'Generate Action Plan'}
          </button>
        </div>

        {/* First-use Gemini consent note */}
        {!aiConsented && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C4A5F5]/40 bg-[#1A1A20] px-4 py-3 text-xs text-[#F5F5F7]">
            <span className="flex items-start gap-2 max-w-2xl">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C4A5F5]" />
              <span>
                Your questions and financial summaries are sent to Gemini to generate advice.
              </span>
            </span>
            <button
              type="button"
              onClick={acceptAiConsent}
              className="min-h-[44px] rounded-full bg-[#C4A5F5] px-4 py-2 text-xs font-semibold text-[#09090B] transition hover:-translate-y-0.5"
            >
              I Understand &amp; Continue
            </button>
          </div>
        )}

        {/* Live snapshot strip */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl bg-[#1A1A20] px-3 py-2">
            <span className="text-[10px] text-[#7F7F8A]">Salary</span>
            <p className="text-sm font-semibold text-white tabular-nums">{formatINR(monthSalary)}</p>
          </div>
          <div className="rounded-xl bg-[#1A1A20] px-3 py-2">
            <span className="text-[10px] text-[#7F7F8A]">Bank Cash</span>
            <p className="text-sm font-semibold text-[#5EE3A1] tabular-nums">
              {formatINR(totalBankBalance)}
            </p>
          </div>
          <div className="rounded-xl bg-[#1A1A20] px-3 py-2">
            <span className="text-[10px] text-[#7F7F8A]">MTD Spend</span>
            <p className="text-sm font-semibold text-white tabular-nums">{formatINR(mtdSpend)}</p>
          </div>
          <div className="rounded-xl bg-[#1A1A20] px-3 py-2">
            <span className="text-[10px] text-[#7F7F8A]">Net Savings</span>
            <p
              className={`text-sm font-semibold tabular-nums ${
                netSavings >= 0 ? 'text-[#5EE3A1]' : 'text-red-300'
              }`}
            >
              {formatINR(netSavings)}
            </p>
          </div>
          <div className="rounded-xl bg-[#1A1A20] px-3 py-2">
            <span className="text-[10px] text-[#7F7F8A]">Card Due</span>
            <p className="text-sm font-semibold text-[#F7D469] tabular-nums">
              {formatINR(totalCreditOutstanding)}
            </p>
          </div>
          <div className="rounded-xl bg-[#1A1A20] px-3 py-2">
            <span className="text-[10px] text-[#7F7F8A]">Overdue ({overdueCount})</span>
            <p
              className={`text-sm font-semibold tabular-nums ${
                overdueCount > 0 ? 'text-red-300' : 'text-[#5EE3A1]'
              }`}
            >
              {formatINR(overdueAmount)}
            </p>
          </div>
        </div>

        {planError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-red-500/35 bg-red-500/[0.06] p-4 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <div>
              <p className="font-semibold text-red-200">Unable to generate live AI plan</p>
              <p className="mt-0.5 text-red-300/90">{planError}</p>
            </div>
          </div>
        )}
      </section>

      {/* Structured Plan Grid */}
      {plan && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <section className="bento-card p-5 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Executive Summary</h3>
              <span className="text-[11px] text-[#7F7F8A]">
                Updated {new Date(plan.generatedAt).toLocaleString('en-IN')}
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#D4D4D8]">{plan.summary}</p>
          </section>

          <section className="bento-card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 text-[#C4A5F5]" />
              Self-Control Guardrails
            </h3>
            <div className="space-y-2.5">
              {plan.selfControlGuardrails.map((g, i) => (
                <div
                  key={`${g.title}-${i}`}
                  className="rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-white">{g.title}</p>
                    {typeof g.dailyLimitINR === 'number' && g.dailyLimitINR > 0 && (
                      <span className="shrink-0 rounded-full bg-[#F7D469]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F7D469] tabular-nums">
                        Max {formatINR(g.dailyLimitINR)}/day
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">{g.action}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="bento-card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <Target className="h-4 w-4 text-[#F7D469]" />
              Prioritized Payoff Order
            </h3>
            <div className="space-y-2.5">
              {plan.payoffOrder
                .slice()
                .sort((a, b) => a.priority - b.priority)
                .map((item, i) => (
                  <div
                    key={`${item.title}-${i}`}
                    className="flex items-start gap-3 rounded-2xl border border-[#24242C] bg-[#1A1A20] p-3.5"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#C4A5F5] text-xs font-bold text-[#09090B]">
                      {item.priority}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                        <span className="shrink-0 text-sm font-bold text-[#F7D469] tabular-nums">
                          {formatINR(item.amount)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#A1A1AA]">{item.reason}</p>
                    </div>
                  </div>
                ))}
            </div>
          </section>

          <section className="bento-card p-5 lg:col-span-2">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
              <PieChart className="h-4 w-4 text-[#5EE3A1]" />
              Monthly Salary Allocation
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              {plan.salaryAllocation.map((b, i) => {
                const hex = BUCKET_COLORS[i % BUCKET_COLORS.length];
                return (
                  <div
                    key={`${b.bucket}-${i}`}
                    className="rounded-2xl border border-[#24242C] bg-[#1A1A20] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{b.bucket}</span>
                      <span className="text-xs font-bold tabular-nums" style={{ color: hex }}>
                        {Math.round(b.percentage)}%
                      </span>
                    </div>
                    <p className="mt-1 text-xl font-bold text-white tabular-nums">
                      {formatINR(b.amount)}
                    </p>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#1E1E24]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.max(4, b.percentage))}%`,
                          backgroundColor: hex,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[#8E8E9A]">{b.note}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Interactive Q&A Chat */}
      <section className="bento-card p-5 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Ask Curb Anything</h3>
            <p className="text-xs text-[#8E8E9A]">
              Quick affordability checks backed by your live INR balances and overdue dues.
            </p>
          </div>
          {state.chatMessages.length > 0 && (
            <button
              type="button"
              onClick={clearChat}
              className="inline-flex items-center gap-1 rounded-full border border-[#24242C] px-3 py-1 text-xs text-[#8E8E9A] hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              Clear chat
            </button>
          )}
        </div>

        {/* Suggested Prompts */}
        <div className="mb-4 flex flex-wrap gap-2">
          {SUGGESTED_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              disabled={chatLoading}
              onClick={() => sendQuestion(p)}
              className="rounded-full border border-[#24242C] bg-[#1A1A20] px-3 py-1.5 text-xs text-[#D4D4D8] transition hover:border-[#C4A5F5]/50 hover:text-white disabled:opacity-50"
            >
              {p}
            </button>
          ))}
        </div>

        {/* Chat Feed */}
        <div className="max-h-80 space-y-2.5 overflow-y-auto rounded-2xl border border-[#24242C] bg-[#050507] p-4">
          {state.chatMessages.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#71717A]">
              Ask a question above — for example, &ldquo;Can I afford ₹2,500 today?&rdquo;
            </p>
          ) : (
            state.chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#C4A5F5] text-[#09090B]'
                      : 'border border-[#24242C] bg-[#1A1A20] text-[#E4E4E7]'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}
          {chatLoading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#24242C] bg-[#1A1A20] px-4 py-2.5 text-xs text-[#A1A1AA]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C4A5F5]" />
                Thinking with your snapshot...
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {chatError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/[0.06] px-3 py-2 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
            <span>{chatError}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuestion(question);
          }}
          className="mt-3 flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask e.g. Can I spend ₹1,800 on shoes this weekend?"
            className="flex-1 rounded-full border border-[#24242C] bg-[#1A1A20] px-4 py-2.5 text-sm text-white placeholder-[#686875] outline-none focus:border-[#C4A5F5]"
          />
          <button
            type="submit"
            disabled={chatLoading || !question.trim()}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#09090B] transition hover:bg-[#E4E4E7] disabled:opacity-40"
            aria-label="Send question"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>
    </div>
  );
};

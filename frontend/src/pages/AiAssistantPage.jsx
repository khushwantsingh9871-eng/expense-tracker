import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bot,
  Check,
  CheckCircle2,
  Loader2,
  ReceiptText,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  formatINR,
} from '../constants/expenses';
import { confirmAiExpense, sendAiMessage } from '../services/aiService';
import { getApiErrorMessage } from '../services/api';
import { ErrorAlert } from '../components/StateFeedback';

let msgSeq = 0;
const nextMsgId = (prefix) => {
  msgSeq += 1;
  return `${prefix}-${msgSeq}`;
};

const SUGGESTED_PROMPTS = [
  'How much did I spend this month?',
  'Compare my current month with last month.',
  'What is my highest expense?',
  'How can I save ₹5,000 next month?',
  'Suggest a monthly budget based on my spending.',
  'I spent ₹250 on lunch today using UPI.',
];

const INITIAL_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hi! I am SpendWise AI. Ask me about your actual expenses, get data-backed saving tips, or tell me about a purchase in plain language (for example: "I spent ₹250 on lunch today using UPI") and I will prepare it for your confirmation.',
  pendingExpense: null,
  draftStatus: null,
};

const ExpenseConfirmationCard = ({ draft, status, onConfirm, onCancel, busy }) => {
  const [editable, setEditable] = useState(draft);

  if (status === 'saved') {
    return (
      <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Expense Confirmed & Saved ({formatINR(editable.amount)} — {editable.category})
          </div>
          <Link to="/expenses" className="font-semibold text-emerald-300 underline">
            View in Expenses
          </Link>
        </div>
      </div>
    );
  }

  if (status === 'cancelled') {
    return (
      <div className="mt-3 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2.5 text-xs text-slate-400">
        Draft discarded. Expense was not saved.
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-2xl border border-emerald-500/30 bg-slate-950/90 p-4 shadow-lg">
      <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <ReceiptText className="h-4 w-4" />
          Confirm Expense Entry
        </div>
        <span className="text-[11px] text-slate-400">Review before saving</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Amount (₹)</label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={editable.amount}
            onChange={(e) => setEditable((p) => ({ ...p, amount: Number(e.target.value) }))}
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-emerald-500/60"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Date</label>
          <input
            type="date"
            value={editable.date}
            onChange={(e) => setEditable((p) => ({ ...p, date: e.target.value }))}
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Category</label>
          <select
            value={editable.category}
            onChange={(e) => setEditable((p) => ({ ...p, category: e.target.value }))}
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-slate-400">Payment Method</label>
          <select
            value={editable.paymentMethod}
            onChange={(e) => setEditable((p) => ({ ...p, paymentMethod: e.target.value }))}
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] text-slate-400">Description</label>
          <input
            type="text"
            maxLength={200}
            value={editable.description}
            onChange={(e) => setEditable((p) => ({ ...p, description: e.target.value }))}
            className="w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-white outline-none focus:border-emerald-500/60"
          />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-700 disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onConfirm(editable)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          {busy ? 'Saving...' : 'Confirm & Save Expense'}
        </button>
      </div>
    </div>
  );
};

export const AiAssistantPage = () => {
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    setError('');
    if (!textOverride) setInput('');

    const userMsg = {
      id: nextMsgId('user'),
      role: 'user',
      content: text,
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setSending(true);

    try {
      const res = await sendAiMessage({ message: text, history: historyPayload });
      const assistantMsg = {
        id: nextMsgId('ai'),
        role: 'assistant',
        content: res.reply,
        pendingExpense: res.pendingExpense || null,
        draftStatus: res.pendingExpense ? 'pending' : null,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to reach SpendWise AI right now.'));
    } finally {
      setSending(false);
    }
  };

  const handleConfirmDraft = async (msgId, editedDraft) => {
    setConfirmingId(msgId);
    setError('');

    try {
      const res = await confirmAiExpense(editedDraft);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, draftStatus: 'saved' } : m
        ).concat({
          id: nextMsgId('saved'),
          role: 'assistant',
          content: res.reply,
        })
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save the drafted expense.'));
    } finally {
      setConfirmingId(null);
    }
  };

  const handleCancelDraft = (msgId) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, draftStatus: 'cancelled' } : m))
    );
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-4xl flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-white">
            <Bot className="h-6 w-6 text-emerald-400" />
            AI Financial Assistant
          </h1>
          <p className="mt-0.5 text-sm text-slate-400">
            Powered by your verified SpendWise expense and budget records.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMessages([INITIAL_MESSAGE]);
            setError('');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear Chat
        </button>
      </div>

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => handleSend(prompt)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-500/40 hover:bg-emerald-500/10 hover:text-emerald-200 disabled:opacity-50"
          >
            <Sparkles className="h-3 w-3 text-emerald-400" />
            {prompt}
          </button>
        ))}
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {/* Chat Messages Area */}
      <div className="flex-1 space-y-4 overflow-y-auto rounded-2xl border border-slate-800/90 bg-slate-900/50 p-4 sm:p-5">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  isUser
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : 'bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>

              <div className={`max-w-[85%] ${isUser ? 'text-right' : ''}`}>
                <div
                  className={`inline-block whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? 'bg-emerald-500 font-medium text-slate-950'
                      : 'border border-slate-800 bg-slate-950/80 text-slate-100'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.pendingExpense && (
                  <div className="text-left">
                    <ExpenseConfirmationCard
                      draft={msg.pendingExpense}
                      status={msg.draftStatus}
                      busy={confirmingId === msg.id}
                      onConfirm={(edited) => handleConfirmDraft(msg.id, edited)}
                      onCancel={() => handleCancelDraft(msg.id)}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Bot className="h-4 w-4" />
            </div>
            <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
              Analyzing your financial data...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-2.5"
      >
        <input
          type="text"
          maxLength={1000}
          placeholder='Ask about your spending, saving goals, or say "I spent ₹250 on lunch today using UPI"...'
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-100 placeholder-slate-500 outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send message"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
};

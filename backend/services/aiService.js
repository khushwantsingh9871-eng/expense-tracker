import OpenAI from 'openai';
import Expense, { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../models/Expense.js';
import Budget from '../models/Budget.js';
import {
  formatDateKeyInTimezone,
  getAppTimezone,
  getDatePartsInTimezone,
  getStartOfDayInTimezone,
  parseExpenseDate,
  resolveAnalyticsRange,
} from '../utils/dateHelpers.js';

const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

const normalizeEnum = (value, allowedValues) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  return allowedValues.find((item) => item.toLowerCase() === trimmed) || null;
};

/**
 * OpenAI tool definitions strictly scoped to read-only financial queries
 * and non-destructive expense draft preparation.
 */
const AI_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_spending_summary',
      description:
        'Get the authenticated user spending summary, category breakdown, and comparison against the previous period for daily, weekly, monthly, or yearly timeframes.',
      parameters: {
        type: 'object',
        properties: {
          period: {
            type: 'string',
            enum: ['daily', 'weekly', 'monthly', 'yearly'],
            description: 'Time period granularity.',
          },
          category: {
            type: 'string',
            enum: EXPENSE_CATEGORIES,
            description: 'Optional category filter.',
          },
          date: {
            type: 'string',
            description: 'Optional YYYY-MM-DD date for daily or weekly period.',
          },
          month: {
            type: 'string',
            description: 'Optional YYYY-MM month for monthly period.',
          },
          year: {
            type: 'string',
            description: 'Optional YYYY year for yearly period.',
          },
        },
        required: ['period'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_expenses_list',
      description:
        'Retrieve actual expense transactions for the authenticated user, with optional category, search keyword, date bounds, sorting (by amount or date), and limit. Useful for finding highest expenses or specific transactions.',
      parameters: {
        type: 'object',
        properties: {
          category: { type: 'string', enum: EXPENSE_CATEGORIES },
          search: { type: 'string' },
          startDate: { type: 'string', description: 'YYYY-MM-DD' },
          endDate: { type: 'string', description: 'YYYY-MM-DD' },
          sortBy: { type: 'string', enum: ['date', 'amount'] },
          sortOrder: { type: 'string', enum: ['asc', 'desc'] },
          limit: { type: 'integer', minimum: 1, maximum: 20 },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_budget_status',
      description:
        'Retrieve the authenticated user monthly overall and category budgets with actual spent, remaining amount, utilization percentage, and warning/exceeded status.',
      parameters: {
        type: 'object',
        properties: {
          month: {
            type: 'string',
            description: 'Optional YYYY-MM month. Defaults to current month.',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_spending_trends',
      description:
        'Retrieve monthly spending totals over the last N months to analyze spending habits and suggest realistic savings or budgets.',
      parameters: {
        type: 'object',
        properties: {
          months: {
            type: 'integer',
            minimum: 1,
            maximum: 12,
            description: 'Number of recent months to analyze (default 6).',
          },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'prepare_expense_draft',
      description:
        'Extract and validate an expense entry from the user message to show a structured confirmation card. NEVER saves directly to the database; only returns the draft and identifies any missing fields.',
      parameters: {
        type: 'object',
        properties: {
          amount: { type: 'number', description: 'Amount in Indian Rupees (INR).' },
          category: { type: 'string', enum: EXPENSE_CATEGORIES },
          description: { type: 'string', description: 'Short description or reason for expense.' },
          date: { type: 'string', description: 'YYYY-MM-DD date in Asia/Kolkata timezone.' },
          paymentMethod: { type: 'string', enum: PAYMENT_METHODS },
        },
      },
    },
  },
];

/**
 * Executes a controlled backend tool strictly scoped to the verified userId.
 */
export const executeAiTool = async (toolName, rawArgs, userId, contextState) => {
  const args = rawArgs || {};
  const timeZone = getAppTimezone();

  if (toolName === 'get_spending_summary') {
    const range = resolveAnalyticsRange(
      {
        period: args.period || 'monthly',
        date: args.date,
        month: args.month,
        year: args.year,
      },
      timeZone
    );
    if (!range) {
      return { error: 'Invalid date or period arguments provided.' };
    }

    const categoryFilter = args.category ? normalizeEnum(args.category, EXPENSE_CATEGORIES) : null;
    if (args.category && !categoryFilter) {
      return { error: `Invalid category: ${args.category}` };
    }

    const baseMatch = { user: userId };
    if (categoryFilter) baseMatch.category = categoryFilter;

    const [agg] = await Expense.aggregate([
      {
        $match: {
          ...baseMatch,
          date: { $gte: range.prevStart, $lte: range.end },
        },
      },
      {
        $facet: {
          current: [
            { $match: { date: { $gte: range.start, $lte: range.end } } },
            { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
          ],
          previous: [
            { $match: { date: { $gte: range.prevStart, $lte: range.prevEnd } } },
            { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
          ],
          byCategory: [
            { $match: { date: { $gte: range.start, $lte: range.end } } },
            { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
            { $sort: { total: -1 } },
          ],
        },
      },
    ]);

    const currentTotal = round2(agg?.current[0]?.total || 0);
    const currentCount = agg?.current[0]?.count || 0;
    const prevTotal = round2(agg?.previous[0]?.total || 0);
    const diff = round2(currentTotal - prevTotal);
    const pctChange =
      prevTotal > 0 ? round2(((currentTotal - prevTotal) / prevTotal) * 100) : null;

    return {
      period: range.period,
      label: range.label,
      categoryFilter: categoryFilter || 'All',
      totalSpent: currentTotal,
      transactionCount: currentCount,
      averagePerTransaction: currentCount > 0 ? round2(currentTotal / currentCount) : 0,
      previousPeriodTotal: prevTotal,
      differenceFromPrevious: diff,
      percentageChangeFromPrevious: pctChange,
      categoryBreakdown: (agg?.byCategory || []).map((c) => ({
        category: c._id,
        totalSpent: round2(c.total),
        count: c.count,
      })),
    };
  }

  if (toolName === 'get_expenses_list') {
    const filter = { user: userId };

    if (args.category) {
      const cat = normalizeEnum(args.category, EXPENSE_CATEGORIES);
      if (cat) filter.category = cat;
    }

    if (typeof args.search === 'string' && args.search.trim()) {
      const escaped = args.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.description = new RegExp(escaped, 'i');
    }

    if (args.startDate || args.endDate) {
      filter.date = {};
      if (args.startDate) {
        const s = parseExpenseDate(args.startDate, { boundary: 'start', timeZone });
        if (s) filter.date.$gte = s;
      }
      if (args.endDate) {
        const e = parseExpenseDate(args.endDate, { boundary: 'end', timeZone });
        if (e) filter.date.$lte = e;
      }
      if (Object.keys(filter.date).length === 0) delete filter.date;
    }

    const sortField = args.sortBy === 'amount' ? 'amount' : 'date';
    const sortDir = args.sortOrder === 'asc' ? 1 : -1;
    const limit = Math.min(20, Math.max(1, Number(args.limit) || 10));

    const docs = await Expense.find(filter)
      .sort({ [sortField]: sortDir, createdAt: -1 })
      .limit(limit)
      .lean();

    return {
      count: docs.length,
      expenses: docs.map((d) => ({
        amount: d.amount,
        category: d.category,
        description: d.description,
        paymentMethod: d.paymentMethod,
        date: formatDateKeyInTimezone(new Date(d.date), timeZone),
      })),
    };
  }

  if (toolName === 'get_budget_status') {
    const nowParts = getDatePartsInTimezone(new Date(), timeZone);
    const month =
      typeof args.month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(args.month.trim())
        ? args.month.trim()
        : `${nowParts.year}-${String(nowParts.month).padStart(2, '0')}`;

    const range = resolveAnalyticsRange({ period: 'monthly', month }, timeZone);
    const [budgets, spentAgg] = await Promise.all([
      Budget.find({ user: userId, month }).lean(),
      Expense.aggregate([
        { $match: { user: userId, date: { $gte: range.start, $lte: range.end } } },
        { $group: { _id: '$category', spent: { $sum: '$amount' } } },
      ]),
    ]);

    const byCat = new Map(spentAgg.map((r) => [r._id, round2(r.spent)]));
    const totalSpent = round2(spentAgg.reduce((s, r) => s + r.spent, 0));

    return {
      month,
      totalSpentThisMonth: totalSpent,
      budgets: budgets.map((b) => {
        const spent = b.category === 'Overall' ? totalSpent : byCat.get(b.category) || 0;
        const utilization = b.amount > 0 ? round2((spent / b.amount) * 100) : 0;
        return {
          category: b.category,
          limit: b.amount,
          spent,
          remaining: round2(b.amount - spent),
          utilizationPercent: utilization,
          status:
            utilization > 100
              ? 'exceeded'
              : utilization >= (b.alertThreshold || 80)
                ? 'warning'
                : 'on_track',
        };
      }),
    };
  }

  if (toolName === 'get_spending_trends') {
    const monthsCount = Math.min(12, Math.max(1, Number(args.months) || 6));
    const nowParts = getDatePartsInTimezone(new Date(), timeZone);
    const start = getStartOfDayInTimezone(
      nowParts.year,
      nowParts.month - (monthsCount - 1),
      1,
      timeZone
    );
    const end = new Date(
      getStartOfDayInTimezone(nowParts.year, nowParts.month + 1, 1, timeZone).getTime() - 1
    );

    const agg = await Expense.aggregate([
      { $match: { user: userId, date: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: '$date', timezone: timeZone },
          },
          totalSpent: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return {
      monthsRequested: monthsCount,
      monthlyTotals: agg.map((r) => ({
        month: r._id,
        totalSpent: round2(r.totalSpent),
        count: r.count,
      })),
    };
  }

  if (toolName === 'prepare_expense_draft') {
    const missingFields = [];
    const amount = Number(args.amount);
    const validAmount = Number.isFinite(amount) && amount > 0 ? round2(amount) : null;
    if (!validAmount) missingFields.push('amount');

    const category = normalizeEnum(args.category, EXPENSE_CATEGORIES);
    if (!category) missingFields.push('category');

    const paymentMethod = normalizeEnum(args.paymentMethod, PAYMENT_METHODS);
    if (!paymentMethod) missingFields.push('paymentMethod');

    const description =
      typeof args.description === 'string' && args.description.trim()
        ? args.description.trim().slice(0, 200)
        : null;
    if (!description) missingFields.push('description');

    const todayStr = formatDateKeyInTimezone(new Date(), timeZone);
    const dateStr =
      typeof args.date === 'string' && parseExpenseDate(args.date, { boundary: 'noon', timeZone })
        ? args.date.trim()
        : todayStr;

    const draft = {
      amount: validAmount,
      category: category || 'Other',
      description: description || '',
      date: dateStr,
      paymentMethod: paymentMethod || '',
      missingFields,
      readyToConfirm: missingFields.length === 0,
    };

    // Only expose confirmation card when there are no missing required fields (or return draft so UI/AI prompts user)
    if (draft.readyToConfirm) {
      contextState.pendingExpense = {
        amount: draft.amount,
        category: draft.category,
        description: draft.description,
        date: draft.date,
        paymentMethod: draft.paymentMethod,
      };
    }

    return draft;
  }

  return { error: `Unknown tool: ${toolName}` };
};

const buildSystemPrompt = (userName, todayDateStr) => `You are SpendWise AI, a helpful, accurate, and security-conscious personal finance assistant for ${userName}.
Today's date in Asia/Kolkata timezone is ${todayDateStr}. Currency is Indian Rupees (INR / ₹).

Strict rules you MUST follow:
1. NEVER invent, estimate, or hallucinate any expense amounts, totals, counts, or dates. Always call the provided backend tools to retrieve actual user data before answering financial questions.
2. When providing financial suggestions (saving goals, budget advice, cutting costs):
   - Base advice strictly on actual spending and budget data retrieved from tools.
   - Clearly state assumptions (e.g., if income is unknown, note that savings rate suggestions depend on total monthly income) and avoid financial guarantees.
3. When the user wants to log or add an expense in natural language (e.g. "I spent ₹250 on lunch today using UPI"):
   - Extract amount, category (one of: ${EXPENSE_CATEGORIES.join(', ')}), description, date (YYYY-MM-DD, resolving "today"/"yesterday" relative to ${todayDateStr}), and paymentMethod (one of: ${PAYMENT_METHODS.join(', ')}).
   - Call prepare_expense_draft.
   - If any field in missingFields is reported (such as missing amount, paymentMethod, or description), clearly ask the user for the missing information before confirmation.
   - If readyToConfirm is true, summarize the structured expense details and ask the user to confirm via the confirmation card before saving. Never claim an expense has been saved during the draft step.
4. Format INR amounts clearly with ₹ (e.g., ₹1,250) and keep responses concise, practical, and well-structured.`;

/**
 * Runs a multi-step tool-calling conversation with OpenAI using backend-controlled data tools.
 */
export const runAiChat = async ({ user, message, history = [] }) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === 'your_openai_api_key_here') {
    const error = new Error(
      'AI Assistant is not configured. Please add a valid OPENAI_API_KEY in backend/.env.'
    );
    error.statusCode = 503;
    throw error;
  }

  const openai = new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const todayDateStr = formatDateKeyInTimezone(new Date(), getAppTimezone());

  const sanitizedHistory = Array.isArray(history)
    ? history
        .slice(-10)
        .filter(
          (item) =>
            item &&
            (item.role === 'user' || item.role === 'assistant') &&
            typeof item.content === 'string' &&
            item.content.trim().length > 0
        )
        .map((item) => ({
          role: item.role,
          content: item.content.trim().slice(0, 1500),
        }))
    : [];

  const messages = [
    { role: 'system', content: buildSystemPrompt(user.name, todayDateStr) },
    ...sanitizedHistory,
    { role: 'user', content: message.trim() },
  ];

  const contextState = { pendingExpense: null };
  const MAX_TOOL_ROUNDS = 5;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const completion = await openai.chat.completions.create({
      model,
      messages,
      tools: AI_TOOLS,
      tool_choice: 'auto',
      temperature: 0.2,
    });

    const choice = completion.choices?.[0];
    const assistantMsg = choice?.message;
    if (!assistantMsg) {
      throw new Error('Received empty response from AI provider.');
    }

    messages.push(assistantMsg);

    if (!assistantMsg.tool_calls || assistantMsg.tool_calls.length === 0) {
      return {
        reply: assistantMsg.content || 'I could not generate a response.',
        pendingExpense: contextState.pendingExpense,
      };
    }

    for (const toolCall of assistantMsg.tool_calls) {
      let parsedArgs = {};
      try {
        parsedArgs = toolCall.function?.arguments
          ? JSON.parse(toolCall.function.arguments)
          : {};
      } catch {
        parsedArgs = {};
      }

      const result = await executeAiTool(
        toolCall.function?.name,
        parsedArgs,
        user._id,
        contextState
      );

      messages.push({
        role: 'tool',
        tool_call_id: toolCall.id,
        content: JSON.stringify(result),
      });
    }
  }

  return {
    reply:
      'I reached the maximum number of data lookups for this request. Please try rephrasing your question.',
    pendingExpense: contextState.pendingExpense,
  };
};

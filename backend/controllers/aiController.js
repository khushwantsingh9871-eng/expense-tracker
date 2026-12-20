import Expense, { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../models/Expense.js';
import { runAiChat } from '../services/aiService.js';
import { parseExpenseDate } from '../utils/dateHelpers.js';

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeEnum = (value, allowedValues) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  return allowedValues.find((item) => item.toLowerCase() === trimmed) || null;
};

/**
 * Handles AI assistant chat queries and explicit confirmation of pending AI-extracted expenses.
 * Route: POST /api/ai/chat
 */
export const handleAiChat = async (req, res, next) => {
  try {
    const { action, expenseDraft, message, history } = req.body || {};

    // Explicit user confirmation flow: validates and persists the drafted expense under req.user._id
    if (action === 'confirm_expense') {
      if (!expenseDraft || typeof expenseDraft !== 'object') {
        return next(createHttpError('Expense draft payload is required for confirmation.', 400));
      }

      const amount = Number(expenseDraft.amount);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
        return next(createHttpError('Expense amount must be a valid positive number.', 400));
      }

      const category = normalizeEnum(expenseDraft.category, EXPENSE_CATEGORIES);
      if (!category) {
        return next(
          createHttpError(`Category must be one of: ${EXPENSE_CATEGORIES.join(', ')}.`, 400)
        );
      }

      const paymentMethod = normalizeEnum(expenseDraft.paymentMethod, PAYMENT_METHODS);
      if (!paymentMethod) {
        return next(
          createHttpError(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}.`, 400)
        );
      }

      const description =
        typeof expenseDraft.description === 'string' ? expenseDraft.description.trim() : '';
      if (!description || description.length > 200) {
        return next(
          createHttpError('Description must be between 1 and 200 characters.', 400)
        );
      }

      const parsedDate = parseExpenseDate(expenseDraft.date, { boundary: 'noon' });
      if (!parsedDate) {
        return next(createHttpError('Please provide a valid expense date (YYYY-MM-DD).', 400));
      }

      const savedExpense = await Expense.create({
        user: req.user._id,
        amount: Math.round(amount * 100) / 100,
        category,
        paymentMethod,
        description,
        date: parsedDate,
      });

      return res.status(201).json({
        success: true,
        reply: `Saved expense: ₹${savedExpense.amount.toLocaleString('en-IN')} for "${savedExpense.description}" (${savedExpense.category} via ${savedExpense.paymentMethod}).`,
        savedExpense,
      });
    }

    if (typeof message !== 'string' || message.trim().length === 0) {
      return next(createHttpError('Please enter a message for the AI assistant.', 400));
    }

    if (message.trim().length > 1000) {
      return next(createHttpError('Message cannot exceed 1000 characters.', 400));
    }

    const result = await runAiChat({
      user: req.user,
      message,
      history,
    });

    res.status(200).json({
      success: true,
      reply: result.reply,
      pendingExpense: result.pendingExpense,
    });
  } catch (error) {
    // Handle OpenAI SDK authentication / quota errors cleanly without leaking internal details
    if (error?.status === 401) {
      return next(createHttpError('Invalid OpenAI API key configured on the server.', 503));
    }
    if (error?.status === 429) {
      return next(
        createHttpError('OpenAI rate limit or quota reached. Please try again shortly.', 429)
      );
    }
    next(error);
  }
};

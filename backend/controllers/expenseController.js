import mongoose from 'mongoose';
import Expense, { EXPENSE_CATEGORIES, PAYMENT_METHODS } from '../models/Expense.js';
import { parseExpenseDate } from '../utils/dateHelpers.js';

const MAX_LIMIT = 100;
const ALLOWED_SORT_FIELDS = new Set(['date', 'amount', 'createdAt']);

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Matches a candidate string case-insensitively against a canonical enum array.
 */
const normalizeEnum = (value, allowedValues) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  return allowedValues.find((item) => item.toLowerCase() === trimmed) || null;
};

/**
 * Escapes RegExp special characters to safely use user search input in MongoDB regex filters.
 */
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Validates and normalizes expense fields for create or update operations.
 */
const validateExpensePayload = (payload, { partial = false } = {}) => {
  const errors = [];
  const clean = {};

  if (!partial || payload.amount !== undefined) {
    const num = Number(payload.amount);
    if (
      payload.amount === undefined ||
      payload.amount === null ||
      payload.amount === '' ||
      !Number.isFinite(num) ||
      num <= 0
    ) {
      errors.push('Amount must be a valid number greater than 0.');
    } else if (num > 100000000) {
      errors.push('Amount cannot exceed ₹10,00,00,000.');
    } else {
      clean.amount = Math.round(num * 100) / 100;
    }
  }

  if (!partial || payload.date !== undefined) {
    const parsedDate = parseExpenseDate(payload.date, { boundary: 'noon' });
    if (!parsedDate) {
      errors.push('Please provide a valid expense date.');
    } else {
      clean.date = parsedDate;
    }
  }

  if (!partial || payload.category !== undefined) {
    const normalizedCategory = normalizeEnum(payload.category, EXPENSE_CATEGORIES);
    if (!normalizedCategory) {
      errors.push(`Category must be one of: ${EXPENSE_CATEGORIES.join(', ')}.`);
    } else {
      clean.category = normalizedCategory;
    }
  }

  if (!partial || payload.description !== undefined) {
    if (typeof payload.description !== 'string' || payload.description.trim().length === 0) {
      errors.push('Description is required and cannot be empty.');
    } else if (payload.description.trim().length > 200) {
      errors.push('Description cannot exceed 200 characters.');
    } else {
      clean.description = payload.description.trim();
    }
  }

  if (!partial || payload.paymentMethod !== undefined) {
    const normalizedMethod = normalizeEnum(payload.paymentMethod, PAYMENT_METHODS);
    if (!normalizedMethod) {
      errors.push(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}.`);
    } else {
      clean.paymentMethod = normalizedMethod;
    }
  }

  return { errors, clean };
};

/**
 * Creates a new expense scoped strictly to the authenticated user.
 * Route: POST /api/expenses
 */
export const createExpense = async (req, res, next) => {
  try {
    const { errors, clean } = validateExpensePayload(req.body || {}, { partial: false });

    if (errors.length > 0) {
      return next(createHttpError(errors.join(' '), 400));
    }

    const expense = await Expense.create({
      ...clean,
      user: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Expense added successfully.',
      expense,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Lists expenses belonging to the authenticated user with search, category/payment/date filters,
 * sorting by amount or date, and pagination.
 * Route: GET /api/expenses
 */
export const getExpenses = async (req, res, next) => {
  try {
    const {
      search,
      category,
      paymentMethod,
      startDate,
      endDate,
      sortBy = 'date',
      sortOrder = 'desc',
      page = '1',
      limit = '10',
    } = req.query;

    const filter = { user: req.user._id };

    if (typeof search === 'string' && search.trim().length > 0) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [
        { description: regex },
        { category: regex },
        { paymentMethod: regex },
      ];
    }

    if (typeof category === 'string' && category.trim().length > 0 && category.trim().toLowerCase() !== 'all') {
      const requestedCategories = category
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      const normalizedCategories = [];
      for (const item of requestedCategories) {
        const match = normalizeEnum(item, EXPENSE_CATEGORIES);
        if (!match) {
          return next(createHttpError(`Invalid category filter: ${item}`, 400));
        }
        normalizedCategories.push(match);
      }

      filter.category =
        normalizedCategories.length === 1
          ? normalizedCategories[0]
          : { $in: normalizedCategories };
    }

    if (
      typeof paymentMethod === 'string' &&
      paymentMethod.trim().length > 0 &&
      paymentMethod.trim().toLowerCase() !== 'all'
    ) {
      const match = normalizeEnum(paymentMethod, PAYMENT_METHODS);
      if (!match) {
        return next(createHttpError(`Invalid payment method filter: ${paymentMethod}`, 400));
      }
      filter.paymentMethod = match;
    }

    if (startDate || endDate) {
      const dateRange = {};
      if (startDate) {
        const parsedStart = parseExpenseDate(String(startDate), { boundary: 'start' });
        if (!parsedStart) {
          return next(createHttpError('Invalid startDate parameter.', 400));
        }
        dateRange.$gte = parsedStart;
      }
      if (endDate) {
        const parsedEnd = parseExpenseDate(String(endDate), { boundary: 'end' });
        if (!parsedEnd) {
          return next(createHttpError('Invalid endDate parameter.', 400));
        }
        dateRange.$lte = parsedEnd;
      }
      if (dateRange.$gte && dateRange.$lte && dateRange.$gte > dateRange.$lte) {
        return next(createHttpError('startDate cannot be after endDate.', 400));
      }
      filter.date = dateRange;
    }

    const safeSortBy = ALLOWED_SORT_FIELDS.has(String(sortBy)) ? String(sortBy) : 'date';
    const safeSortDir = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
    const sortSpec =
      safeSortBy === 'createdAt'
        ? { createdAt: safeSortDir }
        : { [safeSortBy]: safeSortDir, createdAt: -1 };

    const parsedPage = Math.max(1, Number.parseInt(String(page), 10) || 1);
    const parsedLimit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(String(limit), 10) || 10));
    const skip = (parsedPage - 1) * parsedLimit;

    const [expenses, total, totalAgg] = await Promise.all([
      Expense.find(filter).sort(sortSpec).skip(skip).limit(parsedLimit).lean(),
      Expense.countDocuments(filter),
      Expense.aggregate([
        { $match: filter },
        { $group: { _id: null, totalAmount: { $sum: '$amount' } } },
      ]),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / parsedLimit));
    const totalAmount = totalAgg[0]?.totalAmount || 0;

    res.status(200).json({
      success: true,
      expenses,
      summary: {
        totalAmount: Math.round(totalAmount * 100) / 100,
        totalCount: total,
      },
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        totalPages,
        hasNextPage: parsedPage < totalPages,
        hasPrevPage: parsedPage > 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Fetches a single expense by ID, strictly enforcing user ownership.
 * Route: GET /api/expenses/:id
 */
export const getExpenseById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError('Invalid expense ID.', 400));
    }

    const expense = await Expense.findOne({ _id: id, user: req.user._id }).lean();

    if (!expense) {
      return next(createHttpError('Expense not found.', 404));
    }

    res.status(200).json({
      success: true,
      expense,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Updates an existing expense belonging to the authenticated user.
 * Route: PUT /api/expenses/:id
 */
export const updateExpense = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError('Invalid expense ID.', 400));
    }

    const payload = req.body || {};
    const hasEditableField = ['amount', 'date', 'category', 'description', 'paymentMethod'].some(
      (field) => payload[field] !== undefined
    );

    if (!hasEditableField) {
      return next(createHttpError('At least one valid expense field must be provided for update.', 400));
    }

    const { errors, clean } = validateExpensePayload(payload, { partial: true });
    if (errors.length > 0) {
      return next(createHttpError(errors.join(' '), 400));
    }

    const expense = await Expense.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: clean },
      { new: true, runValidators: true }
    );

    if (!expense) {
      return next(createHttpError('Expense not found.', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Expense updated successfully.',
      expense,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Deletes an expense belonging to the authenticated user.
 * Route: DELETE /api/expenses/:id
 */
export const deleteExpense = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError('Invalid expense ID.', 400));
    }

    const deleted = await Expense.findOneAndDelete({ _id: id, user: req.user._id });

    if (!deleted) {
      return next(createHttpError('Expense not found.', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Expense deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

import mongoose from 'mongoose';
import Budget, { BUDGET_CATEGORIES, MONTH_KEY_REGEX } from '../models/Budget.js';
import Expense from '../models/Expense.js';
import {
  getAppTimezone,
  getDatePartsInTimezone,
  resolveAnalyticsRange,
} from '../utils/dateHelpers.js';

const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getCurrentMonthKey = () => {
  const parts = getDatePartsInTimezone(new Date(), getAppTimezone());
  return `${parts.year}-${String(parts.month).padStart(2, '0')}`;
};

const normalizeBudgetCategory = (value) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  return BUDGET_CATEGORIES.find((item) => item.toLowerCase() === trimmed) || null;
};

/**
 * Aggregates a user's actual expenses for a given YYYY-MM month grouped by category.
 */
const getMonthlySpendingMap = async (userId, monthKey) => {
  const timeZone = getAppTimezone();
  const range = resolveAnalyticsRange({ period: 'monthly', month: monthKey }, timeZone);
  if (!range) {
    throw createHttpError('Invalid month format. Expected YYYY-MM.', 400);
  }

  const agg = await Expense.aggregate([
    {
      $match: {
        user: userId,
        date: { $gte: range.start, $lte: range.end },
      },
    },
    {
      $group: {
        _id: '$category',
        spent: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);

  const byCategory = new Map();
  let totalSpent = 0;

  for (const row of agg) {
    const amount = round2(row.spent);
    byCategory.set(row._id, amount);
    totalSpent += amount;
  }

  return {
    byCategory,
    totalSpent: round2(totalSpent),
  };
};

/**
 * Computes utilization, remaining balance, and warning status for a budget document.
 */
const enrichBudgetItem = (budgetDoc, spendingMap) => {
  const obj = typeof budgetDoc.toObject === 'function' ? budgetDoc.toObject() : budgetDoc;
  const spent =
    obj.category === 'Overall'
      ? spendingMap.totalSpent
      : spendingMap.byCategory.get(obj.category) || 0;

  const limit = round2(obj.amount);
  const remaining = round2(limit - spent);
  const utilization = limit > 0 ? round2((spent / limit) * 100) : 0;
  const threshold = obj.alertThreshold ?? 80;

  let status = 'on_track';
  if (utilization > 100) {
    status = 'exceeded';
  } else if (utilization >= threshold) {
    status = 'warning';
  }

  return {
    ...obj,
    amount: limit,
    spent: round2(spent),
    remaining,
    overspent: spent > limit ? round2(spent - limit) : 0,
    utilization,
    status,
  };
};

/**
 * Creates a monthly overall or category-specific budget for the authenticated user.
 * Route: POST /api/budgets
 */
export const createBudget = async (req, res, next) => {
  try {
    const payload = req.body || {};
    const month = payload.month ? String(payload.month).trim() : getCurrentMonthKey();

    if (!MONTH_KEY_REGEX.test(month)) {
      return next(createHttpError('Month must be in YYYY-MM format.', 400));
    }

    const category = normalizeBudgetCategory(payload.category);
    if (!category) {
      return next(
        createHttpError(`Category must be one of: ${BUDGET_CATEGORIES.join(', ')}.`, 400)
      );
    }

    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount < 1 || amount > 100000000) {
      return next(createHttpError('Budget amount must be between ₹1 and ₹10,00,00,000.', 400));
    }

    let alertThreshold = 80;
    if (payload.alertThreshold !== undefined && payload.alertThreshold !== '') {
      const parsedThreshold = Number(payload.alertThreshold);
      if (!Number.isFinite(parsedThreshold) || parsedThreshold < 10 || parsedThreshold > 100) {
        return next(createHttpError('Alert threshold must be between 10% and 100%.', 400));
      }
      alertThreshold = Math.round(parsedThreshold);
    }

    const existing = await Budget.findOne({
      user: req.user._id,
      month,
      category,
    });

    if (existing) {
      return next(
        createHttpError(`A ${category} budget already exists for ${month}.`, 409)
      );
    }

    const budget = await Budget.create({
      user: req.user._id,
      month,
      category,
      amount: round2(amount),
      alertThreshold,
    });

    const spendingMap = await getMonthlySpendingMap(req.user._id, month);
    const enriched = enrichBudgetItem(budget, spendingMap);

    res.status(201).json({
      success: true,
      message: 'Budget created successfully.',
      budget: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Retrieves the authenticated user's budgets for a target month (with utilization/warnings)
 * alongside historical monthly budget summaries.
 * Route: GET /api/budgets
 */
export const getBudgets = async (req, res, next) => {
  try {
    const timeZone = getAppTimezone();
    const month = req.query.month ? String(req.query.month).trim() : getCurrentMonthKey();

    if (!MONTH_KEY_REGEX.test(month)) {
      return next(createHttpError('Month query parameter must be in YYYY-MM format.', 400));
    }

    const [monthBudgets, spendingMap, allBudgets] = await Promise.all([
      Budget.find({ user: req.user._id, month }).sort({ category: 1 }).lean(),
      getMonthlySpendingMap(req.user._id, month),
      Budget.find({ user: req.user._id }).sort({ month: -1, category: 1 }).lean(),
    ]);

    const enrichedBudgets = monthBudgets.map((b) => enrichBudgetItem(b, spendingMap));
    // Place 'Overall' first, then sort category budgets by highest utilization
    enrichedBudgets.sort((a, b) => {
      if (a.category === 'Overall') return -1;
      if (b.category === 'Overall') return 1;
      return b.utilization - a.utilization;
    });

    const overallBudget = enrichedBudgets.find((b) => b.category === 'Overall') || null;
    const categoryBudgets = enrichedBudgets.filter((b) => b.category !== 'Overall');
    const totalCategoryAllocated = round2(
      categoryBudgets.reduce((sum, b) => sum + b.amount, 0)
    );

    const warnings = enrichedBudgets.filter(
      (b) => b.status === 'warning' || b.status === 'exceeded'
    );

    // Build budget history across all configured months
    const distinctMonths = [...new Set(allBudgets.map((b) => b.month))].slice(0, 12);
    let history = [];

    if (distinctMonths.length > 0) {
      const oldestMonth = distinctMonths[distinctMonths.length - 1];
      const newestMonth = distinctMonths[0];
      const oldestRange = resolveAnalyticsRange({ period: 'monthly', month: oldestMonth }, timeZone);
      const newestRange = resolveAnalyticsRange({ period: 'monthly', month: newestMonth }, timeZone);

      const expenseAgg = await Expense.aggregate([
        {
          $match: {
            user: req.user._id,
            date: { $gte: oldestRange.start, $lte: newestRange.end },
          },
        },
        {
          $group: {
            _id: {
              month: {
                $dateToString: { format: '%Y-%m', date: '$date', timezone: timeZone },
              },
              category: '$category',
            },
            spent: { $sum: '$amount' },
          },
        },
      ]);

      const monthlyExpenseLookup = new Map();
      for (const row of expenseAgg) {
        const mKey = row._id.month;
        if (!monthlyExpenseLookup.has(mKey)) {
          monthlyExpenseLookup.set(mKey, { byCategory: new Map(), totalSpent: 0 });
        }
        const entry = monthlyExpenseLookup.get(mKey);
        const amt = round2(row.spent);
        entry.byCategory.set(row._id.category, amt);
        entry.totalSpent = round2(entry.totalSpent + amt);
      }

      history = distinctMonths.map((mKey) => {
        const mBudgets = allBudgets.filter((b) => b.month === mKey);
        const mSpend = monthlyExpenseLookup.get(mKey) || { byCategory: new Map(), totalSpent: 0 };
        const enriched = mBudgets.map((b) => enrichBudgetItem(b, mSpend));
        const overall = enriched.find((b) => b.category === 'Overall') || null;
        const catTotal = round2(
          enriched.filter((b) => b.category !== 'Overall').reduce((s, b) => s + b.amount, 0)
        );
        const exceededCount = enriched.filter((b) => b.status === 'exceeded').length;
        const warningCount = enriched.filter((b) => b.status === 'warning').length;

        return {
          month: mKey,
          budgetCount: enriched.length,
          overallLimit: overall ? overall.amount : null,
          categoryAllocated: catTotal,
          totalSpent: mSpend.totalSpent,
          exceededCount,
          warningCount,
          items: enriched,
        };
      });
    }

    res.status(200).json({
      success: true,
      month,
      timezone: timeZone,
      overallBudget,
      categoryBudgets,
      budgets: enrichedBudgets,
      summary: {
        totalSpent: spendingMap.totalSpent,
        overallLimit: overallBudget ? overallBudget.amount : null,
        overallRemaining: overallBudget ? overallBudget.remaining : null,
        overallUtilization: overallBudget ? overallBudget.utilization : null,
        totalCategoryAllocated,
        warningCount: warnings.filter((w) => w.status === 'warning').length,
        exceededCount: warnings.filter((w) => w.status === 'exceeded').length,
      },
      warnings,
      history,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Updates an existing budget belonging to the authenticated user.
 * Route: PUT /api/budgets/:id
 */
export const updateBudget = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError('Invalid budget ID.', 400));
    }

    const payload = req.body || {};
    const updates = {};

    if (payload.amount !== undefined) {
      const amount = Number(payload.amount);
      if (!Number.isFinite(amount) || amount < 1 || amount > 100000000) {
        return next(createHttpError('Budget amount must be between ₹1 and ₹10,00,00,000.', 400));
      }
      updates.amount = round2(amount);
    }

    if (payload.alertThreshold !== undefined) {
      const threshold = Number(payload.alertThreshold);
      if (!Number.isFinite(threshold) || threshold < 10 || threshold > 100) {
        return next(createHttpError('Alert threshold must be between 10% and 100%.', 400));
      }
      updates.alertThreshold = Math.round(threshold);
    }

    if (Object.keys(updates).length === 0) {
      return next(createHttpError('Provide amount or alertThreshold to update.', 400));
    }

    const budget = await Budget.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!budget) {
      return next(createHttpError('Budget not found.', 404));
    }

    const spendingMap = await getMonthlySpendingMap(req.user._id, budget.month);
    const enriched = enrichBudgetItem(budget, spendingMap);

    res.status(200).json({
      success: true,
      message: 'Budget updated successfully.',
      budget: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Deletes a budget belonging to the authenticated user.
 * Route: DELETE /api/budgets/:id
 */
export const deleteBudget = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(createHttpError('Invalid budget ID.', 400));
    }

    const deleted = await Budget.findOneAndDelete({ _id: id, user: req.user._id });
    if (!deleted) {
      return next(createHttpError('Budget not found.', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Budget deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

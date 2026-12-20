import mongoose from 'mongoose';
import { EXPENSE_CATEGORIES } from './Expense.js';

export const BUDGET_CATEGORIES = ['Overall', ...EXPENSE_CATEGORIES];
export const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const budgetSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    month: {
      type: String,
      required: [true, 'Budget month (YYYY-MM) is required'],
      match: [MONTH_KEY_REGEX, 'Month must be in YYYY-MM format'],
    },
    category: {
      type: String,
      required: [true, 'Budget category is required'],
      enum: {
        values: BUDGET_CATEGORIES,
        message: `Budget category must be Overall or one of: ${EXPENSE_CATEGORIES.join(', ')}`,
      },
    },
    amount: {
      type: Number,
      required: [true, 'Budget limit amount is required'],
      min: [1, 'Budget amount must be at least ₹1'],
      max: [100000000, 'Budget amount cannot exceed ₹10,00,00,000'],
    },
    alertThreshold: {
      type: Number,
      default: 80,
      min: [10, 'Alert threshold must be at least 10%'],
      max: [100, 'Alert threshold cannot exceed 100%'],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate budgets for the same user, month, and category
budgetSchema.index({ user: 1, month: 1, category: 1 }, { unique: true });

budgetSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Budget = mongoose.model('Budget', budgetSchema);

export default Budget;

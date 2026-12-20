import { useState } from 'react';
import { Calendar, CreditCard, FileText, IndianRupee, Loader2, Tag } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  toDateInputIST,
} from '../constants/expenses';
import { ErrorAlert } from './StateFeedback';

const buildInitialState = (initialValues) => ({
  amount: initialValues?.amount !== undefined ? String(initialValues.amount) : '',
  date: initialValues?.date ? toDateInputIST(initialValues.date) : toDateInputIST(new Date()),
  category: initialValues?.category || 'Food',
  paymentMethod: initialValues?.paymentMethod || 'UPI',
  description: initialValues?.description || '',
});

export const ExpenseForm = ({
  initialValues = null,
  onSubmit,
  onCancel,
  submitLabel = 'Save Expense',
  submitting = false,
  serverError = '',
}) => {
  const [form, setForm] = useState(() => buildInitialState(initialValues));
  const [validationError, setValidationError] = useState('');

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (validationError) setValidationError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const parsedAmount = Number(form.amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setValidationError('Please enter a valid amount greater than ₹0.');
      return;
    }

    if (!form.date) {
      setValidationError('Please select an expense date.');
      return;
    }

    if (!form.description.trim()) {
      setValidationError('Please enter a brief description or reason for this expense.');
      return;
    }

    await onSubmit({
      amount: Math.round(parsedAmount * 100) / 100,
      date: form.date,
      category: form.category,
      paymentMethod: form.paymentMethod,
      description: form.description.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <ErrorAlert message={validationError || serverError} />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {/* Amount */}
        <div>
          <label htmlFor="expense-amount" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
            Amount (INR)
          </label>
          <div className="relative">
            <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
            <input
              id="expense-amount"
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => handleChange('amount', e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-100 placeholder-slate-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
              required
            />
          </div>
        </div>

        {/* Date */}
        <div>
          <label htmlFor="expense-date" className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
            Date
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="expense-date"
              type="date"
              value={form.date}
              onChange={(e) => handleChange('date', e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2.5 pl-10 pr-4 text-sm text-slate-100 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
              required
            />
          </div>
        </div>
      </div>

      {/* Category */}
      <div>
        <label className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
          <Tag className="h-3.5 w-3.5" />
          Category
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {EXPENSE_CATEGORIES.map((category) => {
            const active = form.category === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => handleChange('category', category)}
                className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300 shadow-sm'
                    : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Payment Method */}
      <div>
        <label htmlFor="expense-payment" className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
          <CreditCard className="h-3.5 w-3.5" />
          Payment Method
        </label>
        <div className="flex flex-wrap gap-2">
          {PAYMENT_METHODS.map((method) => {
            const active = form.paymentMethod === method;
            return (
              <button
                key={method}
                type="button"
                onClick={() => handleChange('paymentMethod', method)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {method}
              </button>
            );
          })}
        </div>
      </div>

      {/* Description */}
      <div>
        <label htmlFor="expense-description" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
          <FileText className="h-3.5 w-3.5" />
          Description / Reason
        </label>
        <input
          id="expense-description"
          type="text"
          maxLength={200}
          placeholder="e.g., Lunch with team, Monthly electricity bill, Metro card..."
          value={form.description}
          onChange={(e) => handleChange('description', e.target.value)}
          className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20"
          required
        />
        <p className="mt-1 text-right text-[11px] text-slate-500">
          {form.description.length}/200
        </p>
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-800/80 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
};

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, PlusCircle } from 'lucide-react';
import { ExpenseForm } from '../components/ExpenseForm';
import { createExpense } from '../services/expenseService';
import { getApiErrorMessage } from '../services/api';

export const AddExpensePage = () => {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleCreate = async (payload) => {
    setSubmitting(true);
    setServerError('');
    setSuccessMessage('');

    try {
      await createExpense(payload);
      setSuccessMessage('Expense saved successfully.');
      setTimeout(() => {
        navigate('/expenses');
      }, 650);
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Failed to add expense.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/expenses')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Expenses
          </button>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-white">
            <PlusCircle className="h-6 w-6 text-emerald-400" />
            Add New Expense
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Record a personal transaction in Indian Rupees (₹).
          </p>
        </div>
      </div>

      {successMessage && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-6 shadow-xl sm:p-8">
        <ExpenseForm
          onSubmit={handleCreate}
          onCancel={() => navigate('/expenses')}
          submitLabel="Add Expense"
          submitting={submitting}
          serverError={serverError}
        />
      </div>
    </div>
  );
};

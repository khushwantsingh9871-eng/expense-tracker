import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  History,
  IndianRupee,
  Loader2,
  PiggyBank,
  Plus,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  formatINR,
  toDateInputIST,
} from '../constants/expenses';
import {
  createBudget,
  deleteBudget,
  getBudgets,
  updateBudget,
} from '../services/budgetService';
import { getApiErrorMessage } from '../services/api';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState, ErrorAlert } from '../components/StateFeedback';

const BUDGET_CATEGORY_OPTIONS = ['Overall', ...EXPENSE_CATEGORIES];

const getCurrentMonth = () => toDateInputIST(new Date()).slice(0, 7);

const STATUS_CONFIG = {
  on_track: {
    label: 'On Track',
    bar: 'bg-emerald-500',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
  },
  warning: {
    label: 'Approaching Limit',
    bar: 'bg-amber-500',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  },
  exceeded: {
    label: 'Limit Exceeded',
    bar: 'bg-rose-500',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  },
};

export const BudgetsPage = () => {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);

  // Create/Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [formCategory, setFormCategory] = useState('Overall');
  const [formAmount, setFormAmount] = useState('');
  const [formThreshold, setFormThreshold] = useState('80');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete Modal State
  const [deletingBudget, setDeletingBudget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;

    getBudgets(selectedMonth)
      .then((res) => {
        if (!active) return;
        setData(res);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to load budgets.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedMonth, refreshToken]);

  const reloadBudgets = () => {
    setLoading(true);
    setRefreshToken((n) => n + 1);
  };

  const openCreateModal = (presetCategory = 'Overall') => {
    setEditingBudget(null);
    setFormCategory(presetCategory);
    setFormAmount('');
    setFormThreshold('80');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (budget) => {
    setEditingBudget(budget);
    setFormCategory(budget.category);
    setFormAmount(String(budget.amount));
    setFormThreshold(String(budget.alertThreshold ?? 80));
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    setFormError('');

    const parsedAmount = Number(formAmount);
    const parsedThreshold = Number(formThreshold);

    if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
      setFormError('Please enter a valid budget amount of at least ₹1.');
      return;
    }

    if (!Number.isFinite(parsedThreshold) || parsedThreshold < 10 || parsedThreshold > 100) {
      setFormError('Alert threshold must be between 10% and 100%.');
      return;
    }

    setSaving(true);
    try {
      if (editingBudget) {
        await updateBudget(editingBudget._id, {
          amount: Math.round(parsedAmount * 100) / 100,
          alertThreshold: Math.round(parsedThreshold),
        });
      } else {
        await createBudget({
          month: selectedMonth,
          category: formCategory,
          amount: Math.round(parsedAmount * 100) / 100,
          alertThreshold: Math.round(parsedThreshold),
        });
      }
      setModalOpen(false);
      reloadBudgets();
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Failed to save budget.'));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingBudget) return;
    setDeleting(true);
    try {
      await deleteBudget(deletingBudget._id);
      setDeletingBudget(null);
      reloadBudgets();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete budget.'));
      setDeletingBudget(null);
    } finally {
      setDeleting(false);
    }
  };

  const overall = data?.overallBudget;
  const categoryBudgets = data?.categoryBudgets || [];
  const warnings = data?.warnings || [];
  const history = data?.history || [];
  const configuredCategories = new Set((data?.budgets || []).map((b) => b.category));
  const availableCategories = BUDGET_CATEGORY_OPTIONS.filter((c) => !configuredCategories.has(c));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-white">
            <PiggyBank className="h-6 w-6 text-emerald-400" />
            Budget Management
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Set monthly overall and category limits, monitor utilization, and prevent overspending.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="month"
            aria-label="Select budget month"
            value={selectedMonth}
            onChange={(e) => {
              if (!e.target.value) return;
              setLoading(true);
              setSelectedMonth(e.target.value);
            }}
            className="rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
          />
          <button
            type="button"
            disabled={availableCategories.length === 0}
            onClick={() => openCreateModal(availableCategories[0] || 'Overall')}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Create Budget
          </button>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-900/40 py-20">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
          <span className="ml-3 text-sm text-slate-400">Loading budgets...</span>
        </div>
      ) : (
        <>
          {/* Spending Limit Warnings */}
          {warnings.length > 0 && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-amber-200">
                    Spending Limit Alerts ({warnings.length})
                  </h2>
                  <ul className="space-y-1 text-xs text-amber-200/90">
                    {warnings.map((w) => (
                      <li key={w._id}>
                        <strong>{w.category}</strong>:{' '}
                        {w.status === 'exceeded'
                          ? `Exceeded budget by ${formatINR(w.overspent)} (${w.utilization}% used)`
                          : `Reached ${w.utilization}% of your ${formatINR(w.amount)} limit (${formatINR(w.remaining)} remaining)`}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Overall Monthly Budget Card */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Monthly Overall Budget • {selectedMonth}
                </span>
                {overall ? (
                  <div className="mt-2 flex flex-wrap items-baseline gap-3">
                    <span className="text-3xl font-bold text-white">
                      {formatINR(overall.spent)}
                    </span>
                    <span className="text-sm text-slate-400">
                      of {formatINR(overall.amount)} ({overall.utilization}%)
                    </span>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-400">
                    You spent <strong className="text-slate-200">{formatINR(data?.summary?.totalSpent || 0)}</strong> in {selectedMonth}, with no overall monthly cap set yet.
                  </p>
                )}
              </div>

              {overall ? (
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      STATUS_CONFIG[overall.status].badge
                    }`}
                  >
                    {overall.status === 'on_track' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {STATUS_CONFIG[overall.status].label}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditModal(overall)}
                    aria-label="Edit overall budget"
                    className="rounded-lg border border-slate-800 bg-slate-950 p-2 text-slate-300 hover:text-emerald-300"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingBudget(overall)}
                    aria-label="Delete overall budget"
                    className="rounded-lg border border-slate-800 bg-slate-950 p-2 text-slate-300 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => openCreateModal('Overall')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Set Overall Budget
                </button>
              )}
            </div>

            {overall && (
              <div className="mt-5 space-y-2">
                <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      STATUS_CONFIG[overall.status].bar
                    }`}
                    style={{ width: `${Math.min(100, overall.utilization)}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between text-xs text-slate-400">
                  <span>
                    {overall.remaining >= 0
                      ? `${formatINR(overall.remaining)} remaining`
                      : `Overspent by ${formatINR(Math.abs(overall.remaining))}`}
                  </span>
                  <span>Alert threshold: {overall.alertThreshold}%</span>
                </div>
              </div>
            )}
          </div>

          {/* Category-Specific Budgets */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">Category Budgets</h2>
              <span className="text-xs text-slate-400">
                Total allocated: {formatINR(data?.summary?.totalCategoryAllocated || 0)}
              </span>
            </div>

            {categoryBudgets.length === 0 ? (
              <EmptyState
                icon={PiggyBank}
                title="No category budgets for this month"
                description="Create category-specific limits (like Food, Shopping, or Travel) to get warned before you overspend."
                action={
                  <button
                    type="button"
                    onClick={() =>
                      openCreateModal(
                        availableCategories.find((c) => c !== 'Overall') || 'Food'
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                  >
                    <Plus className="h-4 w-4" />
                    Add Category Budget
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {categoryBudgets.map((budget) => {
                  const cfg = STATUS_CONFIG[budget.status];
                  return (
                    <div
                      key={budget._id}
                      className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5 transition hover:border-slate-700/80"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-white">
                            {budget.category}
                          </h3>
                          <span
                            className={`mt-1.5 inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-medium ${cfg.badge}`}
                          >
                            {cfg.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(budget)}
                            aria-label={`Edit ${budget.category} budget`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-300"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingBudget(budget)}
                            aria-label={`Delete ${budget.category} budget`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 flex items-baseline justify-between text-sm">
                        <span className="font-bold text-white">{formatINR(budget.spent)}</span>
                        <span className="text-xs text-slate-400">
                          limit {formatINR(budget.amount)} ({budget.utilization}%)
                        </span>
                      </div>

                      <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${cfg.bar}`}
                          style={{ width: `${Math.min(100, budget.utilization)}%` }}
                        />
                      </div>

                      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                        <span
                          className={
                            budget.remaining < 0 ? 'font-medium text-rose-400' : 'text-slate-300'
                          }
                        >
                          {budget.remaining >= 0
                            ? `${formatINR(budget.remaining)} left`
                            : `${formatINR(Math.abs(budget.remaining))} over`}
                        </span>
                        <span>Warn at {budget.alertThreshold}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Budget History */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
            <div className="mb-4 flex items-center gap-2">
              <History className="h-4 w-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-white">Budget History</h2>
            </div>

            {history.length === 0 ? (
              <p className="text-sm text-slate-500">
                Historical budget adherence across months will appear here once you create budgets.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800/80 text-xs uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="py-3 pr-4 font-medium">Month</th>
                      <th className="py-3 pr-4 font-medium">Overall Limit</th>
                      <th className="py-3 pr-4 font-medium">Category Limits</th>
                      <th className="py-3 pr-4 font-medium">Total Spent</th>
                      <th className="py-3 pr-4 font-medium">Alerts</th>
                      <th className="py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {history.map((row) => (
                      <tr key={row.month} className="hover:bg-slate-800/30">
                        <td className="py-3 pr-4 font-semibold text-slate-100">{row.month}</td>
                        <td className="py-3 pr-4 text-slate-300">
                          {row.overallLimit !== null ? formatINR(row.overallLimit) : '—'}
                        </td>
                        <td className="py-3 pr-4 text-slate-300">
                          {formatINR(row.categoryAllocated)} ({row.budgetCount} budgets)
                        </td>
                        <td className="py-3 pr-4 font-semibold text-white">
                          {formatINR(row.totalSpent)}
                        </td>
                        <td className="py-3 pr-4">
                          {row.exceededCount > 0 ? (
                            <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-xs text-rose-300">
                              {row.exceededCount} exceeded
                            </span>
                          ) : row.warningCount > 0 ? (
                            <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-300">
                              {row.warningCount} warning
                            </span>
                          ) : (
                            <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-300">
                              On track
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (row.month !== selectedMonth) {
                                setLoading(true);
                                setSelectedMonth(row.month);
                              }
                            }}
                            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
                          >
                            {row.month === selectedMonth ? 'Viewing' : 'View'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Create / Edit Budget Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 id="budget-modal-title" className="text-lg font-semibold text-white">
                {editingBudget ? `Edit ${editingBudget.category} Budget` : 'Create Budget'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close budget modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <ErrorAlert message={formError} />

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Category
                </label>
                {editingBudget ? (
                  <input
                    type="text"
                    disabled
                    value={editingBudget.category}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5 text-sm text-slate-400"
                  />
                ) : (
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'Overall' ? 'Overall Monthly Budget' : cat}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Monthly Limit (INR)
                </label>
                <div className="relative">
                  <IndianRupee className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
                  <input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="e.g., 15000"
                    value={formAmount}
                    onChange={(e) => setFormAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2.5 pl-10 pr-4 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Warning Threshold (%)
                </label>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={formThreshold}
                  onChange={(e) => setFormThreshold(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Show a warning when spending reaches this percentage of your limit.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                  className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingBudget ? 'Update Budget' : 'Create Budget'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deletingBudget)}
        title="Delete Budget"
        message={
          deletingBudget
            ? `Remove the ${deletingBudget.category} budget (${formatINR(deletingBudget.amount)}) for ${deletingBudget.month}?`
            : ''
        }
        confirmLabel="Delete Budget"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingBudget(null)}
      />
    </div>
  );
};

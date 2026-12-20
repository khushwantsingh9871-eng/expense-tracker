import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Filter,
  Loader2,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_STYLES,
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  formatDateIST,
  formatINR,
} from '../constants/expenses';
import {
  deleteExpense,
  getExpenses,
  updateExpense,
} from '../services/expenseService';
import { getApiErrorMessage } from '../services/api';
import { ConfirmModal } from '../components/ConfirmModal';
import { ExpenseForm } from '../components/ExpenseForm';
import { EmptyState, ErrorAlert } from '../components/StateFeedback';

const INITIAL_FILTERS = {
  search: '',
  category: 'All',
  paymentMethod: 'All',
  startDate: '',
  endDate: '',
  sortBy: 'date',
  sortOrder: 'desc',
  page: 1,
  limit: 10,
};

export const ExpensesPage = () => {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState({ totalAmount: 0, totalCount: 0 });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);

  // Edit modal state
  const [editingExpense, setEditingExpense] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Delete modal state
  const [deletingExpense, setDeletingExpense] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Debounce search input updates
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => {
        if (prev.search === searchInput.trim()) return prev;
        setLoading(true);
        return { ...prev, search: searchInput.trim(), page: 1 };
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;

    getExpenses({
      search: filters.search,
      category: filters.category === 'All' ? '' : filters.category,
      paymentMethod: filters.paymentMethod === 'All' ? '' : filters.paymentMethod,
      startDate: filters.startDate,
      endDate: filters.endDate,
      sortBy: filters.sortBy,
      sortOrder: filters.sortOrder,
      page: filters.page,
      limit: filters.limit,
    })
      .then((data) => {
        if (!active) return;
        setExpenses(data.expenses || []);
        setSummary(data.summary || { totalAmount: 0, totalCount: 0 });
        setPagination(
          data.pagination || {
            total: 0,
            page: 1,
            limit: 10,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false,
          }
        );
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to load expenses.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, refreshToken]);

  const triggerReload = () => {
    setLoading(true);
    setRefreshToken((n) => n + 1);
  };

  const handleFilterChange = (field, value) => {
    setLoading(true);
    setFilters((prev) => ({ ...prev, [field]: value, page: 1 }));
  };

  const handleResetFilters = () => {
    setLoading(true);
    setSearchInput('');
    setFilters(INITIAL_FILTERS);
  };

  const handleToggleSortOrder = () => {
    setLoading(true);
    setFilters((prev) => ({
      ...prev,
      sortOrder: prev.sortOrder === 'desc' ? 'asc' : 'desc',
      page: 1,
    }));
  };

  const handleUpdateExpense = async (payload) => {
    if (!editingExpense) return;
    setSavingEdit(true);
    setEditError('');

    try {
      await updateExpense(editingExpense._id, payload);
      setEditingExpense(null);
      triggerReload();
    } catch (err) {
      setEditError(getApiErrorMessage(err, 'Failed to update expense.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingExpense) return;
    setDeleting(true);

    try {
      await deleteExpense(deletingExpense._id);
      setDeletingExpense(null);
      triggerReload();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete expense.'));
      setDeletingExpense(null);
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters =
    filters.search !== '' ||
    filters.category !== 'All' ||
    filters.paymentMethod !== 'All' ||
    filters.startDate !== '' ||
    filters.endDate !== '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Expenses</h1>
          <p className="mt-1 text-sm text-slate-400">
            Search, filter, sort, and manage all your personal transactions.
          </p>
        </div>

        <Link
          to="/add-expense"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" />
          Add Expense
        </Link>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Filtered Total Spending
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">
            {formatINR(summary.totalAmount)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Matching Transactions
          </p>
          <p className="mt-1 text-2xl font-bold text-white">{summary.totalCount}</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <Filter className="h-3.5 w-3.5 text-emerald-400" />
            Search & Filters
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-emerald-300"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search description, category, payment..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-emerald-500/60"
            />
          </div>

          {/* Category */}
          <select
            aria-label="Filter by category"
            value={filters.category}
            onChange={(e) => handleFilterChange('category', e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-emerald-500/60"
          >
            <option value="All">All Categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {/* Payment Method */}
          <select
            aria-label="Filter by payment method"
            value={filters.paymentMethod}
            onChange={(e) => handleFilterChange('paymentMethod', e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-emerald-500/60"
          >
            <option value="All">All Payments</option>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>

          {/* Start Date */}
          <input
            type="date"
            aria-label="Start date"
            value={filters.startDate}
            onChange={(e) => handleFilterChange('startDate', e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-emerald-500/60"
          />

          {/* End Date */}
          <input
            type="date"
            aria-label="End date"
            value={filters.endDate}
            onChange={(e) => handleFilterChange('endDate', e.target.value)}
            className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-emerald-500/60"
          />
        </div>

        {/* Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/70 pt-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400">Sort by:</span>
            <select
              aria-label="Sort field"
              value={filters.sortBy}
              onChange={(e) => handleFilterChange('sortBy', e.target.value)}
              className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-emerald-500/60"
            >
              <option value="date">Date</option>
              <option value="amount">Amount</option>
              <option value="createdAt">Created Time</option>
            </select>
            <button
              type="button"
              onClick={handleToggleSortOrder}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-700"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-emerald-400" />
              {filters.sortOrder === 'desc' ? 'Highest / Newest' : 'Lowest / Oldest'}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Rows:</span>
            <select
              aria-label="Items per page"
              value={filters.limit}
              onChange={(e) => handleFilterChange('limit', Number(e.target.value))}
              className="rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1 text-xs text-slate-200 outline-none"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {/* Expense List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-900/40 py-16">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
          <span className="ml-3 text-sm text-slate-400">Loading expenses...</span>
        </div>
      ) : expenses.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={hasActiveFilters ? 'No matching expenses found' : 'No expenses recorded yet'}
          description={
            hasActiveFilters
              ? 'Try adjusting your search query, category, or date range.'
              : 'Add your first expense to start tracking your personal spending.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
              >
                Clear Filters
              </button>
            ) : (
              <Link
                to="/add-expense"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <Plus className="h-4 w-4" />
                Add First Expense
              </Link>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/60">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800/80 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Date</th>
                  <th className="px-5 py-3.5 font-medium">Description</th>
                  <th className="px-5 py-3.5 font-medium">Category</th>
                  <th className="px-5 py-3.5 font-medium">Payment</th>
                  <th className="px-5 py-3.5 text-right font-medium">Amount</th>
                  <th className="px-5 py-3.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {expenses.map((expense) => {
                  const style = CATEGORY_STYLES[expense.category] || CATEGORY_STYLES.Other;
                  return (
                    <tr key={expense._id} className="transition hover:bg-slate-800/35">
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-300">
                        {formatDateIST(expense.date)}
                      </td>
                      <td className="max-w-xs truncate px-5 py-3.5 font-medium text-slate-100">
                        {expense.description}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}
                        >
                          {expense.category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-400">
                        {expense.paymentMethod}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-white">
                        {formatINR(expense.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditError('');
                              setEditingExpense(expense);
                            }}
                            aria-label={`Edit ${expense.description}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-emerald-300"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingExpense(expense)}
                            aria-label={`Delete ${expense.description}`}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="divide-y divide-slate-800/70 md:hidden">
            {expenses.map((expense) => {
              const style = CATEGORY_STYLES[expense.category] || CATEGORY_STYLES.Other;
              return (
                <div key={expense._id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-100">{expense.description}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {formatDateIST(expense.date)} • {expense.paymentMethod}
                      </p>
                    </div>
                    <p className="shrink-0 text-base font-bold text-white">
                      {formatINR(expense.amount)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span
                      className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}
                    >
                      {expense.category}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditError('');
                          setEditingExpense(expense);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1 text-xs text-slate-300"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingExpense(expense)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-slate-950/40 px-5 py-3.5 text-xs text-slate-400">
            <span>
              Page <strong className="text-slate-200">{pagination.page}</strong> of{' '}
              <strong className="text-slate-200">{pagination.totalPages}</strong> ({pagination.total} total)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPrevPage}
                onClick={() => {
                  setLoading(true);
                  setFilters((prev) => ({ ...prev, page: prev.page - 1 }));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => {
                  setLoading(true);
                  setFilters((prev) => ({ ...prev, page: prev.page + 1 }));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Expense Modal */}
      {editingExpense && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-expense-title"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
              <h2 id="edit-expense-title" className="text-lg font-semibold text-white">
                Edit Expense
              </h2>
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                aria-label="Close edit modal"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ExpenseForm
              key={editingExpense._id}
              initialValues={editingExpense}
              onSubmit={handleUpdateExpense}
              onCancel={() => setEditingExpense(null)}
              submitLabel="Save Changes"
              submitting={savingEdit}
              serverError={editError}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deletingExpense)}
        title="Delete Expense"
        message={
          deletingExpense
            ? `Are you sure you want to permanently delete "${deletingExpense.description}" (${formatINR(deletingExpense.amount)})?`
            : ''
        }
        confirmLabel="Delete Expense"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingExpense(null)}
      />
    </div>
  );
};

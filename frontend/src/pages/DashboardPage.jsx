import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  CalendarDays,
  Clock,
  Flame,
  IndianRupee,
  Loader2,
  Plus,
  ReceiptText,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/useAuth';
import {
  CATEGORY_STYLES,
  formatDateIST,
  formatINR,
} from '../constants/expenses';
import {
  getAnalyticsCategories,
  getAnalyticsSummary,
  getAnalyticsTrends,
} from '../services/analyticsService';
import { getApiErrorMessage } from '../services/api';
import { EmptyState, ErrorAlert } from '../components/StateFeedback';

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/95 px-3.5 py-2.5 text-xs shadow-xl">
      <p className="font-semibold text-slate-200">{label || item.name}</p>
      <p className="mt-1 font-bold text-emerald-400">{formatINR(item.value)}</p>
      {item.payload?.count !== undefined && (
        <p className="text-slate-400">{item.payload.count} transactions</p>
      )}
    </div>
  );
};

export const DashboardPage = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([
      getAnalyticsSummary(),
      getAnalyticsTrends({ months: 6 }),
      getAnalyticsCategories({ period: 'monthly' }),
    ])
      .then(([summaryRes, trendsRes, categoriesRes]) => {
        if (!active) return;
        setSummary(summaryRes.dashboard);
        setTrends(trendsRes.trends || []);
        setCategories(categoriesRes.categories || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to load dashboard data.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
        <span className="ml-3 text-sm text-slate-400">Loading your financial overview...</span>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Expenses',
      value: formatINR(summary?.totalExpenses?.totalAmount || 0),
      sub: `${summary?.totalExpenses?.count || 0} total entries`,
      icon: Wallet,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
    {
      label: "Today's Spending",
      value: formatINR(summary?.todayExpenses?.totalAmount || 0),
      sub: `${summary?.todayExpenses?.count || 0} today`,
      icon: Clock,
      accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
    },
    {
      label: 'This Week',
      value: formatINR(summary?.weekExpenses?.totalAmount || 0),
      sub: `${summary?.weekExpenses?.count || 0} this week`,
      icon: CalendarDays,
      accent: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      label: 'This Month',
      value: formatINR(summary?.monthExpenses?.totalAmount || 0),
      sub: `${summary?.monthExpenses?.count || 0} this month`,
      icon: IndianRupee,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    },
  ];

  const hasAnyExpenses = (summary?.totalExpenses?.count || 0) > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Welcome back, {user?.name?.split(' ')[0] || 'there'}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Here is your real-time personal spending snapshot in INR.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/analytics"
            className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
          >
            Detailed Analytics
          </Link>
          <Link
            to="/add-expense"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </Link>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ label, value, sub, icon: Icon, accent }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5 transition hover:border-slate-700/80"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {label}
              </span>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl border ${accent}`}>
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold text-white">{value}</p>
            <p className="mt-1 text-xs text-slate-400">{sub}</p>
          </div>
        ))}
      </div>

      {/* Insight Highlights: Average Daily, Highest Expense, Most Frequent Category */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            Average Daily Spending
          </div>
          <p className="mt-2.5 text-2xl font-bold text-white">
            {formatINR(summary?.averageDailySpending || 0)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Daily average across elapsed days this month
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
            <Flame className="h-4 w-4 text-rose-400" />
            Highest Expense
          </div>
          {summary?.highestExpense ? (
            <>
              <p className="mt-2.5 text-2xl font-bold text-white">
                {formatINR(summary.highestExpense.amount)}
              </p>
              <p className="mt-1 truncate text-xs text-slate-400">
                {summary.highestExpense.description} • {summary.highestExpense.category} (
                {formatDateIST(summary.highestExpense.date)})
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-sm text-slate-500">No expenses recorded yet</p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
            <Award className="h-4 w-4 text-amber-400" />
            Most Frequent Category
          </div>
          {summary?.mostFrequentCategory ? (
            <>
              <p className="mt-2.5 text-2xl font-bold text-white">
                {summary.mostFrequentCategory.category}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {summary.mostFrequentCategory.count} transactions •{' '}
                {formatINR(summary.mostFrequentCategory.totalAmount)} total
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-sm text-slate-500">No category history yet</p>
          )}
        </div>
      </div>

      {!hasAnyExpenses ? (
        <EmptyState
          icon={ReceiptText}
          title="Your SpendWise dashboard is ready"
          description="Add your first expense to unlock interactive monthly trends, category charts, and personalized insights."
          action={
            <Link
              to="/add-expense"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" />
              Add First Expense
            </Link>
          }
        />
      ) : (
        <>
          {/* Charts Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            {/* Monthly Spending Chart */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5 lg:col-span-3">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">Monthly Spending Trend</h2>
                  <p className="text-xs text-slate-400">Last 6 months spending trajectory</p>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trends} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip content={<ChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="totalAmount"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#dashTrendGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category-wise Spending Chart */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5 lg:col-span-2">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-white">This Month by Category</h2>
                <p className="text-xs text-slate-400">Distribution across spending categories</p>
              </div>

              {categories.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                  No expenses recorded this month yet.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categories}
                          dataKey="totalAmount"
                          nameKey="category"
                          cx="50%"
                          cy="50%"
                          innerRadius={48}
                          outerRadius={78}
                          paddingAngle={3}
                        >
                          {categories.map((entry) => (
                            <Cell
                              key={entry.category}
                              fill={(CATEGORY_STYLES[entry.category] || CATEGORY_STYLES.Other).color}
                              stroke="transparent"
                            />
                          ))}
                        </Pie>
                        <Tooltip content={<ChartTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="max-h-32 space-y-2 overflow-y-auto pr-1">
                    {categories.map((item) => {
                      const color = (CATEGORY_STYLES[item.category] || CATEGORY_STYLES.Other).color;
                      return (
                        <div
                          key={item.category}
                          className="flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            <span className="text-slate-300">{item.category}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-100">
                              {formatINR(item.totalAmount)}
                            </span>
                            <span className="w-10 text-right text-slate-400">
                              {item.percentage}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recent Transactions */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Recent Transactions</h2>
                <p className="text-xs text-slate-400">Your latest 5 recorded expenses</p>
              </div>
              <Link
                to="/expenses"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
              >
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-slate-800/70">
              {(summary?.recentTransactions || []).map((tx) => {
                const style = CATEGORY_STYLES[tx.category] || CATEGORY_STYLES.Other;
                return (
                  <div
                    key={tx._id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-100">
                        {tx.description}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                        <span>{formatDateIST(tx.date)}</span>
                        <span>•</span>
                        <span>{tx.paymentMethod}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}
                      >
                        {tx.category}
                      </span>
                      <span className="min-w-[85px] text-right text-sm font-bold text-white">
                        {formatINR(tx.amount)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

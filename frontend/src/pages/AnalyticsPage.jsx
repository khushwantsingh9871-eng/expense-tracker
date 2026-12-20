import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Calendar,
  Loader2,
  Minus,
  ReceiptText,
  TrendingUp,
} from 'lucide-react';
import {
  CATEGORY_STYLES,
  formatDateIST,
  formatINR,
  toDateInputIST,
} from '../constants/expenses';
import {
  getAnalyticsCategories,
  getAnalyticsSummary,
  getAnalyticsTrends,
} from '../services/analyticsService';
import { getApiErrorMessage } from '../services/api';
import { EmptyState, ErrorAlert } from '../components/StateFeedback';

const PERIOD_TABS = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

const getCurrentDefaults = () => {
  const today = toDateInputIST(new Date()); // YYYY-MM-DD
  const [y, m] = today.split('-');
  return {
    date: today,
    month: `${y}-${m}`,
    year: y,
  };
};

const AnalyticsTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/95 px-3.5 py-2.5 text-xs shadow-xl">
      <p className="font-semibold text-slate-200">{label || item.payload?.category}</p>
      <p className="mt-1 font-bold text-emerald-400">{formatINR(item.value)}</p>
      {item.payload?.count !== undefined && (
        <p className="text-slate-400">{item.payload.count} transactions</p>
      )}
    </div>
  );
};

export const AnalyticsPage = () => {
  const defaults = getCurrentDefaults();
  const [period, setPeriod] = useState('monthly');
  const [selectedDate, setSelectedDate] = useState(defaults.date);
  const [selectedWeekDate, setSelectedWeekDate] = useState(defaults.date);
  const [selectedMonth, setSelectedMonth] = useState(defaults.month);
  const [selectedYear, setSelectedYear] = useState(defaults.year);

  const [periodSummary, setPeriodSummary] = useState(null);
  const [trends, setTrends] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const params = { period };
    if (period === 'daily') params.date = selectedDate;
    if (period === 'weekly') params.date = selectedWeekDate;
    if (period === 'monthly') params.month = selectedMonth;
    if (period === 'yearly') params.year = selectedYear;

    Promise.all([
      getAnalyticsSummary(params),
      getAnalyticsTrends(params),
      getAnalyticsCategories(params),
    ])
      .then(([sumRes, trendRes, catRes]) => {
        if (!active) return;
        setPeriodSummary(sumRes.periodSummary || null);
        setTrends(trendRes.trends || []);
        setCategories(catRes.categories || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(getApiErrorMessage(err, 'Failed to load analytics data.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [period, selectedDate, selectedWeekDate, selectedMonth, selectedYear]);

  const handlePeriodChange = (nextPeriod) => {
    setLoading(true);
    setPeriod(nextPeriod);
  };

  const renderComparisonBadge = () => {
    const comp = periodSummary?.comparison;
    if (!comp) return null;

    if (comp.percentageChange === null) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
          New activity vs ₹0 prior
        </span>
      );
    }

    if (comp.difference > 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300">
          <ArrowUpRight className="h-3.5 w-3.5" />
          +{comp.percentageChange}% ({formatINR(comp.difference)}) vs previous
        </span>
      );
    }

    if (comp.difference < 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
          <ArrowDownRight className="h-3.5 w-3.5" />
          {comp.percentageChange}% ({formatINR(Math.abs(comp.difference))} saved) vs previous
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
        <Minus className="h-3.5 w-3.5" />
        0% change vs previous
      </span>
    );
  };

  const currentYearNum = Number(defaults.year);
  const yearOptions = Array.from({ length: 8 }, (_, idx) => String(currentYearNum - 5 + idx));

  return (
    <div className="space-y-6">
      {/* Header + Period Tabs */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-white">
            <BarChart3 className="h-6 w-6 text-emerald-400" />
            Expense Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Analyze spending trends, category shares, and period-over-period comparisons.
          </p>
        </div>

        {/* 4 Period Tabs */}
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/80 p-1">
          {PERIOD_TABS.map((tab) => {
            const active = period === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handlePeriodChange(tab.id)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Date / Week / Month / Year Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800/90 bg-slate-900/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <Calendar className="h-4 w-4 text-emerald-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Selected Period:
          </span>
          <span className="text-sm font-semibold text-white">
            {periodSummary?.label || '—'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {period === 'daily' && (
            <input
              type="date"
              aria-label="Select date"
              value={selectedDate}
              onChange={(e) => {
                if (!e.target.value) return;
                setLoading(true);
                setSelectedDate(e.target.value);
              }}
              className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
            />
          )}

          {period === 'weekly' && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Any day in week:</span>
              <input
                type="date"
                aria-label="Select date within week"
                value={selectedWeekDate}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setLoading(true);
                  setSelectedWeekDate(e.target.value);
                }}
                className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
              />
            </div>
          )}

          {period === 'monthly' && (
            <input
              type="month"
              aria-label="Select month"
              value={selectedMonth}
              onChange={(e) => {
                if (!e.target.value) return;
                setLoading(true);
                setSelectedMonth(e.target.value);
              }}
              className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
            />
          )}

          {period === 'yearly' && (
            <select
              aria-label="Select year"
              value={selectedYear}
              onChange={(e) => {
                setLoading(true);
                setSelectedYear(e.target.value);
              }}
              className="rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2 text-sm text-slate-100 outline-none focus:border-emerald-500/60"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-800/80 bg-slate-900/40 py-20">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
          <span className="ml-3 text-sm text-slate-400">Computing analytics...</span>
        </div>
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Total Spending
              </p>
              <p className="mt-2 text-2xl font-bold text-white">
                {formatINR(periodSummary?.totalSpending || 0)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {periodSummary?.transactionCount || 0} transactions
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                {period === 'daily' ? 'Avg Per Transaction' : 'Average Daily Spending'}
              </p>
              <p className="mt-2 text-2xl font-bold text-cyan-400">
                {formatINR(periodSummary?.averageSpending || 0)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Avg/txn: {formatINR(periodSummary?.averagePerTransaction || 0)}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
                <Award className="h-3.5 w-3.5 text-amber-400" />
                Highest Spending Category
              </p>
              {periodSummary?.highestCategory ? (
                <>
                  <p className="mt-2 text-2xl font-bold text-white">
                    {periodSummary.highestCategory.category}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {formatINR(periodSummary.highestCategory.totalAmount)} (
                    {periodSummary.highestCategory.count} txns)
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-500">No data in range</p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
                Previous Period
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-100">
                {formatINR(periodSummary?.comparison?.previousTotal || 0)}
              </p>
              <div className="mt-1.5">{renderComparisonBadge()}</div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            {/* Spending Trends Bar Chart */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5 lg:col-span-3">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-white">Spending Trend</h2>
                <p className="text-xs text-slate-400">
                  {period === 'daily'
                    ? '7-day context ending on selected date'
                    : `Breakdown across ${periodSummary?.label || period}`}
                </p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trends} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#64748b"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip content={<AnalyticsTooltip />} cursor={{ fill: '#1e293b', opacity: 0.4 }} />
                    <Bar dataKey="totalAmount" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={38} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category-wise Breakdown */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5 lg:col-span-2">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-white">Category Breakdown</h2>
                <p className="text-xs text-slate-400">Share of total spending in this period</p>
              </div>

              {categories.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                  No expenses found for this period.
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={categories.slice(0, 6)}
                        layout="vertical"
                        margin={{ top: 0, right: 12, left: 4, bottom: 0 }}
                      >
                        <XAxis type="number" hide />
                        <YAxis
                          type="category"
                          dataKey="category"
                          width={90}
                          stroke="#94a3b8"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                        />
                        <Tooltip content={<AnalyticsTooltip />} cursor={{ fill: '#1e293b', opacity: 0.4 }} />
                        <Bar dataKey="totalAmount" radius={[0, 6, 6, 0]} barSize={16}>
                          {categories.slice(0, 6).map((entry) => (
                            <Cell
                              key={entry.category}
                              fill={(CATEGORY_STYLES[entry.category] || CATEGORY_STYLES.Other).color}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="max-h-36 space-y-2 overflow-y-auto border-t border-slate-800/70 pt-3">
                    {categories.map((item) => {
                      const style = CATEGORY_STYLES[item.category] || CATEGORY_STYLES.Other;
                      return (
                        <div key={item.category} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: style.color }}
                            />
                            <span className="font-medium text-slate-200">{item.category}</span>
                            <span className="text-slate-500">({item.count})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">
                              {formatINR(item.totalAmount)}
                            </span>
                            <span className="w-11 text-right text-slate-400">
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

          {/* Expense History for Selected Period */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-white">Period Expense History</h2>
              <p className="text-xs text-slate-400">
                Transactions recorded during {periodSummary?.label || 'selected period'}
              </p>
            </div>

            {!periodSummary?.history?.length ? (
              <EmptyState
                icon={ReceiptText}
                title="No transactions in this period"
                description="Select another date, week, month, or year above to inspect historical spending."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800/80 text-xs uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="py-3 pr-4 font-medium">Date</th>
                      <th className="py-3 pr-4 font-medium">Description</th>
                      <th className="py-3 pr-4 font-medium">Category</th>
                      <th className="py-3 pr-4 font-medium">Payment</th>
                      <th className="py-3 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {periodSummary.history.map((item) => {
                      const style = CATEGORY_STYLES[item.category] || CATEGORY_STYLES.Other;
                      return (
                        <tr key={item._id} className="hover:bg-slate-800/30">
                          <td className="whitespace-nowrap py-3 pr-4 text-slate-300">
                            {formatDateIST(item.date)}
                          </td>
                          <td className="max-w-xs truncate py-3 pr-4 font-medium text-slate-100">
                            {item.description}
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4">
                            <span
                              className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-medium ${style.badge}`}
                            >
                              {item.category}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-3 pr-4 text-slate-400">
                            {item.paymentMethod}
                          </td>
                          <td className="whitespace-nowrap py-3 text-right font-semibold text-white">
                            {formatINR(item.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

import Expense from '../models/Expense.js';
import {
  getAppTimezone,
  getDatePartsInTimezone,
  getPeriodBounds,
  getStartOfDayInTimezone,
  resolveAnalyticsRange,
} from '../utils/dateHelpers.js';

const round2 = (num) => Math.round((Number(num) || 0) * 100) / 100;

const createHttpError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/**
 * Computes dashboard KPIs and optional period-specific analytics summary
 * using MongoDB aggregation pipelines scoped strictly to the authenticated user.
 * Route: GET /api/analytics/summary
 */
export const getAnalyticsSummary = async (req, res, next) => {
  try {
    const timeZone = getAppTimezone();
    const userId = req.user._id;
    const now = new Date();
    const nowParts = getDatePartsInTimezone(now, timeZone);

    const todayBounds = getPeriodBounds('today', now, timeZone);
    const weekBounds = getPeriodBounds('week', now, timeZone);
    const monthBounds = getPeriodBounds('month', now, timeZone);

    const [dashAgg] = await Expense.aggregate([
      { $match: { user: userId } },
      {
        $facet: {
          allTime: [
            { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
          ],
          today: [
            { $match: { date: { $gte: todayBounds.start, $lte: todayBounds.end } } },
            { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
          ],
          thisWeek: [
            { $match: { date: { $gte: weekBounds.start, $lte: weekBounds.end } } },
            { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
          ],
          thisMonth: [
            { $match: { date: { $gte: monthBounds.start, $lte: monthBounds.end } } },
            { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
          ],
          highestExpense: [
            { $sort: { amount: -1, date: -1 } },
            { $limit: 1 },
            {
              $project: {
                _id: 1,
                amount: 1,
                category: 1,
                description: 1,
                date: 1,
                paymentMethod: 1,
              },
            },
          ],
          mostFrequentCategory: [
            {
              $group: {
                _id: '$category',
                count: { $sum: 1 },
                totalAmount: { $sum: '$amount' },
              },
            },
            { $sort: { count: -1, totalAmount: -1 } },
            { $limit: 1 },
          ],
          recentTransactions: [
            { $sort: { date: -1, createdAt: -1 } },
            { $limit: 5 },
            {
              $project: {
                _id: 1,
                amount: 1,
                category: 1,
                description: 1,
                date: 1,
                paymentMethod: 1,
                createdAt: 1,
              },
            },
          ],
        },
      },
    ]);

    const monthTotal = round2(dashAgg?.thisMonth[0]?.totalAmount || 0);
    const elapsedDaysInMonth = Math.max(1, nowParts.day);
    const freqCat = dashAgg?.mostFrequentCategory[0];

    const dashboard = {
      totalExpenses: {
        totalAmount: round2(dashAgg?.allTime[0]?.totalAmount || 0),
        count: dashAgg?.allTime[0]?.count || 0,
      },
      todayExpenses: {
        totalAmount: round2(dashAgg?.today[0]?.totalAmount || 0),
        count: dashAgg?.today[0]?.count || 0,
      },
      weekExpenses: {
        totalAmount: round2(dashAgg?.thisWeek[0]?.totalAmount || 0),
        count: dashAgg?.thisWeek[0]?.count || 0,
      },
      monthExpenses: {
        totalAmount: monthTotal,
        count: dashAgg?.thisMonth[0]?.count || 0,
      },
      averageDailySpending: round2(monthTotal / elapsedDaysInMonth),
      highestExpense: dashAgg?.highestExpense[0] || null,
      mostFrequentCategory: freqCat
        ? {
            category: freqCat._id,
            count: freqCat.count,
            totalAmount: round2(freqCat.totalAmount),
          }
        : null,
      recentTransactions: dashAgg?.recentTransactions || [],
    };

    // Optional period analytics block when period filter is requested
    let periodSummary = null;
    if (req.query.period) {
      const range = resolveAnalyticsRange(req.query, timeZone);
      if (!range) {
        return next(createHttpError('Invalid period or date filter parameters.', 400));
      }

      const [periodAgg] = await Expense.aggregate([
        {
          $match: {
            user: userId,
            date: { $gte: range.prevStart, $lte: range.end },
          },
        },
        {
          $facet: {
            currentStats: [
              { $match: { date: { $gte: range.start, $lte: range.end } } },
              {
                $group: {
                  _id: null,
                  totalAmount: { $sum: '$amount' },
                  count: { $sum: 1 },
                },
              },
            ],
            previousStats: [
              { $match: { date: { $gte: range.prevStart, $lte: range.prevEnd } } },
              {
                $group: {
                  _id: null,
                  totalAmount: { $sum: '$amount' },
                  count: { $sum: 1 },
                },
              },
            ],
            highestCategory: [
              { $match: { date: { $gte: range.start, $lte: range.end } } },
              {
                $group: {
                  _id: '$category',
                  totalAmount: { $sum: '$amount' },
                  count: { $sum: 1 },
                },
              },
              { $sort: { totalAmount: -1, count: -1 } },
              { $limit: 1 },
            ],
            history: [
              { $match: { date: { $gte: range.start, $lte: range.end } } },
              { $sort: { date: -1, createdAt: -1 } },
              { $limit: 50 },
              {
                $project: {
                  _id: 1,
                  amount: 1,
                  category: 1,
                  description: 1,
                  date: 1,
                  paymentMethod: 1,
                  createdAt: 1,
                },
              },
            ],
          },
        },
      ]);

      const currentTotal = round2(periodAgg?.currentStats[0]?.totalAmount || 0);
      const currentCount = periodAgg?.currentStats[0]?.count || 0;
      const prevTotal = round2(periodAgg?.previousStats[0]?.totalAmount || 0);
      const prevCount = periodAgg?.previousStats[0]?.count || 0;

      // Determine elapsed days if the selected range includes the current day
      let effectiveDays = range.daysInPeriod;
      if (now >= range.start && now <= range.end) {
        const msPerDay = 24 * 60 * 60 * 1000;
        effectiveDays = Math.max(1, Math.floor((now.getTime() - range.start.getTime()) / msPerDay) + 1);
      }

      const difference = round2(currentTotal - prevTotal);
      let percentageChange = null;
      if (prevTotal > 0) {
        percentageChange = round2(((currentTotal - prevTotal) / prevTotal) * 100);
      } else if (currentTotal === 0) {
        percentageChange = 0;
      }

      const topCat = periodAgg?.highestCategory[0];

      periodSummary = {
        period: range.period,
        label: range.label,
        startDate: range.start.toISOString(),
        endDate: range.end.toISOString(),
        totalSpending: currentTotal,
        transactionCount: currentCount,
        averageSpending:
          range.period === 'daily'
            ? round2(currentCount > 0 ? currentTotal / currentCount : 0)
            : round2(currentTotal / effectiveDays),
        averagePerTransaction: round2(currentCount > 0 ? currentTotal / currentCount : 0),
        highestCategory: topCat
          ? {
              category: topCat._id,
              totalAmount: round2(topCat.totalAmount),
              count: topCat.count,
            }
          : null,
        comparison: {
          previousTotal: prevTotal,
          previousCount: prevCount,
          difference,
          percentageChange,
        },
        history: periodAgg?.history || [],
      };
    }

    res.status(200).json({
      success: true,
      timezone: timeZone,
      dashboard,
      ...(periodSummary && { periodSummary }),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Returns zero-filled spending trend time series via MongoDB aggregation.
 * Supports either rolling N-month history (Dashboard) or period-specific buckets (Analytics).
 * Route: GET /api/analytics/trends
 */
export const getAnalyticsTrends = async (req, res, next) => {
  try {
    const timeZone = getAppTimezone();
    const userId = req.user._id;

    // Dashboard rolling monthly trend when period is not specified
    if (!req.query.period) {
      const monthsCount = Math.min(24, Math.max(1, Number.parseInt(String(req.query.months || '6'), 10) || 6));
      const nowParts = getDatePartsInTimezone(new Date(), timeZone);
      const startMonthDate = getStartOfDayInTimezone(
        nowParts.year,
        nowParts.month - (monthsCount - 1),
        1,
        timeZone
      );
      const endMonthDate = new Date(
        getStartOfDayInTimezone(nowParts.year, nowParts.month + 1, 1, timeZone).getTime() - 1
      );

      const agg = await Expense.aggregate([
        {
          $match: {
            user: userId,
            date: { $gte: startMonthDate, $lte: endMonthDate },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m',
                date: '$date',
                timezone: timeZone,
              },
            },
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      const byKey = new Map(agg.map((item) => [item._id, item]));
      const trends = [];

      for (let i = monthsCount - 1; i >= 0; i -= 1) {
        const d = getStartOfDayInTimezone(nowParts.year, nowParts.month - i, 1, timeZone);
        const parts = getDatePartsInTimezone(d, timeZone);
        const key = `${parts.year}-${String(parts.month).padStart(2, '0')}`;
        const label = new Intl.DateTimeFormat('en-IN', {
          timeZone,
          month: 'short',
          year: '2-digit',
        }).format(d);

        const row = byKey.get(key);
        trends.push({
          key,
          label,
          totalAmount: round2(row?.totalAmount || 0),
          count: row?.count || 0,
        });
      }

      return res.status(200).json({
        success: true,
        mode: 'rolling_months',
        timezone: timeZone,
        trends,
      });
    }

    const range = resolveAnalyticsRange(req.query, timeZone);
    if (!range) {
      return next(createHttpError('Invalid period or date filter parameters.', 400));
    }

    const agg = await Expense.aggregate([
      {
        $match: {
          user: userId,
          date: { $gte: range.trendStart, $lte: range.trendEnd },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: range.trendFormat,
              date: '$date',
              timezone: timeZone,
            },
          },
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const byKey = new Map(agg.map((item) => [item._id, item]));
    const trends = range.buckets.map((bucket) => {
      const row = byKey.get(bucket.key);
      return {
        key: bucket.key,
        label: bucket.label,
        totalAmount: round2(row?.totalAmount || 0),
        count: row?.count || 0,
      };
    });

    res.status(200).json({
      success: true,
      period: range.period,
      label: range.label,
      timezone: timeZone,
      trends,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Returns category-wise spending breakdown for the authenticated user
 * across either all time (scope=all) or a selected analytics period.
 * Route: GET /api/analytics/categories
 */
export const getAnalyticsCategories = async (req, res, next) => {
  try {
    const timeZone = getAppTimezone();
    const userId = req.user._id;
    const match = { user: userId };
    let label = 'All Time';

    if (req.query.scope !== 'all') {
      const range = resolveAnalyticsRange(
        {
          period: req.query.period || 'monthly',
          date: req.query.date,
          week: req.query.week,
          month: req.query.month,
          year: req.query.year,
        },
        timeZone
      );
      if (!range) {
        return next(createHttpError('Invalid period or date filter parameters.', 400));
      }
      match.date = { $gte: range.start, $lte: range.end };
      label = range.label;
    }

    const agg = await Expense.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$category',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { totalAmount: -1, count: -1 } },
    ]);

    const grandTotal = agg.reduce((sum, item) => sum + item.totalAmount, 0);

    const categories = agg.map((item) => ({
      category: item._id,
      totalAmount: round2(item.totalAmount),
      count: item.count,
      percentage: grandTotal > 0 ? round2((item.totalAmount / grandTotal) * 100) : 0,
    }));

    res.status(200).json({
      success: true,
      label,
      timezone: timeZone,
      totalSpending: round2(grandTotal),
      categories,
    });
  } catch (error) {
    next(error);
  }
};

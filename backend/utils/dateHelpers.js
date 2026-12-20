export const DEFAULT_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Kolkata';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns the configured application timezone (defaults to Asia/Kolkata).
 */
export const getAppTimezone = () => process.env.APP_TIMEZONE || DEFAULT_TIMEZONE;

/**
 * Extracts wall-clock date/time components of a Date in a specific IANA timezone.
 */
export const getDatePartsInTimezone = (date = new Date(), timeZone = getAppTimezone()) => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      parts[part.type] = Number(part.value);
    }
  }

  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
};

/**
 * Computes the UTC Date corresponding to a wall-clock midnight (00:00:00.000)
 * in the target IANA timezone.
 */
export const getStartOfDayInTimezone = (year, month, day, timeZone = getAppTimezone()) => {
  const targetUtc = Date.UTC(year, month - 1, day, 0, 0, 0, 0);
  const firstGuessParts = getDatePartsInTimezone(new Date(targetUtc), timeZone);
  const firstOffsetMs =
    Date.UTC(
      firstGuessParts.year,
      firstGuessParts.month - 1,
      firstGuessParts.day,
      firstGuessParts.hour,
      firstGuessParts.minute,
      firstGuessParts.second
    ) - targetUtc;

  const refinedUtc = targetUtc - firstOffsetMs;
  const refinedParts = getDatePartsInTimezone(new Date(refinedUtc), timeZone);
  const secondOffsetMs =
    Date.UTC(
      refinedParts.year,
      refinedParts.month - 1,
      refinedParts.day,
      refinedParts.hour,
      refinedParts.minute,
      refinedParts.second
    ) - refinedUtc;

  return new Date(targetUtc - secondOffsetMs);
};

/**
 * Formats a Date into YYYY-MM-DD in the configured timezone.
 */
export const formatDateKeyInTimezone = (date = new Date(), timeZone = getAppTimezone()) => {
  const { year, month, day } = getDatePartsInTimezone(date, timeZone);
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

/**
 * Parses a YYYY-MM-DD string or ISO date string into a valid Date.
 * Date-only strings (YYYY-MM-DD) are anchored to 12:00:00 in the configured timezone
 * or start-of-day when boundary='start', end-of-day when boundary='end'.
 */
export const parseExpenseDate = (value, { boundary = 'noon', timeZone = getAppTimezone() } = {}) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  if (typeof value === 'string' && DATE_ONLY_REGEX.test(value.trim())) {
    const [year, month, day] = value.trim().split('-').map(Number);
    const start = getStartOfDayInTimezone(year, month, day, timeZone);

    // Validate that JS calendar rollover didn't turn e.g. 2026-02-30 into March
    const check = getDatePartsInTimezone(start, timeZone);
    if (check.year !== year || check.month !== month || check.day !== day) {
      return null;
    }

    if (boundary === 'start') {
      return start;
    }
    if (boundary === 'end') {
      const nextDayStart = getStartOfDayInTimezone(year, month, day + 1, timeZone);
      return new Date(nextDayStart.getTime() - 1);
    }
    // Anchor date-only expense entries to 12:00 PM in app timezone to avoid edge-of-day drift
    return new Date(start.getTime() + 12 * 60 * 60 * 1000);
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  if (boundary === 'start' || boundary === 'end') {
    const { year, month, day } = getDatePartsInTimezone(parsed, timeZone);
    if (boundary === 'start') {
      return getStartOfDayInTimezone(year, month, day, timeZone);
    }
    const nextDayStart = getStartOfDayInTimezone(year, month, day + 1, timeZone);
    return new Date(nextDayStart.getTime() - 1);
  }

  return parsed;
};

/**
 * Returns { start, end } UTC Date bounds for today, current week (Mon-Sun),
 * current month, or current year in the configured timezone.
 */
export const getPeriodBounds = (period, referenceDate = new Date(), timeZone = getAppTimezone()) => {
  const { year, month, day } = getDatePartsInTimezone(referenceDate, timeZone);

  if (period === 'today' || period === 'daily') {
    const start = getStartOfDayInTimezone(year, month, day, timeZone);
    const next = getStartOfDayInTimezone(year, month, day + 1, timeZone);
    return { start, end: new Date(next.getTime() - 1) };
  }

  if (period === 'week' || period === 'weekly') {
    const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay(); // 0=Sun..6=Sat
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const start = getStartOfDayInTimezone(year, month, day - diffToMonday, timeZone);
    const nextWeek = getStartOfDayInTimezone(year, month, day - diffToMonday + 7, timeZone);
    return { start, end: new Date(nextWeek.getTime() - 1) };
  }

  if (period === 'month' || period === 'monthly') {
    const start = getStartOfDayInTimezone(year, month, 1, timeZone);
    const nextMonth = getStartOfDayInTimezone(year, month + 1, 1, timeZone);
    return { start, end: new Date(nextMonth.getTime() - 1) };
  }

  if (period === 'year' || period === 'yearly') {
    const start = getStartOfDayInTimezone(year, 1, 1, timeZone);
    const nextYear = getStartOfDayInTimezone(year + 1, 1, 1, timeZone);
    return { start, end: new Date(nextYear.getTime() - 1) };
  }

  throw new Error(`Unsupported period: ${period}`);
};

/**
 * Resolves an ISO week string (YYYY-Www) into the UTC Date of that week's Monday in UTC calendar terms.
 */
const parseIsoWeekToDateParts = (weekStr) => {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekStr.trim());
  if (!match) return null;

  const isoYear = Number(match[1]);
  const isoWeek = Number(match[2]);
  if (isoWeek < 1 || isoWeek > 53) return null;

  // Jan 4 is always in ISO week 1
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7; // 1=Mon..7=Sun
  const week1Monday = new Date(Date.UTC(isoYear, 0, 4 - (jan4Day - 1)));
  const targetMonday = new Date(week1Monday.getTime() + (isoWeek - 1) * 7 * 24 * 60 * 60 * 1000);

  return {
    year: targetMonday.getUTCFullYear(),
    month: targetMonday.getUTCMonth() + 1,
    day: targetMonday.getUTCDate(),
  };
};

/**
 * Resolves current, previous, and trend bucket descriptors for analytics queries
 * across daily, weekly, monthly, and yearly periods using a consistent timezone.
 */
export const resolveAnalyticsRange = (
  { period = 'monthly', date, week, month, year } = {},
  timeZone = getAppTimezone()
) => {
  const nowParts = getDatePartsInTimezone(new Date(), timeZone);
  const normalizedPeriod = String(period).toLowerCase();

  if (normalizedPeriod === 'daily') {
    let targetParts = { year: nowParts.year, month: nowParts.month, day: nowParts.day };
    if (date) {
      const parsed = parseExpenseDate(String(date), { boundary: 'noon', timeZone });
      if (!parsed) return null;
      targetParts = getDatePartsInTimezone(parsed, timeZone);
    }

    const start = getStartOfDayInTimezone(targetParts.year, targetParts.month, targetParts.day, timeZone);
    const next = getStartOfDayInTimezone(targetParts.year, targetParts.month, targetParts.day + 1, timeZone);
    const prevStart = getStartOfDayInTimezone(targetParts.year, targetParts.month, targetParts.day - 1, timeZone);
    const trendStart = getStartOfDayInTimezone(targetParts.year, targetParts.month, targetParts.day - 6, timeZone);

    const buckets = [];
    for (let i = -6; i <= 0; i += 1) {
      const d = getStartOfDayInTimezone(targetParts.year, targetParts.month, targetParts.day + i, timeZone);
      const key = formatDateKeyInTimezone(d, timeZone);
      buckets.push({ key, label: key.slice(5) });
    }

    return {
      period: 'daily',
      label: formatDateKeyInTimezone(start, timeZone),
      start,
      end: new Date(next.getTime() - 1),
      prevStart,
      prevEnd: new Date(start.getTime() - 1),
      daysInPeriod: 1,
      trendStart,
      trendEnd: new Date(next.getTime() - 1),
      trendFormat: '%Y-%m-%d',
      buckets,
    };
  }

  if (normalizedPeriod === 'weekly') {
    let baseParts = { year: nowParts.year, month: nowParts.month, day: nowParts.day };
    if (week) {
      const parsedWeek = parseIsoWeekToDateParts(String(week));
      if (!parsedWeek) return null;
      baseParts = parsedWeek;
    } else if (date) {
      const parsed = parseExpenseDate(String(date), { boundary: 'noon', timeZone });
      if (!parsed) return null;
      baseParts = getDatePartsInTimezone(parsed, timeZone);
    }

    const dow = new Date(Date.UTC(baseParts.year, baseParts.month - 1, baseParts.day)).getUTCDay();
    const diffToMon = dow === 0 ? 6 : dow - 1;
    const mondayDay = baseParts.day - diffToMon;

    const start = getStartOfDayInTimezone(baseParts.year, baseParts.month, mondayDay, timeZone);
    const nextWeek = getStartOfDayInTimezone(baseParts.year, baseParts.month, mondayDay + 7, timeZone);
    const prevStart = getStartOfDayInTimezone(baseParts.year, baseParts.month, mondayDay - 7, timeZone);

    const buckets = [];
    for (let i = 0; i < 7; i += 1) {
      const d = getStartOfDayInTimezone(baseParts.year, baseParts.month, mondayDay + i, timeZone);
      const key = formatDateKeyInTimezone(d, timeZone);
      const label = new Intl.DateTimeFormat('en-IN', {
        timeZone,
        weekday: 'short',
        day: 'numeric',
      }).format(d);
      buckets.push({ key, label });
    }

    return {
      period: 'weekly',
      label: `${formatDateKeyInTimezone(start, timeZone)} to ${formatDateKeyInTimezone(
        new Date(nextWeek.getTime() - 1),
        timeZone
      )}`,
      start,
      end: new Date(nextWeek.getTime() - 1),
      prevStart,
      prevEnd: new Date(start.getTime() - 1),
      daysInPeriod: 7,
      trendStart: start,
      trendEnd: new Date(nextWeek.getTime() - 1),
      trendFormat: '%Y-%m-%d',
      buckets,
    };
  }

  if (normalizedPeriod === 'monthly') {
    let targetYear = nowParts.year;
    let targetMonth = nowParts.month;

    if (month) {
      const mMatch = /^(\d{4})-(\d{2})$/.exec(String(month).trim());
      if (!mMatch) return null;
      targetYear = Number(mMatch[1]);
      targetMonth = Number(mMatch[2]);
      if (targetMonth < 1 || targetMonth > 12) return null;
    }

    const start = getStartOfDayInTimezone(targetYear, targetMonth, 1, timeZone);
    const nextMonth = getStartOfDayInTimezone(targetYear, targetMonth + 1, 1, timeZone);
    const prevStart = getStartOfDayInTimezone(targetYear, targetMonth - 1, 1, timeZone);
    const daysInMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();

    const buckets = [];
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dayDate = getStartOfDayInTimezone(targetYear, targetMonth, d, timeZone);
      const key = formatDateKeyInTimezone(dayDate, timeZone);
      buckets.push({ key, label: String(d) });
    }

    const monthLabel = new Intl.DateTimeFormat('en-IN', {
      timeZone,
      month: 'long',
      year: 'numeric',
    }).format(start);

    return {
      period: 'monthly',
      label: monthLabel,
      start,
      end: new Date(nextMonth.getTime() - 1),
      prevStart,
      prevEnd: new Date(start.getTime() - 1),
      daysInPeriod: daysInMonth,
      trendStart: start,
      trendEnd: new Date(nextMonth.getTime() - 1),
      trendFormat: '%Y-%m-%d',
      buckets,
    };
  }

  if (normalizedPeriod === 'yearly') {
    let targetYear = nowParts.year;
    if (year) {
      const parsedYear = Number(year);
      if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) return null;
      targetYear = parsedYear;
    }

    const start = getStartOfDayInTimezone(targetYear, 1, 1, timeZone);
    const nextYear = getStartOfDayInTimezone(targetYear + 1, 1, 1, timeZone);
    const prevStart = getStartOfDayInTimezone(targetYear - 1, 1, 1, timeZone);
    const isLeap = (targetYear % 4 === 0 && targetYear % 100 !== 0) || targetYear % 400 === 0;

    const buckets = [];
    for (let m = 1; m <= 12; m += 1) {
      const mDate = getStartOfDayInTimezone(targetYear, m, 1, timeZone);
      const key = `${targetYear}-${String(m).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en-IN', { timeZone, month: 'short' }).format(mDate);
      buckets.push({ key, label });
    }

    return {
      period: 'yearly',
      label: String(targetYear),
      start,
      end: new Date(nextYear.getTime() - 1),
      prevStart,
      prevEnd: new Date(start.getTime() - 1),
      daysInPeriod: isLeap ? 366 : 365,
      trendStart: start,
      trendEnd: new Date(nextYear.getTime() - 1),
      trendFormat: '%Y-%m',
      buckets,
    };
  }

  return null;
};

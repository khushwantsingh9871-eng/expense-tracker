export const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Rent',
  'Bills',
  'Entertainment',
  'Healthcare',
  'Education',
  'Groceries',
  'Other',
];

export const PAYMENT_METHODS = [
  'UPI',
  'Cash',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Wallet',
  'Other',
];

export const CATEGORY_STYLES = {
  Food: { badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30', color: '#f59e0b' },
  Travel: { badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30', color: '#0ea5e9' },
  Shopping: { badge: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30', color: '#d946ef' },
  Rent: { badge: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30', color: '#6366f1' },
  Bills: { badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30', color: '#f43f5e' },
  Entertainment: { badge: 'bg-violet-500/15 text-violet-300 border-violet-500/30', color: '#8b5cf6' },
  Healthcare: { badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', color: '#10b981' },
  Education: { badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30', color: '#06b6d4' },
  Groceries: { badge: 'bg-lime-500/15 text-lime-300 border-lime-500/30', color: '#84cc16' },
  Other: { badge: 'bg-slate-500/15 text-slate-300 border-slate-500/30', color: '#94a3b8' },
};

/**
 * Formats a numeric value in Indian Rupees (₹) using en-IN numbering system.
 */
export const formatINR = (amount) => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
};

/**
 * Formats an ISO date string into a readable date in Asia/Kolkata timezone.
 */
export const formatDateIST = (dateValue) => {
  if (!dateValue) return '—';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
};

/**
 * Returns YYYY-MM-DD in Asia/Kolkata timezone for date input fields.
 */
export const toDateInputIST = (dateValue = new Date()) => {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};

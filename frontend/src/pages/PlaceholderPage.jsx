import { Link } from 'react-router-dom';
import { ArrowRight, PlusCircle, ReceiptText } from 'lucide-react';

export const PlaceholderPage = ({ title, phase, description }) => (
  <div className="space-y-6">
    <div>
      <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
        Scheduled for {phase}
      </span>
      <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">{title}</h1>
      <p className="mt-1 text-sm text-slate-400">{description}</p>
    </div>

    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-6">
      <p className="text-sm text-slate-300">
        Authentication and Expense Management are active right now. Start recording or reviewing your expenses while upcoming phases are rolled out.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link
          to="/add-expense"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <PlusCircle className="h-4 w-4" />
          Add Expense
        </Link>
        <Link
          to="/expenses"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700"
        >
          <ReceiptText className="h-4 w-4" />
          View Expenses
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  </div>
);

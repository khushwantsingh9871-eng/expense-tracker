import { Globe, IndianRupee, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { formatDateIST } from '../constants/expenses';

export const SettingsPage = () => {
  const { user, logout } = useAuth();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Your SpendWise profile, security configuration, and regional defaults.
        </p>
      </div>

      {/* Account Profile */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-6">
        <h2 className="mb-4 text-base font-semibold text-white">Account Profile</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
              <User className="h-3.5 w-3.5 text-emerald-400" />
              Name
            </p>
            <p className="mt-1.5 text-sm font-semibold text-slate-100">{user?.name || '—'}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
              <Mail className="h-3.5 w-3.5 text-emerald-400" />
              Email
            </p>
            <p className="mt-1.5 text-sm font-semibold text-slate-100">{user?.email || '—'}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
              <IndianRupee className="h-3.5 w-3.5 text-cyan-400" />
              Currency
            </p>
            <p className="mt-1.5 text-sm font-semibold text-slate-100">Indian Rupee (INR ₹)</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
              <Globe className="h-3.5 w-3.5 text-cyan-400" />
              Timezone & Member Since
            </p>
            <p className="mt-1.5 text-sm font-semibold text-slate-100">
              Asia/Kolkata • Joined {formatDateIST(user?.createdAt)}
            </p>
          </div>
        </div>
      </div>

      {/* Security Status */}
      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-semibold text-white">Security & Session Isolation</h2>
            <p className="mt-1 text-sm text-slate-400">
              Your session uses an HTTP-only signed JWT cookie. All expense, budget, and AI requests are scoped exclusively to your verified server-side identity.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
                <Lock className="h-3 w-3" />
                HTTP-only Cookie Active
              </span>
              <button
                type="button"
                onClick={logout}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
              >
                Sign Out of This Session
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

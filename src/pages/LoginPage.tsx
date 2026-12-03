import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LogIn, Mail, Lock, ArrowLeft, Loader2 } from "lucide-react";
import { supabase, APP_CONFIG } from "../lib/supabase";

export function LoginPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const nextPath = params.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!supabase) {
      setError("Supabase environment is not configured.");
      return;
    }
    setLoading(true);
    try {
      const { error: authErr } = await supabase.auth.signInWithPassword({ email, password });
      if (authErr) {
        setError(authErr.message);
        return;
      }
      navigate(nextPath.startsWith("/") ? nextPath : "/dashboard");
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordReset() {
    setError(null);
    setMessage(null);
    if (!supabase || !email) {
      setError("Enter your email address first to receive a password reset link.");
      return;
    }
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (resetErr) setError(resetErr.message);
    else setMessage("Password reset link sent to your email.");
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-stone-200 shadow-sm p-8 space-y-6">
        <a href={APP_CONFIG.websiteUrl} className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-800">
          <ArrowLeft className="size-3.5" /> Back to LifeSakhi Website
        </a>

        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">LifeSakhi Customer Portal</span>
          <h1 className="text-2xl font-bold text-slate-900">Sign In to Continue</h1>
          <p className="text-xs text-slate-500">Manage bookings, family care recipients, payments, and support.</p>
        </div>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
        {message && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{message}</div>}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5"><Mail className="size-3.5" /> Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" placeholder="you@example.com" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5"><Lock className="size-3.5" /> Password</label>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" placeholder="••••••••" />
          </div>
          <button type="submit" disabled={loading} className="w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-2">
            {loading ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
            Sign In
          </button>
        </form>

        <div className="flex items-center justify-between text-xs pt-2 border-t border-stone-200">
          <button type="button" onClick={handlePasswordReset} className="text-emerald-700 hover:underline font-medium">
            Forgot password?
          </button>
          <Link to={`/register?next=${encodeURIComponent(nextPath)}`} className="text-amber-700 hover:underline font-semibold">
            Create Customer Account &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

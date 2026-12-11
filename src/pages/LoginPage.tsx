import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LogIn, Mail, Lock, ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import { supabase, APP_CONFIG } from "../lib/supabase";
import { PasswordInput } from "../components/PasswordInput";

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
      setError("Authentication service is not configured.");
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
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (resetErr) setError(resetErr.message);
    else setMessage("Password reset link sent to your email.");
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
      <div className="w-full max-w-md card-soft p-8 space-y-6">
        <a href={APP_CONFIG.websiteUrl} className="inline-flex items-center gap-1.5 text-xs text-[#5B6864] hover:text-[#1F4E46]">
          <ArrowLeft className="size-3.5" /> Back to LifeSakhi Website
        </a>

        <div className="flex items-center gap-3">
          <div className="size-11 rounded-full bg-[#1F4E46] text-[#FAF7F2] grid place-items-center font-display font-bold text-xl">L</div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#1F4E46]">LifeSakhi Customer Portal</span>
            <h1 className="font-display text-2xl font-semibold text-[#1F2B28]">Sign In to Continue</h1>
          </div>
        </div>

        <p className="text-xs text-[#5B6864]">Manage family bookings, care recipients, quotations, and 24/7 support.</p>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
        {message && <div className="p-3 rounded-xl bg-[#E8F1EE] border border-[#1F4E46]/20 text-xs text-[#1F4E46]">{message}</div>}

        <form onSubmit={handleLogin} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#1F2B28] flex items-center gap-1.5"><Mail className="size-3.5 text-[#1F4E46]" /> Email</label>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5 text-sm" placeholder="you@example.com" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[#1F2B28] flex items-center gap-1.5"><Lock className="size-3.5 text-[#1F4E46]" /> Password</label>
            <PasswordInput required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
          </div>
          <button type="submit" disabled={loading} className="w-full h-11 rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors">
            {loading ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
            Sign In
          </button>
        </form>

        <div className="flex items-center justify-between text-xs pt-3 border-t border-[#EDE0D4]">
          <button type="button" onClick={handlePasswordReset} className="text-[#1F4E46] hover:underline font-medium">
            Forgot password?
          </button>
          <Link to={`/register?next=${encodeURIComponent(nextPath)}`} className="text-[#C46A4E] hover:underline font-semibold">
            Create Account &rarr;
          </Link>
        </div>

        <p className="text-[11px] text-center text-[#6B7773] flex items-center justify-center gap-1">
          <ShieldCheck className="size-3.5 text-[#1F4E46]" /> Protected by LifeSakhi Central Identity
        </p>
      </div>
    </div>
  );
}

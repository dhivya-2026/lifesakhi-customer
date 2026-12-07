import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { UserPlus, Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { PasswordInput } from "../components/PasswordInput";

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const nextPath = params.get("next") || "/dashboard";

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!supabase) {
      setError("Supabase environment is not configured.");
      return;
    }
    setLoading(true);
    try {
      const { data, error: signErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName, phone, city },
          emailRedirectTo: `${window.location.origin}/login?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (signErr) {
        setError(signErr.message);
        return;
      }
      if (data.session) {
        navigate(nextPath.startsWith("/") ? nextPath : "/dashboard");
      } else {
        setNotice("Account created! Please check your email to verify your account before signing in.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-stone-200 shadow-sm p-8 space-y-6">
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">New Family Account</span>
          <h1 className="text-2xl font-bold text-slate-900">Create Customer Account</h1>
        </div>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
        {notice && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{notice}</div>}

        <form onSubmit={handleRegister} className="space-y-3.5">
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile / WhatsApp *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
          <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address *" className="w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
          <PasswordInput required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 8 chars) *" />

          <button type="submit" disabled={loading} className="w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-2">
            {loading ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            Register &amp; Continue
          </button>
        </form>

        <p className="text-xs text-center text-slate-500">
          Already registered?{" "}
          <Link to={`/login?next=${encodeURIComponent(nextPath)}`} className="text-emerald-700 font-semibold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

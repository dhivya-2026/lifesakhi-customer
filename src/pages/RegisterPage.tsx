import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { UserPlus, Loader2, ArrowLeft, ShieldCheck } from "lucide-react";
import { supabase, APP_CONFIG } from "../lib/supabase";
import { PasswordInput } from "../components/PasswordInput";

export function RegisterPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const nextPath = params.get("next") || "/dashboard";
  const initialRef = (params.get("ref") || "").toUpperCase();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [referralCode, setReferralCode] = useState(initialRef);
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
      setError("Authentication service is not configured.");
      return;
    }
    setLoading(true);
    try {
      const { data, error: signErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
            city,
            referral_code: referralCode.trim() ? referralCode.trim().toUpperCase() : undefined,
          },
          emailRedirectTo: `${window.location.origin}/login?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (signErr) {
        setError(signErr.message);
        return;
      }
      if (data.session) {
        if (referralCode.trim()) {
          await supabase.rpc("claim_referral_code", { p_referral_code: referralCode.trim().toUpperCase() });
        }
        navigate(nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard");
      } else {
        setNotice("Account created! Please check your email to verify your account before signing in.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F6EDE5] flex items-center justify-center p-4">
      <div className="w-full max-w-md card-soft p-8 space-y-6">
        <a href={APP_CONFIG.websiteUrl} className="inline-flex items-center gap-1.5 text-xs text-[#5C5552] hover:text-[#344C42]">
          <ArrowLeft className="size-3.5" /> Back to LifeSakhi Website
        </a>

        <div className="flex items-center gap-3">
          <div className="size-11 rounded-full bg-[#344C42] text-[#F6EDE5] grid place-items-center font-display font-bold text-xl">L</div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#742F43]">New Family Account</span>
            <h1 className="font-display text-2xl font-semibold text-[#302B2B]">Create Customer Account</h1>
          </div>
        </div>

        <p className="text-xs text-[#5C5552]">
          Register once to save family recipients, schedule verified Saha support, and track bookings seamlessly.
        </p>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
        {notice && <div className="p-3 rounded-xl bg-[#E4ECE7] border border-[#344C42]/20 text-xs text-[#344C42]">{notice}</div>}

        <form onSubmit={handleRegister} className="space-y-3.5">
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name *" className="w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3.5 text-sm" />
          <div className="grid grid-cols-2 gap-2.5">
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile / WhatsApp *" className="w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3.5 text-sm" />
            <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3 text-sm">
              <option value="Bengaluru">Bengaluru</option>
              <option value="Chennai">Chennai</option>
              <option value="Hyderabad">Hyderabad</option>
              <option value="Coimbatore">Coimbatore</option>
            </select>
          </div>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address *" className="w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3.5 text-sm" />
          <input value={referralCode} onChange={(e) => setReferralCode(e.target.value.toUpperCase())} placeholder="Referral Code (Optional, e.g. SAKHI-...)" className="w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3.5 text-xs font-mono" />
          <PasswordInput required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 8 chars) *" />

          <button type="submit" disabled={loading} className="w-full h-11 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors">
            {loading ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
            Register &amp; Continue
          </button>
        </form>

        <div className="flex items-center justify-between text-xs pt-3 border-t border-[#EDE0D4]">
          <span className="text-[#5C5552]">Already registered?</span>
          <Link to={`/login?next=${encodeURIComponent(nextPath)}`} className="text-[#344C42] font-semibold hover:underline">
            Sign In &rarr;
          </Link>
        </div>

        <p className="text-[11px] text-center text-[#5C5552] flex items-center justify-center gap-1">
          <ShieldCheck className="size-3.5 text-[#344C42]" /> Protected by LifeSakhi Unified Authentication
        </p>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";

export function isValidHandoffCode(code: string | null): code is string {
  return Boolean(code && /^[a-zA-Z0-9_-]{16,128}$/.test(code));
}

export function sanitizeNextPath(nextPath: string | null): string {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "/dashboard";
  }
  return nextPath;
}

export function AuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = params.get("code");
    const fallbackNext = sanitizeNextPath(params.get("next"));

    if (!isValidHandoffCode(code) || !supabase) {
      setError("Invalid or missing cross-app handoff code.");
      return;
    }

    (async () => {
      const { data, error: fnErr } = await supabase.functions.invoke("auth-handoff", {
        body: { action: "exchange", code },
      });
      if (fnErr || !data?.token_hash) {
        setError("Handoff code expired or already used. Please sign in again.");
        return;
      }

      const { error: otpErr } = await supabase.auth.verifyOtp({
        token_hash: data.token_hash,
        type: "magiclink",
      });
      if (otpErr) {
        setError(otpErr.message);
        return;
      }

      navigate(sanitizeNextPath(data.next_path || fallbackNext), { replace: true });
    })();
  }, [params, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="text-center space-y-3">
        {error ? (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
        ) : (
          <>
            <Loader2 className="size-7 animate-spin text-emerald-700 mx-auto" />
            <p className="text-sm text-slate-600">Completing secure sign-in...</p>
          </>
        )}
      </div>
    </div>
  );
}

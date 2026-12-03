import { useState } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { Calendar, MapPin, ShieldCheck, CheckCircle2, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

const SERVICES = [
  { slug: "elderly-care", name: "Elderly Care & Companionship", baseRate: 900 },
  { slug: "hospital-attendants", name: "Hospital Bedside Support", baseRate: 1100 },
  { slug: "nursing-services", name: "Clinical Nursing Care", baseRate: 1600 },
  { slug: "post-natal-care", name: "Post-Natal & Newborn Care", baseRate: 1400 },
  { slug: "railway-airport-assistance", name: "Train & Flight Assisted Travel", baseRate: 1200 },
];

export function buildLoginRedirectUrl(pathname: string, search: string): string {
  const intended = `${pathname}${search}`;
  return `/login?next=${encodeURIComponent(intended)}`;
}

export function BookingPage() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();

  const initialService = params.get("service") || "elderly-care";
  const initialCity = params.get("city") || "Bengaluru";

  const [serviceSlug, setServiceSlug] = useState(initialService);
  const [city, setCity] = useState(initialCity);
  const [serviceLocation, setServiceLocation] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [durationDays, setDurationDays] = useState(1);
  const [beneficiaryName, setBeneficiaryName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="size-6 animate-spin text-emerald-700" />
      </div>
    );
  }

  // MANDATORY LOGIN BEFORE BOOKING (Section 8)
  if (!user) {
    return <Navigate to={buildLoginRedirectUrl(location.pathname, location.search)} replace />;
  }

  const selectedService = SERVICES.find((s) => s.slug === serviceSlug) || SERVICES[0];
  const estimatedTotal = selectedService.baseRate * Math.max(1, durationDays);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!supabase) {
      setError("Supabase client is not configured.");
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `bk_${user!.id}_${serviceSlug}_${startDate}_${Date.now()}`;
      const { data, error: fnErr } = await supabase.functions.invoke("booking-create", {
        body: {
          idempotency_key: idempotencyKey,
          service_category: selectedService.name,
          service_type: selectedService.slug,
          city,
          service_location: serviceLocation,
          start_date: startDate,
          start_time: startTime,
          duration: `${durationDays} day(s)`,
          special_requirements: notes,
          responses: { beneficiary_name: beneficiaryName, estimated_total_inr: estimatedTotal },
        },
      });
      if (fnErr || !data?.booking_id) {
        setError(fnErr?.message || data?.error || "Booking submission failed.");
        return;
      }
      setBookingRef(data.booking_id);
    } finally {
      setSubmitting(false);
    }
  }

  if (bookingRef) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-2xl border border-emerald-200 p-8 text-center space-y-4">
        <CheckCircle2 className="size-12 text-emerald-700 mx-auto" />
        <h2 className="text-2xl font-bold text-slate-900">Booking Submitted</h2>
        <p className="text-sm text-slate-600">
          Reference: <strong className="font-mono text-emerald-800">{bookingRef}</strong>
        </p>
        <p className="text-xs text-slate-500">Your request has been saved to the central LifeSakhi database and routed to our operations desk.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Authenticated Booking</span>
            <h1 className="text-2xl font-bold text-slate-900">Book Care Service</h1>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full font-medium">
            <ShieldCheck className="size-3.5" /> {user.email}
          </span>
        </div>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-700">Service *</label>
              <select value={serviceSlug} onChange={(e) => setServiceSlug(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm">
                {SERVICES.map((s) => (
                  <option key={s.slug} value={s.slug}>{s.name} (₹{s.baseRate}/day)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">City *</label>
              <input required value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700 flex items-center gap-1"><MapPin className="size-3.5 text-emerald-700" /> Exact Address / Meeting Point *</label>
            <input required value={serviceLocation} onChange={(e) => setServiceLocation(e.target.value)} placeholder="House/Flat no., landmark, or station/airport terminal" className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-slate-700 flex items-center gap-1"><Calendar className="size-3.5" /> Start Date *</label>
              <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Start Time *</label>
              <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Duration (Days) *</label>
              <input type="number" min={1} max={90} required value={durationDays} onChange={(e) => setDurationDays(Number(e.target.value))} className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700">Beneficiary / Family Member Name *</label>
            <input required value={beneficiaryName} onChange={(e) => setBeneficiaryName(e.target.value)} placeholder="Who is receiving care?" className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700">Special Requirements (Optional)</label>
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-300 p-3 text-sm" placeholder="Mobility needs, language preference, medical notes..." />
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 flex items-center justify-between text-sm">
            <span className="text-slate-600">Estimated Total ({durationDays} day{durationDays > 1 ? "s" : ""})</span>
            <strong className="text-lg text-emerald-800">₹{estimatedTotal.toLocaleString("en-IN")}</strong>
          </div>

          <button type="submit" disabled={submitting} className="w-full h-11 rounded-xl bg-[#c2410c] hover:bg-[#9a3412] text-white font-semibold text-sm flex items-center justify-center gap-2">
            {submitting && <Loader2 className="size-4 animate-spin" />}
            Confirm &amp; Submit Booking
          </button>
        </form>
      </div>
    </div>
  );
}

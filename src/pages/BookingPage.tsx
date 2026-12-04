import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { Calendar, MapPin, ShieldCheck, CheckCircle2, Loader2, Info } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export interface CatalogueService {
  service_id: string;
  title: string;
  description?: string;
  operational_status: string;
  starting_price_inr: number | null;
  pricing_unit: string;
  gst_applicable: boolean;
  requires_clinical_review: boolean;
}

const FALLBACK_SERVICES: CatalogueService[] = [
  { service_id: "elderly-care", title: "Elderly Companionship & Daily Living", operational_status: "operational", starting_price_inr: 1299, pricing_unit: "day", gst_applicable: true, requires_clinical_review: false },
  { service_id: "hospital-attendants", title: "Hospital Bedside Assistance", operational_status: "operational", starting_price_inr: 1499, pricing_unit: "day", gst_applicable: true, requires_clinical_review: false },
  { service_id: "nursing-services", title: "GNM / B.Sc Clinical Nursing Care", operational_status: "operational", starting_price_inr: 1999, pricing_unit: "day", gst_applicable: true, requires_clinical_review: true },
  { service_id: "post-natal-care", title: "Postnatal & Newborn Support", operational_status: "operational", starting_price_inr: 1999, pricing_unit: "day", gst_applicable: true, requires_clinical_review: false },
  { service_id: "railway-airport-assistance", title: "Train & Flight Assisted Travel", operational_status: "operational", starting_price_inr: 999, pricing_unit: "trip", gst_applicable: false, requires_clinical_review: false },
  { service_id: "family-respite", title: "Family Respite & Short-Term Relief", operational_status: "operational", starting_price_inr: 1099, pricing_unit: "day", gst_applicable: true, requires_clinical_review: false },
];

const DRAFT_KEY = "lifesakhi_customer_booking_draft";

export function buildLoginRedirectUrl(pathname: string, search: string): string {
  const intended = `${pathname}${search}`;
  return `/login?next=${encodeURIComponent(intended)}`;
}

export function BookingPage() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();

  const [services, setServices] = useState<CatalogueService[]>(FALLBACK_SERVICES);
  const [cities, setCities] = useState<string[]>(["Bengaluru", "Chennai", "Hyderabad", "Coimbatore"]);
  const [familyMembers, setFamilyMembers] = useState<any[]>([]);

  const savedDraft = (() => {
    try {
      const raw = typeof sessionStorage !== "undefined" ? sessionStorage.getItem(DRAFT_KEY) : null;
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const [serviceId, setServiceId] = useState(params.get("service") || savedDraft?.serviceId || "elderly-care");
  const [city, setCity] = useState(params.get("city") || savedDraft?.city || "Bengaluru");
  const [serviceLocation, setServiceLocation] = useState(savedDraft?.serviceLocation || "");
  const [pickupLocation, setPickupLocation] = useState(savedDraft?.pickupLocation || "");
  const [dropLocation, setDropLocation] = useState(savedDraft?.dropLocation || "");
  const [startDate, setStartDate] = useState(savedDraft?.startDate || "");
  const [startTime, setStartTime] = useState(savedDraft?.startTime || "09:00");
  const [durationDays, setDurationDays] = useState<number>(savedDraft?.durationDays || 1);
  const [selectedMemberId, setSelectedMemberId] = useState(savedDraft?.selectedMemberId || "");
  const [beneficiaryName, setBeneficiaryName] = useState(savedDraft?.beneficiaryName || "");
  const [notes, setNotes] = useState(savedDraft?.notes || "");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [serverPricing, setServerPricing] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Persist draft automatically across reloads & auth redirects
  useEffect(() => {
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          serviceId, city, serviceLocation, pickupLocation, dropLocation,
          startDate, startTime, durationDays, selectedMemberId, beneficiaryName, notes,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [serviceId, city, serviceLocation, pickupLocation, dropLocation, startDate, startTime, durationDays, selectedMemberId, beneficiaryName, notes]);

  // Load authoritative central catalogue, active cities, and customer's family members
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    (async () => {
      const [{ data: svcData }, { data: locData }] = await Promise.all([
        client.from("services").select("*").eq("is_active", true).order("title"),
        client.from("service_locations").select("city").eq("is_active", true).order("city"),
      ]);
      if (svcData && svcData.length > 0) setServices(svcData as CatalogueService[]);
      if (locData && locData.length > 0) setCities(locData.map((l: any) => l.city));

      if (user) {
        const { data: fam } = await client.from("family_members").select("*").order("created_at", { ascending: false });
        if (fam) setFamilyMembers(fam);
      }
    })();
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="size-6 animate-spin text-emerald-700" />
      </div>
    );
  }

  // MANDATORY LOGIN BEFORE BOOKING (draft is preserved in sessionStorage)
  if (!user) {
    return <Navigate to={buildLoginRedirectUrl(location.pathname, location.search)} replace />;
  }

  const selectedService = services.find((s) => s.service_id === serviceId) || services[0];
  const isTravel = selectedService.service_id === "railway-airport-assistance";
  const isEnquiryOnly = selectedService.operational_status !== "operational";
  const unitRate = Number(selectedService.starting_price_inr || 0);
  const subtotal = unitRate * Math.max(1, durationDays);
  const gst = selectedService.gst_applicable ? Math.round(subtotal * 0.18) : 0;
  const estimatedTotal = subtotal + gst;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!supabase) return setError("Supabase client is not configured.");
    if (isEnquiryOnly) return setError("This service is consultation/enquiry only and cannot be directly booked.");
    if (!acceptedTerms) return setError("Please accept the LifeSakhi care terms and privacy policy.");

    setSubmitting(true);
    try {
      const idempotencyKey = `bk_${user!.id}_${selectedService.service_id}_${startDate}_${Date.now()}`;
      const { data, error: rpcErr } = await supabase.rpc("create_customer_booking", {
        p_idempotency_key: idempotencyKey,
        p_service_id: selectedService.service_id,
        p_city: city,
        p_service_location: isTravel ? `${pickupLocation} → ${dropLocation}` : serviceLocation,
        p_start_date: startDate,
        p_start_time: startTime,
        p_duration_days: Math.max(1, durationDays),
        p_patient_member_id: selectedMemberId || null,
        p_pickup_location: isTravel ? pickupLocation : null,
        p_drop_location: isTravel ? dropLocation : null,
        p_special_requirements: notes || null,
        p_responses: { beneficiary_name: beneficiaryName },
      });

      if (rpcErr || !data?.booking_id) {
        setError(rpcErr?.message || "Booking creation failed. Ensure Migration 003 has been run in Supabase.");
        return;
      }

      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      setBookingRef(data.booking_id);
      setServerPricing(data.pricing);
    } finally {
      setSubmitting(false);
    }
  }

  if (bookingRef) {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white rounded-2xl border border-emerald-200 p-8 text-center space-y-4">
        <CheckCircle2 className="size-12 text-emerald-700 mx-auto" />
        <h2 className="text-2xl font-bold text-slate-900">Booking Request Submitted</h2>
        <p className="text-sm text-slate-600">
          Reference: <strong className="font-mono text-emerald-800">{bookingRef}</strong>
        </p>
        {serverPricing && (
          <p className="text-xs text-slate-600">
            Verified Pricing Snapshot: <strong>₹{Number(serverPricing.total).toLocaleString("en-IN")}</strong> (incl. GST where applicable)
          </p>
        )}
        <p className="text-xs text-slate-500">Your request has been saved to the central LifeSakhi database and is now visible in the Admin Operations Command Centre.</p>
        <Link to="/dashboard" className="inline-block mt-2 rounded-xl bg-emerald-700 text-white px-5 py-2.5 text-xs font-semibold">
          Go to Customer Dashboard &rarr;
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <div className="bg-white rounded-2xl border border-stone-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Authenticated Booking Builder</span>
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
              <label className="text-xs font-medium text-slate-700">Service (Central Catalogue) *</label>
              <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm">
                {services.map((s) => (
                  <option key={s.service_id} value={s.service_id}>
                    {s.title} {s.starting_price_inr ? `(₹${s.starting_price_inr}/${s.pricing_unit})` : "(Enquiry)"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-700">Service City *</label>
              <select value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm">
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {selectedService.requires_clinical_review && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
              <Info className="size-4 shrink-0 mt-0.5 text-amber-700" />
              <span>Clinical nursing requests require prescription review and are assigned strictly to verified GNM / B.Sc nursing personnel.</span>
            </div>
          )}

          {isTravel ? (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-slate-700 flex items-center gap-1"><MapPin className="size-3.5 text-emerald-700" /> Pickup Point (Train/Flight) *</label>
                <input required value={pickupLocation} onChange={(e) => setPickupLocation(e.target.value)} placeholder="e.g. KSR Bengaluru Platform 1 / Kempegowda T2" className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 flex items-center gap-1"><MapPin className="size-3.5 text-amber-700" /> Destination Address *</label>
                <input required value={dropLocation} onChange={(e) => setDropLocation(e.target.value)} placeholder="Full drop address & landmark" className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
              </div>
            </div>
          ) : (
            <div>
              <label className="text-xs font-medium text-slate-700 flex items-center gap-1"><MapPin className="size-3.5 text-emerald-700" /> Exact Service Address *</label>
              <input required value={serviceLocation} onChange={(e) => setServiceLocation(e.target.value)} placeholder="House/Flat no., street, landmark" className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            </div>
          )}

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
              <label className="text-xs font-medium text-slate-700">Duration ({selectedService.pricing_unit}s) *</label>
              <input type="number" min={1} max={90} required value={durationDays} onChange={(e) => setDurationDays(Number(e.target.value))} className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {familyMembers.length > 0 && (
              <div>
                <label className="text-xs font-medium text-slate-700">Saved Family Member (Optional)</label>
                <select
                  value={selectedMemberId}
                  onChange={(e) => {
                    setSelectedMemberId(e.target.value);
                    const found = familyMembers.find((f) => f.member_id === e.target.value);
                    if (found) setBeneficiaryName(found.full_name);
                  }}
                  className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm"
                >
                  <option value="">Select saved beneficiary...</option>
                  {familyMembers.map((m) => (
                    <option key={m.member_id} value={m.member_id}>{m.full_name} ({m.relationship})</option>
                  ))}
                </select>
              </div>
            )}
            <div className={familyMembers.length > 0 ? "" : "sm:col-span-2"}>
              <label className="text-xs font-medium text-slate-700">Beneficiary / Recipient Name *</label>
              <input required value={beneficiaryName} onChange={(e) => setBeneficiaryName(e.target.value)} placeholder="Who is receiving care?" className="mt-1 w-full h-11 rounded-xl border border-stone-300 px-3 text-sm" />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-700">Special Instructions / Mobility Notes (Optional)</label>
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-300 p-3 text-sm" placeholder="Mobility needs, language preference, relevant medical notes..." />
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-4 space-y-1 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Base Estimate ({durationDays} {selectedService.pricing_unit}{durationDays > 1 ? "s" : ""})</span>
              <span>₹{subtotal.toLocaleString("en-IN")}</span>
            </div>
            {selectedService.gst_applicable && (
              <div className="flex justify-between text-slate-600">
                <span>GST (18%)</span>
                <span>₹{gst.toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-emerald-800 pt-1 border-t border-stone-200">
              <span>Estimated Total</span>
              <span>₹{estimatedTotal.toLocaleString("en-IN")}</span>
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
            <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} className="mt-0.5" />
            <span>I accept LifeSakhi&apos;s care scope, privacy policy, and consent to share authorised details with my assigned Saha.</span>
          </label>

          <button type="submit" disabled={submitting || isEnquiryOnly} className="w-full h-11 rounded-xl bg-[#c2410c] hover:bg-[#9a3412] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2">
            {submitting && <Loader2 className="size-4 animate-spin" />}
            {isEnquiryOnly ? "Consultation Only (Use Website Enquiry)" : "Confirm & Submit Booking"}
          </button>
        </form>
      </div>
    </div>
  );
}

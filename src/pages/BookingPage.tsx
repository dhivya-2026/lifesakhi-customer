import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { Calendar, MapPin, ShieldCheck, CheckCircle2, Loader2, Info, Sparkles, Star } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export interface DynamicFormField {
  key: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "multiselect" | "boolean";
  required?: boolean;
  options?: string[];
}

export interface ServiceFormSchema {
  version?: string;
  sections?: {
    id: string;
    title: string;
    fields: DynamicFormField[];
  }[];
}

export interface CatalogueService {
  service_id: string;
  title: string;
  description?: string;
  operational_status: string;
  starting_price_inr: number | null;
  pricing_unit: string;
  gst_applicable: boolean;
  requires_clinical_review: boolean;
  form_version?: string;
  form_schema?: ServiceFormSchema;
}

const FALLBACK_SCHEMAS: Record<string, ServiceFormSchema> = {
  "elderly-care": {
    version: "v1.0",
    sections: [
      {
        id: "care_needs",
        title: "Elder Care Requirements",
        fields: [
          { key: "mobility_level", label: "Mobility Level", type: "select", required: true, options: ["Independent", "Needs Walking Support", "Wheelchair Assisted", "Bedridden"] },
          { key: "shift_type", label: "Preferred Shift", type: "select", required: true, options: ["Day Shift (12h)", "Night Shift (12h)", "24-Hour Live-In"] },
          { key: "language_preference", label: "Preferred Language", type: "select", required: false, options: ["Tamil", "Kannada", "Telugu", "English", "Hindi"] },
        ],
      },
    ],
  },
  "hospital-attendants": {
    version: "v1.0",
    sections: [
      {
        id: "hospital_details",
        title: "Hospital & Ward Details",
        fields: [
          { key: "hospital_name", label: "Hospital Name", type: "text", required: true },
          { key: "ward_room", label: "Ward / Room Number", type: "text", required: false },
          { key: "shift_type", label: "Shift Duration", type: "select", required: true, options: ["12-Hour Day", "12-Hour Night", "24-Hour Continuous"] },
        ],
      },
    ],
  },
  "nursing-services": {
    version: "v1.0",
    sections: [
      {
        id: "clinical_scope",
        title: "Clinical Nursing Scope",
        fields: [
          { key: "procedures", label: "Prescribed Procedures", type: "multiselect", required: true, options: ["IV Infusion / Injection", "Sterile Wound Dressing", "Catheter / Ryles Tube Care", "Post-Op Vitals Monitoring"] },
          { key: "has_prescription", label: "Doctor Prescription Available", type: "boolean", required: true },
        ],
      },
    ],
  },
  "post-natal-care": {
    version: "v1.0",
    sections: [
      {
        id: "maternal_details",
        title: "Mother & Newborn Details",
        fields: [
          { key: "delivery_type", label: "Delivery Type", type: "select", required: true, options: ["Normal Delivery", "C-Section Recovery", "Twins / Multiple Birth"] },
          { key: "baby_age_weeks", label: "Newborn Age (Weeks)", type: "number", required: false },
        ],
      },
    ],
  },
  "railway-airport-assistance": {
    version: "v1.0",
    sections: [
      {
        id: "transit_details",
        title: "Train / Flight Transit Details",
        fields: [
          { key: "transport_mode", label: "Transport Mode", type: "select", required: true, options: ["Train", "Flight"] },
          { key: "transport_location", label: "Hub Type", type: "select", required: true, options: ["Railway station", "Airport"] },
          { key: "train_or_flight_no", label: "Train / Flight Number", type: "text", required: false },
          { key: "wheelchair_needed", label: "Wheelchair Assistance Required", type: "boolean", required: false },
        ],
      },
    ],
  },
};

const FALLBACK_SERVICES: CatalogueService[] = [
  { service_id: "elderly-care", title: "Elderly Companionship & Daily Living", operational_status: "operational", starting_price_inr: 1299, pricing_unit: "day", gst_applicable: true, requires_clinical_review: false, form_schema: FALLBACK_SCHEMAS["elderly-care"] },
  { service_id: "hospital-attendants", title: "Hospital Bedside Assistance", operational_status: "operational", starting_price_inr: 1499, pricing_unit: "day", gst_applicable: true, requires_clinical_review: false, form_schema: FALLBACK_SCHEMAS["hospital-attendants"] },
  { service_id: "nursing-services", title: "GNM / B.Sc Clinical Nursing Care", operational_status: "operational", starting_price_inr: 1999, pricing_unit: "day", gst_applicable: true, requires_clinical_review: true, form_schema: FALLBACK_SCHEMAS["nursing-services"] },
  { service_id: "post-natal-care", title: "Postnatal & Newborn Support", operational_status: "operational", starting_price_inr: 1999, pricing_unit: "day", gst_applicable: true, requires_clinical_review: false, form_schema: FALLBACK_SCHEMAS["post-natal-care"] },
  { service_id: "railway-airport-assistance", title: "Train & Flight Assisted Travel", operational_status: "operational", starting_price_inr: 999, pricing_unit: "trip", gst_applicable: false, requires_clinical_review: false, form_schema: FALLBACK_SCHEMAS["railway-airport-assistance"] },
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
  const [emergencyContact, setEmergencyContact] = useState(savedDraft?.emergencyContact || "");
  const [dynamicAnswers, setDynamicAnswers] = useState<Record<string, any>>(savedDraft?.dynamicAnswers || {});
  const [notes, setNotes] = useState(savedDraft?.notes || "");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Post-booking recommendation state
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [serverPricing, setServerPricing] = useState<any>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [selectedSahaId, setSelectedSahaId] = useState<string | null>(null);
  const [recMessage, setRecMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          serviceId,
          city,
          serviceLocation,
          pickupLocation,
          dropLocation,
          startDate,
          startTime,
          durationDays,
          selectedMemberId,
          beneficiaryName,
          emergencyContact,
          dynamicAnswers,
          notes,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [serviceId, city, serviceLocation, pickupLocation, dropLocation, startDate, startTime, durationDays, selectedMemberId, beneficiaryName, emergencyContact, dynamicAnswers, notes]);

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
      <div className="min-h-[60vh] flex items-center justify-center bg-[#FAF7F2]">
        <Loader2 className="size-6 animate-spin text-[#1F4E46]" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={buildLoginRedirectUrl(location.pathname, location.search)} replace />;
  }

  const selectedService = services.find((s) => s.service_id === serviceId) || services[0];
  const activeSchema: ServiceFormSchema =
    selectedService.form_schema && Array.isArray(selectedService.form_schema.sections) && selectedService.form_schema.sections.length > 0
      ? selectedService.form_schema
      : FALLBACK_SCHEMAS[selectedService.service_id] || { sections: [] };

  const isTravel = selectedService.service_id === "railway-airport-assistance";
  const isEnquiryOnly = selectedService.operational_status !== "operational";
  const unitRate = Number(selectedService.starting_price_inr || 0);
  const subtotal = unitRate * Math.max(1, durationDays);
  const gst = selectedService.gst_applicable ? Math.round(subtotal * 0.18) : 0;
  const estimatedTotal = subtotal + gst;

  function setAnswer(key: string, val: any) {
    setDynamicAnswers((prev) => ({ ...prev, [key]: val }));
  }

  async function loadRecommendationsForBooking(id: string) {
    if (!supabase) return;
    setLoadingRecs(true);
    try {
      const { data } = await supabase.rpc("generate_saha_recommendations", {
        p_booking_id: id,
        p_trigger_reason: "initial_booking_match",
      });
      if (Array.isArray(data?.candidates)) {
        setRecommendations(data.candidates.filter((c: any) => c.is_eligible));
      }
    } finally {
      setLoadingRecs(false);
    }
  }

  async function handleSelectPreferredSaha(attendantId: string) {
    if (!supabase || !bookingRef) return;
    setRecMessage(null);
    const { error: selErr } = await supabase.rpc("select_recommended_saha", {
      p_booking_id: bookingRef,
      p_attendant_id: attendantId,
    });
    if (selErr) setRecMessage(`Error: ${selErr.message}`);
    else {
      setSelectedSahaId(attendantId);
      setRecMessage("Preferred Saha saved! Our Operations Coordinator will confirm final assignment shortly.");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!supabase) return setError("Supabase client is not configured.");
    if (isEnquiryOnly) return setError("This service is consultation/enquiry only and cannot be directly booked.");
    if (!acceptedTerms) return setError("Please accept the LifeSakhi care terms and privacy policy.");

    // Validate required dynamic JSONB fields
    for (const sec of activeSchema.sections || []) {
      for (const f of sec.fields) {
        if (f.required) {
          const val = dynamicAnswers[f.key];
          if (val === undefined || val === null || val === "" || (Array.isArray(val) && val.length === 0)) {
            return setError(`Please complete required requirement: ${f.label}`);
          }
        }
      }
    }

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
        p_responses: {
          ...dynamicAnswers,
          beneficiary_name: beneficiaryName,
          emergency_contact: emergencyContact || null,
        },
      });

      if (rpcErr || !data?.booking_id) {
        setError(rpcErr?.message || "Booking creation failed. Ensure Migration 003/005 is active.");
        return;
      }

      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        // ignore
      }
      setBookingRef(data.booking_id);
      setServerPricing(data.pricing);
      await loadRecommendationsForBooking(data.booking_id);
    } finally {
      setSubmitting(false);
    }
  }

  if (bookingRef) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] py-10 px-4">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl border border-[#1F4E46]/20 p-8 text-center space-y-4 shadow-sm">
            <CheckCircle2 className="size-12 text-[#1F4E46] mx-auto" />
            <h2 className="font-display text-2xl font-semibold text-[#1F2B28]">Booking Request Submitted</h2>
            <p className="text-sm text-[#5B6864]">
              Reference: <strong className="font-mono text-[#1F4E46]">{bookingRef}</strong>
            </p>
            {serverPricing && (
              <p className="text-xs text-[#5B6864]">
                Verified Pricing Snapshot: <strong>₹{Number(serverPricing.total).toLocaleString("en-IN")}</strong> (incl. GST where applicable)
              </p>
            )}
            <p className="text-xs text-[#5B6864]">
              Below are eligible, verified Sahas matched by our Recommendation Engine for {city}. Select a preferred companion or continue to your dashboard.
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-[#E8E2D9] p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold flex items-center gap-2 text-[#1F2B28]">
                <Sparkles className="size-5 text-[#C46A4E]" /> Recommended Verified Sahas
              </h3>
              {loadingRecs && <Loader2 className="size-4 animate-spin text-[#1F4E46]" />}
            </div>

            {recMessage && (
              <div className="rounded-xl bg-[#E8F1EE] border border-[#1F4E46]/25 p-3 text-xs text-[#1F4E46] font-medium">
                {recMessage}
              </div>
            )}

            {!loadingRecs && recommendations.length === 0 ? (
              <p className="text-xs text-[#5B6864]">
                No pre-matched Sahas are immediately free in {city} right now — our Operations Coordinator &amp; Partner Network are actively assigning an eligible Saha for you.
              </p>
            ) : (
              <div className="space-y-3">
                {recommendations.map((c) => {
                  const chosen = selectedSahaId === c.attendant_id;
                  return (
                    <div
                      key={c.attendant_id}
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        chosen ? "border-[#1F4E46] bg-[#E8F1EE]/50" : "border-[#E8E2D9] bg-[#FAF7F2]/50"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-[#1F2B28]">{c.full_name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Verified · Match {Math.round(Number(c.total_score))}%
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700">
                            <Star className="size-3 fill-amber-500 text-amber-500" /> {Number(c.average_rating || 4.8).toFixed(1)}
                          </span>
                        </div>
                        <p className="text-xs text-[#5B6864]">
                          {c.qualifications || "Verified Care Companion"} · {c.experience || "Experienced"} · {c.city}
                        </p>
                        <p className="text-[11px] text-[#1F4E46]">{c.explanation}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectPreferredSaha(c.attendant_id)}
                        className={`rounded-full px-4 py-2 text-xs font-semibold shrink-0 ${
                          chosen
                            ? "bg-[#1F4E46] text-white"
                            : "bg-[#C46A4E] hover:bg-[#a9553b] text-white"
                        }`}
                      >
                        {chosen ? "Selected Preference" : "Prefer This Saha"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-3 border-t border-[#E8E2D9] text-right">
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1F4E46] text-white px-5 py-2.5 text-xs font-semibold"
              >
                Go to Customer Dashboard &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] py-10 px-4">
      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-[#E8E2D9] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D9] pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1F4E46]">Master Dynamic Booking Engine</span>
            <h1 className="font-display text-2xl font-semibold text-[#1F2B28]">Book Care &amp; Support</h1>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-[#1F4E46] bg-[#E8F1EE] px-3 py-1 rounded-full font-medium">
            <ShieldCheck className="size-3.5" /> {user.email}
          </span>
        </div>

        {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-[#1F2B28]">Service (Central Catalogue) *</label>
              <select value={serviceId} onChange={(e) => { setServiceId(e.target.value); setDynamicAnswers({}); }} className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm bg-white">
                {services.map((s) => (
                  <option key={s.service_id} value={s.service_id}>
                    {s.title} {s.starting_price_inr ? `(₹${s.starting_price_inr}/${s.pricing_unit})` : "(Enquiry)"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#1F2B28]">Service City *</label>
              <select value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm bg-white">
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          {selectedService.requires_clinical_review && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
              <Info className="size-4 shrink-0 mt-0.5 text-amber-700" />
              <span>Clinical nursing requests require prescription review and are matched strictly to verified GNM / B.Sc registered nurses.</span>
            </div>
          )}

          {isTravel ? (
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-medium text-[#1F2B28] flex items-center gap-1"><MapPin className="size-3.5 text-[#1F4E46]" /> Pickup Point (Train/Flight) *</label>
                <input required value={pickupLocation} onChange={(e) => setPickupLocation(e.target.value)} placeholder="e.g. KSR Bengaluru Platform 1 / Kempegowda T2" className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm" />
              </div>
              <div>
                <label className="text-xs font-medium text-[#1F2B28] flex items-center gap-1"><MapPin className="size-3.5 text-[#C46A4E]" /> Destination Address *</label>
                <input required value={dropLocation} onChange={(e) => setDropLocation(e.target.value)} placeholder="Full drop address & landmark" className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm" />
              </div>
            </div>
          ) : (
            <div>
              <label className="text-xs font-medium text-[#1F2B28] flex items-center gap-1"><MapPin className="size-3.5 text-[#1F4E46]" /> Exact Service Address *</label>
              <input required value={serviceLocation} onChange={(e) => setServiceLocation(e.target.value)} placeholder="House/Flat no., street, landmark" className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm" />
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-[#1F2B28] flex items-center gap-1"><Calendar className="size-3.5" /> Start Date *</label>
              <input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#1F2B28]">Start Time *</label>
              <input type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#1F2B28]">Duration ({selectedService.pricing_unit}s) *</label>
              <input type="number" min={1} max={90} required value={durationDays} onChange={(e) => setDurationDays(Number(e.target.value))} className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm" />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            {familyMembers.length > 0 && (
              <div>
                <label className="text-xs font-medium text-[#1F2B28]">Saved Family Member</label>
                <select
                  value={selectedMemberId}
                  onChange={(e) => {
                    setSelectedMemberId(e.target.value);
                    const found = familyMembers.find((f) => f.member_id === e.target.value);
                    if (found) setBeneficiaryName(found.full_name);
                  }}
                  className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm bg-white"
                >
                  <option value="">Select saved...</option>
                  {familyMembers.map((m) => (
                    <option key={m.member_id} value={m.member_id}>{m.full_name} ({m.relationship})</option>
                  ))}
                </select>
              </div>
            )}
            <div className={familyMembers.length > 0 ? "" : "sm:col-span-2"}>
              <label className="text-xs font-medium text-[#1F2B28]">Beneficiary / Recipient Name *</label>
              <input required value={beneficiaryName} onChange={(e) => setBeneficiaryName(e.target.value)} placeholder="Who is receiving care?" className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#1F2B28]">Emergency Contact</label>
              <input value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="Phone number" className="mt-1 w-full h-11 rounded-xl border border-[#D8CFC4] px-3 text-sm" />
            </div>
          </div>

          {/* Dynamic Service-Specific JSONB Form Schema Section */}
          {(activeSchema.sections || []).map((section) => (
            <div key={section.id} className="rounded-2xl border border-[#E8E2D9] bg-[#FAF7F2]/70 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1F4E46]">
                {section.title}
              </p>
              <div className="grid sm:grid-cols-2 gap-3.5">
                {section.fields.map((field) => {
                  const val = dynamicAnswers[field.key];
                  if (field.type === "select") {
                    return (
                      <div key={field.key}>
                        <label className="text-xs font-medium text-[#1F2B28]">
                          {field.label} {field.required ? "*" : ""}
                        </label>
                        <select
                          required={field.required}
                          value={val || ""}
                          onChange={(e) => setAnswer(field.key, e.target.value)}
                          className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 text-xs bg-white"
                        >
                          <option value="">Select...</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </div>
                    );
                  }
                  if (field.type === "multiselect") {
                    const selected: string[] = Array.isArray(val) ? val : [];
                    return (
                      <div key={field.key} className="sm:col-span-2 space-y-1.5">
                        <label className="text-xs font-medium text-[#1F2B28]">
                          {field.label} {field.required ? "*" : ""}
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {(field.options || []).map((opt) => {
                            const active = selected.includes(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setAnswer(
                                    field.key,
                                    active ? selected.filter((x) => x !== opt) : [...selected, opt]
                                  )
                                }
                                className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                                  active
                                    ? "bg-[#1F4E46] text-white border-[#1F4E46]"
                                    : "bg-white text-[#1F2B28] border-[#D8CFC4]"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }
                  if (field.type === "boolean") {
                    return (
                      <label key={field.key} className="sm:col-span-2 flex items-center gap-2 text-xs text-[#1F2B28] cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) => setAnswer(field.key, e.target.checked)}
                        />
                        <span>{field.label} {field.required ? "*" : ""}</span>
                      </label>
                    );
                  }
                  return (
                    <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
                      <label className="text-xs font-medium text-[#1F2B28]">
                        {field.label} {field.required ? "*" : ""}
                      </label>
                      <input
                        type={field.type === "number" ? "number" : "text"}
                        required={field.required}
                        value={val || ""}
                        onChange={(e) => setAnswer(field.key, e.target.value)}
                        className="mt-1 w-full h-10 rounded-xl border border-[#D8CFC4] px-3 text-xs bg-white"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <div>
            <label className="text-xs font-medium text-[#1F2B28]">Special Instructions / Family Notes (Optional)</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1 w-full rounded-xl border border-[#D8CFC4] p-3 text-sm" placeholder="Mobility needs, dietary notes, instructions..." />
          </div>

          <div className="rounded-xl bg-[#FAF7F2] border border-[#E8E2D9] p-4 space-y-1 text-xs">
            <div className="flex justify-between text-[#5B6864]">
              <span>Base Estimate ({durationDays} {selectedService.pricing_unit}{durationDays > 1 ? "s" : ""})</span>
              <span>₹{subtotal.toLocaleString("en-IN")}</span>
            </div>
            {selectedService.gst_applicable && (
              <div className="flex justify-between text-[#5B6864]">
                <span>GST (18%)</span>
                <span>₹{gst.toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-[#1F4E46] pt-1 border-t border-[#E8E2D9]">
              <span>Estimated Total</span>
              <span>₹{estimatedTotal.toLocaleString("en-IN")}</span>
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-[#5B6864] cursor-pointer">
            <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)} className="mt-0.5" />
            <span>I accept LifeSakhi&apos;s care scope, privacy policy, and consent to share authorised details with my assigned Saha.</span>
          </label>

          <button type="submit" disabled={submitting || isEnquiryOnly} className="w-full h-11 rounded-full bg-[#C46A4E] hover:bg-[#a9553b] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2">
            {submitting && <Loader2 className="size-4 animate-spin" />}
            {isEnquiryOnly ? "Consultation Only (Use Website Enquiry)" : "Submit Booking & View Matched Sahas"}
          </button>
        </form>
      </div>
    </div>
  );
}

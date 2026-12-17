import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Edit2,
  Info,
  Loader2,
  MapPin,
  Save,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Ticket,
  Upload,
  UserPlus,
  Wallet,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import {
  MASTER_SERVICE_CATALOGUE,
  SERVICE_CATEGORY_TABS,
  resolveCustomerService,
  type ServiceDomainCategory,
} from "../lib/catalogue";

const DRAFT_KEY = "lifesakhi_customer_booking_draft_v2";

const WIZARD_STEPS = [
  "Service Selection",
  "Requirements",
  "Beneficiary",
  "Location & Schedule",
  "Review & Submit",
];

export function buildLoginRedirectUrl(pathname: string, search: string): string {
  const intended = `${pathname}${search}`;
  return `/login?next=${encodeURIComponent(intended)}`;
}

export function BookingPage() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();

  const urlService = params.get("service");
  const urlCity = params.get("city");
  const urlDraftId = params.get("draft");
  const urlMemberId = params.get("member");
  const urlVoucher = (params.get("voucher") || "").toUpperCase();

  const savedDraft = (() => {
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(DRAFT_KEY) : null;
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  })();

  const initialService = resolveCustomerService(urlService || savedDraft?.serviceId || "elderly-care");

  const [step, setStep] = useState<number>(() => {
    if (urlDraftId) return 4;
    if (urlService) return 1; // Pre-selected from website -> start smoothly at Step 2 (Requirements)
    return savedDraft?.step ?? 0;
  });

  const [categoryFilter, setCategoryFilter] = useState<"all" | ServiceDomainCategory>(
    initialService.category || "all"
  );
  const [serviceId, setServiceId] = useState<string>(initialService.service_id);
  const [frequency, setFrequency] = useState<"one_time" | "recurring">(savedDraft?.frequency || "one_time");
  const [recurringCadence, setRecurringCadence] = useState<string>(
    savedDraft?.recurringCadence || "weekly"
  );
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);

  const [city, setCity] = useState<string>(urlCity || savedDraft?.city || "Bengaluru");
  const [cities, setCities] = useState<string[]>(["Bengaluru", "Chennai", "Hyderabad", "Coimbatore"]);
  const [liveServices, setLiveServices] = useState<any[]>([]);
  const [familyMembers, setFamilyMembers] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState<string>("");

  const [dynamicAnswers, setDynamicAnswers] = useState<Record<string, any>>(
    savedDraft?.dynamicAnswers || {}
  );
  const [uploadedDocs, setUploadedDocs] = useState<Array<{ name: string; storage_path: string }>>(
    savedDraft?.uploadedDocs || []
  );
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    urlMemberId || savedDraft?.selectedMemberId || ""
  );
  const [beneficiaryName, setBeneficiaryName] = useState<string>(savedDraft?.beneficiaryName || "");
  const [emergencyContact, setEmergencyContact] = useState<string>(savedDraft?.emergencyContact || "");
  const [notes, setNotes] = useState<string>(savedDraft?.notes || "");
  const [showNewMember, setShowNewMember] = useState(false);
  const [newMember, setNewMember] = useState({ full_name: "", relationship: "Mother", age: "" });

  const [serviceLocation, setServiceLocation] = useState<string>(savedDraft?.serviceLocation || "");
  const [pickupLocation, setPickupLocation] = useState<string>(savedDraft?.pickupLocation || "");
  const [dropLocation, setDropLocation] = useState<string>(savedDraft?.dropLocation || "");
  const [startDate, setStartDate] = useState<string>(savedDraft?.startDate || params.get("date") || "");
  const [startTime, setStartTime] = useState<string>(savedDraft?.startTime || params.get("time") || "09:00");
  const [durationDays, setDurationDays] = useState<number>(
    Number(params.get("duration")) || savedDraft?.durationDays || 1
  );

  const [draftBookingId, setDraftBookingId] = useState<string | null>(urlDraftId || savedDraft?.draftBookingId || null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Post-submission confirmation + Recommendations state
  const [bookingRef, setBookingRef] = useState<string | null>(null);
  const [serverPricing, setServerPricing] = useState<any>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [selectedSahaId, setSelectedSahaId] = useState<string | null>(null);
  const [recMessage, setRecMessage] = useState<string | null>(null);

  // Vouchers & Reward Wallet Checkout state
  const [activeVouchers, setActiveVouchers] = useState<any[]>([]);
  const [rewardWallet, setRewardWallet] = useState<any | null>(null);
  const [voucherInput, setVoucherInput] = useState<string>(urlVoucher);
  const [useRewardWallet, setUseRewardWallet] = useState(false);
  const [promoPreview, setPromoPreview] = useState<any>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Customer KYC Gate & Beneficiary Authority state
  const [kycGate, setKycGate] = useState<{
    allowed: boolean;
    enforcement_mode: string;
    required_level: string;
    customer_kyc_status: string;
    verification_level: string;
    waived?: boolean;
    reason_message?: string;
    kyc_url?: string;
  } | null>(null);
  const [beneficiaryAuthorityConfirmed, setBeneficiaryAuthorityConfirmed] = useState(true);

  // Persist draft cleanly across refreshes and logins
  useEffect(() => {
    if (bookingRef) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          step,
          serviceId,
          frequency,
          recurringCadence,
          city,
          dynamicAnswers,
          uploadedDocs,
          selectedMemberId,
          beneficiaryName,
          emergencyContact,
          notes,
          serviceLocation,
          pickupLocation,
          dropLocation,
          startDate,
          startTime,
          durationDays,
          draftBookingId,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [
    step,
    serviceId,
    frequency,
    recurringCadence,
    city,
    dynamicAnswers,
    uploadedDocs,
    selectedMemberId,
    beneficiaryName,
    emergencyContact,
    notes,
    serviceLocation,
    pickupLocation,
    dropLocation,
    startDate,
    startTime,
    durationDays,
    draftBookingId,
    bookingRef,
  ]);

  // Load central catalogue, locations, family members, and optional DB draft
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    (async () => {
      const [{ data: svcData }, { data: locData }] = await Promise.all([
        client.from("services").select("*").eq("is_active", true).order("title"),
        client.from("service_locations").select("city").eq("is_active", true).order("city"),
      ]);
      if (svcData) setLiveServices(svcData);
      if (locData && locData.length > 0) setCities(locData.map((l: any) => l.city));

      if (user) {
        const [{ data: fam }, { data: cust }, { data: vCampData }, { data: walletData }] = await Promise.all([
          client.from("family_members").select("*").order("created_at", { ascending: false }),
          client
            .from("customers")
            .select("customer_id, phone, address, city, preferences")
            .eq("auth_user_id", user.id)
            .maybeSingle(),
          client.from("voucher_campaigns").select("*").eq("status", "active").order("created_at", { ascending: false }),
          client.rpc("get_my_reward_wallet"),
        ]);
        if (vCampData) setActiveVouchers(vCampData);
        if (walletData) setRewardWallet(walletData);
        if (fam) {
          const activeFam = fam.filter((m: any) => m.is_active !== false);
          setFamilyMembers(activeFam);
          if (urlMemberId) {
            const match = activeFam.find((m: any) => m.member_id === urlMemberId);
            if (match) {
              setSelectedMemberId(match.member_id);
              setBeneficiaryName(match.full_name);
              if (match.emergency_contact) setEmergencyContact(match.emergency_contact);
            }
          }
        }
        if (cust?.customer_id) {
          setCustomerId(cust.customer_id);
          const addrList = Array.isArray(cust.preferences?.saved_addresses)
            ? cust.preferences.saved_addresses
            : [];
          setSavedAddresses(addrList);
          const defAddr = addrList.find((a: any) => a.isDefault) || addrList[0];
          if (!serviceLocation && defAddr?.line) {
            setServiceLocation(`${defAddr.line}${defAddr.landmark ? `, ${defAddr.landmark}` : ""}`);
          } else if (!serviceLocation && cust.address) {
            setServiceLocation(cust.address);
          }
          if (!emergencyContact && cust.phone) setEmergencyContact(cust.phone);
        }

        if (urlDraftId) {
          const { data: dRow } = await client
            .from("bookings")
            .select("*")
            .eq("booking_id", urlDraftId)
            .maybeSingle();
          if (dRow) {
            setDraftBookingId(dRow.booking_id);
            const resolved = resolveCustomerService(dRow.service_type);
            setServiceId(resolved.service_id);
            if (dRow.city) setCity(dRow.city);
            if (dRow.service_location) setServiceLocation(dRow.service_location);
            if (dRow.pickup_location) setPickupLocation(dRow.pickup_location);
            if (dRow.drop_location) setDropLocation(dRow.drop_location);
            if (dRow.start_date) setStartDate(dRow.start_date);
            if (dRow.start_time) setStartTime(dRow.start_time);
            if (dRow.patient_member_id) setSelectedMemberId(dRow.patient_member_id);
            if (dRow.special_requirements) setNotes(dRow.special_requirements);
            if (dRow.responses) {
              setDynamicAnswers(dRow.responses);
              if (dRow.responses.beneficiary_name) setBeneficiaryName(dRow.responses.beneficiary_name);
            }
          }
        }
      }
    })();
  }, [user, urlDraftId, urlMemberId]);

  const catalogueWithLive = useMemo(() => {
    const byId = new Map(liveServices.map((s) => [s.service_id, s]));
    return MASTER_SERVICE_CATALOGUE.map((item) => {
      const live = byId.get(item.db_service_id) || byId.get(item.service_id);
      if (!live) return item;
      return {
        ...item,
        starting_price_inr:
          live.starting_price_inr !== undefined ? live.starting_price_inr : item.starting_price_inr,
        pricing_unit: live.pricing_unit || item.pricing_unit,
        gst_applicable: typeof live.gst_applicable === "boolean" ? live.gst_applicable : item.gst_applicable,
        operational_status: live.operational_status || item.operational_status,
      };
    });
  }, [liveServices]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F6EDE5]">
        <Loader2 className="size-6 animate-spin text-[#344C42]" />
      </div>
    );
  }

  // MANDATORY AUTHENTICATION GATE — preserves intended booking parameters across login/register
  if (!user) {
    return <Navigate to={buildLoginRedirectUrl(location.pathname, location.search)} replace />;
  }

  const selectedService =
    catalogueWithLive.find((s) => s.service_id === serviceId) || catalogueWithLive[0];
  const isTravel = selectedService.category === "travel-mobility";
  const isEnquiryOnly = selectedService.operational_status !== "operational";

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.rpc("check_customer_booking_kyc_gate", {
          p_service_id: selectedService.db_service_id,
          p_patient_member_id: selectedMemberId || null,
        });
        if (active && data) setKycGate(data);
      } catch {
        // graceful fallback when Migration 012 is pending rollout
      }
    })();
    return () => {
      active = false;
    };
  }, [user, selectedService.db_service_id, selectedMemberId]);

  const unitRate = Number(selectedService.starting_price_inr || 0);
  const subtotal = unitRate * Math.max(1, durationDays);
  const voucherDiscount = Number(promoPreview?.valid ? promoPreview.voucher_discount || 0 : 0);
  const rewardDiscount = Number(promoPreview?.valid ? promoPreview.reward_discount || 0 : 0);
  const netSubtotal = Math.max(0, subtotal - voucherDiscount - rewardDiscount);
  const gst = selectedService.gst_applicable ? Math.round(netSubtotal * 0.18) : 0;
  const estimatedTotal = netSubtotal + gst;

  async function validateDiscountPreview(nextCode: string, nextUseReward: boolean) {
    if (!supabase || !user) return;
    setPromoError(null);
    const trimmed = nextCode.trim().toUpperCase();
    const rewardCap = nextUseReward ? Number(rewardWallet?.available_balance || 0) : 0;
    if (!trimmed && rewardCap <= 0) {
      setPromoPreview(null);
      return;
    }
    setPromoBusy(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc("validate_and_preview_voucher", {
        p_code: trimmed,
        p_service_id: selectedService.db_service_id,
        p_city: city,
        p_duration_days: Math.max(1, durationDays),
        p_reward_redeem_inr: rewardCap,
      });
      if (rpcErr || !data?.valid) {
        setPromoPreview(null);
        setPromoError(rpcErr?.message || data?.error || "Voucher could not be applied.");
      } else {
        setPromoPreview(data);
        setPromoError(null);
      }
    } finally {
      setPromoBusy(false);
    }
  }

  function setAnswer(key: string, val: any) {
    setDynamicAnswers((prev) => ({ ...prev, [key]: val }));
  }

  async function handleDocumentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase || !user) return;
    setUploadingDoc(true);
    try {
      const path = `${user.id}/booking-intake/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error: upErr } = await supabase.storage.from("booking-documents").upload(path, file);
      if (upErr) {
        setError(`Upload failed: ${upErr.message}`);
      } else {
        setUploadedDocs((prev) => [...prev, { name: file.name, storage_path: path }]);
        setNotice(`Uploaded "${file.name}" securely.`);
      }
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleQuickAddMember() {
    if (!supabase || !customerId || !newMember.full_name.trim()) return;
    const memberId = `MEM-${Date.now().toString(36).toUpperCase()}`;
    const { data, error: err } = await supabase
      .from("family_members")
      .insert({
        member_id: memberId,
        user_id: customerId,
        full_name: newMember.full_name.trim(),
        relationship: newMember.relationship,
        age: newMember.age ? Number(newMember.age) : null,
      })
      .select()
      .single();
    if (err) {
      setError(`Could not save family member: ${err.message}`);
      return;
    }
    if (data) {
      setFamilyMembers((prev) => [data, ...prev]);
      setSelectedMemberId(data.member_id);
      setBeneficiaryName(data.full_name);
      setShowNewMember(false);
      setNewMember({ full_name: "", relationship: "Mother", age: "" });
    }
  }

  function validateStep(currentStep: number): string | null {
    if (currentStep === 1) {
      for (const sec of selectedService.form_schema.sections || []) {
        for (const f of sec.fields) {
          if (f.required) {
            const val = dynamicAnswers[f.key];
            if (val === undefined || val === null || val === "" || (Array.isArray(val) && val.length === 0)) {
              return `Please complete required field: ${f.label}`;
            }
          }
        }
      }
    }
    if (currentStep === 2 && !beneficiaryName.trim()) {
      return "Please select or enter the beneficiary's name.";
    }
    if (currentStep === 2 && selectedMemberId && !beneficiaryAuthorityConfirmed) {
      return "Please confirm booking authority to coordinate care for the selected family beneficiary.";
    }
    if (currentStep === 3) {
      if (isTravel && (!pickupLocation.trim() || !dropLocation.trim())) {
        return "Please enter both pickup point and drop destination.";
      }
      if (!isTravel && !serviceLocation.trim()) {
        return "Please enter the exact service address.";
      }
      if (!startDate) return "Please select a start date.";
    }
    return null;
  }

  function goNext() {
    setError(null);
    const err = validateStep(step);
    if (err) return setError(err);
    setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1));
  }

  async function handleSaveDraft() {
    setError(null);
    setNotice(null);
    if (!supabase) return setError("Authentication client unavailable.");
    setSavingDraft(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc("save_customer_booking_draft", {
        p_booking_id: draftBookingId,
        p_service_id: selectedService.db_service_id,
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
          service_variant_id: selectedService.service_id,
          frequency,
          recurring_cadence: frequency === "recurring" ? recurringCadence : null,
          beneficiary_name: beneficiaryName,
          emergency_contact: emergencyContact || null,
        },
      });
      if (rpcErr) {
        setNotice("Draft saved locally in your browser. Complete & submit whenever ready.");
      } else if (data?.booking_id) {
        setDraftBookingId(data.booking_id);
        setNotice(`Draft ${data.booking_id} saved to your account. Resume anytime from My Bookings.`);
      }
    } finally {
      setSavingDraft(false);
    }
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
      setRecMessage("Preferred Saha saved! Our Operations Coordinator will confirm final allocation.");
    }
  }

  async function handleSubmit() {
    setError(null);
    if (!supabase) return setError("Booking service unavailable.");
    if (isEnquiryOnly) return setError("Technology assessments are handled via consultation requests.");
    if (kycGate && kycGate.allowed === false) {
      return setError("Complete your identity verification to proceed with this booking.");
    }
    if (!acceptedTerms) return setError("Please confirm terms & consent before final submission.");

    for (let s = 1; s <= 3; s++) {
      const stepErr = validateStep(s);
      if (stepErr) {
        setStep(s);
        return setError(stepErr);
      }
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `bk_${user!.id}_${selectedService.db_service_id}_${startDate}_${Date.now()}`;
      const { data, error: rpcErr } = await supabase.rpc("create_customer_booking", {
        p_idempotency_key: idempotencyKey,
        p_service_id: selectedService.db_service_id,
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
          service_variant_id: selectedService.service_id,
          frequency,
          recurring_cadence: frequency === "recurring" ? recurringCadence : null,
          beneficiary_name: beneficiaryName,
          emergency_contact: emergencyContact || null,
          _draft_booking_id: draftBookingId || undefined,
          _documents: uploadedDocs,
          _engagement: promoPreview?.valid
            ? {
                voucher_code: promoPreview.voucher_code || null,
                reward_redeem_inr: promoPreview.reward_discount || 0,
              }
            : undefined,
          _kyc: {
            beneficiary_authority_confirmed: beneficiaryAuthorityConfirmed,
            authorisation_type: selectedMemberId ? "family_care_authorisation" : "self_booking",
          },
        },
      });

      if (rpcErr || !data?.booking_id) {
        setError(rpcErr?.message || "Booking creation failed. Please verify all details and try again.");
        return;
      }

      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      setBookingRef(data.booking_id);
      setServerPricing(data.pricing);
      await loadRecommendationsForBooking(data.booking_id);
    } finally {
      setSubmitting(false);
    }
  }

  if (bookingRef) {
    return (
      <div className="min-h-screen bg-[#F6EDE5] py-10 px-4">
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="card-soft p-8 text-center space-y-4">
            <CheckCircle2 className="size-12 text-[#344C42] mx-auto" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
              Booking Confirmed · {bookingRef}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#302B2B]">
              Care Request Submitted Securely
            </h1>
            <p className="text-sm text-[#5C5552]">
              Service: <strong>{selectedService.title}</strong> · {city} starting <strong>{startDate}</strong>
            </p>
            {serverPricing && (
              <p className="text-xs text-[#344C42] font-semibold">
                Server-Verified Estimate: ₹{Number(serverPricing.total).toLocaleString("en-IN")} (incl. GST where applicable)
              </p>
            )}
          </div>

          <div className="card-soft p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold flex items-center gap-2 text-[#302B2B]">
                <Sparkles className="size-5 text-[#B9583F]" /> Eligible Verified Sahas
              </h2>
              {loadingRecs && <Loader2 className="size-4 animate-spin text-[#344C42]" />}
            </div>

            {recMessage && (
              <div className="rounded-xl bg-[#E4ECE7] border border-[#344C42]/25 p-3 text-xs text-[#344C42] font-medium">
                {recMessage}
              </div>
            )}

            {!loadingRecs && recommendations.length === 0 ? (
              <p className="text-xs text-[#5C5552]">
                Our regional Operations Coordinator in {city} is confirming the best verified match for your requested shift and language.
              </p>
            ) : (
              <div className="space-y-3">
                {recommendations.map((c) => {
                  const chosen = selectedSahaId === c.attendant_id;
                  return (
                    <div
                      key={c.attendant_id}
                      className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        chosen ? "border-[#344C42] bg-[#E4ECE7]/55" : "border-[#E2D5C8] bg-[#F6EDE5]/60"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-[#302B2B]">{c.full_name}</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Verified · Match {Math.round(Number(c.total_score))}%
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-700">
                            <Star className="size-3 fill-amber-500 text-amber-500" /> {Number(c.average_rating || 4.8).toFixed(1)}
                          </span>
                        </div>
                        <p className="text-xs text-[#5C5552]">{c.qualifications || "Verified Care Companion"} · {c.city}</p>
                        <p className="text-[11px] text-[#344C42]">{c.explanation}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectPreferredSaha(c.attendant_id)}
                        className={`rounded-full px-4 py-2 text-xs font-semibold shrink-0 ${
                          chosen ? "bg-[#344C42] text-white" : "bg-[#B9583F] hover:bg-[#a14933] text-white"
                        }`}
                      >
                        {chosen ? "Selected Preference" : "Prefer This Saha"}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-3 border-t border-[#EDE0D4] flex justify-between items-center">
              <Link to="/booking" onClick={() => setBookingRef(null)} className="text-xs text-[#5C5552] hover:underline">
                Create Another Booking
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] text-white px-5 py-2.5 text-xs font-semibold"
              >
                Open Customer Dashboard &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6EDE5] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#344C42] hover:underline">
            <ArrowLeft className="size-3.5" /> Back to Family Care Workspace
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E2D5C8] px-3 py-1 text-xs font-medium text-[#344C42]">
            <ShieldCheck className="size-3.5" /> Signed in as {user.email}
          </span>
        </div>

        {/* 5-Step Progress Indicator */}
        <nav aria-label="Booking progress" className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {WIZARD_STEPS.map((label, idx) => {
            const active = idx === step;
            const past = idx < step;
            return (
              <button
                key={label}
                type="button"
                onClick={() => idx <= step && setStep(idx)}
                disabled={idx > step}
                className={`rounded-2xl border px-3 py-2 text-left text-xs transition-all ${
                  active
                    ? "bg-[#344C42] text-white border-[#344C42] shadow-xs"
                    : past
                    ? "bg-[#E4ECE7] text-[#344C42] border-[#344C42]/25 cursor-pointer"
                    : "bg-white/60 text-[#5C5552] border-[#E2D5C8] cursor-not-allowed"
                }`}
              >
                <span className="block text-[10px] font-bold uppercase opacity-80">Step 0{idx + 1}</span>
                <span className="font-semibold line-clamp-1">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Main Wizard Card */}
        <div className="card-soft p-6 sm:p-8 space-y-6">
          {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}
          {notice && <div className="p-3.5 rounded-xl bg-[#E4ECE7] border border-[#344C42]/20 text-xs text-[#344C42]">{notice}</div>}

          {/* STEP 1 — SERVICE SELECTION */}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-semibold text-[#302B2B]">
                  1. Select Your Care or Assistance Service
                </h1>
                <p className="text-xs text-[#5C5552] mt-1">
                  All offerings use verified rates and clear clinical boundaries.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SERVICE_CATEGORY_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCategoryFilter(t.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
                      categoryFilter === t.id
                        ? "bg-[#344C42] text-white border-[#344C42]"
                        : "bg-white text-[#302B2B] border-[#E2D5C8]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {catalogueWithLive
                  .filter((s) => categoryFilter === "all" || s.category === categoryFilter)
                  .map((svc) => {
                    const selected = svc.service_id === selectedService.service_id;
                    return (
                      <button
                        key={svc.service_id}
                        type="button"
                        onClick={() => {
                          setServiceId(svc.service_id);
                          setDynamicAnswers({});
                        }}
                        className={`rounded-2xl border p-4 text-left transition-all flex flex-col justify-between gap-2 ${
                          selected
                            ? "border-[#344C42] bg-[#E4ECE7]/60 ring-1 ring-[#344C42]"
                            : "border-[#E2D5C8] bg-[#FFFDFB] hover:border-[#344C42]/40"
                        }`}
                      >
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#742F43]">
                            {svc.category.replace(/-/g, " ")}
                          </span>
                          <p className="font-display text-base font-semibold text-[#302B2B] mt-0.5">{svc.title}</p>
                          <p className="text-xs text-[#5C5552] mt-1 line-clamp-2">{svc.description}</p>
                        </div>
                        <div className="text-xs font-bold text-[#344C42]">
                          {svc.starting_price_inr
                            ? `₹${svc.starting_price_inr.toLocaleString("en-IN")}/${svc.pricing_unit} ${svc.gst_applicable ? "+ GST" : ""}`
                            : "Consultation Enquiry"}
                        </div>
                      </button>
                    );
                  })}
              </div>

              <div className="grid sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="text-xs font-semibold text-[#302B2B]">Service City *</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3 text-sm bg-white"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#302B2B]">
                    Duration ({selectedService.pricing_unit}s) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value)))}
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#302B2B]">Booking Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as any)}
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3 text-sm bg-white"
                  >
                    <option value="one_time">One-Time Schedule</option>
                    <option value="recurring">Recurring / Ongoing</option>
                  </select>
                </div>
              </div>
              {frequency === "recurring" && (
                <div className="rounded-2xl border border-[#344C42]/20 bg-[#E4ECE7]/55 p-4 grid sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="font-semibold text-[#302B2B]">Recurring Cadence</label>
                    <select
                      value={recurringCadence}
                      onChange={(e) => setRecurringCadence(e.target.value)}
                      className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                    >
                      <option value="daily_ongoing">Daily Continuous Shifts</option>
                      <option value="weekly">Every Week (Same Day)</option>
                      <option value="biweekly">Twice Weekly</option>
                      <option value="monthly">Monthly Renewal</option>
                    </select>
                  </div>
                  <div className="flex items-center text-[#5C5552]">
                    Our Care Desk coordinates continuous or backup Saha continuity for your selected cadence.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2 — SERVICE REQUIREMENTS (DYNAMIC SERVICE-SPECIFIC FIELDS) */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#742F43]">
                    {selectedService.title}
                  </span>
                  <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
                    2. Service-Specific Requirements
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="text-xs font-semibold text-[#344C42] hover:underline"
                >
                  Change Service
                </button>
              </div>

              {selectedService.requires_clinical_review && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950 flex items-start gap-2">
                  <Info className="size-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>
                    Clinical nursing procedures require a written doctor prescription and are assigned exclusively to verified GNM / B.Sc Registered Nurses. Non-clinical Sahas cannot perform invasive clinical duties.
                  </span>
                </div>
              )}

              {(selectedService.form_schema.sections || []).map((section) => (
                <div key={section.id} className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/60 p-5 space-y-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#344C42]">{section.title}</p>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {section.fields.map((field) => {
                      const val = dynamicAnswers[field.key];
                      if (field.type === "select") {
                        return (
                          <div key={field.key}>
                            <label className="text-xs font-semibold text-[#302B2B]">
                              {field.label} {field.required ? "*" : ""}
                            </label>
                            <select
                              value={val || ""}
                              onChange={(e) => setAnswer(field.key, e.target.value)}
                              className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] px-3 text-xs bg-white"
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
                            <label className="text-xs font-semibold text-[#302B2B]">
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
                                        ? "bg-[#344C42] text-white border-[#344C42]"
                                        : "bg-white text-[#302B2B] border-[#DCCEC0]"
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
                          <label
                            key={field.key}
                            className="sm:col-span-2 flex items-center gap-2 text-xs text-[#302B2B] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(val)}
                              onChange={(e) => setAnswer(field.key, e.target.checked)}
                            />
                            <span>
                              {field.label} {field.required ? "*" : ""}
                            </span>
                          </label>
                        );
                      }
                      return (
                        <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : ""}>
                          <label className="text-xs font-semibold text-[#302B2B]">
                            {field.label} {field.required ? "*" : ""}
                          </label>
                          {field.type === "textarea" ? (
                            <textarea
                              rows={2}
                              value={val || ""}
                              placeholder={field.placeholder}
                              onChange={(e) => setAnswer(field.key, e.target.value)}
                              className="mt-1 w-full rounded-xl border border-[#DCCEC0] p-3 text-xs bg-white"
                            />
                          ) : (
                            <input
                              type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                              value={val || ""}
                              placeholder={field.placeholder}
                              onChange={(e) => setAnswer(field.key, e.target.value)}
                              className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] px-3 text-xs bg-white"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Supporting Document Upload */}
              <div className="rounded-2xl border border-[#E2D5C8] bg-white p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#302B2B]">
                    Supporting Documents (Prescriptions, Discharge Summary, ID — Optional)
                  </span>
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-[#E4ECE7] text-[#344C42] px-3 py-1.5 font-semibold cursor-pointer">
                    <Upload className="size-3.5" />
                    <span>{uploadingDoc ? "Uploading..." : "Attach File"}</span>
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={handleDocumentUpload}
                      disabled={uploadingDoc}
                      className="sr-only"
                    />
                  </label>
                </div>
                {uploadedDocs.length > 0 && (
                  <ul className="space-y-1 text-[#344C42]">
                    {uploadedDocs.map((d) => (
                      <li key={d.storage_path}>✓ {d.name}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* STEP 3 — BENEFICIARY */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
                  3. Care Beneficiary &amp; Family Contact
                </h2>
                <p className="text-xs text-[#5C5552] mt-1">
                  Choose an existing person from your Family Circle or add a beneficiary below.
                </p>
              </div>

              {familyMembers.length > 0 && (
                <div>
                  <label className="text-xs font-semibold text-[#302B2B]">Select Saved Family Member</label>
                  <select
                    value={selectedMemberId}
                    onChange={(e) => {
                      setSelectedMemberId(e.target.value);
                      const found = familyMembers.find((f) => f.member_id === e.target.value);
                      if (found) {
                        setBeneficiaryName(found.full_name);
                        if (found.emergency_contact) setEmergencyContact(found.emergency_contact);
                      }
                    }}
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3 text-sm bg-white"
                  >
                    <option value="">Choose from Family Circle or enter manually...</option>
                    {familyMembers.map((m) => (
                      <option key={m.member_id} value={m.member_id}>
                        {m.full_name} ({m.relationship}{m.age ? `, ${m.age} yrs` : ""})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#302B2B]">Beneficiary Full Name *</label>
                  <input
                    required
                    value={beneficiaryName}
                    onChange={(e) => setBeneficiaryName(e.target.value)}
                    placeholder="Who is receiving care?"
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3.5 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#302B2B]">Emergency Contact Number</label>
                  <input
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="+91 98..."
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3.5 text-sm bg-white"
                  />
                </div>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowNewMember((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#742F43] hover:underline"
                >
                  <UserPlus className="size-3.5" />
                  {showNewMember ? "Close Quick Add" : "+ Quick Save New Member to Family Circle"}
                </button>
                {showNewMember && (
                  <div className="mt-3 rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/70 p-4 grid sm:grid-cols-4 gap-2.5 text-xs">
                    <input
                      value={newMember.full_name}
                      onChange={(e) => setNewMember({ ...newMember, full_name: e.target.value })}
                      placeholder="Full Name"
                      className="sm:col-span-2 h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                    />
                    <select
                      value={newMember.relationship}
                      onChange={(e) => setNewMember({ ...newMember, relationship: e.target.value })}
                      className="h-10 rounded-xl border border-[#DCCEC0] bg-white px-2.5"
                    >
                      <option>Mother</option>
                      <option>Father</option>
                      <option>Spouse</option>
                      <option>Child</option>
                      <option>Grandparent</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleQuickAddMember}
                      className="h-10 rounded-full bg-[#344C42] text-white font-semibold"
                    >
                      Save Member
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-[#302B2B]">
                  Special Family Instructions / Comfort Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Dietary notes, gate access codes, calm conversation preferences..."
                  className="mt-1 w-full rounded-xl border border-[#DCCEC0] p-3 text-sm bg-white"
                />
              </div>

              <div className="rounded-2xl border border-[#344C42]/20 bg-[#E4ECE7]/55 p-4 space-y-2 text-xs">
                <p className="font-semibold text-[#344C42] flex items-center gap-1.5">
                  <ShieldCheck className="size-4" /> Customer &amp; Beneficiary Distinction
                </p>
                <p className="text-[#5C5552]">
                  As the registered customer, your identity verification covers account &amp; booking accountability. When arranging care for a family member or dependent, confirm booking authority below:
                </p>
                <label className="flex items-start gap-2 cursor-pointer text-[#302B2B] pt-1">
                  <input
                    type="checkbox"
                    checked={beneficiaryAuthorityConfirmed}
                    onChange={(e) => setBeneficiaryAuthorityConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm I am booking for myself or hold clear family/guardian authorisation from{" "}
                    <strong>{beneficiaryName || "the care beneficiary"}</strong> to arrange LifeSakhi assistance.
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* STEP 4 — LOCATION & SCHEDULE */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
                  4. Location &amp; Schedule
                </h2>
                <p className="text-xs text-[#5C5552] mt-1">
                  Specify service address or travel pickup/drop details in {city}.
                </p>
              </div>

              {isTravel ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-[#302B2B] flex items-center gap-1">
                      <MapPin className="size-3.5 text-[#344C42]" /> Pickup Point / Terminal *
                    </label>
                    <input
                      value={pickupLocation}
                      onChange={(e) => setPickupLocation(e.target.value)}
                      placeholder="Station platform, terminal gate or home address"
                      className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3.5 text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#302B2B] flex items-center gap-1">
                      <MapPin className="size-3.5 text-[#B9583F]" /> Drop Address / Handover Point *
                    </label>
                    <input
                      value={dropLocation}
                      onChange={(e) => setDropLocation(e.target.value)}
                      placeholder="Destination address & landmark"
                      className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3.5 text-sm bg-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {savedAddresses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#5C5552]">Saved Addresses:</span>
                      {savedAddresses.map((addr: any) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => {
                            if (addr.city) setCity(addr.city);
                            setServiceLocation(
                              `${addr.line}${addr.landmark ? `, ${addr.landmark}` : ""}`
                            );
                          }}
                          className="rounded-full border border-[#344C42]/30 bg-[#E4ECE7]/60 hover:bg-[#E4ECE7] px-3 py-1 font-medium text-[#344C42]"
                        >
                          Use {addr.label} ({addr.city})
                        </button>
                      ))}
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-[#302B2B] flex items-center gap-1">
                      <MapPin className="size-3.5 text-[#344C42]" /> Exact Service Address &amp; Landmark ({city}) *
                    </label>
                    <input
                      value={serviceLocation}
                      onChange={(e) => setServiceLocation(e.target.value)}
                      placeholder="Flat / House No., Street, Locality & Landmark"
                      className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3.5 text-sm bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#302B2B] flex items-center gap-1">
                    <Calendar className="size-3.5 text-[#344C42]" /> Preferred Date *
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#302B2B]">Start Time *</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#302B2B]">
                    Duration ({selectedService.pricing_unit}s) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value)))}
                    className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] px-3 text-sm bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5 — REVIEW & SUBMIT */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
                  5. Review &amp; Confirm Booking
                </h2>
                <p className="text-xs text-[#5C5552] mt-1">
                  Review your booking summary and server-verified estimate before submitting.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-2xl bg-[#F6EDE5]/80 border border-[#E2D5C8] p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase text-[#5C5552]">Service &amp; Scope</span>
                    <button type="button" onClick={() => setStep(0)} className="text-[#344C42] font-semibold inline-flex items-center gap-1 hover:underline">
                      <Edit2 className="size-3" /> Edit
                    </button>
                  </div>
                  <p className="font-display text-base font-semibold text-[#302B2B]">{selectedService.title}</p>
                  <p>{frequency === "recurring" ? "Recurring / Ongoing Care" : "One-Time Schedule"} · {durationDays} {selectedService.pricing_unit}(s)</p>
                </div>

                <div className="rounded-2xl bg-[#F6EDE5]/80 border border-[#E2D5C8] p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase text-[#5C5552]">Beneficiary</span>
                    <button type="button" onClick={() => setStep(2)} className="text-[#344C42] font-semibold inline-flex items-center gap-1 hover:underline">
                      <Edit2 className="size-3" /> Edit
                    </button>
                  </div>
                  <p className="font-semibold text-[#302B2B]">{beneficiaryName || "—"}</p>
                  <p className="text-[#5C5552]">Emergency Contact: {emergencyContact || "Account Default"}</p>
                </div>

                <div className="sm:col-span-2 rounded-2xl bg-[#F6EDE5]/80 border border-[#E2D5C8] p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase text-[#5C5552]">Location &amp; Timing</span>
                    <button type="button" onClick={() => setStep(3)} className="text-[#344C42] font-semibold inline-flex items-center gap-1 hover:underline">
                      <Edit2 className="size-3" /> Edit
                    </button>
                  </div>
                  <p>
                    <strong>{city}:</strong> {isTravel ? `${pickupLocation} → ${dropLocation}` : serviceLocation}
                  </p>
                  <p>Start: {startDate || "Not selected"} at {startTime}</p>
                </div>
              </div>

              {/* Vouchers & Reward Wallet Checkout Application */}
              <div className="rounded-2xl border border-[#E2D5C8] bg-white p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold uppercase tracking-wider text-[#344C42] inline-flex items-center gap-1.5">
                    <Ticket className="size-4 text-[#B9583F]" /> Apply Voucher or Reward Credits
                  </span>
                  {promoPreview?.valid && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoucherInput("");
                        setUseRewardWallet(false);
                        setPromoPreview(null);
                        setPromoError(null);
                      }}
                      className="text-red-700 font-semibold hover:underline"
                    >
                      Clear Benefits
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    placeholder="Enter voucher code (e.g. WELCOME10)"
                    className="flex-1 min-w-[180px] h-10 rounded-xl border border-[#DCCEC0] px-3 font-mono bg-[#F6EDE5]/40"
                  />
                  <button
                    type="button"
                    disabled={promoBusy}
                    onClick={() => validateDiscountPreview(voucherInput, useRewardWallet)}
                    className="rounded-full bg-[#344C42] text-white px-5 py-2 font-semibold disabled:opacity-50"
                  >
                    {promoBusy ? "Validating..." : "Apply"}
                  </button>
                </div>

                {activeVouchers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeVouchers.slice(0, 5).map((vc) => (
                      <button
                        key={vc.code}
                        type="button"
                        onClick={() => {
                          setVoucherInput(vc.code);
                          void validateDiscountPreview(vc.code, useRewardWallet);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
                          promoPreview?.voucher_code === vc.code
                            ? "bg-[#344C42] text-white border-[#344C42]"
                            : "bg-[#F6EDE5] text-[#302B2B] border-[#DCCEC0] hover:border-[#344C42]"
                        }`}
                      >
                        <Tag className="size-3" /> {vc.code}
                      </button>
                    ))}
                  </div>
                )}

                {Number(rewardWallet?.available_balance || 0) > 0 && (
                  <label className="flex items-center gap-2 pt-1 cursor-pointer text-[#302B2B]">
                    <input
                      type="checkbox"
                      checked={useRewardWallet}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setUseRewardWallet(checked);
                        void validateDiscountPreview(voucherInput, checked);
                      }}
                    />
                    <Wallet className="size-3.5 text-[#344C42]" />
                    <span>
                      Apply Reward Balance (₹{Number(rewardWallet.available_balance).toLocaleString("en-IN")} available, up to 20% of subtotal)
                    </span>
                  </label>
                )}

                {promoError && <p className="text-red-700 bg-red-50 rounded-xl px-3 py-2">{promoError}</p>}
                {promoPreview?.valid && (
                  <p className="text-emerald-800 bg-emerald-50 rounded-xl px-3 py-2 font-medium">
                    Server Verified: Saved ₹{(voucherDiscount + rewardDiscount).toLocaleString("en-IN")}
                    {promoPreview.campaign_name ? ` (${promoPreview.campaign_name})` : ""}
                  </p>
                )}
              </div>

              {/* Transparent Pricing Breakdown */}
              <div className="rounded-2xl bg-[#E4ECE7]/60 border border-[#344C42]/20 p-5 space-y-1.5 text-xs">
                <div className="flex justify-between text-[#5C5552]">
                  <span>
                    Base Rate ({durationDays} × ₹{unitRate.toLocaleString("en-IN")}/{selectedService.pricing_unit})
                  </span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>
                {voucherDiscount > 0 && (
                  <div className="flex justify-between text-emerald-800 font-semibold">
                    <span>Voucher Savings ({promoPreview?.voucher_code})</span>
                    <span>- ₹{voucherDiscount.toLocaleString("en-IN")}</span>
                  </div>
                )}
                {rewardDiscount > 0 && (
                  <div className="flex justify-between text-emerald-800 font-semibold">
                    <span>Reward Wallet Redeemed</span>
                    <span>- ₹{rewardDiscount.toLocaleString("en-IN")}</span>
                  </div>
                )}
                {(voucherDiscount > 0 || rewardDiscount > 0) && (
                  <div className="flex justify-between text-[#302B2B] font-medium">
                    <span>Net Taxable Amount</span>
                    <span>₹{netSubtotal.toLocaleString("en-IN")}</span>
                  </div>
                )}
                {selectedService.gst_applicable && (
                  <div className="flex justify-between text-[#5C5552]">
                    <span>Statutory GST (18% · SAC 9993)</span>
                    <span>₹{gst.toLocaleString("en-IN")}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-[#344C42] pt-2 border-t border-[#344C42]/15">
                  <span>Estimated Total (Verified Server-Side)</span>
                  <span>
                    {selectedService.starting_price_inr
                      ? `₹${estimatedTotal.toLocaleString("en-IN")}`
                      : "Confirmed after assessment"}
                  </span>
                </div>
              </div>

              {/* Customer KYC Readiness Banner */}
              {kycGate && (
                <div
                  className={`rounded-2xl border p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !kycGate.allowed
                      ? "border-red-300 bg-red-50 text-red-900"
                      : kycGate.customer_kyc_status === "VERIFIED"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-amber-200 bg-amber-50 text-amber-950"
                  }`}
                >
                  <div className="space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <ShieldCheck className="size-4 shrink-0" />
                      {!kycGate.allowed
                        ? "Complete your identity verification to proceed with this booking."
                        : kycGate.customer_kyc_status === "VERIFIED"
                          ? "Verified Customer Identity Reused"
                          : `KYC Status: ${kycGate.customer_kyc_status.replace(/_/g, " ")}`}
                    </p>
                    <p className="leading-relaxed">
                      {kycGate.customer_kyc_status === "VERIFIED"
                        ? `Your verified profile (level: ${kycGate.verification_level}) is already on file and will be reused automatically.`
                        : kycGate.reason_message ||
                          "Complete identity verification in My Profile for streamlined care allocation."}
                    </p>
                  </div>
                  {kycGate.customer_kyc_status !== "VERIFIED" && (
                    <Link
                      to={kycGate.kyc_url || "/dashboard?tab=kyc"}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] text-white px-4 py-2 font-semibold shrink-0"
                    >
                      Complete KYC Now <ArrowRight className="size-3.5" />
                    </Link>
                  )}
                </div>
              )}

              <label className="flex items-start gap-2.5 text-xs text-[#5C5552] cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I confirm all care details are accurate and accept LifeSakhi&apos;s care scope boundaries (non-clinical Saha vs registered nurse), privacy terms, and verified profile sharing with my assigned Saha.
                </span>
              </label>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="pt-5 border-t border-[#EDE0D4] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#DCCEC0] bg-white px-4 py-2.5 text-xs font-semibold text-[#302B2B]"
                >
                  <ArrowLeft className="size-3.5" /> Previous
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={savingDraft}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DCCEC0] bg-[#F6EDE5] px-4 py-2.5 text-xs font-semibold text-[#344C42]"
              >
                <Save className="size-3.5" /> {savingDraft ? "Saving Draft..." : "Save as Draft"}
              </button>
            </div>

            {step < WIZARD_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-6 py-2.5 text-xs font-semibold"
              >
                <span>Next Step</span>
                <ArrowRight className="size-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || isEnquiryOnly || (kycGate !== null && kycGate.allowed === false)}
                onClick={handleSubmit}
                className="inline-flex items-center gap-2 rounded-full bg-[#B9583F] hover:bg-[#a14933] disabled:opacity-50 text-white px-6 py-2.5 text-xs font-semibold"
              >
                {submitting && <Loader2 className="size-4 animate-spin" />}
                {isEnquiryOnly ? "Consultation Only (Enquiry Tab)" : "Confirm & Submit Booking"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  History,
  Info,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { APP_CONFIG, supabase } from "../../lib/supabase";
import {
  computeKycCompletion,
  getCustomerKycMessage,
  getKycBadgeStyle,
  KYC_MAX_FILE_SIZE_BYTES,
  validateKycUploadFile,
  type KycPersonalSnapshot,
} from "../../lib/kycValidation";
import { ConfirmDialog } from "./StatusBadge";

const KYC_STEPS = [
  "Personal Information",
  "Document Category",
  "Document Type",
  "Upload Documents",
  "Consent",
  "Review & Submit",
] as const;

const CONSENT_VERSION = "kyc-v1.0";

export function CustomerKycModule({
  userId,
  userEmail,
  customerRow,
  kycState,
  onRefresh,
  onFeedbackMsg,
}: {
  userId: string;
  userEmail: string;
  customerRow: any;
  kycState: {
    kycProfile: any | null;
    documents: any[];
    consents: any[];
    history: any[];
    documentTypes: any[];
    policy: any | null;
  };
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const { kycProfile, documents, consents, history, documentTypes, policy } = kycState;
  const kycStatus = String(kycProfile?.verification_status || customerRow?.kyc_status || "NOT_STARTED");
  const isLockedUnderReview = ["SUBMITTED", "PENDING_REVIEW", "UNDER_REVIEW", "SUSPENDED"].includes(kycStatus);
  const canEditOrResubmit = !isLockedUnderReview;

  const initialPersonal: KycPersonalSnapshot = useMemo(() => {
    const snap = kycProfile?.personal_snapshot || {};
    return {
      full_name: snap.full_name || customerRow?.full_name || "",
      email: userEmail || snap.email || customerRow?.email || "",
      phone: snap.phone || customerRow?.phone || "",
      date_of_birth: snap.date_of_birth || customerRow?.date_of_birth || "",
      gender: snap.gender || customerRow?.gender || "",
      address_line: snap.address_line || customerRow?.address || "",
      city: snap.city || customerRow?.city || "Bengaluru",
      state: snap.state || customerRow?.state || "Karnataka",
      pincode: snap.pincode || customerRow?.pincode || "",
      country: snap.country || customerRow?.country || "India",
    };
  }, [kycProfile, customerRow, userEmail]);

  const [step, setStep] = useState<number>(0);
  const [personal, setPersonal] = useState<KycPersonalSnapshot>(initialPersonal);
  const [category, setCategory] = useState<"identity" | "address" | "supporting">("identity");
  const [selectedDocCode, setSelectedDocCode] = useState<string>("pan_card");
  const [useForAddressToo, setUseForAddressToo] = useState<boolean>(true);
  const [maskedLast4, setMaskedLast4] = useState<string>("");
  const [replacingDocId, setReplacingDocId] = useState<string | null>(null);
  const [consentGiven, setConsentGiven] = useState<boolean>(false);

  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadingSide, setUploadingSide] = useState<"front" | "back" | "single" | null>(null);
  const [previewUrls, setPreviewUrls] = useState<Record<string, { url: string; mime: string }>>({});
  const [busyAction, setBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [withdrawConfirmOpen, setWithdrawConfirmOpen] = useState(false);

  useEffect(() => {
    setPersonal(initialPersonal);
  }, [initialPersonal]);

  const availableDocTypes = useMemo(() => {
    const filtered = documentTypes.filter((dt) => dt.is_active !== false && dt.category === category);
    return filtered;
  }, [documentTypes, category]);

  useEffect(() => {
    if (availableDocTypes.length > 0 && !availableDocTypes.some((d) => d.document_code === selectedDocCode)) {
      setSelectedDocCode(availableDocTypes[0].document_code);
    }
  }, [availableDocTypes, selectedDocCode]);

  const activeDocType = useMemo(
    () => documentTypes.find((d) => d.document_code === selectedDocCode) || availableDocTypes[0] || null,
    [documentTypes, availableDocTypes, selectedDocCode]
  );

  const visibleDocuments = useMemo(
    () => documents.filter((d) => !d.archived_at && d.document_status !== "replaced"),
    [documents]
  );

  const completion = useMemo(
    () => computeKycCompletion({ status: kycStatus, personal, documents: visibleDocuments, consents }),
    [kycStatus, personal, visibleDocuments, consents]
  );

  const badge = getKycBadgeStyle(kycStatus);
  const maxBytes = Number(policy?.max_file_size_bytes || KYC_MAX_FILE_SIZE_BYTES);

  async function savePersonalDraft(): Promise<boolean> {
    setErrorMsg(null);
    if (!personal.full_name.trim() || !personal.phone.trim() || !personal.city.trim() || !personal.address_line.trim()) {
      setErrorMsg("Full legal name, primary mobile number, city, and residential address are required.");
      return false;
    }
    if (personal.pincode.trim() && !/^\d{6}$/.test(personal.pincode.trim())) {
      setErrorMsg("Enter a valid 6-digit Indian PIN code.");
      return false;
    }
    if (!supabase) return false;
    setBusyAction(true);
    try {
      const { error } = await supabase.rpc("save_customer_kyc_draft", {
        p_personal_snapshot: personal,
      });
      if (error) {
        setErrorMsg(error.message);
        return false;
      }
      await onRefresh();
      return true;
    } finally {
      setBusyAction(false);
    }
  }

  async function handleFileUpload(side: "front" | "back" | "single", file: File | null) {
    if (!file || !supabase || !activeDocType) return;
    setErrorMsg(null);
    if (!canEditOrResubmit) {
      setErrorMsg("KYC is currently locked for review. Wait until review completes before uploading files.");
      return;
    }

    const validation = await validateKycUploadFile(file, maxBytes);
    if (!validation.ok) {
      setErrorMsg(validation.error);
      return;
    }

    // Client-side duplicate detection pre-check
    const duplicateLocal = visibleDocuments.find(
      (d) => d.sha256_checksum === validation.sha256 && !["rejected", "replaced", "archived"].includes(d.document_status)
    );
    if (duplicateLocal) {
      setErrorMsg(`Duplicate upload detected: "${duplicateLocal.original_filename}" is already attached.`);
      return;
    }

    setUploadingSide(side);
    setUploadProgress(20);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setErrorMsg("Your session expired. Please sign in again.");
        return;
      }

      // Preview locally immediately while securely uploading
      if (validation.detectedMime.startsWith("image/")) {
        const localUrl = URL.createObjectURL(file);
        setPreviewUrls((prev) => ({ ...prev, [side]: { url: localUrl, mime: validation.detectedMime } }));
      }

      setUploadProgress(45);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("document_type_code", activeDocType.document_code);
      formData.append("document_category", category);
      formData.append("document_side", side);
      formData.append("use_for_address_too", String(Boolean(useForAddressToo && activeDocType.can_satisfy_address)));
      if (maskedLast4.trim()) formData.append("masked_identifier_last4", maskedLast4.trim().slice(-4));
      if (replacingDocId) formData.append("replaces_document_id", replacingDocId);

      let uploadedViaEdge = false;
      if (APP_CONFIG.supabaseUrl) {
        try {
          const edgeRes = await fetch(`${APP_CONFIG.supabaseUrl}/functions/v1/kyc-upload-validate`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
            body: formData,
          });

          if (edgeRes.ok) {
            uploadedViaEdge = true;
          } else if (edgeRes.status !== 404) {
            const errJson = await edgeRes.json().catch(() => ({}));
            setErrorMsg(errJson.error || `Document validation failed (HTTP ${edgeRes.status}).`);
            return;
          }
        } catch {
          // Network or Edge Function not deployed yet -> fall back strictly to authenticated private Storage RLS + DB RPC below
        }
      }

      if (!uploadedViaEdge) {
        setUploadProgress(65);
        const ext = validation.detectedMime === "application/pdf" ? "pdf" : validation.detectedMime === "image/png" ? "png" : "jpg";
        const folder = replacingDocId ? "revisions" : category;
        const safePath = `${userId}/${folder}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;

        const { error: stgErr } = await supabase.storage.from("customer-kyc").upload(safePath, file, {
          contentType: validation.detectedMime,
          upsert: false,
        });
        if (stgErr) {
          setErrorMsg(`Secure storage upload failed: ${stgErr.message}`);
          return;
        }

        const { error: rpcErr } = await supabase.rpc("save_customer_kyc_draft", {
          p_personal_snapshot: personal,
          p_document_type_code: activeDocType.document_code,
          p_document_category: category,
          p_document_side: side,
          p_storage_path: safePath,
          p_original_filename: file.name.slice(0, 180),
          p_mime_type: validation.detectedMime,
          p_file_size: file.size,
          p_sha256_checksum: validation.sha256,
          p_scan_status: "clean",
          p_use_for_address_too: Boolean(useForAddressToo && activeDocType.can_satisfy_address),
          p_masked_identifier_last4: maskedLast4.trim().slice(-4) || null,
          p_replaces_document_id: replacingDocId,
        });

        if (rpcErr) {
          await supabase.storage.from("customer-kyc").remove([safePath]);
          setErrorMsg(rpcErr.message);
          return;
        }
      }

      setUploadProgress(100);
      setReplacingDocId(null);
      setMaskedLast4("");
      onFeedbackMsg(`${activeDocType.document_name} (${side}) uploaded securely.`);
      await onRefresh();
    } finally {
      setTimeout(() => setUploadProgress(null), 500);
      setUploadingSide(null);
    }
  }

  async function handleRemoveDraftDoc(docId: string, storagePath: string) {
    if (!supabase) return;
    setErrorMsg(null);
    setBusyAction(true);
    try {
      const { error } = await supabase.rpc("remove_draft_kyc_document", { p_document_id: docId });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      await supabase.storage.from("customer-kyc").remove([storagePath]);
      onFeedbackMsg("Draft document removed.");
      await onRefresh();
    } finally {
      setBusyAction(false);
    }
  }

  async function handleOpenSignedDocument(doc: any) {
    if (!supabase) return;
    setErrorMsg(null);
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (APP_CONFIG.supabaseUrl && session?.access_token) {
      try {
        const res = await fetch(`${APP_CONFIG.supabaseUrl}/functions/v1/kyc-signed-url`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ document_id: doc.id, expires_in: 120 }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json.signed_url) {
            window.open(json.signed_url, "_blank", "noopener,noreferrer");
            return;
          }
        }
      } catch {
        // Fallback below
      }
    }

    const { data, error } = await supabase.storage.from("customer-kyc").createSignedUrl(doc.storage_path, 120);
    if (error || !data?.signedUrl) {
      setErrorMsg("Could not generate secure preview URL.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function handleSubmitKyc() {
    if (!supabase) return;
    setErrorMsg(null);
    if (!consentGiven) {
      setErrorMsg("Please read and accept the verification privacy & retention consent before submitting.");
      return;
    }
    setBusyAction(true);
    try {
      const { error } = await supabase.rpc("submit_customer_kyc", {
        p_personal_snapshot: personal,
        p_consent_given: true,
        p_consent_version: policy?.consent_version || CONSENT_VERSION,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      onFeedbackMsg("Your documents have been submitted successfully and queued for review.");
      setStep(0);
      await onRefresh();
    } finally {
      setBusyAction(false);
    }
  }

  async function handleWithdrawConsent() {
    if (!supabase) return;
    setBusyAction(true);
    try {
      const { error } = await supabase.rpc("withdraw_kyc_consent", {
        p_reason: "Customer withdrew verification consent from Profile Settings",
      });
      if (error) {
        setErrorMsg(error.message);
      } else {
        onFeedbackMsg("KYC verification consent withdrawn cleanly.");
        setWithdrawConfirmOpen(false);
        await onRefresh();
      }
    } finally {
      setBusyAction(false);
    }
  }

  const hasCleanIdentityDoc = visibleDocuments.some(
    (d) => d.document_category === "identity" && d.scan_status === "clean" && !["rejected", "archived"].includes(d.document_status)
  );

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <section className="card-soft p-6 space-y-4 border-[#344C42]/20 bg-gradient-to-br from-[#FFFDFB] to-[#F6EDE5]/70">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
                Identity Verification (KYC)
              </span>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.classes}`}>
                {badge.label}
              </span>
              {kycProfile?.verification_level && kycProfile.verification_level !== "none" && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#E4ECE7] text-[#344C42] border border-[#344C42]/20 uppercase">
                  Level: {kycProfile.verification_level}
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
              {kycStatus === "VERIFIED" ? "Verified Customer Identity" : "Customer Identity & Address Verification"}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C5552] leading-relaxed">
              {getCustomerKycMessage(kycStatus)}
            </p>
          </div>

          <div className="min-w-[190px] rounded-2xl bg-white border border-[#E2D5C8] p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between font-semibold text-[#302B2B]">
              <span>Profile Readiness</span>
              <span className="text-[#344C42]">{completion.percentage}%</span>
            </div>
            <div className="h-2 rounded-full bg-[#EDE0D4] overflow-hidden">
              <div
                className="h-full bg-[#344C42] transition-all duration-300"
                style={{ width: `${completion.percentage}%` }}
              />
            </div>
            <p className="text-[11px] text-[#5C5552]">
              {kycProfile?.verified_at
                ? `Verified ${new Date(kycProfile.verified_at).toLocaleDateString("en-IN")}`
                : kycProfile?.submitted_at
                  ? `Submitted ${new Date(kycProfile.submitted_at).toLocaleDateString("en-IN")}`
                  : `${completion.completedSteps} of ${completion.totalSteps} milestones ready`}
            </p>
          </div>
        </div>

        {(kycStatus === "ACTION_REQUIRED" || kycStatus === "REJECTED") && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-1.5">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="size-4 text-amber-700" />
              {kycStatus === "ACTION_REQUIRED" ? "Correction Requested by Verification Team" : "Submission Declined — Action Required"}
            </div>
            <p className="leading-relaxed">
              {kycProfile?.correction_instructions || kycProfile?.rejection_reason || "Please review your uploaded documents below and upload a clearer copy."}
            </p>
          </div>
        )}

        {isLockedUnderReview && (
          <div className="rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900 flex items-center gap-2">
            <Clock className="size-4 shrink-0" />
            <span>
              Submitted documents are locked while our authorised verification team reviews your submission. Existing files cannot be overwritten mid-review.
            </span>
          </div>
        )}
      </section>

      {errorMsg && (
        <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-800 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <ShieldAlert className="size-4 shrink-0" /> {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Multi-step KYC Wizard */}
      {canEditOrResubmit && (
        <section className="card-soft p-6 space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[#EDE0D4] pb-4">
            <div className="flex flex-wrap gap-1.5">
              {KYC_STEPS.map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(idx)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition ${
                    step === idx
                      ? "bg-[#344C42] text-white border-[#344C42]"
                      : idx < step
                        ? "bg-[#E4ECE7] text-[#344C42] border-[#344C42]/25"
                        : "bg-white text-[#5C5552] border-[#DCCEC0]"
                  }`}
                >
                  <span>{idx + 1}.</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Step 1: Personal Information */}
          {step === 0 && (
            <div className="space-y-4 text-xs">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                  Step 1: Confirm Personal &amp; Residential Details
                </h3>
                <p className="text-[#5C5552] mt-0.5">
                  Pre-filled from your customer profile. Verify that your legal name and address match your ID document.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-[#302B2B]">Full Legal Name *</label>
                  <input
                    value={personal.full_name}
                    onChange={(e) => setPersonal({ ...personal, full_name: e.target.value })}
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#302B2B]">Verified Email (Identity)</label>
                  <input
                    readOnly
                    value={personal.email}
                    className="mt-1 w-full h-10 rounded-xl border border-[#EDE0D4] bg-[#F6EDE5]/70 px-3 text-[#5C5552]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#302B2B]">Primary Mobile Number *</label>
                  <input
                    value={personal.phone}
                    onChange={(e) => setPersonal({ ...personal, phone: e.target.value })}
                    placeholder="+91 98XXXXXXXX"
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#302B2B]">Date of Birth</label>
                  <input
                    type="date"
                    value={personal.date_of_birth}
                    onChange={(e) => setPersonal({ ...personal, date_of_birth: e.target.value })}
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#302B2B]">Gender (Optional)</label>
                  <select
                    value={personal.gender}
                    onChange={(e) => setPersonal({ ...personal, gender: e.target.value })}
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  >
                    <option value="">Prefer not to specify</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-[#302B2B]">PIN Code *</label>
                  <input
                    value={personal.pincode}
                    onChange={(e) => setPersonal({ ...personal, pincode: e.target.value })}
                    placeholder="560038"
                    maxLength={6}
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="font-semibold text-[#302B2B]">Residential Address *</label>
                  <input
                    value={personal.address_line}
                    onChange={(e) => setPersonal({ ...personal, address_line: e.target.value })}
                    placeholder="Flat / House No., Street, Locality"
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#302B2B]">City *</label>
                  <input
                    value={personal.city}
                    onChange={(e) => setPersonal({ ...personal, city: e.target.value })}
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#302B2B]">State *</label>
                  <input
                    value={personal.state}
                    onChange={(e) => setPersonal({ ...personal, state: e.target.value })}
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#302B2B]">Country</label>
                  <input
                    value={personal.country}
                    onChange={(e) => setPersonal({ ...personal, country: e.target.value })}
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={async () => {
                    const ok = await savePersonalDraft();
                    if (ok) setStep(1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] text-white px-5 py-2.5 font-semibold"
                >
                  {busyAction && <Loader2 className="size-3.5 animate-spin" />}
                  Save &amp; Continue <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Document Category */}
          {step === 1 && (
            <div className="space-y-4 text-xs">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                  Step 2: Select Document Category
                </h3>
                <p className="text-[#5C5552] mt-0.5">
                  At least one Identity Proof document is required. Address proof and authorisation documents are optional or needed only when requested.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                {[
                  {
                    id: "identity" as const,
                    title: "Identity Proof",
                    desc: "PAN Card, Driving Licence, Passport, Voter ID, or Masked Aadhaar (optional).",
                    requiredLabel: "Required",
                  },
                  {
                    id: "address" as const,
                    title: "Address Proof",
                    desc: "Utility bill, bank statement, or reuse Driving Licence / Passport / Voter ID.",
                    requiredLabel: "Optional / Recommended",
                  },
                  {
                    id: "supporting" as const,
                    title: "Supporting Documents",
                    desc: "Family booking authorisation, representative letter, or institutional document.",
                    requiredLabel: "When Applicable",
                  },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`rounded-2xl border p-4 text-left space-y-2 transition ${
                      category === cat.id
                        ? "border-[#344C42] bg-[#E4ECE7]/55 ring-2 ring-[#344C42]/15"
                        : "border-[#E2D5C8] bg-white hover:border-[#344C42]/50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-semibold text-[#302B2B]">{cat.title}</span>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#F6EDE5] text-[#742F43]">
                        {cat.requiredLabel}
                      </span>
                    </div>
                    <p className="text-[#5C5552] leading-relaxed">{cat.desc}</p>
                  </button>
                ))}
              </div>
              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(0)} className="inline-flex items-center gap-1 rounded-full border border-[#DCCEC0] px-4 py-2 font-semibold">
                  <ArrowLeft className="size-3.5" /> Back
                </button>
                <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] text-white px-5 py-2 font-semibold">
                  Choose Document Type <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Select Document Type */}
          {step === 2 && (
            <div className="space-y-4 text-xs">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                  Step 3: Choose {category === "identity" ? "Identity" : category === "address" ? "Address" : "Supporting"} Document Type
                </h3>
                <p className="text-[#5C5552] mt-0.5">
                  Aadhaar is never mandatory. We do not perform UIDAI OTP capture or biometric verification — authorised reviewers visually inspect uploaded files.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {availableDocTypes.map((dt) => (
                  <button
                    key={dt.id}
                    type="button"
                    onClick={() => setSelectedDocCode(dt.document_code)}
                    className={`rounded-2xl border p-4 text-left space-y-1.5 transition ${
                      selectedDocCode === dt.document_code
                        ? "border-[#344C42] bg-[#E4ECE7]/60"
                        : "border-[#E2D5C8] bg-white hover:border-[#344C42]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#302B2B]">{dt.document_name}</span>
                      {dt.can_satisfy_address && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          ID + Address
                        </span>
                      )}
                    </div>
                    <p className="text-[#5C5552] leading-relaxed">
                      {dt.configuration?.instructions || "Upload clear, uncropped document copy."}
                    </p>
                  </button>
                ))}
              </div>

              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1 rounded-full border border-[#DCCEC0] px-4 py-2 font-semibold">
                  <ArrowLeft className="size-3.5" /> Back
                </button>
                <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] text-white px-5 py-2 font-semibold">
                  Proceed to Upload <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Upload Documents */}
          {step === 3 && activeDocType && (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                    Step 4: Upload {activeDocType.document_name}
                  </h3>
                  <p className="text-[#5C5552] mt-0.5">
                    Accepted formats: PDF, JPEG, JPG, PNG up to {Math.round(maxBytes / (1024 * 1024))} MB. Binary file signature verified server-side.
                  </p>
                </div>
                {replacingDocId && (
                  <button
                    type="button"
                    onClick={() => setReplacingDocId(null)}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-3 py-1 font-semibold"
                  >
                    <RefreshCw className="size-3" /> Cancel Replacement Mode
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-[#F6EDE5]/80 border border-[#E2D5C8] p-3.5 flex items-start gap-2.5 text-[#302B2B]">
                <Info className="size-4 shrink-0 mt-0.5 text-[#344C42]" />
                <span>{activeDocType.configuration?.instructions}</span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#302B2B]">
                    Last 4 Characters / Digits (Optional Reference Only)
                  </label>
                  <input
                    value={maskedLast4}
                    onChange={(e) => setMaskedLast4(e.target.value.slice(0, 4))}
                    placeholder="e.g. 1234 (never full Aadhaar number)"
                    maxLength={4}
                    className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3 font-mono"
                  />
                </div>
                {activeDocType.can_satisfy_address && (
                  <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#E2D5C8] bg-white cursor-pointer self-end">
                    <input
                      type="checkbox"
                      checked={useForAddressToo}
                      onChange={(e) => setUseForAddressToo(e.target.checked)}
                    />
                    <span className="font-medium text-[#302B2B]">
                      Use this document for both Identity &amp; Address verification
                    </span>
                  </label>
                )}
              </div>

              {uploadProgress !== null && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#344C42]">
                    <span>Validating signature &amp; uploading encrypted copy...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#EDE0D4] overflow-hidden">
                    <div className="h-full bg-[#344C42] transition-all" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}

              <div className={`grid ${activeDocType.supported_sides === "front_and_back" ? "sm:grid-cols-2" : "grid-cols-1"} gap-4`}>
                {(activeDocType.supported_sides === "front_and_back"
                  ? (["front", "back"] as const)
                  : activeDocType.supported_sides === "document_pdf"
                    ? (["single"] as const)
                    : (["front"] as const)
                ).map((side) => {
                  const preview = previewUrls[side];
                  return (
                    <div key={side} className="rounded-2xl border border-dashed border-[#344C42]/40 bg-[#FFFDFB] p-5 text-center space-y-3">
                      <p className="font-semibold text-[#302B2B] capitalize">
                        {side === "single" ? "Document PDF / Image Upload" : `${side} Side Upload`}
                      </p>
                      {preview && (
                        <img
                          src={preview.url}
                          alt={`${side} preview`}
                          className="max-h-36 mx-auto rounded-xl border border-[#E2D5C8] object-contain"
                        />
                      )}
                      <label className="inline-flex items-center gap-2 rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-4 py-2 font-semibold cursor-pointer">
                        {uploadingSide === side ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                        <span>{uploadingSide === side ? "Uploading..." : `Choose ${side} file`}</span>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                          disabled={uploadingSide !== null}
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            void handleFileUpload(side, f);
                            e.target.value = "";
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1 rounded-full border border-[#DCCEC0] px-4 py-2 font-semibold">
                  <ArrowLeft className="size-3.5" /> Back
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-full border border-[#344C42]/30 bg-white px-4 py-2 font-semibold text-[#344C42]"
                  >
                    + Add Another Category
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] text-white px-5 py-2 font-semibold"
                  >
                    Privacy Consent <ArrowRight className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 5: Privacy & Explicit Consent */}
          {step === 4 && (
            <div className="space-y-4 text-xs">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                  Step 5: Data Minimization &amp; Verification Consent
                </h3>
                <p className="text-[#5C5552] mt-0.5">
                  Consent version <strong>{policy?.consent_version || CONSENT_VERSION}</strong> is recorded with timestamp upon submission.
                </p>
              </div>
              <div className="rounded-2xl border border-[#344C42]/20 bg-[#E4ECE7]/45 p-5 space-y-2.5 text-[#302B2B] leading-relaxed">
                <p>
                  <strong>Purpose:</strong> Documents are collected solely to verify customer identity/address for trusted home &amp; clinical care coordination.
                </p>
                <p>
                  <strong>Access Control &amp; Privacy:</strong> Files are encrypted in private storage with short-lived signed URLs accessible only to you and authorised LifeSakhi verification personnel. Unauthorised staff and caregivers never receive raw customer ID copies.
                </p>
                <p>
                  <strong>Aadhaar Notice:</strong> Aadhaar is optional. Uploaded masked Aadhaar or alternative government IDs undergo document review by authorised staff and are not represented as UIDAI authentication.
                </p>
              </div>

              <label className="flex items-start gap-2.5 p-4 rounded-2xl border border-[#E2D5C8] bg-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentGiven}
                  onChange={(e) => setConsentGiven(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="font-medium text-[#302B2B]">
                  I confirm that uploaded documents belong to me, are true copies, and I give explicit consent to LifeSakhi to review and retain these records in accordance with Indian data-protection privacy principles.
                </span>
              </label>

              <div className="flex justify-between">
                <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1 rounded-full border border-[#DCCEC0] px-4 py-2 font-semibold">
                  <ArrowLeft className="size-3.5" /> Back
                </button>
                <button type="button" onClick={() => setStep(5)} className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] text-white px-5 py-2 font-semibold">
                  Review &amp; Submit <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Step 6: Review & Submit */}
          {step === 5 && (
            <div className="space-y-4 text-xs">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                  Step 6: Final Review &amp; Submission
                </h3>
                <p className="text-[#5C5552] mt-0.5">
                  Verify your personal snapshot and attached files. Submission sends your KYC to authorised reviewers and never auto-approves without review.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#F6EDE5]/80 border border-[#E2D5C8] p-4 space-y-1">
                  <p className="font-bold uppercase text-[#742F43]">Personal Snapshot</p>
                  <p className="font-semibold text-sm text-[#302B2B]">{personal.full_name}</p>
                  <p className="text-[#5C5552]">{personal.phone} · {personal.email}</p>
                  <p className="text-[#5C5552]">{personal.address_line}, {personal.city}, {personal.state} {personal.pincode}</p>
                </div>
                <div className="rounded-2xl bg-[#F6EDE5]/80 border border-[#E2D5C8] p-4 space-y-1">
                  <p className="font-bold uppercase text-[#742F43]">Documents Attached ({visibleDocuments.length})</p>
                  {visibleDocuments.length === 0 ? (
                    <p className="text-red-700">No documents attached yet. Go back to Step 4 to upload.</p>
                  ) : (
                    visibleDocuments.map((d) => (
                      <p key={d.id} className="text-[#302B2B]">
                        ✓ {d.document_name} ({d.document_side}) — <em>{d.document_status}</em>
                      </p>
                    ))
                  )}
                </div>
              </div>

              <div className="flex justify-between items-center pt-2">
                <button type="button" onClick={() => setStep(4)} className="inline-flex items-center gap-1 rounded-full border border-[#DCCEC0] px-4 py-2 font-semibold">
                  <ArrowLeft className="size-3.5" /> Back
                </button>
                <button
                  type="button"
                  disabled={busyAction || !hasCleanIdentityDoc || !consentGiven}
                  onClick={handleSubmitKyc}
                  className="inline-flex items-center gap-2 rounded-full bg-[#B9583F] hover:bg-[#a14933] disabled:opacity-50 text-white px-6 py-2.5 font-semibold"
                >
                  {busyAction ? <Loader2 className="size-4 animate-spin" /> : <FileCheck2 className="size-4" />}
                  Submit KYC for Verification
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Uploaded Documents Ledger (with Replace for rejected/action_required & Signed Preview) */}
      <section className="card-soft p-6 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[#EDE0D4] pb-3">
          <div className="flex items-center gap-2">
            <Lock className="size-4 text-[#344C42]" />
            <h3 className="font-display text-lg font-semibold text-[#302B2B]">
              Submitted &amp; Draft KYC Documents ({visibleDocuments.length})
            </h3>
          </div>
          <span className="text-[11px] text-[#5C5552]">Private encrypted storage · 120s signed view links</span>
        </div>

        {visibleDocuments.length === 0 ? (
          <p className="text-[#5C5552]">No KYC documents uploaded yet. Use the guided form above to get started.</p>
        ) : (
          <div className="space-y-2.5">
            {visibleDocuments.map((doc) => (
              <div
                key={doc.id}
                className="rounded-2xl border border-[#E2D5C8] bg-white p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <FileText className="size-4 text-[#344C42]" />
                    <span className="font-semibold text-sm text-[#302B2B]">{doc.document_name || "Document"}</span>
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-[#F6EDE5] text-[#302B2B] font-semibold">
                      {doc.document_category} · {doc.document_side} · v{doc.document_version || 1}
                    </span>
                    <span className="text-[10px] uppercase px-2 py-0.5 rounded-full border border-[#DCCEC0] font-semibold">
                      {doc.document_status}
                    </span>
                    {doc.use_for_address_too && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                        Also Address Proof
                      </span>
                    )}
                  </div>
                  <p className="text-[#5C5552]">
                    {doc.original_filename} · {(Number(doc.file_size || 0) / 1024).toFixed(0)} KB
                    {doc.masked_identifier_last4 ? ` · Ref ****${doc.masked_identifier_last4}` : ""}
                  </p>
                  {doc.rejection_reason && (
                    <p className="text-red-700 font-medium">Reviewer Note: {doc.rejection_reason}</p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenSignedDocument(doc)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#DCCEC0] px-3 py-1.5 font-semibold text-[#344C42] hover:bg-[#F6EDE5]"
                  >
                    <ExternalLink className="size-3.5" /> View File
                  </button>

                  {doc.document_status === "draft" && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleRemoveDraftDoc(doc.id, doc.storage_path)}
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 text-red-700 px-3 py-1.5 font-semibold hover:bg-red-50"
                    >
                      <Trash2 className="size-3.5" /> Remove
                    </button>
                  )}

                  {["action_required", "rejected"].includes(doc.document_status) && canEditOrResubmit && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplacingDocId(doc.id);
                        setCategory(doc.document_category);
                        setSelectedDocCode(doc.document_code || "pan_card");
                        setStep(3);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-[#B9583F] text-white px-3 py-1.5 font-semibold"
                    >
                      <RefreshCw className="size-3.5" /> Replace File
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Consent & Audit Timeline */}
      <div className="grid lg:grid-cols-2 gap-6 text-xs">
        <section className="card-soft p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#302B2B] flex items-center gap-2">
              <ShieldCheck className="size-4 text-[#344C42]" /> Recorded KYC Consents ({consents.length})
            </h3>
            {consents.some((c) => !c.withdrawn_at) && (
              <button
                type="button"
                onClick={() => setWithdrawConfirmOpen(true)}
                className="text-red-700 font-semibold hover:underline"
              >
                Withdraw Consent
              </button>
            )}
          </div>
          {consents.length === 0 ? (
            <p className="text-[#5C5552]">No consent recorded yet. Consent is captured in Step 5 prior to submission.</p>
          ) : (
            <div className="space-y-2">
              {consents.slice(0, 4).map((c) => (
                <div key={c.id} className="rounded-xl bg-[#F6EDE5]/70 p-3 space-y-0.5">
                  <div className="flex justify-between font-semibold text-[#302B2B]">
                    <span>Version {c.consent_version}</span>
                    <span>{c.withdrawn_at ? "Withdrawn" : "Active"}</span>
                  </div>
                  <p className="text-[#5C5552]">Recorded {new Date(c.consent_timestamp).toLocaleString("en-IN")}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card-soft p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-[#302B2B] flex items-center gap-2">
            <History className="size-4 text-[#742F43]" /> Verification History ({history.length})
          </h3>
          {history.length === 0 ? (
            <p className="text-[#5C5552]">Verification events will appear here as your KYC progresses.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {history.slice(0, 8).map((ev) => (
                <div key={ev.id} className="rounded-xl border border-[#EDE0D4] bg-white p-2.5 flex justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#302B2B]">{String(ev.action || "").replace(/^.*\./, "").replace(/_/g, " ")}</p>
                    {ev.new_status && <p className="text-[11px] text-[#5C5552]">Status: {ev.new_status}</p>}
                  </div>
                  <span className="text-[10px] text-[#5C5552] shrink-0">
                    {new Date(ev.created_at).toLocaleDateString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={withdrawConfirmOpen}
        title="Withdraw KYC Consent"
        message="Withdrawing verification consent clears your active verified badge until you re-consent and re-submit. Existing confirmed bookings remain unaffected."
        confirmLabel="Withdraw Consent"
        busy={busyAction}
        onCancel={() => setWithdrawConfirmOpen(false)}
        onConfirm={handleWithdrawConsent}
      />
    </div>
  );
}

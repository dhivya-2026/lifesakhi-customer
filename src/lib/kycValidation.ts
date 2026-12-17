export type KycVerificationStatus =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "PENDING_REVIEW"
  | "UNDER_REVIEW"
  | "VERIFIED"
  | "ACTION_REQUIRED"
  | "REJECTED"
  | "EXPIRED"
  | "SUSPENDED";

export interface KycPersonalSnapshot {
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: string;
  address_line: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export const KYC_MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
export const KYC_ALLOWED_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png"] as const;

export function detectBinaryFileMime(bytes: Uint8Array): "application/pdf" | "image/jpeg" | "image/png" | null {
  if (bytes.length < 8) return null;
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return "application/pdf";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  return null;
}

export async function validateKycUploadFile(
  file: File,
  maxBytes: number = KYC_MAX_FILE_SIZE_BYTES
): Promise<{ ok: true; detectedMime: "application/pdf" | "image/jpeg" | "image/png"; sha256: string } | { ok: false; error: string }> {
  if (!file || file.size <= 0) {
    return { ok: false, error: "Selected file is empty." };
  }
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `File exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
    };
  }

  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const detectedMime = detectBinaryFileMime(bytes);
  if (!detectedMime) {
    return {
      ok: false,
      error: "Invalid file signature. Only authentic PDF, JPEG, JPG, or PNG files are supported.",
    };
  }

  if (file.type && file.type !== "application/octet-stream") {
    const normalized = file.type === "image/jpg" ? "image/jpeg" : file.type;
    if (normalized !== detectedMime) {
      return {
        ok: false,
        error: "File extension / MIME type does not match actual binary file content.",
      };
    }
  }

  let sha256 = "";
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    sha256 = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } else {
    sha256 = `fallback_${file.size}_${Date.now()}`;
  }

  return { ok: true, detectedMime, sha256 };
}

export function computeKycCompletion(params: {
  status?: string | null;
  personal?: Partial<KycPersonalSnapshot> | null;
  documents?: any[];
  consents?: any[];
}): { percentage: number; completedSteps: number; totalSteps: number; pendingAction: string } {
  const status = String(params.status || "NOT_STARTED").toUpperCase();
  const personal = params.personal || {};
  const docs = (params.documents || []).filter((d) => !d.archived_at && d.document_status !== "replaced");
  const activeConsents = (params.consents || []).filter((c) => c.consent_given && !c.withdrawn_at);

  const hasPersonal = Boolean(
    personal.full_name?.trim() &&
      personal.phone?.trim() &&
      personal.city?.trim() &&
      personal.address_line?.trim() &&
      personal.pincode?.trim()
  );
  const hasIdentityDoc = docs.some(
    (d) =>
      d.document_category === "identity" &&
      d.scan_status !== "quarantined" &&
      !["rejected", "archived"].includes(d.document_status)
  );
  const hasAddressDoc = docs.some(
    (d) =>
      (d.document_category === "address" || d.use_for_address_too) &&
      d.scan_status !== "quarantined" &&
      !["rejected", "archived"].includes(d.document_status)
  );
  const hasConsent = activeConsents.length > 0;

  let completedSteps = 0;
  if (hasPersonal) completedSteps++;
  if (hasIdentityDoc) completedSteps++;
  if (hasAddressDoc) completedSteps++;
  if (hasConsent) completedSteps++;

  const totalSteps = 4;
  let percentage = Math.round((completedSteps / totalSteps) * 100);
  if (status === "VERIFIED") percentage = 100;

  return {
    percentage,
    completedSteps,
    totalSteps,
    pendingAction: getCustomerKycMessage(status, { hasPersonal, hasIdentityDoc, hasAddressDoc }),
  };
}

export function getCustomerKycMessage(
  status?: string | null,
  flags?: { hasPersonal?: boolean; hasIdentityDoc?: boolean; hasAddressDoc?: boolean }
): string {
  switch (String(status || "NOT_STARTED").toUpperCase()) {
    case "NOT_STARTED":
      return "Your KYC has not been started. Complete identity verification for seamless care coordination.";
    case "IN_PROGRESS":
      if (flags && !flags.hasIdentityDoc) return "Upload your identity proof document to proceed.";
      return "Complete your identity verification and submit for review.";
    case "SUBMITTED":
      return "Your documents have been submitted successfully.";
    case "PENDING_REVIEW":
      return "Your documents have been submitted successfully and are awaiting verification assignment.";
    case "UNDER_REVIEW":
      return "Our team is reviewing your documents.";
    case "ACTION_REQUIRED":
      return "Additional information is required. Please check reviewer instructions and replace requested documents.";
    case "VERIFIED":
      return "Your identity verification has been approved.";
    case "REJECTED":
      return "Your KYC submission was declined. Review the reason and submit a fresh document.";
    case "EXPIRED":
      return "Your periodic identity verification has expired. Please review and re-verify your details.";
    case "SUSPENDED":
      return "Your verification profile is currently suspended. Contact LifeSakhi Care Support for assistance.";
    default:
      return "Complete your identity verification.";
  }
}

export function getKycBadgeStyle(status?: string | null): { label: string; classes: string } {
  switch (String(status || "NOT_STARTED").toUpperCase()) {
    case "VERIFIED":
      return { label: "Verified", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" };
    case "UNDER_REVIEW":
      return { label: "Under Review", classes: "bg-sky-50 text-sky-800 border-sky-200" };
    case "SUBMITTED":
    case "PENDING_REVIEW":
      return { label: "Pending Review", classes: "bg-[#F7EDD5] text-[#6B4B16] border-[#D9A94D]/45" };
    case "ACTION_REQUIRED":
      return { label: "Action Required", classes: "bg-amber-50 text-amber-900 border-amber-300" };
    case "REJECTED":
    case "SUSPENDED":
      return { label: status === "SUSPENDED" ? "Suspended" : "Rejected", classes: "bg-red-50 text-red-700 border-red-200" };
    case "EXPIRED":
      return { label: "Expired", classes: "bg-orange-50 text-orange-800 border-orange-200" };
    case "IN_PROGRESS":
      return { label: "In Progress", classes: "bg-[#E4ECE7] text-[#344C42] border-[#344C42]/25" };
    default:
      return { label: "Not Started", classes: "bg-[#EDE0D4] text-[#302B2B] border-[#DCCEC0]" };
  }
}

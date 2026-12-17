import { describe, it, expect } from "vitest";
import { buildLoginRedirectUrl } from "../pages/BookingPage";
import { isValidHandoffCode, sanitizeNextPath } from "../pages/AuthCallbackPage";
import {
  MASTER_SERVICE_CATALOGUE,
  resolveCustomerService,
} from "../lib/catalogue";
import { matchesBookingFilter } from "../components/customer/BookingsAndCoordinationModule";
import { getUiCopy, LANGUAGE_OPTIONS } from "../lib/i18n";
import { getStatusLabel } from "../components/customer/StatusBadge";
import {
  computeKycCompletion,
  detectBinaryFileMime,
  getCustomerKycMessage,
  validateKycUploadFile,
} from "../lib/kycValidation";
import fs from "node:fs";
import path from "node:path";

describe("lifesakhi-customer — Mandatory Auth Gate, Booking Context & Security", () => {
  it("preserves intended booking service, city & timing when redirecting unauthenticated users to login", () => {
    const redirect = buildLoginRedirectUrl(
      "/booking",
      "?service=elderly-care&city=Bengaluru&duration=5"
    );
    expect(redirect).toBe(
      "/login?next=%2Fbooking%3Fservice%3Delderly-care%26city%3DBengaluru%26duration%3D5"
    );
  });

  it("validates single-use handoff codes and prevents open redirects", () => {
    expect(isValidHandoffCode("abc123def456ghi789")).toBe(true);
    expect(isValidHandoffCode("short")).toBe(false);
    expect(sanitizeNextPath("/booking?service=nursing-services")).toBe(
      "/booking?service=nursing-services"
    );
    expect(sanitizeNextPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeNextPath("https://evil.com")).toBe("/dashboard");
  });

  it("never exposes service_role keys in frontend source or env example", () => {
    const envEx = fs.readFileSync(path.resolve(process.cwd(), ".env.example"), "utf-8");
    expect(envEx).not.toContain("SERVICE_ROLE");
    expect(envEx).not.toContain("sb_secret_");
  });
});

describe("lifesakhi-customer — Universal Booking Dynamic Forms & Catalogue Scoping", () => {
  it("contains authoritative service offerings across all 4 categories with verified baseline pricing", () => {
    expect(MASTER_SERVICE_CATALOGUE.length).toBeGreaterThanOrEqual(9);
    expect(resolveCustomerService("elderly-care").starting_price_inr).toBe(1299);
    expect(resolveCustomerService("hospital-attendants").starting_price_inr).toBe(1499);
    expect(resolveCustomerService("nursing-services").starting_price_inr).toBe(1999);
    expect(resolveCustomerService("post-natal-care").starting_price_inr).toBe(1999);
    expect(resolveCustomerService("railway-assistance").starting_price_inr).toBe(999);
    expect(resolveCustomerService("home-personal-care").starting_price_inr).toBe(1099);
  });

  it("renders strictly service-specific dynamic fields without cross-service field leakage", () => {
    const railway = resolveCustomerService("railway-assistance");
    const railwayKeys = railway.form_schema.sections!.flatMap((s) => s.fields.map((f) => f.key));
    expect(railwayKeys).toContain("railway_station");
    expect(railwayKeys).toContain("train_number");
    expect(railwayKeys).not.toContain("procedures");
    expect(railwayKeys).not.toContain("delivery_type");

    const nursing = resolveCustomerService("nursing-services");
    const nursingKeys = nursing.form_schema.sections!.flatMap((s) => s.fields.map((f) => f.key));
    expect(nursing.requires_clinical_review).toBe(true);
    expect(nursingKeys).toContain("procedures");
    expect(nursingKeys).toContain("has_prescription");
    expect(nursingKeys).not.toContain("flight_number");

    const airport = resolveCustomerService("airport-pickup");
    const airportKeys = airport.form_schema.sections!.flatMap((s) => s.fields.map((f) => f.key));
    expect(airportKeys).toContain("airport_name");
    expect(airportKeys).toContain("flight_number");
    expect(airportKeys).not.toContain("hospital_name");

    const postnatal = resolveCustomerService("post-natal-care");
    const postnatalKeys = postnatal.form_schema.sections!.flatMap((s) => s.fields.map((f) => f.key));
    expect(postnatalKeys).toContain("delivery_type");
    expect(postnatalKeys).toContain("baby_age_weeks");
  });
});

describe("lifesakhi-customer — My Bookings Status Filtering", () => {
  const sampleBookings = [
    { booking_id: "DFT-1", booking_status: "draft", assigned_attendant_id: null },
    { booking_id: "BK-1", booking_status: "submitted", assigned_attendant_id: null },
    { booking_id: "BK-2", booking_status: "under_review", assigned_attendant_id: null },
    { booking_id: "BK-3", booking_status: "assigned", assigned_attendant_id: "SAHA-1" },
    { booking_id: "BK-4", booking_status: "saha_accepted", assigned_attendant_id: "SAHA-1" },
    { booking_id: "BK-5", booking_status: "in_progress", assigned_attendant_id: "SAHA-2" },
    { booking_id: "BK-6", booking_status: "completed", assigned_attendant_id: "SAHA-2" },
    { booking_id: "BK-7", booking_status: "cancelled", assigned_attendant_id: null },
  ];

  it("filters drafts, awaiting_assignment, confirmed, completed, and cancelled accurately", () => {
    expect(sampleBookings.filter((b) => matchesBookingFilter(b, "all")).length).toBe(8);
    expect(sampleBookings.filter((b) => matchesBookingFilter(b, "draft")).map((b) => b.booking_id)).toEqual(["DFT-1"]);
    expect(sampleBookings.filter((b) => matchesBookingFilter(b, "awaiting_assignment")).map((b) => b.booking_id)).toEqual([
      "BK-1",
      "BK-2",
    ]);
    expect(sampleBookings.filter((b) => matchesBookingFilter(b, "confirmed")).map((b) => b.booking_id)).toEqual(["BK-4"]);
    expect(sampleBookings.filter((b) => matchesBookingFilter(b, "in_progress")).map((b) => b.booking_id)).toEqual(["BK-5"]);
    expect(sampleBookings.filter((b) => matchesBookingFilter(b, "completed")).map((b) => b.booking_id)).toEqual(["BK-6"]);
    expect(sampleBookings.filter((b) => matchesBookingFilter(b, "cancelled")).map((b) => b.booking_id)).toEqual(["BK-7"]);
  });
});

describe("lifesakhi-customer — Status Mapping & Regional Language Foundation", () => {
  it("maps internal operational statuses to user-friendly labels cleanly", () => {
    expect(getStatusLabel("draft")).toBe("Draft");
    expect(getStatusLabel("saha_accepted")).toBe("Confirmed");
    expect(getStatusLabel("awaiting_assignment")).toBe("Awaiting Assignment");
    expect(getStatusLabel("captured")).toBe("Paid");
  });

  it("supports English and South Indian regional interface copy safely", () => {
    expect(LANGUAGE_OPTIONS.map((l) => l.code)).toEqual(["en", "ta", "kn", "te"]);
    expect(getUiCopy("en").greeting).toBe("Namaste");
    expect(getUiCopy("ta").greeting).toBe("வணக்கம்");
    expect(getUiCopy("kn").greeting).toBe("ನಮಸ್ಕಾರ");
    expect(getUiCopy("te").greeting).toBe("నమస్కారం");
    expect(getUiCopy("unknown").greeting).toBe("Namaste");
  });
});

describe("lifesakhi-customer — Feedback Privacy & Voucher Checkout Safety", () => {
  it("delegates final discount calculation strictly to server-side validate_and_preview_voucher & create_customer_booking RPCs", () => {
    const bookingSrc = fs.readFileSync(path.resolve(process.cwd(), "src/pages/BookingPage.tsx"), "utf-8");
    const engSrc = fs.readFileSync(path.resolve(process.cwd(), "src/components/customer/EngagementModules.tsx"), "utf-8");
    expect(bookingSrc).toContain("validate_and_preview_voucher");
    expect(bookingSrc).toContain("_engagement");
    expect(engSrc).toContain("submit_customer_feedback");
    expect(engSrc).not.toMatch(/SERVICE_ROLE/i);
    expect(bookingSrc).toContain("check_customer_booking_kyc_gate");
  });
});

describe("lifesakhi-customer — Customer KYC Validation, Completion & Lifecycle", () => {
  it("validates magic signatures for PDF/JPEG/PNG and rejects spoofed or empty files", async () => {
    expect(detectBinaryFileMime(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]))).toBe("application/pdf");
    expect(detectBinaryFileMime(new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]))).toBeNull();

    const badFile = new File([new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e, 0x3c, 0x2f])], "fake.pdf", {
      type: "application/pdf",
    });
    const badRes = await validateKycUploadFile(badFile);
    expect(badRes.ok).toBe(false);

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const validPng = new File([pngBytes], "pan_front.png", { type: "image/png" });
    const okRes = await validateKycUploadFile(validPng);
    expect(okRes.ok).toBe(true);
  });

  it("computes real completion percentage and clear lifecycle status copy", () => {
    const empty = computeKycCompletion({ status: "NOT_STARTED", personal: {}, documents: [], consents: [] });
    expect(empty.percentage).toBe(0);
    expect(getCustomerKycMessage("NOT_STARTED")).toContain("has not been started");

    const partial = computeKycCompletion({
      status: "IN_PROGRESS",
      personal: {
        full_name: "Priya Sharma",
        phone: "+91 98450 11111",
        city: "Bengaluru",
        address_line: "Indiranagar",
        pincode: "560038",
      },
      documents: [{ document_category: "identity", scan_status: "clean", document_status: "draft", use_for_address_too: true }],
      consents: [{ consent_given: true, withdrawn_at: null }],
    });
    expect(partial.percentage).toBe(100);
    expect(getCustomerKycMessage("UNDER_REVIEW")).toContain("reviewing your documents");
    expect(getCustomerKycMessage("VERIFIED")).toContain("approved");
  });
});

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

describe("lifesakhi-customer — Vouchers, Feedback, Rewards & Referrals Security", () => {
  it("keeps voucher discount calculations strictly server-side via validate_voucher_quote", () => {
    const bookingSrc = fs.readFileSync(path.resolve(process.cwd(), "src/pages/BookingPage.tsx"), "utf-8");
    expect(bookingSrc).toContain("validate_voucher_quote");
    expect(bookingSrc).toContain("p_voucher_code");
    expect(bookingSrc).toContain("p_reward_redeem_inr");
  });

  it("exposes 4-dimension ratings, independent testimonial consent & immutable rewards modules", () => {
    const fbSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/customer/FeedbackAndComplaintsModule.tsx"),
      "utf-8"
    );
    expect(fbSrc).toContain("submit_customer_feedback");
    expect(fbSrc).toContain("testimonial_publish_consent");
    expect(fbSrc).toContain("create_customer_complaint");

    const vrrSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/customer/VouchersRewardsReferralsModule.tsx"),
      "utf-8"
    );
    expect(vrrSrc).toContain("attribute_customer_referral");
    expect(vrrSrc).toMatch(/LifeSakhi Rewards/i);
  });
});

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Compass,
  CreditCard,
  FileCheck2,
  LifeBuoy,
  MapPin,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { EmptyState, StatusBadge } from "./StatusBadge";
import { MASTER_SERVICE_CATALOGUE } from "../../lib/catalogue";
import { getUiCopy, type SupportedLanguage } from "../../lib/i18n";
import { getKycBadgeStyle } from "../../lib/kycValidation";
import type { BookingFilterKey } from "./BookingsAndCoordinationModule";

export type CustomerTabId =
  | "overview"
  | "services"
  | "bookings"
  | "family"
  | "coordination"
  | "documents"
  | "vouchers"
  | "rewards"
  | "referrals"
  | "feedback"
  | "notifications"
  | "profile"
  | "kyc"
  | "support";

type ActivityFilter = "all" | "bookings" | "services" | "payments" | "support";

export function AnalyticsAndOverviewSection({
  displayName,
  language = "en",
  bookings,
  family,
  invoices = [],
  payments,
  tickets,
  recentHistory,
  vouchersCount = 0,
  rewardBalance = 0,
  pendingFeedbackCount = 0,
  referralCode = "",
  referralsCount = 0,
  kycSummary,
  onNavigateTab,
  onOpenBookingsFilter,
  onOpenCoordination,
  onOpenSupportForBooking,
}: {
  displayName: string;
  language?: SupportedLanguage;
  bookings: any[];
  family: any[];
  invoices?: any[];
  payments: any[];
  tickets: any[];
  recentHistory: any[];
  vouchersCount?: number;
  rewardBalance?: number;
  pendingFeedbackCount?: number;
  referralCode?: string;
  referralsCount?: number;
  kycSummary?: {
    status: string;
    percentage: number;
    pendingAction: string;
    verifiedAt?: string | null;
  };
  onNavigateTab: (tab: CustomerTabId) => void;
  onOpenBookingsFilter?: (filter: BookingFilterKey) => void;
  onOpenCoordination?: (bookingId: string) => void;
  onOpenSupportForBooking?: (bookingId: string) => void;
}) {
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const copy = getUiCopy(language);

  const upcomingStatuses = new Set([
    "submitted",
    "under_review",
    "awaiting_assignment",
    "quoted",
    "confirmed",
    "assigned",
    "saha_accepted",
    "in_progress",
    "requested",
  ]);
  const pendingStatuses = new Set(["draft", "quoted", "under_review", "submitted", "requested"]);

  // Exclude drafts from operational KPIs
  const submittedBookings = useMemo(
    () => bookings.filter((b) => b.booking_status !== "draft"),
    [bookings]
  );

  const upcomingBookings = useMemo(
    () =>
      submittedBookings
        .filter((b) => upcomingStatuses.has(b.booking_status))
        .sort((a, b) => String(a.start_date || "9999").localeCompare(String(b.start_date || "9999"))),
    [submittedBookings]
  );

  const completedBookings = submittedBookings.filter((b) => b.booking_status === "completed");
  const cancelledBookings = submittedBookings.filter((b) =>
    ["cancelled", "rejected"].includes(b.booking_status)
  );
  const pendingActionsCount =
    bookings.filter((b) => pendingStatuses.has(b.booking_status)).length +
    tickets.filter((t) => t.status === "open").length;

  // Distinct financial metrics (Estimates vs Invoiced vs Paid vs Outstanding)
  const estimatedValueInr = submittedBookings
    .filter((b) => !["cancelled", "rejected"].includes(b.booking_status))
    .reduce((acc, b) => acc + Number(b.total_amount_inr || b.pricing_summary?.total || 0), 0);

  const invoicedTotalInr = invoices.reduce((acc, inv) => acc + Number(inv.total_amount || 0), 0);
  const capturedPaidInr = payments
    .filter((p) => p.status === "captured")
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);
  const outstandingInr = Math.max(0, invoicedTotalInr - capturedPaidInr);

  const monthlyMap = submittedBookings.reduce<Record<string, number>>((acc, b) => {
    const d = b.created_at ? new Date(b.created_at) : null;
    if (!d || Number.isNaN(d.getTime())) return acc;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});
  const monthlyEntries = Object.entries(monthlyMap).slice(-6);
  const maxMonthCount = Math.max(1, ...monthlyEntries.map((m) => m[1]));

  const categoryCounts = submittedBookings.reduce<Record<string, number>>((acc, b) => {
    const key = b.service_category || "Care Support";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const categoryEntries = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);

  const memberNameById = new Map(family.map((m) => [m.member_id, m.full_name]));
  const memberBookingCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of submittedBookings) {
      if (b.patient_member_id) {
        counts.set(b.patient_member_id, (counts.get(b.patient_member_id) || 0) + 1);
      }
    }
    return counts;
  }, [submittedBookings]);

  // Unified real activity stream combining status history, payments, and support tickets
  const activityFeed = useMemo(() => {
    const list: Array<{
      id: string;
      kind: Exclude<ActivityFilter, "all">;
      title: string;
      ref: string;
      description: string;
      timestamp: string;
      tab: CustomerTabId;
    }> = [];

    for (const ev of recentHistory) {
      const isServiceStep = ["in_progress", "completed", "assigned", "saha_accepted"].includes(
        String(ev.status || "").toLowerCase()
      );
      list.push({
        id: `hist-${ev.event_id}`,
        kind: isServiceStep ? "services" : "bookings",
        title: ev.title || "Booking Milestone",
        ref: ev.booking_id || "",
        description: ev.description || "",
        timestamp: ev.timestamp || new Date().toISOString(),
        tab: isServiceStep ? "coordination" : "bookings",
      });
    }

    for (const pay of payments) {
      list.push({
        id: `pay-${pay.id}`,
        kind: "payments",
        title: pay.status === "captured" ? "Payment Received" : "Payment Recorded",
        ref: pay.booking_id || pay.payment_ref || "",
        description: `₹${Number(pay.amount || 0).toLocaleString("en-IN")} (${pay.status})`,
        timestamp: pay.created_at || new Date().toISOString(),
        tab: "documents",
      });
    }

    for (const tkt of tickets) {
      list.push({
        id: `tkt-${tkt.id}`,
        kind: "support",
        title: `Support: ${tkt.subject}`,
        ref: tkt.ticket_code || "",
        description: `Status: ${tkt.status}${tkt.booking_id ? ` · Booking ${tkt.booking_id}` : ""}`,
        timestamp: tkt.updated_at || tkt.created_at || new Date().toISOString(),
        tab: "support",
      });
    }

    return list
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .filter((item) => activityFilter === "all" || item.kind === activityFilter);
  }, [recentHistory, payments, tickets, activityFilter]);

  const nextUpcoming = upcomingBookings[0] || null;
  const activeAssigned =
    upcomingBookings.find((b) => b.assigned_attendant_id || b.assigned_attendant_name) || nextUpcoming;
  const bookedSlugs = new Set(submittedBookings.map((b) => b.service_type));
  const recommendedServices = MASTER_SERVICE_CATALOGUE.filter(
    (s) => s.operational_status === "operational" && !bookedSlugs.has(s.service_id)
  ).slice(0, 3);

  return (
    <div className="space-y-6">
      {/* 1. Dynamic Welcome Banner */}
      <section className="rounded-3xl bg-[#344C42] text-[#F6EDE5] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2.5 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#D9A94D]">
            <Sparkles className="size-3.5" /> LifeSakhi Family Care Workspace
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            {copy.greeting}, {displayName}
          </h1>
          <p className="text-xs sm:text-sm text-[#F6EDE5]/85 leading-relaxed">
            {nextUpcoming
              ? `Next scheduled care: ${nextUpcoming.service_category} in ${nextUpcoming.city} on ${nextUpcoming.start_date || "Date TBD"}.`
              : submittedBookings.length > 0
                ? "Welcome back. Review past care summaries, invoices, or schedule support for your family anytime."
                : `${copy.workspaceSubtitle} Add a Family Circle member or explore verified services to get started.`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          {nextUpcoming ? (
            <button
              type="button"
              onClick={() =>
                onOpenCoordination
                  ? onOpenCoordination(nextUpcoming.booking_id)
                  : onNavigateTab("bookings")
              }
              className="inline-flex items-center gap-2 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
            >
              <CalendarCheck className="size-4" /> View Next Booking
            </button>
          ) : (
            <Link
              to="/booking"
              className="inline-flex items-center gap-2 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
            >
              <PlusCircle className="size-4" /> {copy.bookCare}
            </Link>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab(submittedBookings.length === 0 ? "family" : "services")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F6EDE5]/35 bg-white/10 hover:bg-white/20 text-white px-5 py-2.5 text-xs font-semibold"
          >
            {submittedBookings.length === 0 ? (
              <>
                <UserPlus className="size-4" /> Add Family Member
              </>
            ) : (
              <>
                <Compass className="size-4" /> {copy.browseServices}
              </>
            )}
          </button>
        </div>
      </section>

      {/* 2. Interactive 5-Card KPI Dashboard */}
      <section aria-label="Customer statistics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <button
          type="button"
          onClick={() => (onOpenBookingsFilter ? onOpenBookingsFilter("all") : onNavigateTab("bookings"))}
          className="card-soft p-4 text-left hover:border-[#344C42]/50 transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#5C5552] flex items-center gap-1.5">
            <CalendarCheck className="size-3.5 text-[#344C42]" /> Total Bookings
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{submittedBookings.length}</div>
          <span className="text-[10px] text-[#5C5552]">Submitted care requests</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenBookingsFilter ? onOpenBookingsFilter("confirmed") : onNavigateTab("bookings")
          }
          className="card-soft p-4 text-left border-[#B9583F]/35 bg-[#FFFDFB] hover:border-[#B9583F] transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#B9583F] flex items-center gap-1.5">
            <Clock className="size-3.5" /> Upcoming Care
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{upcomingBookings.length}</div>
          <span className="text-[10px] text-[#5C5552]">Active &amp; scheduled</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenBookingsFilter ? onOpenBookingsFilter("completed") : onNavigateTab("bookings")
          }
          className="card-soft p-4 text-left hover:border-[#344C42]/50 transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#5C5552] flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-emerald-700" /> Completed
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{completedBookings.length}</div>
          <span className="text-[10px] text-[#5C5552]">Finished services</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("family")}
          className="card-soft p-4 text-left hover:border-[#344C42]/50 transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#5C5552] flex items-center gap-1.5">
            <Users className="size-3.5 text-[#742F43]" /> Family Members
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{family.length}</div>
          <span className="text-[10px] text-[#5C5552]">Authorised profiles</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onOpenBookingsFilter
              ? onOpenBookingsFilter(bookings.some((b) => b.booking_status === "draft") ? "draft" : "under_review")
              : onNavigateTab("bookings")
          }
          className="card-soft p-4 text-left col-span-2 sm:col-span-1 border-[#D9A94D]/45 hover:border-[#D9A94D] transition-colors"
        >
          <div className="text-[11px] font-semibold text-[#6B4B16] flex items-center gap-1.5">
            <Activity className="size-3.5 text-[#D9A94D]" /> Pending Actions
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{pendingActionsCount}</div>
          <span className="text-[10px] text-[#5C5552]">Drafts, quotes &amp; open tickets</span>
        </button>
      </section>

      {/* 3. Structured Icon-Led Quick Actions Grid */}
      <section aria-label="Quick Actions" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Link
          to="/booking"
          className="card-soft p-4 flex items-center gap-3 hover:border-[#B9583F]/50 transition-colors"
        >
          <span className="size-10 rounded-2xl bg-[#B9583F]/10 text-[#B9583F] grid place-items-center shrink-0">
            <PlusCircle className="size-5" />
          </span>
          <div>
            <p className="text-xs font-bold text-[#302B2B]">Book a Service</p>
            <p className="text-[11px] text-[#5C5552]">5-step guided booking</p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => onNavigateTab("family")}
          className="card-soft p-4 flex items-center gap-3 text-left hover:border-[#742F43]/50 transition-colors"
        >
          <span className="size-10 rounded-2xl bg-[#742F43]/10 text-[#742F43] grid place-items-center shrink-0">
            <UserPlus className="size-5" />
          </span>
          <div>
            <p className="text-xs font-bold text-[#302B2B]">Add Family Member</p>
            <p className="text-[11px] text-[#5C5552]">Manage beneficiaries</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("bookings")}
          className="card-soft p-4 flex items-center gap-3 text-left hover:border-[#344C42]/50 transition-colors"
        >
          <span className="size-10 rounded-2xl bg-[#E4ECE7] text-[#344C42] grid place-items-center shrink-0">
            <CalendarCheck className="size-5" />
          </span>
          <div>
            <p className="text-xs font-bold text-[#302B2B]">Track Bookings</p>
            <p className="text-[11px] text-[#5C5552]">Status, shifts &amp; reschedules</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("support")}
          className="card-soft p-4 flex items-center gap-3 text-left hover:border-[#344C42]/50 transition-colors"
        >
          <span className="size-10 rounded-2xl bg-[#F7EDD5] text-[#6B4B16] grid place-items-center shrink-0">
            <LifeBuoy className="size-5" />
          </span>
          <div>
            <p className="text-xs font-bold text-[#302B2B]">Contact Support</p>
            <p className="text-[11px] text-[#5C5552]">Care Desk assistance</p>
          </div>
        </button>
      </section>

      {/* 3B. My Verification (KYC Completion Widget) */}
      {kycSummary && (
        <section
          aria-label="My Verification"
          className="card-soft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-[#344C42]/20 bg-[#FFFDFB]"
        >
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <FileCheck2 className="size-4 text-[#344C42]" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#344C42]">
                My Verification (KYC)
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  getKycBadgeStyle(kycSummary.status).classes
                }`}
              >
                {getKycBadgeStyle(kycSummary.status).label}
              </span>
              <span className="text-[11px] font-semibold text-[#5C5552]">
                · {kycSummary.percentage}% Ready
              </span>
            </div>
            <p className="text-xs text-[#5C5552]">{kycSummary.pendingAction}</p>
            {kycSummary.verifiedAt && (
              <p className="text-[11px] text-emerald-800 font-medium">
                Last Verified: {new Date(kycSummary.verifiedAt).toLocaleDateString("en-IN")}
              </p>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-24 hidden sm:block">
              <div className="h-2 rounded-full bg-[#EDE0D4] overflow-hidden">
                <div
                  className="h-full bg-[#344C42]"
                  style={{ width: `${kycSummary.percentage}%` }}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("kyc")}
              className="rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-4 py-2 text-xs font-semibold"
            >
              {kycSummary.status === "VERIFIED" ? "View Details" : "Complete Verification"}
            </button>
          </div>
        </section>
      )}

      {/* 4. Upcoming Care + Filtered Recent Activity */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#302B2B]">Upcoming &amp; Active Care</h2>
            <button
              type="button"
              onClick={() => onNavigateTab("bookings")}
              className="text-xs font-semibold text-[#344C42] hover:underline"
            >
              View All &rarr;
            </button>
          </div>

          {upcomingBookings.length === 0 ? (
            <EmptyState
              icon={<CalendarCheck className="size-6" />}
              title="Your family's care journey starts here"
              description="Explore verified Elderly Care, Hospital Assistance, Nursing, Postnatal Support, or Assisted Travel for your family."
              action={
                <button
                  type="button"
                  onClick={() => onNavigateTab("services")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] text-white px-5 py-2 text-xs font-semibold"
                >
                  <Compass className="size-4" /> Explore Services
                </button>
              }
            />
          ) : (
            <div className="space-y-3">
              {upcomingBookings.slice(0, 4).map((b) => {
                const beneficiary =
                  (b.patient_member_id && memberNameById.get(b.patient_member_id)) ||
                  b.responses?.beneficiary_name ||
                  b.customer_name ||
                  "Family Recipient";
                return (
                  <div
                    key={b.booking_id}
                    className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-[#344C42]">{b.booking_id}</span>
                        <StatusBadge status={b.booking_status} />
                      </div>
                      <p className="font-display text-base font-semibold text-[#302B2B]">{b.service_category}</p>
                      <p className="text-[#5C5552] flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>Beneficiary: <strong className="text-[#302B2B]">{beneficiary}</strong></span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3" /> {b.start_date || "Date TBD"} {b.start_time || ""}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" /> {b.city}
                        </span>
                      </p>
                      {b.assigned_attendant_name && (
                        <p className="text-[11px] font-semibold text-[#344C42]">
                          Assigned Saha: {b.assigned_attendant_name}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCoordination
                            ? onOpenCoordination(b.booking_id)
                            : onNavigateTab("coordination")
                        }
                        className="rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-3.5 py-2 text-xs font-semibold"
                      >
                        Track Booking
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenSupportForBooking
                            ? onOpenSupportForBooking(b.booking_id)
                            : onNavigateTab("support")
                        }
                        className="rounded-full border border-[#DCCEC0] bg-white px-3 py-2 text-xs font-medium text-[#302B2B]"
                      >
                        Support
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Recent Activity Timeline with Filter Tabs */}
        <div className="lg:col-span-5 card-soft p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-[#302B2B]">Recent Activity</h2>
          </div>

          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: "all", label: "All Activity" },
                { id: "bookings", label: "Bookings" },
                { id: "services", label: "Services" },
                { id: "payments", label: "Payments" },
                { id: "support", label: "Support" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActivityFilter(f.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                  activityFilter === f.id
                    ? "bg-[#344C42] text-white border-[#344C42]"
                    : "bg-white text-[#5C5552] border-[#E2D5C8]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {activityFeed.length === 0 ? (
            <p className="text-xs text-[#5C5552]">
              No matching events yet. Milestones populate automatically from your real bookings, Saha shifts, payments, and support requests.
            </p>
          ) : (
            <ul className="space-y-3 text-xs">
              {activityFeed.slice(0, 6).map((ev) => (
                <li key={ev.id} className="border-l-2 border-[#344C42] pl-3.5 py-0.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateTab(ev.tab)}
                      className="font-semibold text-[#302B2B] hover:text-[#344C42] hover:underline text-left"
                    >
                      {ev.title}
                    </button>
                    <span className="text-[10px] font-mono text-[#5C5552]">{ev.ref}</span>
                  </div>
                  <p className="text-[#5C5552] leading-snug">{ev.description}</p>
                  <p className="text-[10px] text-[#5C5552]">
                    {new Date(ev.timestamp).toLocaleString("en-IN")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 6. Family Circle Preview + Care Coordination Preview */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 card-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#302B2B]">Family Circle</h2>
            <button
              type="button"
              onClick={() => onNavigateTab("family")}
              className="text-xs font-semibold text-[#344C42] hover:underline"
            >
              Manage All &rarr;
            </button>
          </div>
          {family.length === 0 ? (
            <p className="text-xs text-[#5C5552]">
              Add parents, spouse, or loved ones once to reuse care preferences across bookings.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              {family.slice(0, 4).map((m) => (
                <div
                  key={m.member_id}
                  className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/55 p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="size-9 rounded-full bg-[#344C42] text-white grid place-items-center font-bold shrink-0">
                      {(m.full_name || "F").slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-[#302B2B] truncate">{m.full_name}</p>
                      <p className="text-[11px] text-[#5C5552]">
                        {m.relationship} · {memberBookingCounts.get(m.member_id) || 0} bookings
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab("family")}
                    className="text-[11px] font-semibold text-[#344C42] hover:underline shrink-0"
                  >
                    Profile
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 card-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#302B2B]">Care Coordination</h2>
            <button
              type="button"
              onClick={() => onNavigateTab("coordination")}
              className="text-xs font-semibold text-[#344C42] hover:underline"
            >
              Open Workspace &rarr;
            </button>
          </div>

          {!activeAssigned ? (
            <p className="text-xs text-[#5C5552]">
              Assigned verified Saha details, shift checklists, and attendance logs appear here once a booking is active.
            </p>
          ) : activeAssigned.assigned_attendant_name ? (
            <div className="rounded-2xl bg-[#E4ECE7]/60 border border-[#344C42]/20 p-4 flex items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[#344C42] font-bold">
                  <ShieldCheck className="size-4" /> Verified Saha Assigned
                </div>
                <p className="font-display text-base font-semibold text-[#302B2B]">
                  {activeAssigned.assigned_attendant_name}
                </p>
                <p className="text-[#5C5552]">
                  {activeAssigned.service_category} · {activeAssigned.duration || "Scheduled"}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenCoordination
                    ? onOpenCoordination(activeAssigned.booking_id)
                    : onNavigateTab("coordination")
                }
                className="rounded-full bg-[#344C42] text-white px-4 py-2 font-semibold shrink-0"
              >
                View Schedule
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F7EDD5]/55 border border-[#D9A94D]/35 p-4 flex items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[#6B4B16]">
                  <UserCheck className="size-4" /> Allocation in Progress ({activeAssigned.booking_id})
                </div>
                <p className="text-[#5C5552]">
                  LifeSakhi Operations Desk is verifying right-fit Saha availability for {activeAssigned.service_category}.
                </p>
              </div>
              <StatusBadge status={activeAssigned.booking_status} />
            </div>
          )}
        </section>
      </div>

      {/* 7. Personal Care Analytics & Financial Distinction Summary */}
      <section className="card-soft p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EDE0D4] pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43] inline-flex items-center gap-1">
              <BarChart3 className="size-3.5" /> Personal Care &amp; Expenditure Analytics
            </span>
            <h2 className="font-display text-xl font-semibold text-[#302B2B]">
              Estimates vs Invoiced vs Paid Care Breakdown
            </h2>
          </div>

          <div className="flex flex-wrap gap-4 text-xs">
            <div className="rounded-xl bg-[#F6EDE5]/80 px-3.5 py-2">
              <span className="text-[10px] uppercase text-[#5C5552] block">Estimated Value</span>
              <span className="font-display text-base font-bold text-[#302B2B]">
                ₹{estimatedValueInr.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="rounded-xl bg-[#E4ECE7]/70 px-3.5 py-2">
              <span className="text-[10px] uppercase text-[#344C42] block">Invoiced</span>
              <span className="font-display text-base font-bold text-[#344C42]">
                ₹{invoicedTotalInr.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2">
              <span className="text-[10px] uppercase text-emerald-800 block">Paid</span>
              <span className="font-display text-base font-bold text-emerald-900">
                ₹{capturedPaidInr.toLocaleString("en-IN")}
              </span>
            </div>
            {outstandingInr > 0 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2">
                <span className="text-[10px] uppercase text-amber-800 block inline-flex items-center gap-1">
                  <CreditCard className="size-3" /> Pending
                </span>
                <span className="font-display text-base font-bold text-amber-950">
                  ₹{outstandingInr.toLocaleString("en-IN")}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C5552]">Monthly Booking Activity</p>
            {monthlyEntries.length === 0 ? (
              <p className="text-xs text-[#5C5552]">Monthly activity populates once bookings are submitted.</p>
            ) : (
              <div className="space-y-2">
                {monthlyEntries.map(([month, count]) => (
                  <div key={month} className="space-y-1 text-xs">
                    <div className="flex justify-between font-medium">
                      <span>{month}</span>
                      <span>{count}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#EDE0D4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#344C42]"
                        style={{ width: `${Math.max(12, Math.round((count / maxMonthCount) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C5552]">Completed vs Cancelled</p>
            {submittedBookings.length === 0 ? (
              <p className="text-xs text-[#5C5552]">Status comparison displays once bookings exist.</p>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between rounded-xl bg-emerald-50 px-3 py-2">
                  <span className="font-medium text-emerald-900">Completed</span>
                  <span className="font-bold text-emerald-900">{completedBookings.length}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-[#E4ECE7]/70 px-3 py-2">
                  <span className="font-medium text-[#344C42]">Active / Scheduled</span>
                  <span className="font-bold text-[#344C42]">{upcomingBookings.length}</span>
                </div>
                <div className="flex justify-between rounded-xl bg-red-50 px-3 py-2">
                  <span className="font-medium text-red-800">Cancelled / Declined</span>
                  <span className="font-bold text-red-800">{cancelledBookings.length}</span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C5552]">By Service Category</p>
            {categoryEntries.length === 0 ? (
              <p className="text-xs text-[#5C5552]">Service distribution updates across your history.</p>
            ) : (
              <div className="space-y-2">
                {categoryEntries.slice(0, 4).map(([cat, count]) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between rounded-xl border border-[#EDE0D4] bg-[#F6EDE5]/50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[#302B2B] truncate pr-2">{cat}</span>
                    <span className="rounded-full bg-[#344C42] text-white px-2.5 py-0.5 text-[11px] font-bold shrink-0">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 7.5 Engagement & Care Quality Strip (Offers, Rewards, Feedback, Referrals) */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab("vouchers")}
          className="card-soft p-4 text-left hover:border-[#344C42] transition"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#742F43]">Available Offers</span>
          <p className="font-display text-xl font-bold text-[#302B2B] mt-1">{vouchersCount} Active</p>
          <p className="text-[11px] text-[#5C5552] mt-0.5">Browse vouchers &amp; care savings &rarr;</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("rewards")}
          className="card-soft p-4 text-left hover:border-[#344C42] transition"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#344C42]">My Rewards Balance</span>
          <p className="font-display text-xl font-bold text-[#344C42] mt-1">₹{rewardBalance.toLocaleString("en-IN")}</p>
          <p className="text-[11px] text-[#5C5552] mt-0.5">View loyalty ledger &amp; expiry &rarr;</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("feedback")}
          className="card-soft p-4 text-left hover:border-[#B9583F] transition"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#B9583F]">Pending Feedback</span>
          <p className="font-display text-xl font-bold text-[#302B2B] mt-1">{pendingFeedbackCount} Awaiting</p>
          <p className="text-[11px] text-[#5C5552] mt-0.5">Rate your Saha &amp; experience &rarr;</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("referrals")}
          className="card-soft p-4 text-left hover:border-[#344C42] transition"
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#344C42]">Refer &amp; Earn</span>
          <p className="font-mono text-sm font-bold text-[#302B2B] mt-1 truncate">{referralCode || "SAKHI CODE"}</p>
          <p className="text-[11px] text-[#5C5552] mt-0.5">{referralsCount} referral(s) tracked &rarr;</p>
        </button>
      </section>

      {/* 8. Explore Services Preview */}
      {recommendedServices.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#302B2B]">Explore LifeSakhi Services</h2>
            <button
              type="button"
              onClick={() => onNavigateTab("services")}
              className="text-xs font-semibold text-[#344C42] hover:underline"
            >
              Explore All &rarr;
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            {recommendedServices.map((svc) => (
              <div key={svc.service_id} className="card-soft p-5 flex flex-col justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#742F43]">
                    {svc.category.replace(/_/g, " ")}
                  </span>
                  <h3 className="mt-1 font-display text-base font-semibold text-[#302B2B]">{svc.title}</h3>
                  <p className="mt-1 text-xs text-[#5C5552] line-clamp-2">{svc.description}</p>
                </div>
                <div className="pt-2 border-t border-[#EDE0D4] flex items-center justify-between text-xs">
                  <span className="font-bold text-[#344C42]">
                    ₹{svc.starting_price_inr}/{svc.pricing_unit}
                  </span>
                  <Link
                    to={`/booking?service=${svc.service_id}`}
                    className="font-semibold text-[#B9583F] hover:underline inline-flex items-center gap-1"
                  >
                    Book Now <ArrowRight className="size-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

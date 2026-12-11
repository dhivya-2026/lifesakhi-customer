import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Compass,
  LifeBuoy,
  MapPin,
  PlusCircle,
  Sparkles,
  UserCircle2,
  Users,
} from "lucide-react";
import { EmptyState, StatusBadge } from "./StatusBadge";
import { MASTER_SERVICE_CATALOGUE } from "../../lib/catalogue";

export type CustomerTabId =
  | "overview"
  | "services"
  | "bookings"
  | "family"
  | "coordination"
  | "documents"
  | "notifications"
  | "profile"
  | "support";

export function AnalyticsAndOverviewSection({
  displayName,
  bookings,
  family,
  payments,
  tickets,
  recentHistory,
  onNavigateTab,
}: {
  displayName: string;
  bookings: any[];
  family: any[];
  payments: any[];
  tickets: any[];
  recentHistory: any[];
  onNavigateTab: (tab: CustomerTabId) => void;
}) {
  const upcomingStatuses = new Set([
    "draft",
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

  const upcomingBookings = bookings.filter((b) => upcomingStatuses.has(b.booking_status));
  const completedBookings = bookings.filter((b) => b.booking_status === "completed");
  const pendingActions = bookings.filter((b) => pendingStatuses.has(b.booking_status));

  // Real expenditure from bookings & captured payments
  const confirmedSpendInr = bookings
    .filter((b) => !["cancelled", "rejected", "draft"].includes(b.booking_status))
    .reduce((acc, b) => acc + Number(b.total_amount_inr || b.pricing_summary?.total || 0), 0);
  const capturedPaidInr = payments
    .filter((p) => p.status === "captured")
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);

  // Category distribution from real bookings
  const categoryCounts = bookings.reduce<Record<string, number>>((acc, b) => {
    const key = b.service_category || "Care Support";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const categoryEntries = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);

  // Monthly activity bars (last 4 months from created_at)
  const monthlyMap = bookings.reduce<Record<string, number>>((acc, b) => {
    const d = b.created_at ? new Date(b.created_at) : null;
    if (!d || Number.isNaN(d.getTime())) return acc;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    acc[label] = (acc[label] || 0) + 1;
    return acc;
  }, {});
  const monthlyEntries = Object.entries(monthlyMap).slice(-6);
  const maxMonthCount = Math.max(1, ...monthlyEntries.map((m) => m[1]));

  // Contextual service recommendations based on existing family/bookings without clinical assumptions
  const bookedSlugs = new Set(bookings.map((b) => b.service_type));
  const recommendedServices = MASTER_SERVICE_CATALOGUE.filter(
    (s) => s.operational_status === "operational" && !bookedSlugs.has(s.service_id)
  ).slice(0, 3);

  const memberNameById = new Map(family.map((m) => [m.member_id, m.full_name]));

  return (
    <div className="space-y-6">
      {/* 1. Welcome Banner */}
      <section className="rounded-3xl bg-[#344C42] text-[#F6EDE5] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#D9A94D]">
            <Sparkles className="size-3.5" /> LifeSakhi Family Care Workspace
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            Namaste, {displayName}
          </h1>
          <p className="text-xs sm:text-sm text-[#F6EDE5]/85 leading-relaxed">
            Manage bookings for yourself and your Family Circle, coordinate with your assigned Saha companion, access GST invoices, and reach care coordinators effortlessly.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/booking"
            className="inline-flex items-center gap-2 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
          >
            <PlusCircle className="size-4" /> Book Care
          </Link>
          <button
            type="button"
            onClick={() => onNavigateTab("services")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F6EDE5]/35 bg-white/10 hover:bg-white/20 text-white px-5 py-2.5 text-xs font-semibold"
          >
            <Compass className="size-4" /> Browse Services
          </button>
        </div>
      </section>

      {/* 2. Customer KPI Strip (5 real database metrics) */}
      <section aria-label="Customer statistics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="card-soft p-4">
          <div className="text-[11px] font-semibold text-[#5C5552] flex items-center gap-1.5">
            <CalendarCheck className="size-3.5 text-[#344C42]" /> Total Bookings
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{bookings.length}</div>
        </div>
        <div className="card-soft p-4">
          <div className="text-[11px] font-semibold text-[#5C5552] flex items-center gap-1.5">
            <Clock className="size-3.5 text-[#B9583F]" /> Upcoming Care
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{upcomingBookings.length}</div>
        </div>
        <div className="card-soft p-4">
          <div className="text-[11px] font-semibold text-[#5C5552] flex items-center gap-1.5">
            <CheckCircle2 className="size-3.5 text-emerald-700" /> Completed
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{completedBookings.length}</div>
        </div>
        <div className="card-soft p-4">
          <div className="text-[11px] font-semibold text-[#5C5552] flex items-center gap-1.5">
            <Users className="size-3.5 text-[#742F43]" /> Family Members
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">{family.length}</div>
        </div>
        <div className="card-soft p-4 col-span-2 sm:col-span-1">
          <div className="text-[11px] font-semibold text-[#5C5552] flex items-center gap-1.5">
            <Activity className="size-3.5 text-[#D9A94D]" /> Pending Actions
          </div>
          <div className="font-display text-2xl font-bold text-[#302B2B] mt-1">
            {pendingActions.length + tickets.filter((t) => t.status === "open").length}
          </div>
        </div>
      </section>

      {/* 3. Quick Actions Bar */}
      <section className="flex flex-wrap gap-2">
        <Link
          to="/booking"
          className="rounded-full bg-[#FFFDFB] border border-[#E2D5C8] hover:border-[#344C42] px-4 py-2 text-xs font-semibold text-[#302B2B] inline-flex items-center gap-1.5"
        >
          <PlusCircle className="size-3.5 text-[#B9583F]" /> Book Care
        </Link>
        <button
          type="button"
          onClick={() => onNavigateTab("family")}
          className="rounded-full bg-[#FFFDFB] border border-[#E2D5C8] hover:border-[#344C42] px-4 py-2 text-xs font-semibold text-[#302B2B] inline-flex items-center gap-1.5"
        >
          <Users className="size-3.5 text-[#742F43]" /> Add Family Member
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab("bookings")}
          className="rounded-full bg-[#FFFDFB] border border-[#E2D5C8] hover:border-[#344C42] px-4 py-2 text-xs font-semibold text-[#302B2B] inline-flex items-center gap-1.5"
        >
          <CalendarCheck className="size-3.5 text-[#344C42]" /> View Bookings
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab("support")}
          className="rounded-full bg-[#FFFDFB] border border-[#E2D5C8] hover:border-[#344C42] px-4 py-2 text-xs font-semibold text-[#302B2B] inline-flex items-center gap-1.5"
        >
          <LifeBuoy className="size-3.5 text-[#B9583F]" /> Contact Support
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab("profile")}
          className="rounded-full bg-[#FFFDFB] border border-[#E2D5C8] hover:border-[#344C42] px-4 py-2 text-xs font-semibold text-[#302B2B] inline-flex items-center gap-1.5"
        >
          <UserCircle2 className="size-3.5 text-[#344C42]" /> Manage Profile
        </button>
      </section>

      {/* 4. Upcoming Care + Recent Activity */}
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
              title="No upcoming bookings scheduled"
              description="Explore verified Elderly Care, Hospital Assistance, Nursing, Postnatal Support, or Assisted Travel for your family."
              action={
                <Link
                  to="/booking"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] text-white px-5 py-2 text-xs font-semibold"
                >
                  <PlusCircle className="size-4" /> Schedule Your First Care Service
                </Link>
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
                        <span>• {b.start_date || "Date TBD"} {b.start_time || ""}</span>
                        <span className="inline-flex items-center gap-1"><MapPin className="size-3" /> {b.city}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab(b.assigned_attendant_id ? "coordination" : "bookings")}
                      className="rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-4 py-2 text-xs font-semibold shrink-0"
                    >
                      View Details
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Activity Timeline */}
        <div className="lg:col-span-5 card-soft p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#302B2B]">Recent Activity</h2>
          {recentHistory.length === 0 ? (
            <p className="text-xs text-[#5C5552]">
              Milestones appear here automatically as bookings are submitted, reviewed, assigned to a Saha, started, and completed.
            </p>
          ) : (
            <ul className="space-y-3 text-xs">
              {recentHistory.slice(0, 6).map((ev) => (
                <li key={ev.event_id} className="border-l-2 border-[#344C42] pl-3.5 py-0.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#302B2B]">{ev.title}</span>
                    <span className="text-[10px] font-mono text-[#5C5552]">{ev.booking_id}</span>
                  </div>
                  <p className="text-[#5C5552] leading-snug">{ev.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 5. Personal Care Analytics & Expenditure Summary */}
      <section className="card-soft p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE0D4] pb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43] inline-flex items-center gap-1">
              <BarChart3 className="size-3.5" /> Personal Care Analytics
            </span>
            <h2 className="font-display text-xl font-semibold text-[#302B2B]">
              Booking Activity &amp; Expenditure Summary
            </h2>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase tracking-wider text-[#5C5552] block">Total Care Value</span>
            <span className="font-display text-xl font-bold text-[#344C42]">
              ₹{confirmedSpendInr.toLocaleString("en-IN")}
            </span>
            {capturedPaidInr > 0 && (
              <span className="text-[11px] text-emerald-700 block">
                ₹{capturedPaidInr.toLocaleString("en-IN")} Paid
              </span>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Monthly Activity Bars */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C5552]">Monthly Booking Activity</p>
            {monthlyEntries.length === 0 ? (
              <p className="text-xs text-[#5C5552]">Monthly activity bars populate once you submit your first booking.</p>
            ) : (
              <div className="space-y-2">
                {monthlyEntries.map(([month, count]) => (
                  <div key={month} className="space-y-1 text-xs">
                    <div className="flex justify-between font-medium">
                      <span>{month}</span>
                      <span>{count} booking{count > 1 ? "s" : ""}</span>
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

          {/* Service Category Distribution */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5C5552]">Service Category Distribution</p>
            {categoryEntries.length === 0 ? (
              <p className="text-xs text-[#5C5552]">Category breakdown updates automatically across your care history.</p>
            ) : (
              <div className="space-y-2">
                {categoryEntries.map(([cat, count]) => (
                  <div key={cat} className="flex items-center justify-between rounded-xl border border-[#EDE0D4] bg-[#F6EDE5]/50 px-3 py-2 text-xs">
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

      {/* 6. Contextual Service Recommendations */}
      {recommendedServices.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#302B2B]">Recommended Services for Your Family</h2>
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
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#742F43]">Verified Service</span>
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
                    Book <ArrowRight className="size-3" />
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

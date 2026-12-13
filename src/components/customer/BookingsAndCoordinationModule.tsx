import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Languages,
  Loader2,
  MapPin,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { ConfirmDialog, EmptyState, StatusBadge } from "./StatusBadge";

export type BookingFilterKey =
  | "all"
  | "draft"
  | "submitted"
  | "under_review"
  | "awaiting_assignment"
  | "assigned"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled";

const BOOKING_FILTERS: Array<{ id: BookingFilterKey; label: string }> = [
  { id: "all", label: "All" },
  { id: "draft", label: "Draft" },
  { id: "submitted", label: "Submitted" },
  { id: "under_review", label: "Under Review" },
  { id: "awaiting_assignment", label: "Awaiting Assignment" },
  { id: "assigned", label: "Assigned" },
  { id: "confirmed", label: "Confirmed" },
  { id: "in_progress", label: "In Progress" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

export function matchesBookingFilter(b: any, filter: BookingFilterKey): boolean {
  const st = (b.booking_status || "").toLowerCase();
  if (filter === "all") return true;
  if (filter === "submitted") return st === "submitted" || st === "requested" || st === "pending";
  if (filter === "awaiting_assignment") {
    return (
      st === "awaiting_assignment" ||
      (!b.assigned_attendant_id && ["submitted", "under_review", "confirmed", "quoted", "requested"].includes(st))
    );
  }
  if (filter === "confirmed") return st === "confirmed" || st === "saha_accepted" || st === "quoted";
  return st === filter;
}

export function BookingsModule({
  bookings,
  family,
  invoices,
  initialFilter = "all",
  onRefresh,
  onFeedbackMsg,
  onOpenCoordination,
  onOpenDocuments,
  onOpenSupportForBooking,
  onOpenFeedbackForBooking,
}: {
  bookings: any[];
  family: any[];
  invoices: any[];
  initialFilter?: BookingFilterKey;
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
  onOpenCoordination: (bookingId: string) => void;
  onOpenDocuments: (bookingId: string) => void;
  onOpenSupportForBooking: (bookingId: string) => void;
  onOpenFeedbackForBooking?: (booking: any) => void;
}) {
  const [filter, setFilter] = useState<BookingFilterKey>(initialFilter);
  const [detailBooking, setDetailBooking] = useState<any | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [rescheduleBooking, setRescheduleBooking] = useState<any | null>(null);
  const [newDate, setNewDate] = useState("");
  const [newTime, setNewTime] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const memberById = useMemo(() => new Map(family.map((m) => [m.member_id, m])), [family]);
  const invoiceByBooking = useMemo(() => new Map(invoices.map((inv) => [inv.booking_id, inv])), [invoices]);

  const filtered = useMemo(
    () => bookings.filter((b) => matchesBookingFilter(b, filter)),
    [bookings, filter]
  );

  async function handleCancel(bookingId: string) {
    if (!supabase) return;
    setBusyId(bookingId);
    try {
      const { error } = await supabase.rpc("cancel_customer_booking", {
        p_booking_id: bookingId,
        p_reason: "Cancelled by customer",
      });
      if (error) onFeedbackMsg(`Error: ${error.message}`);
      else {
        onFeedbackMsg(`Booking ${bookingId} has been cancelled.`);
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !rescheduleBooking || !newDate) return;
    setBusyId(rescheduleBooking.booking_id);
    try {
      const { error } = await supabase.rpc("reschedule_customer_booking", {
        p_booking_id: rescheduleBooking.booking_id,
        p_new_start_date: newDate,
        p_new_start_time: newTime || null,
        p_reason: rescheduleReason || "Customer requested schedule adjustment",
      });
      if (error) {
        onFeedbackMsg(`Reschedule note: ${error.message}`);
      } else {
        onFeedbackMsg(`Booking ${rescheduleBooking.booking_id} updated to ${newDate}.`);
        setRescheduleBooking(null);
        setNewDate("");
        setNewTime("");
        setRescheduleReason("");
        await onRefresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
            Booking Management
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">
            My Bookings ({bookings.length})
          </h2>
        </div>
        <Link
          to="/booking"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-5 py-2.5 text-xs font-semibold shadow-xs"
        >
          <PlusCircle className="size-4" /> New Care Booking
        </Link>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Booking status filters">
        {BOOKING_FILTERS.map((f) => {
          const count = bookings.filter((b) => matchesBookingFilter(b, f.id)).length;
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                active
                  ? "bg-[#344C42] text-white border-[#344C42]"
                  : "bg-white text-[#302B2B] border-[#E2D5C8] hover:border-[#344C42]/40"
              }`}
            >
              {f.label} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="size-6" />}
          title={bookings.length === 0 ? "No bookings yet" : `No ${filter.replace(/_/g, " ")} bookings`}
          description="Create a new request with verified Sahas or adjust your active filter."
          action={
            <Link
              to="/booking"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] text-white px-5 py-2 text-xs font-semibold"
            >
              <PlusCircle className="size-4" /> Create Booking
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4">
          {filtered.map((b) => {
            const member = b.patient_member_id ? memberById.get(b.patient_member_id) : null;
            const beneficiary = member?.full_name || b.responses?.beneficiary_name || b.customer_name || "Care Recipient";
            const total = Number(b.total_amount_inr || b.pricing_summary?.total || 0);
            const hasInv = invoiceByBooking.has(b.booking_id);
            const canCancel = ["draft", "submitted", "under_review", "requested", "confirmed", "quoted"].includes(b.booking_status);
            const canReschedule = !["completed", "in_progress", "cancelled", "rejected"].includes(b.booking_status);

            return (
              <article
                key={b.booking_id}
                className="card-soft p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#344C42]">{b.booking_id}</span>
                    <StatusBadge status={b.booking_status} />
                    {b.clinical_review_required && (
                      <span className="rounded-full bg-[#F7EDD5] text-[#6B4B16] px-2 py-0.5 text-[10px] font-bold">
                        Clinical Review
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#302B2B]">{b.service_category}</h3>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5C5552]">
                    <span>Beneficiary: <strong className="text-[#302B2B]">{beneficiary}</strong></span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5 text-[#344C42]" /> {b.start_date || "Date TBD"} {b.start_time || ""}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5 text-[#B9583F]" /> {b.city} {b.service_location ? `· ${b.service_location}` : ""}
                    </span>
                  </div>
                  {b.assigned_attendant_name && (
                    <p className="text-xs font-semibold text-[#344C42]">
                      Assigned Saha: {b.assigned_attendant_name}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:items-end justify-between gap-3 shrink-0">
                  <div className="sm:text-right">
                    <span className="text-[10px] uppercase tracking-wider text-[#5C5552] block">Estimate / Total</span>
                    <span className="font-display text-lg font-bold text-[#302B2B]">
                      {total > 0 ? `₹${total.toLocaleString("en-IN")}` : "Consultation"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    {b.booking_status === "draft" ? (
                      <Link
                        to={`/booking?draft=${b.booking_id}&service=${b.service_type || "elderly-care"}`}
                        className="rounded-full bg-[#B9583F] text-white px-4 py-1.5 font-semibold"
                      >
                        Resume Draft
                      </Link>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => setDetailBooking(b)}
                          className="rounded-full border border-[#DCCEC0] bg-white hover:bg-[#F6EDE5] text-[#302B2B] px-3.5 py-1.5 font-semibold"
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCoordination(b.booking_id)}
                          className="rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-3.5 py-1.5 font-semibold"
                        >
                          Coordination
                        </button>
                        {canReschedule && (
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleBooking(b);
                              setNewDate(b.start_date || "");
                              setNewTime(b.start_time || "09:00");
                            }}
                            className="rounded-full border border-[#DCCEC0] px-3 py-1.5 font-medium text-[#302B2B] hover:border-[#344C42]"
                          >
                            Reschedule
                          </button>
                        )}
                        {hasInv && (
                          <button
                            type="button"
                            onClick={() => onOpenDocuments(b.booking_id)}
                            className="rounded-full border border-[#D9A94D]/50 bg-[#F7EDD5]/50 px-3 py-1.5 font-semibold text-[#6B4B16]"
                          >
                            Invoice
                          </button>
                        )}
                        {b.service_type && (
                          <Link
                            to={`/booking?service=${b.service_type}&city=${encodeURIComponent(b.city || "Bengaluru")}`}
                            className="rounded-full border border-[#DCCEC0] px-3 py-1.5 font-medium text-[#344C42] hover:bg-[#E4ECE7]/50 inline-flex items-center gap-1"
                          >
                            <RefreshCw className="size-3" /> Rebook
                          </Link>
                        )}
                        {onOpenFeedbackForBooking && !["cancelled", "rejected"].includes(b.booking_status) && (
                          <button
                            type="button"
                            onClick={() => onOpenFeedbackForBooking(b)}
                            className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 font-semibold text-amber-800 hover:bg-amber-100 inline-flex items-center gap-1"
                          >
                            <Star className="size-3.5 fill-amber-400 text-amber-500" /> Give Feedback
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            disabled={busyId === b.booking_id}
                            onClick={() => setCancelTargetId(b.booking_id)}
                            className="rounded-full border border-red-200 px-3 py-1.5 font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1"
                          >
                            <XCircle className="size-3.5" /> Cancel
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Booking Details Modal */}
      {detailBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Booking ${detailBooking.booking_id} Summary`}
        >
          <div className="bg-[#FFFDFB] rounded-3xl border border-[#E2D5C8] max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EDE0D4] pb-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#344C42]">{detailBooking.booking_id}</span>
                <h3 className="font-display text-2xl font-semibold text-[#302B2B]">
                  {detailBooking.service_category}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailBooking(null)}
                aria-label="Close booking details"
                className="size-9 rounded-full border border-[#E2D5C8] grid place-items-center text-[#5C5552]"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-2xl bg-[#F6EDE5]/80 p-4 space-y-1.5">
                <p className="font-bold uppercase text-[#5C5552]">Schedule &amp; Location</p>
                <p><strong>City:</strong> {detailBooking.city}</p>
                <p><strong>Location:</strong> {detailBooking.service_location || "Specified at pickup"}</p>
                <p><strong>Start:</strong> {detailBooking.start_date} · {detailBooking.start_time || "09:00"}</p>
                <p><strong>Duration:</strong> {detailBooking.duration || "1 unit"}</p>
              </div>
              <div className="rounded-2xl bg-[#E4ECE7]/55 p-4 space-y-1.5">
                <p className="font-bold uppercase text-[#344C42]">Billing &amp; Status</p>
                <p><strong>Booking Status:</strong> {detailBooking.booking_status}</p>
                <p><strong>Payment Status:</strong> {detailBooking.payment_status || "unpaid"}</p>
                <p><strong>Subtotal:</strong> ₹{Number(detailBooking.subtotal_inr || detailBooking.pricing_summary?.subtotal || 0).toLocaleString("en-IN")}</p>
                <p><strong>GST (18%):</strong> ₹{Number(detailBooking.gst_amount_inr || detailBooking.pricing_summary?.gst || 0).toLocaleString("en-IN")}</p>
                <p className="font-bold text-[#344C42]">
                  Total: ₹{Number(detailBooking.total_amount_inr || detailBooking.pricing_summary?.total || 0).toLocaleString("en-IN")}
                </p>
              </div>
            </div>

            {detailBooking.responses && Object.keys(detailBooking.responses).length > 0 && (
              <div className="rounded-2xl border border-[#E2D5C8] p-4 space-y-2 text-xs">
                <p className="font-bold uppercase text-[#5C5552]">Submitted Service Requirements</p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {Object.entries(detailBooking.responses)
                    .filter(([k]) => !k.startsWith("_"))
                    .map(([k, v]) => (
                      <div key={k} className="rounded-xl bg-[#F6EDE5]/60 px-3 py-2">
                        <span className="text-[10px] font-bold uppercase text-[#5C5552] block">
                          {k.replace(/_/g, " ")}
                        </span>
                        <span className="font-medium text-[#302B2B]">
                          {Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v || "—")}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-[#EDE0D4]">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const id = detailBooking.booking_id;
                    setDetailBooking(null);
                    onOpenSupportForBooking(id);
                  }}
                  className="rounded-full border border-[#DCCEC0] px-4 py-2 text-xs font-semibold text-[#302B2B]"
                >
                  Need Help With This Booking
                </button>
                {onOpenFeedbackForBooking && !["draft", "cancelled", "rejected"].includes(detailBooking.booking_status) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = detailBooking;
                      setDetailBooking(null);
                      onOpenFeedbackForBooking(target);
                    }}
                    className="rounded-full bg-[#B9583F] text-white px-4 py-2 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Star className="size-3.5" /> Give Feedback
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = detailBooking.booking_id;
                  setDetailBooking(null);
                  onOpenCoordination(id);
                }}
                className="rounded-full bg-[#344C42] text-white px-5 py-2 text-xs font-semibold"
              >
                Open Care Coordination &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleBooking && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reschedule Booking"
        >
          <form
            onSubmit={handleRescheduleSubmit}
            className="bg-[#FFFDFB] rounded-3xl border border-[#E2D5C8] max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EDE0D4] pb-3">
              <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                Reschedule {rescheduleBooking.booking_id}
              </h3>
              <button type="button" onClick={() => setRescheduleBooking(null)} className="text-xs text-[#5C5552]">
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold text-[#302B2B]">New Start Date *</label>
                <input
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] px-3"
                />
              </div>
              <div>
                <label className="font-semibold text-[#302B2B]">New Time</label>
                <input
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] px-3"
                />
              </div>
            </div>
            <div className="text-xs">
              <label className="font-semibold text-[#302B2B]">Reason / Note</label>
              <textarea
                rows={2}
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                placeholder="Optional note for coordinator..."
                className="mt-1 w-full rounded-xl border border-[#DCCEC0] p-3"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleBooking(null)}
                className="rounded-full border border-[#DCCEC0] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === rescheduleBooking.booking_id}
                className="rounded-full bg-[#B9583F] text-white px-5 py-2 text-xs font-semibold"
              >
                Confirm New Schedule
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(cancelTargetId)}
        title={`Cancel Booking ${cancelTargetId || ""}?`}
        message="Are you sure you want to cancel this booking request? If a Saha has already been assigned, cancellation updates our operations desk immediately."
        confirmLabel="Yes, Cancel Booking"
        busy={Boolean(cancelTargetId && busyId === cancelTargetId)}
        onCancel={() => setCancelTargetId(null)}
        onConfirm={async () => {
          if (cancelTargetId) {
            await handleCancel(cancelTargetId);
            setCancelTargetId(null);
          }
        }}
      />
    </div>
  );
}

export function CareCoordinationModule({
  bookings,
  selectedBookingId,
  customerId,
  onSelectBookingId,
  onRefresh,
  onFeedbackMsg,
  onOpenSupportForBooking,
}: {
  bookings: any[];
  selectedBookingId: string;
  customerId: string;
  onSelectBookingId: (id: string) => void;
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
  onOpenSupportForBooking: (bookingId: string) => void;
}) {
  const activeBookings = bookings.filter((b) => b.booking_status !== "draft");
  const currentId =
    activeBookings.find((b) => b.booking_id === selectedBookingId)?.booking_id ||
    activeBookings[0]?.booking_id ||
    "";
  const currentBooking = activeBookings.find((b) => b.booking_id === currentId) || null;

  const [loading, setLoading] = useState(false);
  const [coordData, setCoordData] = useState<any | null>(null);
  const [recs, setRecs] = useState<any[]>([]);
  const [ratingForm, setRatingForm] = useState({
    rating: 5,
    professionalism: 5,
    punctuality: 5,
    quality: 5,
    communication: 5,
    comments: "",
  });

  useEffect(() => {
    if (!supabase || !currentId) return;
    let mounted = true;
    setLoading(true);
    (async () => {
      try {
        const [{ data: rpcCoord, error: rpcErr }, { data: recData }] = await Promise.all([
          supabase.rpc("get_customer_care_coordination", { p_booking_id: currentId }),
          supabase.rpc("generate_saha_recommendations", {
            p_booking_id: currentId,
            p_trigger_reason: "coordination_view",
          }),
        ]);

        if (!rpcErr && rpcCoord && mounted) {
          setCoordData(rpcCoord);
        } else if (mounted) {
          // Fallback compatible query if Migration 007 isn't executed yet
          const [{ data: hist }, { data: notes }] = await Promise.all([
            supabase
              .from("booking_status_history")
              .select("*")
              .eq("booking_id", currentId)
              .order("timestamp", { ascending: true }),
            supabase
              .from("booking_notes")
              .select("id, note, created_at")
              .eq("booking_id", currentId)
              .order("created_at", { ascending: false }),
          ]);
          setCoordData({
            timeline: hist || [],
            notes: notes || [],
            saha: null,
            assignments: [],
            shifts: [],
            attendance: [],
            checklists: [],
          });
        }

        if (Array.isArray(recData?.candidates) && mounted) {
          setRecs(recData.candidates.filter((c: any) => c.is_eligible));
        } else if (mounted) {
          setRecs([]);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [currentId]);

  async function handlePreferSaha(attendantId: string) {
    if (!supabase || !currentId) return;
    const { error } = await supabase.rpc("select_recommended_saha", {
      p_booking_id: currentId,
      p_attendant_id: attendantId,
    });
    if (error) onFeedbackMsg(`Error: ${error.message}`);
    else {
      onFeedbackMsg(`Preference saved for ${currentId}. Operations Coordinator notified.`);
      await onRefresh();
    }
  }

  async function handleSubmitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !currentBooking) return;
    const { error } = await supabase.from("feedback").insert({
      booking_id: currentBooking.booking_id,
      customer_id: customerId || null,
      attendant_id: currentBooking.assigned_attendant_id || null,
      rating: ratingForm.rating,
      professionalism_rating: ratingForm.professionalism,
      punctuality_rating: ratingForm.punctuality,
      quality_rating: ratingForm.quality,
      communication_rating: ratingForm.communication,
      comments: ratingForm.comments || null,
    });
    if (error) onFeedbackMsg(`Feedback error: ${error.message}`);
    else {
      onFeedbackMsg(`Thank you! Feedback submitted for ${currentBooking.booking_id}.`);
      setRatingForm({ rating: 5, professionalism: 5, punctuality: 5, quality: 5, communication: 5, comments: "" });
    }
  }

  if (activeBookings.length === 0) {
    return (
      <EmptyState
        icon={<UserCheck className="size-6" />}
        title="Care Coordination activates after booking"
        description="Once you submit a care booking, track your assigned Saha's verification credentials, scheduled shifts, check-ins, and service milestones here."
        action={
          <Link
            to="/booking"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] text-white px-5 py-2 text-xs font-semibold"
          >
            Schedule Care Now
          </Link>
        }
      />
    );
  }

  const saha = coordData?.saha;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
            Ongoing Care Coordination
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">
            Assignment, Shifts &amp; Service Progress
          </h2>
        </div>

        <select
          value={currentId}
          onChange={(e) => onSelectBookingId(e.target.value)}
          aria-label="Select booking to inspect coordination"
          className="h-10 rounded-full border border-[#DCCEC0] bg-white px-4 text-xs font-semibold text-[#302B2B]"
        >
          {activeBookings.map((b) => (
            <option key={b.booking_id} value={b.booking_id}>
              {b.booking_id} — {b.service_category} ({b.start_date})
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="card-soft p-8 flex items-center justify-center gap-2 text-xs text-[#5C5552]">
          <Loader2 className="size-4 animate-spin text-[#344C42]" /> Loading live care coordination data...
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left Column: Saha Assignment & Recommendations */}
          <div className="lg:col-span-6 space-y-5">
            <section className="card-soft p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#302B2B] flex items-center gap-2">
                  <ShieldCheck className="size-5 text-[#344C42]" /> Saha Assignment Profile
                </h3>
                {currentBooking && <StatusBadge status={currentBooking.booking_status} />}
              </div>

              {saha ? (
                <div className="rounded-2xl bg-[#E4ECE7]/60 border border-[#344C42]/20 p-5 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-lg font-semibold text-[#302B2B]">{saha.full_name}</p>
                      <p className="text-[#344C42] font-medium">
                        {saha.qualifications || "Verified Care Companion"} · {saha.city}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#344C42] border border-[#344C42]/20">
                      <BadgeCheck className="size-3.5" /> {saha.verification_status}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-[#5C5552]">
                    <span>Experience: <strong className="text-[#302B2B]">{saha.experience_years || 2}+ yrs</strong></span>
                    <span className="inline-flex items-center gap-1">
                      <Star className="size-3.5 fill-[#D9A94D] text-[#D9A94D]" /> {Number(saha.average_rating || 4.8).toFixed(1)}
                    </span>
                    {Array.isArray(saha.languages) && saha.languages.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Languages className="size-3.5" /> {saha.languages.join(", ")}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#5C5552] pt-1 border-t border-[#344C42]/15">
                    Personal contact numbers and residential documents remain protected. Coordinate directly via your assigned regional care desk (+91 88254 93949).
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[#5C5552]">
                    {currentBooking?.assigned_attendant_name
                      ? `Assigned Companion: ${currentBooking.assigned_attendant_name}`
                      : "Awaiting final coordinator allocation. Eligible verified Sahas matching your requirements appear below:"}
                  </p>
                  {recs.length === 0 ? (
                    <p className="rounded-2xl bg-[#F6EDE5] p-4 text-xs text-[#5C5552]">
                      Our Operations Coordinator is actively screening verified Saha availability for this booking.
                    </p>
                  ) : (
                    recs.map((c) => (
                      <div key={c.attendant_id} className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/60 p-4 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[#302B2B]">{c.full_name}</span>
                            <span className="rounded-full bg-[#E4ECE7] text-[#344C42] px-2 py-0.5 text-[10px] font-bold">
                              Match {Math.round(Number(c.total_score))}%
                            </span>
                          </div>
                          <p className="text-[#5C5552] mt-0.5">{c.qualifications || "Verified Care Companion"} · {c.city}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePreferSaha(c.attendant_id)}
                          className="rounded-full bg-[#B9583F] text-white px-3.5 py-1.5 font-semibold shrink-0"
                        >
                          {c.customer_selected ? "Preferred" : "Prefer Saha"}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Scheduled Shifts & Attendance */}
              <div className="pt-2 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5C5552]">
                  Shift Schedule &amp; Check-In Records
                </p>
                {coordData?.attendance?.length > 0 ? (
                  <ul className="space-y-2 text-xs">
                    {coordData.attendance.map((att: any) => (
                      <li key={att.attendance_id} className="rounded-xl border border-[#E2D5C8] bg-white p-3 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-[#302B2B]">Status: {att.attendance_status || "Recorded"}</p>
                          <p className="text-[#5C5552]">
                            In: {att.check_in_time ? new Date(att.check_in_time).toLocaleString("en-IN") : "Pending"}
                            {att.check_out_time ? ` · Out: ${new Date(att.check_out_time).toLocaleString("en-IN")}` : ""}
                          </p>
                        </div>
                        {att.working_hours && (
                          <span className="font-bold text-[#344C42]">{att.working_hours}h</span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#5C5552]">
                    Shift check-in and completion attendance records appear here once your service shift begins.
                  </p>
                )}
              </div>
            </section>

            {/* Service Checklists & Updates */}
            <section className="card-soft p-6 space-y-3">
              <h3 className="font-display text-lg font-semibold text-[#302B2B] flex items-center gap-2">
                <ClipboardCheck className="size-5 text-[#344C42]" /> Care Checklists &amp; Coordinator Notes
              </h3>
              {coordData?.checklists?.length > 0 && (
                <ul className="space-y-1.5 text-xs">
                  {coordData.checklists.map((c: any) => (
                    <li key={c.id} className="flex items-center gap-2 text-[#302B2B]">
                      <CheckCircle2 className={`size-4 shrink-0 ${c.completed ? "text-emerald-700" : "text-[#DCCEC0]"}`} />
                      <span>{c.item_label}</span>
                    </li>
                  ))}
                </ul>
              )}
              {coordData?.notes?.length > 0 ? (
                <ul className="space-y-2 text-xs pt-2 border-t border-[#EDE0D4]">
                  {coordData.notes.map((n: any) => (
                    <li key={n.id} className="rounded-xl bg-[#F6EDE5]/80 p-3 text-[#302B2B]">
                      {n.note}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#5C5552]">
                  Coordinator handover notes and daily service progress summaries will appear here.
                </p>
              )}
            </section>
          </div>

          {/* Right Column: Service Progress Timeline + Feedback + Escalation */}
          <div className="lg:col-span-6 space-y-5">
            <section className="card-soft p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#302B2B] flex items-center gap-2">
                <Clock className="size-5 text-[#344C42]" /> Service Progress Timeline
              </h3>
              {!coordData?.timeline?.length ? (
                <p className="text-xs text-[#5C5552]">No timeline events logged yet.</p>
              ) : (
                <ul className="space-y-3 text-xs">
                  {coordData.timeline.map((ev: any) => (
                    <li key={ev.event_id} className="border-l-2 border-[#344C42] pl-3.5 py-0.5 space-y-0.5">
                      <div className="font-semibold text-[#302B2B]">{ev.title}</div>
                      <div className="text-[#5C5552]">{ev.description}</div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="pt-3 border-t border-[#EDE0D4] flex justify-end">
                <button
                  type="button"
                  onClick={() => onOpenSupportForBooking(currentId)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#742F43]/30 bg-[#F3E4E8]/50 px-4 py-2 text-xs font-semibold text-[#742F43]"
                >
                  <MessageSquare className="size-3.5" /> Raise Coordination / Support Ticket
                </button>
              </div>
            </section>

            <form onSubmit={handleSubmitFeedback} className="card-soft p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#302B2B] flex items-center gap-2">
                <Star className="size-5 text-[#D9A94D]" /> Optional Service Feedback
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                {[
                  { key: "rating", label: "Overall" },
                  { key: "professionalism", label: "Conduct" },
                  { key: "punctuality", label: "Punctuality" },
                  { key: "quality", label: "Care Quality" },
                  { key: "communication", label: "Updates" },
                ].map((dim) => (
                  <div key={dim.key}>
                    <label className="text-[11px] font-medium text-[#5C5552]">{dim.label}</label>
                    <select
                      value={(ratingForm as any)[dim.key]}
                      onChange={(e) => setRatingForm({ ...ratingForm, [dim.key]: Number(e.target.value) })}
                      className="mt-1 w-full h-9 rounded-lg border border-[#DCCEC0] px-2 bg-white"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} ★</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <textarea
                rows={2}
                value={ratingForm.comments}
                onChange={(e) => setRatingForm({ ...ratingForm, comments: e.target.value })}
                placeholder="Share appreciation or suggestions (never mandatory to complete a booking)..."
                className="w-full rounded-xl border border-[#DCCEC0] p-3 text-xs"
              />
              <button
                type="submit"
                className="rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-5 py-2 text-xs font-semibold"
              >
                Submit Optional Feedback
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

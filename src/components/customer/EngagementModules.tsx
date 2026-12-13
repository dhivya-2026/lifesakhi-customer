import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Gift,
  HeartHandshake,
  Loader2,
  MessageSquareHeart,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Ticket,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { EmptyState, StatusBadge } from "./StatusBadge";

const POSITIVE_TAGS = [
  "Compassionate",
  "Punctual",
  "Professional",
  "Helpful",
  "Friendly",
  "Reliable",
  "Good communication",
  "Well organised",
];

const IMPROVEMENT_TAGS = [
  "Delayed arrival",
  "Communication issue",
  "Service inconsistency",
  "Coordination issue",
  "Behaviour concern",
  "Task not completed",
  "Other",
];

const SAHA_PARAMS = [
  { key: "punctuality", label: "Punctuality" },
  { key: "behaviour", label: "Behaviour & Attitude" },
  { key: "compassion", label: "Compassion & Empathy" },
  { key: "professionalism", label: "Professionalism" },
  { key: "hygiene", label: "Hygiene & Presentation" },
  { key: "reliability", label: "Reliability" },
  { key: "communication", label: "Communication" },
  { key: "overall", label: "Overall Saha Experience" },
];

const SERVICE_PARAMS = [
  { key: "service_quality", label: "Service Quality" },
  { key: "task_completion", label: "Task Completion" },
  { key: "consistency", label: "Service Consistency" },
  { key: "handling", label: "Professional Handling" },
  { key: "satisfaction", label: "Customer Satisfaction" },
  { key: "overall", label: "Overall Service Experience" },
];

const COORDINATION_PARAMS = [
  { key: "booking_coord", label: "Booking Coordination" },
  { key: "response_time", label: "Response Time" },
  { key: "communication", label: "Communication" },
  { key: "issue_resolution", label: "Issue Resolution" },
  { key: "replacement", label: "Replacement Coordination" },
  { key: "support_exp", label: "Customer Support Experience" },
];

function StarPicker({
  value,
  onChange,
  label,
  size = "md",
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  size?: "sm" | "md";
}) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-label={`${label}: ${n} star${n > 1 ? "s" : ""}`}
          aria-checked={value === n}
          role="radio"
          className="p-0.5 rounded-md focus:outline-hidden focus:ring-2 focus:ring-[#344C42]"
        >
          <Star
            className={`${size === "sm" ? "size-4" : "size-6"} transition ${
              n <= value ? "fill-amber-400 text-amber-500" : "text-[#D4C5B6]"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

export function CustomerFeedbackFormModal({
  open,
  userId,
  booking,
  feedbackRequestId = null,
  onClose,
  onSubmitted,
  onFeedbackMsg,
}: {
  open: boolean;
  userId: string;
  booking: any | null;
  feedbackRequestId?: string | null;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [overallRating, setOverallRating] = useState(5);
  const [sahaRatings, setSahaRatings] = useState<Record<string, number>>({});
  const [serviceRatings, setServiceRatings] = useState<Record<string, number>>({});
  const [coordRatings, setCoordRatings] = useState<Record<string, number>>({});
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comments, setComments] = useState("");
  const [attachments, setAttachments] = useState<Array<{ name: string; storage_path: string }>>([]);
  const [isPublicTestimonial, setIsPublicTestimonial] = useState(false);
  const [isAnonymousPublic, setIsAnonymousPublic] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  if (!open || !booking) return null;

  const avgOf = (rec: Record<string, number>) => {
    const vals = Object.values(rec).filter((v) => v >= 1 && v <= 5);
    if (vals.length === 0) return overallRating;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  };

  function toggleTag(tag: string) {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase || !userId) return;
    setUploading(true);
    try {
      const path = `${userId}/feedback/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage.from("booking-documents").upload(path, file);
      if (error) {
        setErrMsg(`Attachment upload failed: ${error.message}`);
      } else {
        setAttachments((prev) => [...prev, { name: file.name, storage_path: path }]);
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !booking) return;
    setErrMsg(null);
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("submit_customer_feedback", {
        p_booking_id: booking.booking_id,
        p_overall_rating: overallRating,
        p_saha_overall: sahaRatings.overall || avgOf(sahaRatings),
        p_service_overall: serviceRatings.overall || avgOf(serviceRatings),
        p_coordination_overall: coordRatings.overall || avgOf(coordRatings),
        p_saha_feedback: sahaRatings,
        p_service_feedback: serviceRatings,
        p_coordination_feedback: coordRatings,
        p_tags: selectedTags,
        p_comments: comments.trim() || null,
        p_attachments: attachments,
        p_is_public_testimonial: isPublicTestimonial,
        p_is_anonymous_public: isAnonymousPublic,
        p_feedback_request_id: feedbackRequestId,
      });
      if (error) {
        setErrMsg(error.message);
        return;
      }
      onFeedbackMsg(
        data?.status === "escalated"
          ? `Thank you for your feedback on ${booking.booking_id}. We have alerted our Care Quality Team for priority review.`
          : `Thank you! Your feedback for ${booking.booking_id} has been recorded.`
      );
      await onSubmitted();
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Submit Care Feedback"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-[#FFFDFB] rounded-3xl border border-[#E2D5C8] max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#EDE0D4] pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#742F43]">
              Care Quality &amp; Experience Feedback
            </span>
            <h3 className="font-display text-2xl font-semibold text-[#302B2B]">
              {booking.service_category} · {booking.booking_id}
            </h3>
            {booking.assigned_attendant_name && (
              <p className="text-xs text-[#344C42] font-medium mt-0.5">
                Assigned Saha: {booking.assigned_attendant_name}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full border border-[#DCCEC0] grid place-items-center text-[#5C5552]"
            aria-label="Close feedback form"
          >
            <X className="size-4" />
          </button>
        </div>

        {errMsg && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{errMsg}</div>
        )}

        {/* D. Overall Experience */}
        <div className="rounded-2xl bg-[#E4ECE7]/60 border border-[#344C42]/20 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#302B2B]">Overall Experience Rating *</p>
            <p className="text-xs text-[#5C5552]">Tap 1–5 stars (ratings ≤ 2 trigger immediate Care Team follow-up)</p>
          </div>
          <StarPicker value={overallRating} onChange={setOverallRating} label="Overall experience rating" />
        </div>

        {/* A. Saha Feedback */}
        <div className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/50 p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#344C42]">
            A. Saha Feedback {booking.assigned_attendant_name ? `(${booking.assigned_attendant_name})` : "(Optional Parameters)"}
          </p>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            {SAHA_PARAMS.map((p) => (
              <div key={p.key} className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-2 border border-[#EDE0D4]">
                <span className="font-medium text-[#302B2B]">{p.label}</span>
                <StarPicker
                  size="sm"
                  label={p.label}
                  value={sahaRatings[p.key] || 0}
                  onChange={(val) => setSahaRatings((prev) => ({ ...prev, [p.key]: val }))}
                />
              </div>
            ))}
          </div>
        </div>

        {/* B. Service Feedback & C. LifeSakhi Coordination */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/50 p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#344C42]">B. Service Delivered</p>
            {SERVICE_PARAMS.map((p) => (
              <div key={p.key} className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-1.5 text-xs border border-[#EDE0D4]">
                <span>{p.label}</span>
                <StarPicker
                  size="sm"
                  label={p.label}
                  value={serviceRatings[p.key] || 0}
                  onChange={(val) => setServiceRatings((prev) => ({ ...prev, [p.key]: val }))}
                />
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/50 p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#344C42]">C. LifeSakhi Coordination</p>
            {COORDINATION_PARAMS.map((p) => (
              <div key={p.key} className="flex items-center justify-between gap-2 bg-white rounded-xl px-3 py-1.5 text-xs border border-[#EDE0D4]">
                <span>{p.label}</span>
                <StarPicker
                  size="sm"
                  label={p.label}
                  value={coordRatings[p.key] || 0}
                  onChange={(val) => setCoordRatings((prev) => ({ ...prev, [p.key]: val }))}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Tags */}
        <div className="space-y-2 text-xs">
          <p className="font-semibold text-[#302B2B]">Quick Tags (Select any that apply)</p>
          <div className="flex flex-wrap gap-1.5">
            {POSITIVE_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`px-3 py-1 rounded-full border font-medium ${
                    active ? "bg-[#344C42] text-white border-[#344C42]" : "bg-white text-[#302B2B] border-[#DCCEC0]"
                  }`}
                >
                  + {tag}
                </button>
              );
            })}
            {IMPROVEMENT_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`px-3 py-1 rounded-full border font-medium ${
                    active ? "bg-[#B9583F] text-white border-[#B9583F]" : "bg-white text-[#5C5552] border-[#DCCEC0]"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional comments & attachment */}
        <div className="grid sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-semibold text-[#302B2B]">Written Comments (Optional)</label>
            <textarea
              rows={3}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder="Share what went well or what we can improve..."
              className="mt-1 w-full rounded-xl border border-[#DCCEC0] p-3 bg-white"
            />
          </div>
          <div className="space-y-2">
            <label className="font-semibold text-[#302B2B] block">Supporting Attachment (Optional)</label>
            <label className="inline-flex items-center gap-2 rounded-full border border-[#DCCEC0] bg-white px-4 py-2 font-semibold cursor-pointer hover:border-[#344C42]">
              <Upload className="size-3.5 text-[#344C42]" />
              {uploading ? "Uploading..." : "Attach Photo / Document"}
              <input type="file" className="hidden" onChange={handleFileUpload} disabled={uploading} />
            </label>
            {attachments.length > 0 && (
              <p className="text-[11px] text-[#344C42]">{attachments.length} file(s) attached privately.</p>
            )}
          </div>
        </div>

        {/* Privacy Controls */}
        <div className="rounded-2xl bg-[#FAF6F0] border border-[#E2D5C8] p-4 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#344C42]">
            <ShieldCheck className="size-4" /> Feedback Privacy (Private by Default)
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-[#302B2B]">
            <input
              type="checkbox"
              checked={isPublicTestimonial}
              onChange={(e) => setIsPublicTestimonial(e.target.checked)}
            />
            <span>Consent to feature my positive comments as a LifeSakhi public testimonial</span>
          </label>
          {isPublicTestimonial && (
            <label className="flex items-center gap-2 cursor-pointer text-[#5C5552] pl-5">
              <input
                type="checkbox"
                checked={isAnonymousPublic}
                onChange={(e) => setIsAnonymousPublic(e.target.checked)}
              />
              <span>Publish anonymously (do not display my family name)</span>
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#DCCEC0] px-5 py-2.5 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-6 py-2.5 text-xs font-semibold"
          >
            {submitting && <Loader2 className="size-4 animate-spin" />}
            Submit Feedback
          </button>
        </div>
      </form>
    </div>
  );
}

export function MyFeedbackModule({
  userId,
  bookings,
  feedbackList,
  feedbackRequests,
  onRefresh,
  onFeedbackMsg,
}: {
  userId: string;
  bookings: any[];
  feedbackList: any[];
  feedbackRequests: any[];
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [modalBooking, setModalBooking] = useState<any | null>(null);
  const [modalReqId, setModalReqId] = useState<string | null>(null);

  const bookingMap = useMemo(() => new Map(bookings.map((b) => [b.booking_id, b])), [bookings]);
  const ratedBookingIds = useMemo(() => new Set(feedbackList.map((f) => f.booking_id)), [feedbackList]);

  const pendingRequests = feedbackRequests.filter((r) => r.status === "pending");
  const eligibleBookingsWithoutFeedback = bookings.filter(
    (b) => !["draft", "cancelled", "rejected"].includes(b.booking_status) && !ratedBookingIds.has(b.booking_id)
  );

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">Voice &amp; Service Quality</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">My Feedback &amp; Ratings</h2>
        <p className="text-xs text-[#5C5552] mt-1">
          Evaluate your Saha companion, care quality, and LifeSakhi coordination. All low ratings are reviewed compassionately by our Care Quality Desk.
        </p>
      </div>

      {/* Pending Milestone Feedback Requests */}
      {(pendingRequests.length > 0 || eligibleBookingsWithoutFeedback.length > 0) && (
        <section className="card-soft p-5 space-y-3 border-[#B9583F]/30 bg-[#FAF4EE]">
          <h3 className="font-display text-base font-semibold text-[#302B2B] flex items-center gap-2">
            <MessageSquareHeart className="size-4.5 text-[#B9583F]" />
            Awaiting Your Feedback ({pendingRequests.length || eligibleBookingsWithoutFeedback.length})
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {pendingRequests.map((req) => {
              const bk = bookingMap.get(req.booking_id);
              if (!bk) return null;
              return (
                <div key={req.id} className="rounded-2xl bg-white border border-[#E2D5C8] p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#302B2B]">{bk.service_category} ({bk.booking_id})</p>
                    <p className="text-[#5C5552] capitalize">{req.milestone_type.replace(/_/g, " ")}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalBooking(bk);
                      setModalReqId(req.id);
                    }}
                    className="rounded-full bg-[#B9583F] text-white px-4 py-1.5 font-semibold shrink-0"
                  >
                    Rate Now
                  </button>
                </div>
              );
            })}
            {pendingRequests.length === 0 &&
              eligibleBookingsWithoutFeedback.slice(0, 4).map((bk) => (
                <div key={bk.booking_id} className="rounded-2xl bg-white border border-[#E2D5C8] p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#302B2B]">{bk.service_category}</p>
                    <p className="text-[#5C5552]">{bk.booking_id} · {bk.start_date || "Scheduled"}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalBooking(bk);
                      setModalReqId(null);
                    }}
                    className="rounded-full bg-[#344C42] text-white px-4 py-1.5 font-semibold shrink-0"
                  >
                    Give Feedback
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Submitted Feedback History */}
      <section className="space-y-3">
        <h3 className="font-display text-lg font-semibold text-[#302B2B]">Submitted Reviews ({feedbackList.length})</h3>
        {feedbackList.length === 0 ? (
          <EmptyState
            icon={<Star className="size-6" />}
            title="No feedback submitted yet"
            description="Once your care visit begins or finishes, you can rate your Saha, service delivery, and coordination here."
          />
        ) : (
          feedbackList.map((f) => (
            <div key={f.id} className="card-soft p-5 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-[#344C42]">{f.booking_id}</span>
                  <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                    <Star className="size-3.5 fill-amber-400 text-amber-500" /> {f.rating}/5 Overall
                  </span>
                  <StatusBadge status={f.feedback_status || "submitted"} />
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F6EDE5] text-[#5C5552]">
                    {f.is_public_testimonial ? (f.is_anonymous_public ? "Public (Anonymous)" : "Public Testimonial") : "Private"}
                  </span>
                </div>
                <span className="text-[#5C5552]">{new Date(f.created_at).toLocaleDateString("en-IN")}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 max-w-md">
                <div className="rounded-xl bg-[#F6EDE5]/60 px-3 py-1.5">Saha: <strong>{f.saha_overall_rating || f.rating}/5</strong></div>
                <div className="rounded-xl bg-[#F6EDE5]/60 px-3 py-1.5">Service: <strong>{f.service_overall_rating || f.rating}/5</strong></div>
                <div className="rounded-xl bg-[#F6EDE5]/60 px-3 py-1.5">Coord: <strong>{f.coordination_overall_rating || f.rating}/5</strong></div>
              </div>

              {Array.isArray(f.feedback_tags) && f.feedback_tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {f.feedback_tags.map((t: string) => (
                    <span key={t} className="px-2.5 py-0.5 rounded-full bg-[#E4ECE7] text-[#344C42] font-medium">
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {f.comments && <p className="text-[#302B2B] leading-relaxed">{f.comments}</p>}
              {f.resolution_notes && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-900">
                  <strong>Care Team Resolution:</strong> {f.resolution_notes}
                </div>
              )}
            </div>
          ))
        )}
      </section>

      <CustomerFeedbackFormModal
        open={Boolean(modalBooking)}
        userId={userId}
        booking={modalBooking}
        feedbackRequestId={modalReqId}
        onClose={() => {
          setModalBooking(null);
          setModalReqId(null);
        }}
        onSubmitted={onRefresh}
        onFeedbackMsg={onFeedbackMsg}
      />
    </div>
  );
}

export function MyVouchersModule({
  campaigns,
  customerVouchers,
  redemptions,
  onFeedbackMsg,
}: {
  campaigns: any[];
  customerVouchers: any[];
  redemptions: any[];
  onFeedbackMsg: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<"available" | "redeemed" | "expired">("available");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const now = Date.now();
  const redeemedCodes = new Set(redemptions.filter((r) => r.status === "applied").map((r) => r.voucher_code));

  const availableCampaigns = useMemo(() => {
    const merged = new Map<string, any>();
    for (const cv of customerVouchers) {
      if (cv.status === "available") merged.set(cv.voucher_code, { ...cv, code: cv.voucher_code });
    }
    for (const c of campaigns) {
      if (c.status === "active" && (!c.valid_until || new Date(c.valid_until).getTime() > now) && !merged.has(c.code)) {
        merged.set(c.code, c);
      }
    }
    return Array.from(merged.values());
  }, [campaigns, customerVouchers, now]);

  const expiredList = useMemo(
    () =>
      customerVouchers.filter(
        (cv) => cv.status === "expired" || (cv.expires_at && new Date(cv.expires_at).getTime() <= now)
      ),
    [customerVouchers, now]
  );

  function copyCode(code: string) {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    onFeedbackMsg(`Voucher code ${code} copied to clipboard.`);
    setTimeout(() => setCopiedCode(null), 2000);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">Savings &amp; Offers</span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">My Vouchers &amp; Coupons</h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: "available", label: `Available (${availableCampaigns.length})` },
            { id: "redeemed", label: `Redeemed (${redemptions.length})` },
            { id: "expired", label: `Expired (${expiredList.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-4 py-2 rounded-full text-xs font-semibold border ${
                subTab === t.id ? "bg-[#344C42] text-white border-[#344C42]" : "bg-white text-[#5C5552] border-[#DCCEC0]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === "available" && (
        availableCampaigns.length === 0 ? (
          <EmptyState
            icon={<Ticket className="size-6" />}
            title="No active vouchers right now"
            description="Check back soon or watch notifications for personalised care offers."
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {availableCampaigns.map((v) => {
              const benefit =
                v.discount_type === "percentage"
                  ? `${v.discount_value}% OFF`
                  : v.discount_value
                  ? `₹${v.discount_value} OFF`
                  : "Special Offer";
              const serviceLabel =
                Array.isArray(v.eligible_services) && v.eligible_services.length > 0
                  ? v.eligible_services.join(", ")
                  : "All Operational Care Services";
              const used = redeemedCodes.has(v.code);
              return (
                <div key={v.id || v.code} className="card-soft p-5 flex flex-col justify-between gap-4 border-[#D9A94D]/40">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-[#344C42] text-white">
                        {v.code}
                      </span>
                      <span className="text-xs font-bold text-[#B9583F]">{benefit}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#302B2B]">{v.name || "Care Benefit"}</h3>
                    <p className="text-xs text-[#5C5552]">{v.description || v.terms_conditions}</p>
                    <div className="text-[11px] text-[#5C5552] space-y-0.5 pt-1 border-t border-[#EDE0D4]">
                      <p><Tag className="size-3 inline mr-1" /> Service: {serviceLabel}</p>
                      {Number(v.min_booking_value || 0) > 0 && (
                        <p>Min booking value: ₹{Number(v.min_booking_value).toLocaleString("en-IN")}</p>
                      )}
                      {v.valid_until && (
                        <p><Clock className="size-3 inline mr-1" /> Expires: {new Date(v.valid_until).toLocaleDateString("en-IN")}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => copyCode(v.code)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-full border border-[#DCCEC0] bg-white px-3 py-2 text-xs font-semibold hover:border-[#344C42]"
                    >
                      {copiedCode === v.code ? <Check className="size-3.5 text-emerald-700" /> : <Copy className="size-3.5" />}
                      Copy
                    </button>
                    {!used && (
                      <Link
                        to={`/booking?voucher=${encodeURIComponent(v.code)}`}
                        className="flex-1 inline-flex items-center justify-center rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-3 py-2 text-xs font-semibold"
                      >
                        Apply Offer
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {subTab === "redeemed" && (
        redemptions.length === 0 ? (
          <EmptyState icon={<CheckCircle2 className="size-6" />} title="No redeemed vouchers yet" description="Vouchers applied during checkout appear here with savings history." />
        ) : (
          <div className="space-y-3">
            {redemptions.map((r) => (
              <div key={r.id} className="card-soft p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold text-[#302B2B] font-mono">{r.voucher_code} · Booking {r.booking_id}</p>
                  <p className="text-[#5C5552]">Saved ₹{Number(r.discount_inr).toLocaleString("en-IN")} on {new Date(r.redeemed_at).toLocaleDateString("en-IN")}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        )
      )}

      {subTab === "expired" && (
        expiredList.length === 0 ? (
          <EmptyState icon={<Clock className="size-6" />} title="No expired personal vouchers" description="Vouchers that pass their validity date appear here for record transparency." />
        ) : (
          <div className="space-y-2.5">
            {expiredList.map((e) => (
              <div key={e.id} className="card-soft p-4 flex items-center justify-between text-xs opacity-75">
                <span className="font-mono font-semibold">{e.voucher_code}</span>
                <span>Expired {e.expires_at ? new Date(e.expires_at).toLocaleDateString("en-IN") : ""}</span>
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}

export function MyRewardsModule({
  wallet,
  transactions,
  rewardRules,
}: {
  wallet: any | null;
  transactions: any[];
  rewardRules: any[];
}) {
  const soonExpiring = transactions
    .filter((t) => t.status === "posted" && t.amount > 0 && t.expires_at && new Date(t.expires_at).getTime() - Date.now() < 30 * 86400000)
    .reduce((acc, t) => acc + Number(t.amount), 0);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">Loyalty Ledger</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">My Rewards Wallet</h2>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
        <div className="card-soft p-5 bg-[#344C42] text-white border-[#344C42] col-span-2 lg:col-span-1">
          <Wallet className="size-5 mb-2 text-emerald-200" />
          <p className="text-white/75">Available Balance</p>
          <p className="font-display text-2xl font-bold mt-1">₹{Number(wallet?.available_balance || 0).toLocaleString("en-IN")}</p>
        </div>
        <div className="card-soft p-5">
          <p className="text-[#5C5552]">Total Earned</p>
          <p className="font-display text-xl font-bold text-[#302B2B] mt-1">₹{Number(wallet?.lifetime_earned || 0).toLocaleString("en-IN")}</p>
        </div>
        <div className="card-soft p-5">
          <p className="text-[#5C5552]">Redeemed</p>
          <p className="font-display text-xl font-bold text-[#344C42] mt-1">₹{Number(wallet?.lifetime_redeemed || 0).toLocaleString("en-IN")}</p>
        </div>
        <div className="card-soft p-5">
          <p className="text-[#5C5552]">Pending Credits</p>
          <p className="font-display text-xl font-bold text-[#B9583F] mt-1">₹{Number(wallet?.pending_balance || 0).toLocaleString("en-IN")}</p>
        </div>
        <div className="card-soft p-5">
          <p className="text-[#5C5552]">Expiring in 30d</p>
          <p className="font-display text-xl font-bold text-amber-700 mt-1">₹{soonExpiring.toLocaleString("en-IN")}</p>
        </div>
      </div>

      {rewardRules.length > 0 && (
        <div className="card-soft p-5 space-y-2.5 text-xs">
          <p className="font-bold uppercase tracking-wider text-[#344C42]">How You Earn LifeSakhi Rewards</p>
          <div className="grid sm:grid-cols-3 gap-3">
            {rewardRules.filter((r) => r.is_active).map((r) => (
              <div key={r.id} className="rounded-2xl bg-[#F6EDE5]/70 border border-[#E2D5C8] p-3.5">
                <p className="font-semibold text-[#302B2B]">{r.name}</p>
                <p className="text-[#5C5552] mt-0.5">
                  {r.reward_type === "percentage" ? `${r.reward_value}% up to ₹${r.max_reward_inr}` : `₹${r.reward_value} credit`} · Min ₹{r.min_booking_inr}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card-soft p-5 space-y-3">
        <h3 className="font-display text-lg font-semibold text-[#302B2B]">Reward Transaction History ({transactions.length})</h3>
        {transactions.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="size-6" />}
            title="No reward transactions yet"
            description="Complete a care booking or invite a family via Refer & Earn to start building loyalty credit."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#EDE0D4] text-[#5C5552]">
                <tr>
                  <th className="py-2.5">Date</th>
                  <th>Type</th>
                  <th>Reason &amp; Booking</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Expiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2E9E0]">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 text-[#5C5552]">{new Date(t.created_at).toLocaleDateString("en-IN")}</td>
                    <td className="capitalize font-medium">{String(t.tx_type || "").replace(/_/g, " ")}</td>
                    <td className="text-[#302B2B]">{t.reason} {t.booking_id ? `(${t.booking_id})` : ""}</td>
                    <td className={`font-bold ${Number(t.amount) >= 0 ? "text-emerald-700" : "text-[#B9583F]"}`}>
                      {Number(t.amount) >= 0 ? "+" : ""}₹{Number(t.amount).toLocaleString("en-IN")}
                    </td>
                    <td><StatusBadge status={t.status} /></td>
                    <td className="text-[#5C5552]">{t.expires_at ? new Date(t.expires_at).toLocaleDateString("en-IN") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function ReferAndEarnModule({
  wallet,
  referrals,
  referralProgram,
  membershipPlans,
  onRefresh,
  onFeedbackMsg,
}: {
  wallet: any | null;
  referrals: any[];
  referralProgram: any | null;
  membershipPlans: any[];
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [friendCode, setFriendCode] = useState("");
  const [claiming, setClaiming] = useState(false);

  const myCode = wallet?.referral_code || "Generating...";
  const shareUrl = `${window.location.origin}/register?ref=${encodeURIComponent(myCode)}`;
  const rewardedRefs = referrals.filter((r) => r.status === "rewarded");
  const pendingRefs = referrals.filter((r) => ["invited", "registered", "qualifying_booking"].includes(r.status));

  async function handleClaimReferral(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !friendCode.trim()) return;
    setClaiming(true);
    try {
      const { error } = await supabase.rpc("claim_referral_code", {
        p_referral_code: friendCode.trim(),
      });
      if (error) onFeedbackMsg(`Referral note: ${error.message}`);
      else {
        setFriendCode("");
        onFeedbackMsg("Referral code linked! Your welcome referral reward activates after your first completed paid booking.");
        await onRefresh();
      }
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">Community Growth</span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">Refer &amp; Earn</h2>
        <p className="text-xs text-[#5C5552] mt-1">
          {referralProgram?.terms ||
            "Share LifeSakhi with trusted families. Both referrer and referred family earn loyalty rewards once the first qualifying booking is completed and paid."}
        </p>
      </div>

      <div className="card-soft p-6 bg-linear-to-r from-[#344C42] to-[#273932] text-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-emerald-200 font-semibold uppercase tracking-wider">Your Unique Referral Code</p>
            <p className="font-mono text-2xl sm:text-3xl font-bold tracking-wider mt-1">{myCode}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(myCode);
                onFeedbackMsg("Referral code copied!");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#344C42] px-4 py-2 text-xs font-bold"
            >
              <Copy className="size-3.5" /> Copy Code
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl);
                onFeedbackMsg("Referral invite link copied!");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] text-white px-4 py-2 text-xs font-bold"
            >
              <Share2 className="size-3.5" /> Share Invite Link
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/15 text-xs">
          <div>
            <span className="text-white/75 block">Invited Families</span>
            <strong className="text-lg">{referrals.length}</strong>
          </div>
          <div>
            <span className="text-white/75 block">Pending Qualification</span>
            <strong className="text-lg">{pendingRefs.length}</strong>
          </div>
          <div>
            <span className="text-white/75 block">Successful Referrals</span>
            <strong className="text-lg">{rewardedRefs.length}</strong>
          </div>
        </div>
      </div>

      {/* Optional friend referral code claim before first booking */}
      <form onSubmit={handleClaimReferral} className="card-soft p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Gift className="size-5 text-[#B9583F] shrink-0" />
          <div>
            <p className="font-semibold text-[#302B2B]">Referred by another family?</p>
            <p className="text-[#5C5552]">Enter their referral code before your first LifeSakhi booking.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <input
            value={friendCode}
            onChange={(e) => setFriendCode(e.target.value.toUpperCase())}
            placeholder="SAKHI-XXXXXX"
            className="h-9 rounded-full border border-[#DCCEC0] px-4 bg-white font-mono"
          />
          <button
            type="submit"
            disabled={claiming || !friendCode.trim()}
            className="rounded-full bg-[#344C42] text-white px-4 py-2 font-semibold disabled:opacity-50"
          >
            {claiming ? "Linking..." : "Link Code"}
          </button>
        </div>
      </form>

      {/* Referral History */}
      <div className="card-soft p-5 space-y-3">
        <h3 className="font-display text-lg font-semibold text-[#302B2B]">Referral Activity ({referrals.length})</h3>
        {referrals.length === 0 ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title="No referrals yet"
            description="Share your referral link above with friends or relatives needing elderly care, hospital support, or new-mom care."
          />
        ) : (
          referrals.map((r) => (
            <div key={r.id} className="rounded-2xl bg-[#F6EDE5]/60 border border-[#EDE0D4] p-3.5 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-[#302B2B]">Code {r.referral_code_used}</p>
                <p className="text-[#5C5552]">Registered {new Date(r.created_at).toLocaleDateString("en-IN")}</p>
              </div>
              <StatusBadge status={r.status} />
            </div>
          ))
        )}
      </div>

      {/* Membership plans ONLY displayed when commercially approved & active */}
      {membershipPlans.length > 0 && (
        <div className="card-soft p-6 space-y-3 border-[#D9A94D]">
          <div className="flex items-center gap-2">
            <Award className="size-5 text-[#B9583F]" />
            <h3 className="font-display text-lg font-semibold text-[#302B2B]">LifeSakhi Family Membership</h3>
          </div>
          {membershipPlans.map((m) => (
            <div key={m.id} className="rounded-2xl bg-[#F6EDE5] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-sm text-[#302B2B]">{m.name} — ₹{m.price_inr}/year</p>
                <p className="text-[#5C5552]">{Array.isArray(m.benefits) ? m.benefits.join(" · ") : ""}</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 font-semibold inline-flex items-center gap-1">
                <HeartHandshake className="size-3.5" /> Active Plan
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

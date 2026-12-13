import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Edit3,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  Sparkles,
  Star,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { EmptyState, StatusBadge } from "./StatusBadge";

const STAR_LABELS = ["", "Very Poor", "Poor", "Average", "Good", "Excellent"];

const SAHA_ATTRIBUTES = [
  { key: "punctuality", label: "Punctuality" },
  { key: "professionalism", label: "Professionalism" },
  { key: "compassion", label: "Compassion & Behaviour" },
  { key: "communication", label: "Communication" },
  { key: "hygiene", label: "Hygiene & Presentation" },
  { key: "reliability", label: "Reliability" },
  { key: "task_completion", label: "Task Completion" },
  { key: "respect_preferences", label: "Respect for Preferences" },
];

const COORDINATION_ATTRIBUTES = [
  { key: "booking_coordination", label: "Booking Coordination" },
  { key: "communication", label: "Care Desk Communication" },
  { key: "response_time", label: "Response Time" },
  { key: "issue_resolution", label: "Issue Resolution" },
  { key: "scheduling", label: "Scheduling Reliability" },
  { key: "transparency", label: "Pricing & Process Transparency" },
];

const SERVICE_QUESTIONS: Record<string, Array<{ key: string; label: string }>> = {
  "elderly-care": [
    { key: "mobility_comfort", label: "Comfort & safety during daily mobility assistance" },
    { key: "routine_adherence", label: "Adherence to meal & daily routine schedule" },
  ],
  "hospital-assistance": [
    { key: "admission_support", label: "Coordination at hospital admission / discharge desk" },
    { key: "attendant_alertness", label: "Attentiveness during bedside hospital hours" },
  ],
  "nursing-services": [
    { key: "clinical_hygiene", label: "Clinical procedure hygiene & protocol adherence" },
    { key: "vital_logging", label: "Timely vitals / medication reminders logged" },
  ],
  "post-natal-care": [
    { key: "mother_comfort", label: "Gentleness & postnatal recovery comfort for mother" },
    { key: "newborn_safety", label: "Confidence & care in newborn handling routines" },
  ],
  "assisted-travel": [
    { key: "pickup_punctuality", label: "On-time station / terminal meetup & baggage support" },
    { key: "handover_safety", label: "Smooth family handover at drop destination" },
  ],
};

const POSITIVE_TAGS = [
  "Warm & Empathetic",
  "Punctual",
  "Well-Trained",
  "Clear Communication",
  "Elder-Friendly",
  "Smooth Care Desk Coordination",
];

function StarPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[#302B2B]">{label}</span>
        <span className="text-[11px] font-semibold text-[#344C42]">
          {value > 0 ? `${value} / 5 · ${STAR_LABELS[value]}` : "Tap stars to rate"}
        </span>
      </div>
      <div className="flex gap-1.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            aria-label={`${label}: ${star} star`}
            className={`size-9 rounded-xl border grid place-items-center transition ${
              star <= value
                ? "bg-amber-50 border-amber-400 text-amber-600"
                : "bg-white border-[#DCCEC0] text-[#C8BEB4] hover:border-amber-300"
            }`}
          >
            <Star className={`size-4.5 ${star <= value ? "fill-amber-400" : ""}`} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function CustomerFeedbackModule({
  bookings,
  feedbackList,
  feedbackRequests,
  onRefresh,
  onFeedbackMsg,
}: {
  bookings: any[];
  feedbackList: any[];
  feedbackRequests: any[];
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [selectedBookingId, setSelectedBookingId] = useState<string>("");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [amendingId, setAmendingId] = useState<string | null>(null);

  const [sahaRating, setSahaRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [coordRating, setCoordRating] = useState(5);
  const [overallRating, setOverallRating] = useState(5);
  const [sahaAttrs, setSahaAttrs] = useState<Record<string, number>>({});
  const [coordAttrs, setCoordAttrs] = useState<Record<string, number>>({});
  const [serviceAnswers, setServiceAnswers] = useState<Record<string, string>>({});
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [writtenReview, setWrittenReview] = useState("");
  const [improvements, setImprovements] = useState("");
  const [testimonialConsent, setTestimonialConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const reviewedBookingIds = useMemo(
    () => new Set(feedbackList.filter((f) => !f.feedback_request_id).map((f) => f.booking_id)),
    [feedbackList]
  );

  const eligibleBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          ["completed", "in_progress", "saha_accepted", "assigned", "cancelled"].includes(
            b.booking_status
          ) && !reviewedBookingIds.has(b.booking_id)
      ),
    [bookings, reviewedBookingIds]
  );

  const activeBooking = useMemo(
    () => bookings.find((b) => b.booking_id === selectedBookingId) || null,
    [bookings, selectedBookingId]
  );

  const serviceSpecificQuestions = useMemo(() => {
    const key = activeBooking?.service_type || "elderly-care";
    return (
      SERVICE_QUESTIONS[key] || [
        { key: "requirement_fit", label: "Did care meet your family requirements?" },
        { key: "consistency", label: "Consistency across scheduled care hours" },
      ]
    );
  }, [activeBooking]);

  const startReviewForBooking = (bookingId: string, requestId: string | null = null) => {
    setAmendingId(null);
    setSelectedBookingId(bookingId);
    setSelectedRequestId(requestId);
    setSahaRating(5);
    setServiceRating(5);
    setCoordRating(5);
    setOverallRating(5);
    setSahaAttrs({});
    setCoordAttrs({});
    setServiceAnswers({});
    setSelectedTags([]);
    setWrittenReview("");
    setImprovements("");
    setTestimonialConsent(false);
  };

  const startAmendReview = (fb: any) => {
    setAmendingId(fb.id);
    setSelectedBookingId(fb.booking_id);
    setSelectedRequestId(fb.feedback_request_id || null);
    setSahaRating(fb.saha_rating || 5);
    setServiceRating(fb.service_quality_rating || 5);
    setCoordRating(fb.coordination_rating || 5);
    setOverallRating(fb.overall_rating || 5);
    setSahaAttrs(fb.saha_attributes || {});
    setCoordAttrs(fb.coordination_attributes || {});
    setServiceAnswers(fb.service_specific_answers || {});
    setSelectedTags(Array.isArray(fb.positive_tags) ? fb.positive_tags : []);
    setWrittenReview(fb.written_review || "");
    setImprovements(fb.improvement_suggestions || "");
    setTestimonialConsent(Boolean(fb.testimonial_publish_consent));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !selectedBookingId) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("submit_customer_feedback", {
        p_booking_id: selectedBookingId,
        p_saha_rating: activeBooking?.assigned_attendant_id ? sahaRating : null,
        p_service_rating: serviceRating,
        p_coordination_rating: coordRating,
        p_overall_rating: overallRating,
        p_saha_attributes: sahaAttrs,
        p_service_attributes: {},
        p_coordination_attributes: coordAttrs,
        p_service_specific_answers: serviceAnswers,
        p_positive_tags: selectedTags,
        p_written_review: writtenReview || null,
        p_improvement_suggestions: improvements || null,
        p_testimonial_consent: testimonialConsent,
        p_request_id: selectedRequestId,
        p_amendment_of_id: amendingId,
      });

      if (error) {
        onFeedbackMsg(`Feedback submission error: ${error.message}`);
      } else {
        setSelectedBookingId("");
        setSelectedRequestId(null);
        setAmendingId(null);
        await onRefresh();
        onFeedbackMsg(
          data?.amended
            ? "Your review amendment has been saved with audit history."
            : "Thank you for sharing your multi-dimensional care feedback!"
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const pendingRequests = feedbackRequests.filter((r) => r.status === "pending");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
          My Care Feedback &amp; Quality Ratings
        </h2>
        <p className="text-xs text-[#5C5552]">
          Rate your Saha attendant, service quality, and Care Desk coordination independently. Feedback sentiment never affects eligibility for Loyalty Rewards.
        </p>
      </div>

      {/* Pending Feedback Requests */}
      {(pendingRequests.length > 0 || eligibleBookings.length > 0) && !selectedBookingId && (
        <div className="card-soft p-5 space-y-3 bg-[#FFFDFB]">
          <h3 className="font-display text-base font-semibold text-[#344C42] flex items-center gap-2">
            <Sparkles className="size-4 text-[#B9583F]" /> Eligible Bookings Awaiting Your Feedback (
            {pendingRequests.length + eligibleBookings.length})
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {pendingRequests.map((req) => {
              const bk = bookings.find((b) => b.booking_id === req.booking_id);
              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/60 p-4 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#302B2B]">
                      {bk?.service_category || "Care Booking"} · {req.booking_id}
                    </p>
                    <p className="text-[#5C5552] capitalize">
                      Milestone: {String(req.request_type || "").replace(/_/g, " ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startReviewForBooking(req.booking_id, req.id)}
                    className="rounded-full bg-[#B9583F] text-white px-3.5 py-1.5 font-semibold shrink-0"
                  >
                    Rate Now
                  </button>
                </div>
              );
            })}

            {eligibleBookings.map((b) => (
              <div
                key={b.booking_id}
                className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/60 p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#302B2B]">
                    {b.service_category} · {b.booking_id}
                  </p>
                  <p className="text-[#5C5552]">
                    {b.city} · {b.start_date || "Recent"} {b.assigned_attendant_name ? `· Saha: ${b.assigned_attendant_name}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startReviewForBooking(b.booking_id, null)}
                  className="rounded-full bg-[#344C42] text-white px-3.5 py-1.5 font-semibold shrink-0"
                >
                  Share Feedback
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Multi-Dimension Interactive Feedback Form */}
      {selectedBookingId && (
        <form onSubmit={handleSubmit} className="card-soft p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE0D4] pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#B9583F]">
                {amendingId ? "Controlled Feedback Amendment" : "4-Dimension Experience Review"}
              </span>
              <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                {activeBooking?.service_category || "Service"} · {selectedBookingId}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedBookingId("");
                setAmendingId(null);
              }}
              className="rounded-full border border-[#DCCEC0] px-3 py-1 text-xs font-semibold"
            >
              Cancel
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            {/* Dimension A: Saha Rating */}
            {activeBooking?.assigned_attendant_id && (
              <div className="rounded-2xl bg-[#F6EDE5]/60 border border-[#E2D5C8] p-4 space-y-3">
                <StarPicker
                  label={`Saha Attendant Rating (${activeBooking.assigned_attendant_name || activeBooking.assigned_attendant_id})`}
                  value={sahaRating}
                  onChange={setSahaRating}
                />
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  {SAHA_ATTRIBUTES.map((attr) => (
                    <label key={attr.key} className="flex items-center justify-between bg-white rounded-xl px-2.5 py-1.5 border border-[#E8DED2]">
                      <span className="truncate mr-1">{attr.label}</span>
                      <select
                        value={sahaAttrs[attr.key] || 5}
                        onChange={(e) =>
                          setSahaAttrs((prev) => ({ ...prev, [attr.key]: Number(e.target.value) }))
                        }
                        className="font-semibold text-[#344C42] bg-transparent"
                      >
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>{n}★</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Dimension B: Service Quality Rating & Service-Specific Questions */}
            <div className="rounded-2xl bg-[#F6EDE5]/60 border border-[#E2D5C8] p-4 space-y-3">
              <StarPicker
                label="Service Quality & Delivery Rating"
                value={serviceRating}
                onChange={setServiceRating}
              />
              {serviceSpecificQuestions.map((q) => (
                <div key={q.key} className="text-[11px] space-y-1">
                  <label className="font-semibold text-[#302B2B] block">{q.label}</label>
                  <select
                    value={serviceAnswers[q.key] || "Met expectations"}
                    onChange={(e) =>
                      setServiceAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#DCCEC0] bg-white px-2.5 py-1.5"
                  >
                    <option>Exceeded expectations</option>
                    <option>Met expectations</option>
                    <option>Needs improvement</option>
                  </select>
                </div>
              ))}
            </div>

            {/* Dimension C: Coordination Rating */}
            <div className="rounded-2xl bg-[#F6EDE5]/60 border border-[#E2D5C8] p-4 space-y-3">
              <StarPicker
                label="LifeSakhi Coordination & Support Desk"
                value={coordRating}
                onChange={setCoordRating}
              />
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {COORDINATION_ATTRIBUTES.map((attr) => (
                  <label key={attr.key} className="flex items-center justify-between bg-white rounded-xl px-2.5 py-1.5 border border-[#E8DED2]">
                    <span className="truncate mr-1">{attr.label}</span>
                    <select
                      value={coordAttrs[attr.key] || 5}
                      onChange={(e) =>
                        setCoordAttrs((prev) => ({ ...prev, [attr.key]: Number(e.target.value) }))
                      }
                      className="font-semibold text-[#344C42] bg-transparent"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n}★</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>

            {/* Dimension D: Overall Rating & Tags */}
            <div className="rounded-2xl bg-[#F6EDE5]/60 border border-[#E2D5C8] p-4 space-y-3">
              <StarPicker
                label="Overall Family Experience"
                value={overallRating}
                onChange={setOverallRating}
              />
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-[#302B2B]">Positive Experience Highlights</span>
                <div className="flex flex-wrap gap-1.5">
                  {POSITIVE_TAGS.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setSelectedTags((prev) =>
                            active ? prev.filter((t) => t !== tag) : [...prev, tag]
                          )
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                          active
                            ? "bg-[#344C42] text-white border-[#344C42]"
                            : "bg-white text-[#5C5552] border-[#DCCEC0]"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-[#302B2B]">Written Review (Optional)</span>
              <textarea
                rows={3}
                value={writtenReview}
                onChange={(e) => setWrittenReview(e.target.value)}
                placeholder="Share what worked well for your family..."
                className="w-full rounded-xl border border-[#DCCEC0] p-3 bg-white"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[#302B2B]">Suggestions for Improvement (Private to Admin)</span>
              <textarea
                rows={3}
                value={improvements}
                onChange={(e) => setImprovements(e.target.value)}
                placeholder="Anything we or the care coordinator could handle better?"
                className="w-full rounded-xl border border-[#DCCEC0] p-3 bg-white"
              />
            </label>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#5C5552] cursor-pointer">
            <input
              type="checkbox"
              checked={testimonialConsent}
              onChange={(e) => setTestimonialConsent(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong>Optional Public Testimonial Consent:</strong> Allow LifeSakhi to feature my first name and written review on our website after editorial approval. Leave unchecked to keep this review 100% private.
            </span>
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-6 py-2.5 text-xs font-semibold"
            >
              <CheckCircle2 className="size-4" />
              {submitting ? "Submitting..." : amendingId ? "Save Feedback Amendment" : "Submit Feedback"}
            </button>
          </div>
        </form>
      )}

      {/* Feedback History */}
      <div className="card-soft p-5 space-y-3">
        <h3 className="font-display text-lg font-semibold text-[#302B2B]">
          Submitted Reviews History ({feedbackList.length})
        </h3>
        {feedbackList.length === 0 ? (
          <EmptyState
            icon={<Star className="size-5" />}
            title="No submitted feedback yet"
            description="Once a care service completes or reaches an active milestone, you can rate your Saha, service quality, and Care Desk coordination here."
          />
        ) : (
          <div className="space-y-3">
            {feedbackList.map((f) => (
              <div key={f.id} className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/55 p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[#302B2B]">
                      Booking {f.booking_id}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                      Overall {f.overall_rating}/5
                    </span>
                    {f.testimonial_publish_consent && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold">
                        Testimonial Consent Given
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => startAmendReview(f)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#344C42]/30 bg-white px-3 py-1 font-semibold text-[#344C42]"
                  >
                    <Edit3 className="size-3" /> Edit Review
                  </button>
                </div>

                <div className="flex flex-wrap gap-3 text-[11px] text-[#5C5552]">
                  {f.saha_rating && <span>Saha: <strong>{f.saha_rating}/5</strong></span>}
                  <span>Service Quality: <strong>{f.service_quality_rating}/5</strong></span>
                  <span>Coordination: <strong>{f.coordination_rating}/5</strong></span>
                  <span>{new Date(f.created_at).toLocaleDateString()}</span>
                </div>

                {f.written_review && <p className="text-[#302B2B] italic">"{f.written_review}"</p>}
                {f.admin_response && (
                  <div className="rounded-xl bg-[#E4ECE7] border border-[#344C42]/20 p-3 text-[#344C42]">
                    <strong>Care Governance Response:</strong> {f.admin_response}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const COMPLAINT_CATEGORIES = [
  "Saha-related issue",
  "Service-quality issue",
  "Scheduling problem",
  "Attendance issue",
  "Communication problem",
  "Payment dispute",
  "Booking discrepancy",
  "Safety / Urgent Concern",
  "Other concern",
];

export function CustomerComplaintsModule({
  bookings,
  complaints,
  complaintUpdates,
  onRefresh,
  onFeedbackMsg,
}: {
  bookings: any[];
  complaints: any[];
  complaintUpdates: any[];
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [bookingId, setBookingId] = useState("");
  const [category, setCategory] = useState(COMPLAINT_CATEGORIES[0]);
  const [priority, setPriority] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !details.trim()) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc("create_customer_complaint", {
        p_category: category,
        p_details: details.trim(),
        p_booking_id: bookingId || null,
        p_priority: priority,
        p_attachment_paths: [],
      });
      if (error) {
        onFeedbackMsg(`Could not submit complaint: ${error.message}`);
      } else {
        setDetails("");
        setBookingId("");
        await onRefresh();
        onFeedbackMsg(
          `Complaint ${data?.complaint_code || ""} logged (Priority: ${data?.priority || priority}). Track updates below.`
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
          Grievance &amp; Complaint Tracking
        </h2>
        <p className="text-xs text-[#5C5552]">
          Raise a formal service, attendance, billing, or safety grievance. Safety concerns trigger immediate high-priority escalation to LifeSakhi Operations.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 card-soft p-6 space-y-3.5 text-xs">
          <h3 className="font-display text-lg font-semibold text-[#302B2B] flex items-center gap-2">
            <ShieldAlert className="size-4 text-[#B9583F]" /> Log a Complaint
          </h3>

          <label className="block space-y-1">
            <span className="font-semibold text-[#302B2B]">Issue Category *</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
            >
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="font-semibold text-[#302B2B]">Related Booking</span>
              <select
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-2.5"
              >
                <option value="">General / No booking</option>
                {bookings.map((b) => (
                  <option key={b.booking_id} value={b.booking_id}>
                    {b.booking_id} · {b.service_category}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-semibold text-[#302B2B]">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as typeof priority)}
                className="w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-2.5"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical / Safety</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-semibold text-[#302B2B]">Detailed Description *</span>
            <textarea
              required
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Describe what happened, dates/times, and how we can resolve it..."
              className="w-full rounded-xl border border-[#DCCEC0] bg-white p-3"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white py-2.5 font-semibold"
          >
            <Send className="size-3.5" /> {submitting ? "Submitting..." : "Submit Grievance"}
          </button>
        </form>

        <div className="lg:col-span-7 card-soft p-6 space-y-3.5">
          <h3 className="font-display text-lg font-semibold text-[#302B2B]">
            Your Complaint Tracker ({complaints.length})
          </h3>
          {complaints.length === 0 ? (
            <EmptyState
              icon={<MessageSquarePlus className="size-5" />}
              title="No complaints filed"
              description="Any grievances raised for care quality, attendance, scheduling, or payments appear here with live resolution updates."
            />
          ) : (
            <div className="space-y-3">
              {complaints.map((c) => {
                const updates = complaintUpdates.filter((u) => u.complaint_id === c.id);
                return (
                  <div key={c.id} className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/60 p-4 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#344C42]">
                          {c.complaint_code || c.id.slice(0, 8)}
                        </span>{" "}
                        · <span className="font-semibold text-[#302B2B]">{c.category}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {c.priority && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold capitalize text-[10px]">
                            {c.priority}
                          </span>
                        )}
                        <StatusBadge status={c.status || "submitted"} />
                      </div>
                    </div>
                    <p className="text-[#5C5552]">{c.details}</p>
                    {c.resolution_notes && (
                      <p className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-emerald-900">
                        <strong>Resolution:</strong> {c.resolution_notes}
                      </p>
                    )}
                    {updates.length > 0 && (
                      <div className="pt-2 border-t border-[#E2D5C8] space-y-1.5">
                        {updates.map((u) => (
                          <p key={u.id} className="text-[11px] text-[#5C5552]">
                            <strong className="text-[#302B2B]">{u.actor_name || u.actor_role}:</strong> {u.message}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

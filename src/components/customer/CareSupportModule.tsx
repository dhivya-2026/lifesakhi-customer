import { useState } from "react";
import { AlertTriangle, LifeBuoy, Phone, Upload } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { EmptyState, StatusBadge } from "./StatusBadge";

const SUPPORT_CATEGORIES = [
  { id: "booking", label: "Booking" },
  { id: "saha_assignment", label: "Saha Assignment" },
  { id: "service_quality", label: "Service Quality" },
  { id: "payment", label: "Payment & Billing" },
  { id: "rescheduling", label: "Rescheduling" },
  { id: "cancellation", label: "Cancellation" },
  { id: "general", label: "General Assistance" },
];

export function CareSupportModule({
  userId,
  profileId,
  bookings,
  tickets,
  initialBookingId = "",
  onRefresh,
  onFeedbackMsg,
}: {
  userId: string;
  profileId: string;
  bookings: any[];
  tickets: any[];
  initialBookingId?: string;
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [form, setForm] = useState({
    booking_id: initialBookingId,
    category: "booking",
    subject: "",
    description: "",
  });
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !profileId) return;
    setSubmitting(true);
    try {
      let attachmentPath: string | null = null;
      if (attachmentFile) {
        const path = `${userId}/support/${Date.now()}_${attachmentFile.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("booking-documents").upload(path, attachmentFile);
        if (!upErr) attachmentPath = path;
      }

      const ticketCode = `TKT-${Date.now().toString(36).toUpperCase()}`;
      const richPayload = {
        ticket_code: ticketCode,
        profile_id: profileId,
        booking_id: form.booking_id || null,
        category: form.category,
        attachment_path: attachmentPath,
        subject: form.subject.trim(),
        description: form.description.trim(),
      };
      const basePayload = {
        ticket_code: ticketCode,
        profile_id: profileId,
        booking_id: form.booking_id || null,
        subject: `[${form.category}] ${form.subject.trim()}`,
        description: form.description.trim(),
      };

      let { error } = await supabase.from("support_tickets").insert(richPayload);
      if (error) {
        ({ error } = await supabase.from("support_tickets").insert(basePayload));
      }

      if (error) {
        onFeedbackMsg(`Error submitting ticket: ${error.message}`);
      } else {
        setForm({ booking_id: "", category: "booking", subject: "", description: "" });
        setAttachmentFile(null);
        onFeedbackMsg(`Support request ${ticketCode} logged with LifeSakhi Care Desk.`);
        await onRefresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Clear Emergency vs Support Distinction Banner */}
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="size-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Medical Emergency vs Care Coordination Support</p>
            <p className="text-amber-900/90 mt-0.5">
              For life-threatening medical emergencies, call national emergency ambulance <strong>108 / 112</strong> immediately. For urgent care-shift or standby replacement coordination, call our 24/7 Care Desk.
            </p>
          </div>
        </div>
        <a
          href="tel:+918825493949"
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-900 text-white px-4 py-2 font-semibold shrink-0"
        >
          <Phone className="size-3.5" /> +91 88254 93949
        </a>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 card-soft p-6 space-y-3.5 text-xs">
          <h2 className="font-display text-lg font-semibold text-[#302B2B]">Raise a Support Request</h2>

          <div>
            <label className="font-semibold text-[#302B2B]">Issue Category *</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            >
              {SUPPORT_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-semibold text-[#302B2B]">Related Booking (Optional)</label>
            <select
              value={form.booking_id}
              onChange={(e) => setForm({ ...form, booking_id: e.target.value })}
              className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            >
              <option value="">General Account / No Specific Booking</option>
              {bookings.map((b) => (
                <option key={b.booking_id} value={b.booking_id}>
                  {b.booking_id} — {b.service_category}
                </option>
              ))}
            </select>
          </div>

          <input
            required
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            placeholder="Subject *"
            className="w-full h-10 rounded-xl border border-[#DCCEC0] px-3.5 bg-white"
          />

          <textarea
            required
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe how our coordinator team can assist..."
            className="w-full rounded-xl border border-[#DCCEC0] p-3.5 bg-white"
          />

          <label className="flex items-center gap-2 rounded-xl border border-dashed border-[#DCCEC0] bg-[#F6EDE5]/60 px-3 py-2.5 cursor-pointer text-[#5C5552]">
            <Upload className="size-4 text-[#344C42]" />
            <span>{attachmentFile ? attachmentFile.name : "Optional: Attach screenshot or invoice"}</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
              className="sr-only"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white font-semibold"
          >
            {submitting ? "Submitting..." : "Submit Support Request"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#302B2B]">
            Your Support Requests ({tickets.length})
          </h3>
          {tickets.length === 0 ? (
            <EmptyState
              icon={<LifeBuoy className="size-6" />}
              title="No open support tickets"
              description="Raise a request anytime for booking adjustments, billing questions, or feedback escalation."
            />
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="card-soft p-5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-[#344C42]">{t.ticket_code}</span>
                    {t.category && (
                      <span className="rounded-full bg-[#EDE0D4] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#302B2B]">
                        {t.category.replace(/_/g, " ")}
                      </span>
                    )}
                    {t.booking_id && (
                      <span className="text-[#5C5552]">Booking: {t.booking_id}</span>
                    )}
                  </div>
                  <StatusBadge status={t.status || "open"} />
                </div>
                <p className="font-semibold text-sm text-[#302B2B]">{t.subject}</p>
                <p className="text-[#5C5552] leading-relaxed">{t.description}</p>
                {t.resolution_notes && (
                  <p className="rounded-xl bg-[#E4ECE7]/70 p-3 text-[#344C42]">
                    <strong>Coordinator Response:</strong> {t.resolution_notes}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

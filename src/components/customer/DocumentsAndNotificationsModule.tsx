import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  CheckCheck,
  Download,
  ExternalLink,
  FileText,
  ReceiptIndianRupee,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { EmptyState, StatusBadge } from "./StatusBadge";

interface DocumentRecord {
  id: string;
  title: string;
  category: "invoice" | "receipt" | "booking_summary" | "uploaded";
  booking_id: string;
  date: string;
  storage_path?: string;
  meta: string;
  raw?: any;
}

export function DocumentCentreModule({
  userId,
  bookings,
  invoices,
  payments,
  initialBookingFilter = "all",
  onRefresh,
  onFeedbackMsg,
}: {
  userId: string;
  bookings: any[];
  invoices: any[];
  payments: any[];
  initialBookingFilter?: string;
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | DocumentRecord["category"]>("all");
  const [bookingFilter, setBookingFilter] = useState(initialBookingFilter);
  const [previewInvoice, setPreviewInvoice] = useState<any | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadBookingId, setUploadBookingId] = useState(bookings[0]?.booking_id || "general");
  const [storageFiles, setStorageFiles] = useState<DocumentRecord[]>([]);

  async function loadStorageFiles() {
    if (!supabase || !userId) return;
    const folders = ["general", ...bookings.slice(0, 12).map((b) => b.booking_id)];
    const collected: DocumentRecord[] = [];
    for (const folder of folders) {
      const { data } = await supabase.storage.from("booking-documents").list(`${userId}/${folder}`, {
        limit: 25,
      });
      if (Array.isArray(data)) {
        for (const obj of data) {
          if (!obj.name || obj.name.startsWith(".")) continue;
          collected.push({
            id: `STG-${folder}-${obj.name}`,
            title: obj.name.replace(/^\d+_/, ""),
            category: "uploaded",
            booking_id: folder === "general" ? "General Account" : folder,
            date: obj.updated_at || obj.created_at || new Date().toISOString(),
            storage_path: `${userId}/${folder}/${obj.name}`,
            meta: "Private Encrypted Upload",
          });
        }
      }
    }
    setStorageFiles(collected);
  }

  useEffect(() => {
    setBookingFilter(initialBookingFilter);
  }, [initialBookingFilter]);

  useEffect(() => {
    loadStorageFiles();
  }, [userId, bookings.length]);

  const allDocs = useMemo<DocumentRecord[]>(() => {
    const items: DocumentRecord[] = [];
    const seenPaths = new Set<string>();
    for (const inv of invoices) {
      items.push({
        id: `INV-${inv.id}`,
        title: `GST Tax Invoice ${inv.invoice_number}`,
        category: "invoice",
        booking_id: inv.booking_id,
        date: inv.issued_at || new Date().toISOString(),
        meta: `₹${Number(inv.total_amount || 0).toLocaleString("en-IN")} (incl. GST ₹${Number(inv.gst_amount || 0).toLocaleString("en-IN")})`,
        raw: inv,
      });
    }
    for (const pay of payments) {
      items.push({
        id: `PAY-${pay.id}`,
        title: `Payment Receipt ${pay.payment_ref}`,
        category: "receipt",
        booking_id: pay.booking_id,
        date: pay.created_at || new Date().toISOString(),
        meta: `₹${Number(pay.amount || 0).toLocaleString("en-IN")} · ${pay.status}`,
        raw: pay,
      });
    }
    for (const b of bookings) {
      if (b.booking_status !== "draft") {
        items.push({
          id: `SUM-${b.booking_id}`,
          title: `Booking Summary — ${b.service_category}`,
          category: "booking_summary",
          booking_id: b.booking_id,
          date: b.created_at || new Date().toISOString(),
          meta: `${b.city} · Start ${b.start_date}`,
          raw: b,
        });
      }
      if (Array.isArray(b.documents)) {
        b.documents.forEach((doc: any, idx: number) => {
          if (doc.storage_path) seenPaths.add(doc.storage_path);
          items.push({
            id: `UPL-${b.booking_id}-${idx}`,
            title: doc.name || doc.title || "Supporting Document",
            category: "uploaded",
            booking_id: b.booking_id,
            date: doc.uploaded_at || b.created_at || new Date().toISOString(),
            storage_path: doc.storage_path,
            meta: doc.category || "Private Booking Attachment",
          });
        });
      }
    }
    for (const sf of storageFiles) {
      if (!sf.storage_path || !seenPaths.has(sf.storage_path)) {
        items.push(sf);
      }
    }
    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [bookings, invoices, payments, storageFiles]);

  const filtered = useMemo(() => {
    return allDocs.filter((d) => {
      const matchType = typeFilter === "all" || d.category === typeFilter;
      const matchBooking = bookingFilter === "all" || d.booking_id === bookingFilter;
      const q = search.trim().toLowerCase();
      const matchQ = !q || `${d.title} ${d.booking_id} ${d.meta}`.toLowerCase().includes(q);
      return matchType && matchBooking && matchQ;
    });
  }, [allDocs, typeFilter, bookingFilter, search]);

  async function handleSignedDownload(storagePath: string) {
    if (!supabase) return;
    const { data, error } = await supabase.storage.from("booking-documents").createSignedUrl(storagePath, 300);
    if (error || !data?.signedUrl) {
      onFeedbackMsg("Could not generate secure download link. Verify access permissions.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function handleUploadFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    setUploading(true);
    try {
      const targetPath = `${userId}/${uploadBookingId || "general"}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage.from("booking-documents").upload(targetPath, file, {
        upsert: false,
      });
      if (error) {
        onFeedbackMsg(`Upload failed: ${error.message}`);
      } else {
        onFeedbackMsg(`Document "${file.name}" encrypted & saved in your private Document Centre.`);
        await loadStorageFiles();
        await onRefresh();
      }
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
            Private Storage &amp; Invoices
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">
            Customer Document Centre
          </h2>
          <p className="mt-1 text-xs text-[#5C5552]">
            Access GST invoices (SAC 9993), payment receipts, booking summaries, and uploaded prescriptions via signed URLs.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-4 py-2 text-xs font-semibold cursor-pointer shrink-0">
          <Upload className="size-3.5" />
          <span>{uploading ? "Uploading..." : "Upload Prescription / Doc"}</span>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={handleUploadFile}
            disabled={uploading}
            className="sr-only"
          />
        </label>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="size-3.5 text-[#5C5552] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice, booking ID or document..."
            className="w-full h-10 rounded-full border border-[#DCCEC0] bg-white pl-9 pr-4 text-xs"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
          className="h-10 rounded-full border border-[#DCCEC0] bg-white px-3.5 text-xs font-medium"
        >
          <option value="all">All Document Types</option>
          <option value="invoice">GST Invoices</option>
          <option value="receipt">Payment Receipts</option>
          <option value="booking_summary">Booking Summaries</option>
          <option value="uploaded">Uploaded Prescriptions / Files</option>
        </select>
        <select
          value={bookingFilter}
          onChange={(e) => setBookingFilter(e.target.value)}
          className="h-10 rounded-full border border-[#DCCEC0] bg-white px-3.5 text-xs font-medium"
        >
          <option value="all">All Bookings</option>
          {bookings.map((b) => (
            <option key={b.booking_id} value={b.booking_id}>{b.booking_id}</option>
          ))}
        </select>
        {bookings.length > 0 && (
          <select
            value={uploadBookingId}
            onChange={(e) => setUploadBookingId(e.target.value)}
            aria-label="Associate uploads with booking"
            className="h-10 rounded-full border border-[#DCCEC0] bg-white px-3.5 text-xs"
          >
            {bookings.map((b) => (
              <option key={b.booking_id} value={b.booking_id}>Upload to: {b.booking_id}</option>
            ))}
          </select>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="size-6" />}
          title="No documents matching this filter"
          description="Booking summaries, statutory 18% GST invoices, receipts, and uploaded prescriptions appear securely here."
        />
      ) : (
        <div className="grid gap-3">
          {filtered.map((doc) => (
            <div key={doc.id} className="card-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-3">
                <span className="size-10 rounded-xl bg-[#E4ECE7] text-[#344C42] grid place-items-center shrink-0">
                  {doc.category === "invoice" || doc.category === "receipt" ? (
                    <ReceiptIndianRupee className="size-4.5" />
                  ) : (
                    <FileText className="size-4.5" />
                  )}
                </span>
                <div>
                  <p className="font-semibold text-sm text-[#302B2B]">{doc.title}</p>
                  <p className="text-[#5C5552]">
                    Booking <span className="font-mono font-semibold text-[#344C42]">{doc.booking_id}</span> ·{" "}
                    {new Date(doc.date).toLocaleDateString("en-IN")} · {doc.meta}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {doc.storage_path ? (
                  <button
                    type="button"
                    onClick={() => handleSignedDownload(doc.storage_path!)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#344C42] text-white px-3.5 py-1.5 font-semibold"
                  >
                    <Download className="size-3.5" /> Signed Download
                  </button>
                ) : doc.category === "invoice" || doc.category === "booking_summary" ? (
                  <button
                    type="button"
                    onClick={() => setPreviewInvoice(doc)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#DCCEC0] px-3.5 py-1.5 font-semibold text-[#302B2B] hover:bg-[#F6EDE5]"
                  >
                    <ExternalLink className="size-3.5" /> Preview
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {previewInvoice && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-[#FFFDFB] rounded-3xl border border-[#E2D5C8] max-w-lg w-full p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex justify-between items-center border-b border-[#EDE0D4] pb-3">
              <h3 className="font-display text-lg font-semibold text-[#302B2B]">{previewInvoice.title}</h3>
              <button type="button" onClick={() => setPreviewInvoice(null)} className="text-[#5C5552]">Close</button>
            </div>
            <div className="space-y-1.5 text-[#302B2B]">
              <p><strong>Booking ID:</strong> {previewInvoice.booking_id}</p>
              <p><strong>SAC Code:</strong> 9993 (Care &amp; Health Support Services)</p>
              <p><strong>Details:</strong> {previewInvoice.meta}</p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#344C42]">
              <ShieldCheck className="size-4" /> Generated securely from LifeSakhi billing records.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const NOTIF_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "booking_updates", label: "Booking Updates" },
  { id: "saha_assignment", label: "Saha Assignment" },
  { id: "service_progress", label: "Service Progress" },
  { id: "family_updates", label: "Family Updates" },
  { id: "payment_updates", label: "Payment Updates" },
  { id: "support_requests", label: "Support Requests" },
  { id: "feedback_updates", label: "Feedback" },
  { id: "vouchers_offers", label: "Offers & Vouchers" },
  { id: "rewards_referrals", label: "Rewards & Referrals" },
  { id: "kyc_updates", label: "Identity & KYC" },
] as const;

export function NotificationCentreModule({
  profileId,
  notifications,
  preferences,
  onRefresh,
  onFeedbackMsg,
  onNavigateTab,
}: {
  profileId: string;
  notifications: any[];
  preferences: { in_app_enabled: boolean; email_enabled: boolean; whatsapp_enabled: boolean };
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
  onNavigateTab: (tab: any) => void;
}) {
  const [category, setCategory] = useState<string>("all");
  const [prefs, setPrefs] = useState(preferences);

  const filtered = useMemo(
    () =>
      notifications.filter(
        (n) => category === "all" || (n.category || "booking_updates") === category
      ),
    [notifications, category]
  );

  async function markRead(id: string) {
    if (!supabase) return;
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    await onRefresh();
  }

  async function markAllRead() {
    if (!supabase || !profileId) return;
    await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_profile_id", profileId)
      .is("read_at", null);
    onFeedbackMsg("All notifications marked as read.");
    await onRefresh();
  }

  async function togglePref(key: "in_app_enabled" | "email_enabled" | "whatsapp_enabled") {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    if (!supabase || !profileId) return;
    const { error } = await supabase.from("notification_preferences").upsert({
      profile_id: profileId,
      ...next,
      updated_at: new Date().toISOString(),
    });
    if (!error) onFeedbackMsg("Notification preferences updated.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
            Alerts &amp; Care Updates
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">
            Notification Centre
          </h2>
        </div>
        {notifications.some((n) => !n.read_at) && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DCCEC0] bg-white px-4 py-2 text-xs font-semibold text-[#344C42]"
          >
            <CheckCheck className="size-4" /> Mark All Read
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {NOTIF_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold border ${
              category === c.id
                ? "bg-[#344C42] text-white border-[#344C42]"
                : "bg-white text-[#302B2B] border-[#E2D5C8]"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Bell className="size-6" />}
              title="You are all caught up"
              description="Updates on booking confirmations, Saha allocations, shift progress, payments, and support responses appear here automatically."
            />
          ) : (
            filtered.map((n) => (
              <div
                key={n.id}
                className={`card-soft p-4 flex items-start justify-between gap-3 text-xs ${
                  n.read_at ? "opacity-80" : "border-[#344C42]/45 bg-[#FFFDFB]"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.read_at && <span className="size-2 rounded-full bg-[#B9583F]" />}
                    <span className="font-semibold text-sm text-[#302B2B]">{n.title}</span>
                    <StatusBadge status={n.category || "booking_updates"} />
                  </div>
                  <p className="text-[#5C5552] leading-relaxed">{n.body}</p>
                  <p className="text-[10px] text-[#5C5552]">
                    {new Date(n.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!n.read_at && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="text-[#344C42] font-semibold hover:underline"
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigateTab(n.category === "kyc_updates" ? "kyc" : "bookings")}
                    className="rounded-full border border-[#DCCEC0] px-3 py-1 font-medium text-[#302B2B]"
                  >
                    Open
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Notification Preferences Card */}
        <aside className="lg:col-span-4 card-soft p-5 space-y-4 h-fit">
          <h3 className="font-display text-lg font-semibold text-[#302B2B]">Channel Preferences</h3>
          <div className="space-y-3 text-xs">
            {[
              { key: "in_app_enabled", label: "In-App Notification Centre" },
              { key: "email_enabled", label: "Email Booking & Invoice Summaries" },
              { key: "whatsapp_enabled", label: "WhatsApp Shift & Arrival Alerts" },
            ].map((item) => {
              const checked = (prefs as any)[item.key];
              return (
                <label key={item.key} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F6EDE5]/70 cursor-pointer">
                  <span className="font-medium text-[#302B2B]">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(checked)}
                    onChange={() => togglePref(item.key as any)}
                  />
                </label>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}

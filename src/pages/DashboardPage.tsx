import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  CalendarCheck,
  Users,
  LifeBuoy,
  LogOut,
  PlusCircle,
  Loader2,
  XCircle,
  Compass,
  LayoutDashboard,
  Phone,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ExternalLink,
  KeyRound,
  Star,
  Clock,
  UserCircle2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase, APP_CONFIG } from "../lib/supabase";
import { ChangePasswordModal } from "../components/ChangePasswordModal";

export function DashboardPage() {
  const { user, loading, signOut } = useAuth();
  const [tab, setTab] = useState<"overview" | "services" | "bookings" | "family" | "profile" | "support">("overview");
  const [customerId, setCustomerId] = useState<string>("");
  const [profileId, setProfileId] = useState<string>("");
  const [bookings, setBookings] = useState<any[]>([]);
  const [family, setFamily] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [fetching, setFetching] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);

  // Customer Profile edit state
  const [profileForm, setProfileForm] = useState({ full_name: "", phone: "", city: "Bengaluru", address: "" });

  // Booking detail / Recommendations / Timeline / Feedback drawer state
  const [activeBooking, setActiveBooking] = useState<any | null>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [ratingForm, setRatingForm] = useState({
    rating: 5,
    professionalism: 5,
    punctuality: 5,
    quality: 5,
    communication: 5,
    comments: "",
  });

  const [famForm, setFamForm] = useState({ full_name: "", relationship: "Mother", age: "", primary_language: "Tamil", mobility_level: "independent" });
  const [ticketForm, setTicketForm] = useState({ subject: "", description: "", booking_id: "" });

  async function refreshData() {
    if (!user || !supabase) return;
    setFetching(true);
    try {
      const [{ data: cust }, { data: prof }, { data: bData }, { data: fData }, { data: tData }, { data: sData }] = await Promise.all([
        supabase.from("customers").select("*").eq("auth_user_id", user.id).maybeSingle(),
        supabase.from("profiles").select("id, full_name, phone, city").eq("auth_user_id", user.id).maybeSingle(),
        supabase.from("bookings").select("*").order("created_at", { ascending: false }).limit(50),
        supabase.from("family_members").select("*").order("created_at", { ascending: false }),
        supabase.from("support_tickets").select("*").order("created_at", { ascending: false }),
        supabase.from("services").select("*").eq("is_active", true).order("title"),
      ]);
      if (cust?.customer_id) {
        setCustomerId(cust.customer_id);
        setProfileForm({
          full_name: cust.full_name || prof?.full_name || "",
          phone: cust.phone || prof?.phone || "",
          city: cust.city || prof?.city || "Bengaluru",
          address: cust.address || "",
        });
      }
      if (prof?.id) setProfileId(prof.id);
      setBookings(bData || []);
      setFamily(fData || []);
      setTickets(tData || []);
      setServices(sData || []);
    } finally {
      setFetching(false);
    }
  }

  useEffect(() => {
    refreshData();
  }, [user]);

  async function openBookingDetails(b: any) {
    if (!supabase) return;
    setActiveBooking(b);
    setLoadingDetails(true);
    setRecommendations([]);
    setTimeline([]);
    try {
      const [{ data: hist }, { data: recData }] = await Promise.all([
        supabase.from("booking_status_history").select("*").eq("booking_id", b.booking_id).order("timestamp", { ascending: true }),
        supabase.rpc("generate_saha_recommendations", { p_booking_id: b.booking_id, p_trigger_reason: "dashboard_view" }),
      ]);
      setTimeline(hist || []);
      if (Array.isArray(recData?.candidates)) {
        setRecommendations(recData.candidates.filter((c: any) => c.is_eligible));
      }
    } finally {
      setLoadingDetails(false);
    }
  }

  async function handleSelectPreferredSaha(attendantId: string) {
    if (!supabase || !activeBooking) return;
    const { error } = await supabase.rpc("select_recommended_saha", {
      p_booking_id: activeBooking.booking_id,
      p_attendant_id: attendantId,
    });
    if (error) setFeedbackMsg(`Error: ${error.message}`);
    else {
      setFeedbackMsg(`Preferred Saha ${attendantId} saved for ${activeBooking.booking_id}.`);
      await openBookingDetails(activeBooking);
      await refreshData();
    }
  }

  async function handleSubmitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !activeBooking) return;
    const { error } = await supabase.from("feedback").insert({
      booking_id: activeBooking.booking_id,
      customer_id: customerId || null,
      attendant_id: activeBooking.assigned_attendant_id || null,
      rating: ratingForm.rating,
      professionalism_rating: ratingForm.professionalism,
      punctuality_rating: ratingForm.punctuality,
      quality_rating: ratingForm.quality,
      communication_rating: ratingForm.communication,
      comments: ratingForm.comments || null,
    });
    if (error) setFeedbackMsg(`Error submitting feedback: ${error.message}`);
    else {
      setFeedbackMsg(`Thank you! Feedback recorded for ${activeBooking.booking_id}.`);
      setRatingForm({ rating: 5, professionalism: 5, punctuality: 5, quality: 5, communication: 5, comments: "" });
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    const { error: pErr } = await supabase
      .from("profiles")
      .update({ full_name: profileForm.full_name, phone: profileForm.phone, city: profileForm.city })
      .eq("auth_user_id", user.id);
    if (customerId) {
      await supabase
        .from("customers")
        .update({ full_name: profileForm.full_name, phone: profileForm.phone, city: profileForm.city, address: profileForm.address })
        .eq("customer_id", customerId);
    }
    if (pErr) setFeedbackMsg(`Error saving profile: ${pErr.message}`);
    else {
      setFeedbackMsg("Customer profile & address preferences updated.");
      await refreshData();
    }
  }

  async function handleAddFamily(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !customerId) return;
    setFeedbackMsg(null);
    const memberId = `MEM-${Date.now().toString(36).toUpperCase()}`;
    const { error } = await supabase.from("family_members").insert({
      member_id: memberId,
      user_id: customerId,
      full_name: famForm.full_name,
      relationship: famForm.relationship,
      age: famForm.age ? Number(famForm.age) : null,
      primary_language: famForm.primary_language,
      mobility_level: famForm.mobility_level,
    });
    if (error) setFeedbackMsg(`Error: ${error.message}`);
    else {
      setFamForm({ full_name: "", relationship: "Mother", age: "", primary_language: "Tamil", mobility_level: "independent" });
      setFeedbackMsg("Family member saved to your care circle.");
      await refreshData();
    }
  }

  async function handleCancelBooking(bookingId: string) {
    if (!supabase) return;
    const { error } = await supabase.rpc("cancel_customer_booking", {
      p_booking_id: bookingId,
      p_reason: "Cancelled by customer",
    });
    if (error) {
      setFeedbackMsg(`Error: ${error.message}`);
    } else {
      setFeedbackMsg(`Booking ${bookingId} cancelled.`);
      await refreshData();
    }
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !profileId) return;
    const ticketCode = `TKT-${Date.now().toString(36).toUpperCase()}`;
    const { error } = await supabase.from("support_tickets").insert({
      ticket_code: ticketCode,
      profile_id: profileId,
      booking_id: ticketForm.booking_id || null,
      subject: ticketForm.subject,
      description: ticketForm.description,
    });
    if (error) setFeedbackMsg(`Error: ${error.message}`);
    else {
      setTicketForm({ subject: "", description: "", booking_id: "" });
      setFeedbackMsg(`Support ticket ${ticketCode} submitted to LifeSakhi Desk.`);
      await refreshData();
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2]">
        <Loader2 className="size-7 animate-spin text-[#1F4E46]" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "services", label: "Explore Services", icon: Compass },
    { id: "bookings", label: "My Bookings", icon: CalendarCheck, badge: bookings.length },
    { id: "family", label: "Family Circle", icon: Users, badge: family.length },
    { id: "profile", label: "Profile & Address", icon: UserCircle2 },
    { id: "support", label: "Care Support", icon: LifeBuoy, badge: tickets.length },
  ] as const;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F2B28] flex flex-col">
      {/* Top South-India Utility Strip */}
      <div className="bg-[#1F4E46] text-[#FAF7F2] text-[11px] px-4 sm:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-emerald-400 inline-block" />
          <span>Active South India Desks: Bengaluru · Chennai · Hyderabad · Coimbatore</span>
        </div>
        <div className="flex items-center gap-4">
          <a href="tel:+918825493949" className="inline-flex items-center gap-1 hover:underline">
            <Phone className="size-3" /> 24/7 Care Desk: +91 88254 93949
          </a>
          <a href={APP_CONFIG.websiteUrl} className="inline-flex items-center gap-1 text-emerald-200 hover:text-white">
            Visit LifeSakhi <ExternalLink className="size-3" />
          </a>
        </div>
      </div>

      {/* Branded Header */}
      <header className="bg-white/95 backdrop-blur border-b border-[#E8E2D9] px-4 sm:px-8 py-3.5 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-[#1F4E46] text-[#FAF7F2] grid place-items-center font-display font-bold text-lg shadow-xs">
              L
            </div>
            <div>
              <div className="flex items-center gap-2">
                <a href={APP_CONFIG.websiteUrl} className="font-display text-xl font-semibold tracking-tight text-[#1F2B28] hover:text-[#1F4E46]">
                  LifeSakhi <span className="text-[#5B6864] font-normal">|</span> <span className="text-[#1F4E46]">Customer</span>
                </a>
              </div>
              <p className="text-[11px] text-[#5B6864]">Compassionate Care &amp; Family Wellbeing</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/booking"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C46A4E] hover:bg-[#a9553b] text-white px-4 py-2 text-xs font-semibold shadow-xs transition-colors"
            >
              <PlusCircle className="size-4" /> Book Care
            </Link>
            <button
              type="button"
              onClick={() => setPwModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC4] bg-white hover:bg-[#FAF7F2] px-3.5 py-2 text-xs font-medium text-[#1F2B28]"
              title="Change Password"
            >
              <KeyRound className="size-3.5 text-[#1F4E46]" />
              <span className="hidden sm:inline">Password</span>
            </button>
            <button
              onClick={() => signOut()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC4] bg-white hover:bg-[#FAF7F2] px-3.5 py-2 text-xs font-medium text-[#1F2B28]"
            >
              <LogOut className="size-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />

      {/* Main Shell */}
      <div className="max-w-7xl w-full mx-auto flex-1 px-4 sm:px-8 py-6 grid lg:grid-cols-[240px_1fr] gap-6">
        <aside className="space-y-4">
          <nav className="card-soft p-2.5 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    active ? "bg-[#1F4E46] text-white" : "text-[#3F4D49] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="size-4" />
                    {item.label}
                  </span>
                  {"badge" in item && (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${active ? "bg-white/20 text-white" : "bg-[#EDE0D4] text-[#1F2B28]"}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block card-soft p-4 bg-[#E8F1EE]/60 border-[#1F4E46]/15 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F4E46]">
              <ShieldCheck className="size-4" /> Verified Care Guarantee
            </div>
            <p className="text-[11px] text-[#4A5A55] leading-relaxed">
              Every Saha companion is background-checked, identity-verified, and matched strictly within clinical/non-clinical scope.
            </p>
          </div>
        </aside>

        <main className="space-y-6 min-w-0">
          {feedbackMsg && (
            <div className="rounded-xl bg-[#E8F1EE] border border-[#1F4E46]/20 px-4 py-3 text-xs font-medium text-[#1F4E46] flex justify-between items-center">
              <span>{feedbackMsg}</span>
              <button onClick={() => setFeedbackMsg(null)} className="underline text-[11px]">Dismiss</button>
            </div>
          )}

          {tab === "overview" && (
            <>
              <div className="rounded-3xl bg-[#1F4E46] text-[#FAF7F2] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
                    <Sparkles className="size-3.5" /> Your Family Care Workspace
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold">
                    Namaste, {profileForm.full_name || user.user_metadata?.full_name || user.email?.split("@")[0]}
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                    Schedule verified home care, hospital assistance, clinical nursing, or train/flight travel support — inspect matched Sahas and track live progress.
                  </p>
                </div>
                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  <Link
                    to="/booking"
                    className="inline-flex items-center gap-2 rounded-full bg-[#C46A4E] hover:bg-[#b25a3f] text-white px-5 py-2.5 text-xs font-semibold shadow-sm"
                  >
                    Schedule Care Now <ArrowRight className="size-4" />
                  </Link>
                  <button onClick={() => setTab("services")} className="text-xs text-emerald-200 hover:text-white underline">
                    Browse all {services.length || 7} services
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="card-soft p-5">
                  <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><CalendarCheck className="size-4 text-[#1F4E46]" /> Total Bookings</div>
                  <div className="font-display text-3xl font-semibold mt-1">{bookings.length}</div>
                </div>
                <div className="card-soft p-5">
                  <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><Users className="size-4 text-[#C46A4E]" /> Family Circle</div>
                  <div className="font-display text-3xl font-semibold mt-1">{family.length}</div>
                </div>
                <div className="card-soft p-5">
                  <div className="text-xs text-[#5B6864] flex items-center gap-1.5"><LifeBuoy className="size-4 text-[#5B3758]" /> Support Requests</div>
                  <div className="font-display text-3xl font-semibold mt-1">{tickets.length}</div>
                </div>
              </div>
            </>
          )}

          {tab === "services" && (
            <section className="space-y-4">
              <div>
                <h2 className="font-display text-2xl font-semibold">LifeSakhi Service Catalogue</h2>
                <p className="text-xs text-[#5B6864]">Synced live from LifeSakhi Central Operations.</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                {services.map((s) => (
                  <div key={s.service_id} className="card-soft p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#E8F1EE] text-[#1F4E46]">
                          {s.operational_status}
                        </span>
                        {s.requires_clinical_review && (
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            Clinical Nurse Scope
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-semibold">{s.title}</h3>
                      <p className="text-xs text-[#5B6864] leading-relaxed">{s.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#F0EAE2]">
                      <div className="text-sm font-bold text-[#1F4E46]">
                        {s.starting_price_inr ? `₹${s.starting_price_inr} / ${s.pricing_unit}` : "Consultation Enquiry"}
                      </div>
                      {s.operational_status === "operational" ? (
                        <Link to={`/booking?service=${s.service_id}`} className="rounded-full bg-[#C46A4E] text-white px-4 py-1.5 text-xs font-semibold hover:bg-[#a9553b]">
                          Book Now &rarr;
                        </Link>
                      ) : (
                        <a href={`${APP_CONFIG.websiteUrl}/offerings/assisted-living-technology`} className="rounded-full border border-[#1F4E46] text-[#1F4E46] px-4 py-1.5 text-xs font-semibold">
                          Enquire &rarr;
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === "bookings" && (
            <div className="space-y-6">
              <section className="card-soft p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold">Your Bookings ({bookings.length})</h2>
                  <Link to="/booking" className="text-xs font-semibold text-[#C46A4E] hover:underline">+ New Booking</Link>
                </div>
                {fetching ? (
                  <p className="text-xs text-[#5B6864]">Loading bookings...</p>
                ) : bookings.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-dashed border-[#D8CFC4] p-8 text-center space-y-3">
                    <CalendarCheck className="size-8 text-[#1F4E46] mx-auto" />
                    <h3 className="font-display text-lg font-semibold">No bookings scheduled yet</h3>
                    <Link to="/booking" className="inline-flex items-center gap-1.5 rounded-full bg-[#C46A4E] text-white px-5 py-2 text-xs font-semibold">
                      <PlusCircle className="size-4" /> Create First Booking
                    </Link>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-[#E8E2D9] text-[#5B6864]">
                        <tr><th className="py-2.5 pr-3">Reference</th><th className="pr-3">Service</th><th className="pr-3">City</th><th className="pr-3">Start</th><th className="pr-3">Assigned Saha</th><th className="pr-3">Status</th><th>Actions</th></tr>
                      </thead>
                      <tbody>
                        {bookings.map((b) => (
                          <tr key={b.booking_id} className="border-b border-[#F2ECE4]">
                            <td className="py-3 pr-3 font-mono font-semibold text-[#1F4E46]">{b.booking_id}</td>
                            <td className="pr-3 font-medium">{b.service_category}</td>
                            <td className="pr-3">{b.city}</td>
                            <td className="pr-3">{b.start_date}</td>
                            <td className="pr-3">{b.assigned_attendant_name || "Awaiting allocation"}</td>
                            <td className="pr-3">
                              <span className="px-2.5 py-0.5 rounded-full bg-[#E8F1EE] text-[#1F4E46] capitalize font-semibold">{b.booking_status}</span>
                            </td>
                            <td className="space-x-2 whitespace-nowrap">
                              <button onClick={() => openBookingDetails(b)} className="text-[#1F4E46] font-semibold hover:underline">
                                Matches &amp; Progress
                              </button>
                              {["submitted", "under_review", "requested", "confirmed"].includes(b.booking_status) && (
                                <button onClick={() => handleCancelBooking(b.booking_id)} className="inline-flex items-center gap-0.5 text-red-700 hover:underline">
                                  <XCircle className="size-3.5" /> Cancel
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {activeBooking && (
                <section className="card-soft p-6 space-y-6 border-[#1F4E46]/30">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D9] pb-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#1F4E46]">Booking Details · {activeBooking.booking_id}</span>
                      <h3 className="font-display text-lg font-semibold">{activeBooking.service_category} ({activeBooking.city})</h3>
                    </div>
                    <button onClick={() => setActiveBooking(null)} className="text-xs text-[#5B6864] hover:underline">Close Panel</button>
                  </div>

                  {loadingDetails ? (
                    <div className="py-4 flex items-center gap-2 text-xs text-[#5B6864]"><Loader2 className="size-4 animate-spin" /> Loading recommendations &amp; timeline...</div>
                  ) : (
                    <div className="grid lg:grid-cols-2 gap-6">
                      {/* Eligible Saha Recommendations */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-sm flex items-center gap-1.5 text-[#1F2B28]">
                          <Sparkles className="size-4 text-[#C46A4E]" /> Eligible Recommended Sahas
                        </h4>
                        {recommendations.length === 0 ? (
                          <p className="text-xs text-[#5B6864]">No eligible Sahas immediately free for this slot. Our Operations Desk is reviewing Partner capacity.</p>
                        ) : (
                          recommendations.map((c) => (
                            <div key={c.attendant_id} className="rounded-2xl border border-[#E8E2D9] bg-[#FAF7F2] p-3.5 space-y-1.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold">{c.full_name}</span>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  Match {Math.round(Number(c.total_score))}%
                                </span>
                              </div>
                              <p className="text-[#5B6864]">{c.qualifications || "Verified Care Companion"} · {c.city}</p>
                              <p className="text-[11px] text-[#1F4E46]">{c.explanation}</p>
                              <button
                                type="button"
                                onClick={() => handleSelectPreferredSaha(c.attendant_id)}
                                className="mt-1 rounded-full bg-[#C46A4E] text-white px-3.5 py-1 text-[11px] font-semibold"
                              >
                                {c.customer_selected ? "Selected Preference" : "Prefer This Saha"}
                              </button>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Service Progress Timeline */}
                      <div className="space-y-3">
                        <h4 className="font-semibold text-sm flex items-center gap-1.5 text-[#1F2B28]">
                          <Clock className="size-4 text-[#1F4E46]" /> Service Progress Timeline
                        </h4>
                        {timeline.length === 0 ? (
                          <p className="text-xs text-[#5B6864]">Timeline events appear as your booking moves through review, assignment &amp; completion.</p>
                        ) : (
                          <ul className="space-y-2.5 text-xs">
                            {timeline.map((ev) => (
                              <li key={ev.event_id} className="border-l-2 border-[#1F4E46] pl-3 py-0.5">
                                <div className="font-semibold text-[#1F2B28]">{ev.title}</div>
                                <div className="text-[#5B6864]">{ev.description}</div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Optional Post-Service Multi-Dimension Feedback */}
                  <form onSubmit={handleSubmitFeedback} className="pt-4 border-t border-[#E8E2D9] space-y-3">
                    <h4 className="font-semibold text-sm flex items-center gap-1.5 text-[#1F2B28]">
                      <Star className="size-4 text-amber-500" /> Share Optional Service Feedback
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                      {[
                        { key: "rating", label: "Overall (1-5)" },
                        { key: "professionalism", label: "Professionalism" },
                        { key: "punctuality", label: "Punctuality" },
                        { key: "quality", label: "Service Quality" },
                        { key: "communication", label: "Communication" },
                      ].map((dim) => (
                        <div key={dim.key}>
                          <label className="text-[11px] text-[#5B6864]">{dim.label}</label>
                          <select
                            value={(ratingForm as any)[dim.key]}
                            onChange={(e) => setRatingForm({ ...ratingForm, [dim.key]: Number(e.target.value) })}
                            className="mt-1 w-full h-9 rounded-lg border border-[#D8CFC4] px-2 bg-white"
                          >
                            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        value={ratingForm.comments}
                        onChange={(e) => setRatingForm({ ...ratingForm, comments: e.target.value })}
                        placeholder="Optional review or compliment for your Saha..."
                        className="flex-1 h-10 rounded-xl border border-[#D8CFC4] px-3 text-xs"
                      />
                      <button type="submit" className="rounded-full bg-[#1F4E46] text-white px-5 h-10 text-xs font-semibold shrink-0">
                        Submit Feedback
                      </button>
                    </div>
                  </form>
                </section>
              )}
            </div>
          )}

          {tab === "family" && (
            <section className="grid md:grid-cols-2 gap-6">
              <div className="card-soft p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold">Add Care Recipient</h2>
                <form onSubmit={handleAddFamily} className="space-y-3 text-xs">
                  <input required value={famForm.full_name} onChange={(e) => setFamForm({ ...famForm, full_name: e.target.value })} placeholder="Full Name *" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                  <div className="grid grid-cols-2 gap-2.5">
                    <select value={famForm.relationship} onChange={(e) => setFamForm({ ...famForm, relationship: e.target.value })} className="h-11 rounded-xl border border-[#D8CFC4] px-3">
                      <option>Mother</option><option>Father</option><option>Grandparent</option><option>Spouse</option><option>Child</option><option>Self</option>
                    </select>
                    <input type="number" value={famForm.age} onChange={(e) => setFamForm({ ...famForm, age: e.target.value })} placeholder="Age" className="h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                  </div>
                  <input value={famForm.primary_language} onChange={(e) => setFamForm({ ...famForm, primary_language: e.target.value })} placeholder="Preferred Language (e.g. Tamil, Kannada)" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                  <button type="submit" className="w-full h-11 rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white font-semibold">Save to Family Circle</button>
                </form>
              </div>
              <div className="card-soft p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold">Saved Beneficiaries ({family.length})</h2>
                {family.length === 0 ? (
                  <p className="text-xs text-[#5B6864]">Add parents, grandparents, or children here for faster 1-click booking.</p>
                ) : (
                  <ul className="space-y-2.5 text-xs">
                    {family.map((m) => (
                      <li key={m.member_id} className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE0D4] flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-[#1F2B28]">{m.full_name}</div>
                          <div className="text-[#5B6864]">{m.relationship}{m.age ? ` · ${m.age} yrs` : ""}</div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E8E2D9] text-[11px]">{m.primary_language}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {tab === "profile" && (
            <section className="card-soft p-6 max-w-xl space-y-4">
              <h2 className="font-display text-xl font-semibold">Customer Profile &amp; Primary Address</h2>
              <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                <input required value={profileForm.full_name} onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })} placeholder="Full Name *" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                <div className="grid grid-cols-2 gap-2.5">
                  <input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} placeholder="Mobile Number" className="h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                  <select value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} className="h-11 rounded-xl border border-[#D8CFC4] px-3 bg-white">
                    <option value="Bengaluru">Bengaluru</option><option value="Chennai">Chennai</option><option value="Hyderabad">Hyderabad</option><option value="Coimbatore">Coimbatore</option>
                  </select>
                </div>
                <textarea rows={2} value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} placeholder="Saved home care address & landmark" className="w-full rounded-xl border border-[#D8CFC4] p-3" />
                <button type="submit" className="rounded-full bg-[#1F4E46] hover:bg-[#173d36] text-white px-6 h-10 font-semibold">
                  Save Profile Details
                </button>
              </form>
            </section>
          )}

          {tab === "support" && (
            <section className="grid md:grid-cols-2 gap-6">
              <div className="card-soft p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold">Raise Care Support Request</h2>
                <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
                  <input required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} placeholder="Subject *" className="w-full h-11 rounded-xl border border-[#D8CFC4] px-3.5" />
                  <textarea required rows={3} value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} placeholder="How can our care coordinator help? *" className="w-full rounded-xl border border-[#D8CFC4] p-3.5" />
                  <button type="submit" className="w-full h-11 rounded-full bg-[#C46A4E] hover:bg-[#a9553b] text-white font-semibold">Submit Support Ticket</button>
                </form>
              </div>
              <div className="card-soft p-6 space-y-4">
                <h2 className="font-display text-lg font-semibold">Your Support Tickets ({tickets.length})</h2>
                {tickets.length === 0 ? (
                  <p className="text-xs text-[#5B6864]">No open tickets. For urgent needs call +91 88254 93949.</p>
                ) : (
                  <ul className="space-y-2.5 text-xs">
                    {tickets.map((t) => (
                      <li key={t.id} className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EDE0D4] flex justify-between">
                        <div>
                          <div className="font-semibold text-[#1F2B28]">{t.subject}</div>
                          <div className="text-[#5B6864]">{t.ticket_code}</div>
                        </div>
                        <span className="capitalize text-[11px] font-bold text-[#1F4E46]">{t.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

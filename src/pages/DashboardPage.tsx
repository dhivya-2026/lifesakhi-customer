import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  Bell,
  CalendarCheck,
  Compass,
  ExternalLink,
  FileText,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  Phone,
  PlusCircle,
  ShieldCheck,
  UserCheck,
  UserCircle2,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase, APP_CONFIG } from "../lib/supabase";
import { ChangePasswordModal } from "../components/ChangePasswordModal";
import {
  AnalyticsAndOverviewSection,
  type CustomerTabId,
} from "../components/customer/AnalyticsAndOverviewSection";
import { ExploreServicesSection } from "../components/customer/ExploreServicesSection";
import {
  BookingsModule,
  CareCoordinationModule,
} from "../components/customer/BookingsAndCoordinationModule";
import { FamilyCircleModule } from "../components/customer/FamilyCircleModule";
import {
  DocumentCentreModule,
  NotificationCentreModule,
} from "../components/customer/DocumentsAndNotificationsModule";
import { CareSupportModule } from "../components/customer/CareSupportModule";

export function DashboardPage() {
  const { user, loading, signOut } = useAuth();
  const [tab, setTab] = useState<CustomerTabId>("overview");
  const [customerId, setCustomerId] = useState<string>("");
  const [profileId, setProfileId] = useState<string>("");
  const [bookings, setBookings] = useState<any[]>([]);
  const [family, setFamily] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [recentHistory, setRecentHistory] = useState<any[]>([]);
  const [notifPrefs, setNotifPrefs] = useState({
    in_app_enabled: true,
    email_enabled: true,
    whatsapp_enabled: true,
  });

  const [fetching, setFetching] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);

  // Selected context when jumping between tabs
  const [coordBookingId, setCoordBookingId] = useState<string>("");
  const [docBookingFilter, setDocBookingFilter] = useState<string>("all");
  const [supportBookingId, setSupportBookingId] = useState<string>("");

  // Customer Profile edit state
  const [profileForm, setProfileForm] = useState({
    full_name: "",
    phone: "",
    city: "Bengaluru",
    address: "",
  });

  async function refreshData() {
    if (!user || !supabase) return;
    setFetching(true);
    try {
      const [
        { data: cust },
        { data: prof },
        { data: bData },
        { data: fData },
        { data: tData },
        { data: sData },
        { data: invData },
        { data: payData },
        { data: notifData },
      ] = await Promise.all([
        supabase.from("customers").select("*").eq("auth_user_id", user.id).maybeSingle(),
        supabase.from("profiles").select("id, full_name, phone, city").eq("auth_user_id", user.id).maybeSingle(),
        supabase.from("bookings").select("*").order("created_at", { ascending: false }).limit(60),
        supabase.from("family_members").select("*").order("created_at", { ascending: false }),
        supabase.from("support_tickets").select("*").order("created_at", { ascending: false }),
        supabase.from("services").select("*").eq("is_active", true).order("title"),
        supabase.from("invoices").select("*").order("issued_at", { ascending: false }),
        supabase.from("payments").select("*").order("created_at", { ascending: false }),
        supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50),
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
      if (prof?.id) {
        setProfileId(prof.id);
        const { data: prefsRow } = await supabase
          .from("notification_preferences")
          .select("*")
          .eq("profile_id", prof.id)
          .maybeSingle();
        if (prefsRow) {
          setNotifPrefs({
            in_app_enabled: Boolean(prefsRow.in_app_enabled),
            email_enabled: Boolean(prefsRow.email_enabled),
            whatsapp_enabled: Boolean(prefsRow.whatsapp_enabled),
          });
        }
      }

      const safeBookings = bData || [];
      setBookings(safeBookings);
      setFamily(fData || []);
      setTickets(tData || []);
      setServices(sData || []);
      setInvoices(invData || []);
      setPayments(payData || []);
      setNotifications(notifData || []);

      if (safeBookings.length > 0) {
        const ids = safeBookings.slice(0, 10).map((b: any) => b.booking_id);
        const { data: hist } = await supabase
          .from("booking_status_history")
          .select("*")
          .in("booking_id", ids)
          .order("timestamp", { ascending: false })
          .limit(10);
        setRecentHistory(hist || []);
      } else {
        setRecentHistory([]);
      }
    } finally {
      setFetching(false);
    }
  }

  useEffect(() => {
    refreshData();
  }, [user]);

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
        .update({
          full_name: profileForm.full_name,
          phone: profileForm.phone,
          city: profileForm.city,
          address: profileForm.address,
        })
        .eq("customer_id", customerId);
    }
    if (pErr) setFeedbackMsg(`Error saving profile: ${pErr.message}`);
    else {
      setFeedbackMsg("Customer profile & primary address saved.");
      await refreshData();
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6EDE5]">
        <Loader2 className="size-7 animate-spin text-[#344C42]" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;

  const unreadCount = notifications.filter((n) => !n.read_at).length;
  const displayName =
    profileForm.full_name || user.user_metadata?.full_name || user.email?.split("@")[0] || "Family Member";

  const navItems: Array<{
    id: CustomerTabId;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "services", label: "Explore Services", icon: Compass },
    { id: "bookings", label: "My Bookings", icon: CalendarCheck, badge: bookings.length },
    { id: "family", label: "Family Circle", icon: Users, badge: family.filter((m) => m.is_active !== false).length },
    { id: "coordination", label: "Care Coordination", icon: UserCheck },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
    { id: "profile", label: "Profile & Address", icon: UserCircle2 },
    { id: "support", label: "Help & Support", icon: LifeBuoy, badge: tickets.length },
  ];

  return (
    <div className="min-h-screen bg-[#F6EDE5] text-[#302B2B] flex flex-col">
      {/* Top South-India Utility Strip */}
      <div className="bg-[#344C42] text-[#F6EDE5] text-[11px] px-4 sm:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-emerald-400 inline-block" />
          <span>Active South India Desks: Bengaluru · Chennai · Hyderabad · Coimbatore</span>
        </div>
        <div className="flex items-center gap-4">
          <a href="tel:+918825493949" className="inline-flex items-center gap-1 hover:underline">
            <Phone className="size-3" /> 24/7 Care Desk: +91 88254 93949
          </a>
          <a href={APP_CONFIG.websiteUrl} className="inline-flex items-center gap-1 text-[#D9A94D] hover:text-white">
            Visit LifeSakhi <ExternalLink className="size-3" />
          </a>
        </div>
      </div>

      {/* Branded Header */}
      <header className="bg-[#FFFDFB]/95 backdrop-blur border-b border-[#E2D5C8] px-4 sm:px-8 py-3.5 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-[#344C42] text-[#F6EDE5] grid place-items-center font-display font-bold text-lg shadow-xs">
              L
            </div>
            <div>
              <a
                href={APP_CONFIG.websiteUrl}
                className="font-display text-xl font-semibold tracking-tight text-[#302B2B] hover:text-[#344C42]"
              >
                LifeSakhi <span className="text-[#5C5552] font-normal">|</span>{" "}
                <span className="text-[#344C42]">Customer</span>
              </a>
              <p className="text-[11px] text-[#5C5552]">LifeSakhi Family Care Management Workspace</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/booking"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-4 py-2 text-xs font-semibold shadow-xs transition-colors"
            >
              <PlusCircle className="size-4" /> Book Care
            </Link>
            <button
              type="button"
              onClick={() => setPwModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCCEC0] bg-white hover:bg-[#F6EDE5] px-3.5 py-2 text-xs font-medium text-[#302B2B]"
              title="Change Password"
            >
              <KeyRound className="size-3.5 text-[#344C42]" />
              <span className="hidden sm:inline">Password</span>
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DCCEC0] bg-white hover:bg-[#F6EDE5] px-3.5 py-2 text-xs font-medium text-[#302B2B]"
            >
              <LogOut className="size-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />

      {/* Main Workspace Grid */}
      <div className="max-w-7xl w-full mx-auto flex-1 px-4 sm:px-8 py-6 grid lg:grid-cols-[248px_1fr] gap-6">
        <aside className="space-y-4">
          <nav
            aria-label="Customer workspace modules"
            className="card-soft p-2.5 flex lg:flex-col gap-1 overflow-x-auto"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    active ? "bg-[#344C42] text-white" : "text-[#302B2B] hover:bg-[#F6EDE5]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="size-4 shrink-0" />
                    {item.label}
                  </span>
                  {typeof item.badge === "number" && (
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full ${
                        active ? "bg-white/20 text-white" : "bg-[#EDE0D4] text-[#302B2B]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block card-soft p-4 bg-[#E4ECE7]/70 border-[#344C42]/20 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#344C42]">
              <ShieldCheck className="size-4" /> Verified Care Guarantee
            </div>
            <p className="text-[11px] text-[#5C5552] leading-relaxed">
              Every Saha companion is ID and police-screened, with clear scope boundaries between personal assistance and registered nursing.
            </p>
          </div>
        </aside>

        <main className="space-y-6 min-w-0">
          {feedbackMsg && (
            <div className="rounded-2xl bg-[#E4ECE7] border border-[#344C42]/25 px-4 py-3 text-xs font-medium text-[#344C42] flex justify-between items-center">
              <span>{feedbackMsg}</span>
              <button type="button" onClick={() => setFeedbackMsg(null)} className="underline text-[11px]">
                Dismiss
              </button>
            </div>
          )}

          {fetching && bookings.length === 0 ? (
            <div className="card-soft p-10 flex items-center justify-center gap-2 text-xs text-[#5C5552]">
              <Loader2 className="size-5 animate-spin text-[#344C42]" /> Syncing your LifeSakhi Family Care Workspace...
            </div>
          ) : (
            <>
              {tab === "overview" && (
                <AnalyticsAndOverviewSection
                  displayName={displayName}
                  bookings={bookings}
                  family={family.filter((m) => m.is_active !== false)}
                  payments={payments}
                  tickets={tickets}
                  recentHistory={recentHistory}
                  onNavigateTab={setTab}
                />
              )}

              {tab === "services" && (
                <ExploreServicesSection liveServices={services} websiteUrl={APP_CONFIG.websiteUrl} />
              )}

              {tab === "bookings" && (
                <BookingsModule
                  bookings={bookings}
                  family={family}
                  invoices={invoices}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                  onOpenCoordination={(bookingId) => {
                    setCoordBookingId(bookingId);
                    setTab("coordination");
                  }}
                  onOpenDocuments={(bookingId) => {
                    setDocBookingFilter(bookingId);
                    setTab("documents");
                  }}
                  onOpenSupportForBooking={(bookingId) => {
                    setSupportBookingId(bookingId);
                    setTab("support");
                  }}
                />
              )}

              {tab === "family" && (
                <FamilyCircleModule
                  customerId={customerId}
                  family={family}
                  bookings={bookings}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                />
              )}

              {tab === "coordination" && (
                <CareCoordinationModule
                  bookings={bookings}
                  selectedBookingId={coordBookingId}
                  customerId={customerId}
                  onSelectBookingId={setCoordBookingId}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                  onOpenSupportForBooking={(bookingId) => {
                    setSupportBookingId(bookingId);
                    setTab("support");
                  }}
                />
              )}

              {tab === "documents" && (
                <DocumentCentreModule
                  userId={user.id}
                  bookings={bookings}
                  invoices={invoices}
                  payments={payments}
                  initialBookingFilter={docBookingFilter}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                />
              )}

              {tab === "notifications" && (
                <NotificationCentreModule
                  profileId={profileId}
                  notifications={notifications}
                  preferences={notifPrefs}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                  onNavigateTab={setTab}
                />
              )}

              {tab === "profile" && (
                <section className="card-soft p-6 max-w-xl space-y-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
                      Account Settings
                    </span>
                    <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
                      Profile &amp; Primary Care Address
                    </h2>
                  </div>
                  <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                    <div>
                      <label className="font-semibold text-[#302B2B]">Full Name *</label>
                      <input
                        required
                        value={profileForm.full_name}
                        onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                        className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3.5"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="font-semibold text-[#302B2B]">Mobile Number</label>
                        <input
                          value={profileForm.phone}
                          onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                          className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3.5"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-[#302B2B]">Primary City</label>
                        <select
                          value={profileForm.city}
                          onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                          className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3"
                        >
                          <option value="Bengaluru">Bengaluru</option>
                          <option value="Chennai">Chennai</option>
                          <option value="Hyderabad">Hyderabad</option>
                          <option value="Coimbatore">Coimbatore</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="font-semibold text-[#302B2B]">Saved Primary Address</label>
                      <textarea
                        rows={3}
                        value={profileForm.address}
                        onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                        placeholder="House/Flat no., street, landmark"
                        className="mt-1 w-full rounded-xl border border-[#DCCEC0] bg-white p-3"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-6 h-10 font-semibold"
                    >
                      Save Profile Details
                    </button>
                  </form>
                </section>
              )}

              {tab === "support" && (
                <CareSupportModule
                  userId={user.id}
                  profileId={profileId}
                  bookings={bookings}
                  tickets={tickets}
                  initialBookingId={supportBookingId}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

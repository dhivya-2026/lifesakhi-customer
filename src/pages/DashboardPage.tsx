import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  Award,
  Bell,
  CalendarCheck,
  ChevronDown,
  Compass,
  ExternalLink,
  FileText,
  Home,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  PlusCircle,
  Share2,
  ShieldCheck,
  Star,
  TicketPercent,
  UserCheck,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase, APP_CONFIG } from "../lib/supabase";
import { type SupportedLanguage } from "../lib/i18n";
import { ChangePasswordModal } from "../components/ChangePasswordModal";
import { DashboardSkeleton } from "../components/customer/StatusBadge";
import {
  AnalyticsAndOverviewSection,
  type CustomerTabId,
} from "../components/customer/AnalyticsAndOverviewSection";
import { ExploreServicesSection } from "../components/customer/ExploreServicesSection";
import {
  BookingsModule,
  CareCoordinationModule,
  type BookingFilterKey,
} from "../components/customer/BookingsAndCoordinationModule";
import { FamilyCircleModule } from "../components/customer/FamilyCircleModule";
import {
  DocumentCentreModule,
  NotificationCentreModule,
} from "../components/customer/DocumentsAndNotificationsModule";
import { CareSupportModule } from "../components/customer/CareSupportModule";
import { ProfileAndAddressModule } from "../components/customer/ProfileAndAddressModule";
import {
  CustomerComplaintsModule,
  CustomerFeedbackModule,
} from "../components/customer/FeedbackAndComplaintsModule";
import {
  MyReferralsModule,
  MyRewardsModule,
  MyVouchersModule,
} from "../components/customer/VouchersRewardsReferralsModule";

const LANG_STORAGE_KEY = "lifesakhi_customer_lang_v1";

export function DashboardPage() {
  const { user, loading, signOut } = useAuth();
  const [tab, setTab] = useState<CustomerTabId>("overview");
  const [bookingsFilter, setBookingsFilter] = useState<BookingFilterKey>("all");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);

  const [customerId, setCustomerId] = useState<string>("");
  const [profileId, setProfileId] = useState<string>("");
  const [customerRow, setCustomerRow] = useState<any>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [family, setFamily] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [recentHistory, setRecentHistory] = useState<any[]>([]);
  const [customerFeedback, setCustomerFeedback] = useState<any[]>([]);
  const [feedbackRequests, setFeedbackRequests] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [complaintUpdates, setComplaintUpdates] = useState<any[]>([]);
  const [activeVouchers, setActiveVouchers] = useState<any[]>([]);
  const [customerVouchers, setCustomerVouchers] = useState<any[]>([]);
  const [voucherRedemptions, setVoucherRedemptions] = useState<any[]>([]);
  const [rewardWallet, setRewardWallet] = useState<any | null>(null);
  const [rewardTx, setRewardTx] = useState<any[]>([]);
  const [customerReferrals, setCustomerReferrals] = useState<any[]>([]);
  const [smartOffers, setSmartOffers] = useState<{ segments: string[]; offers: any[] }>({
    segments: [],
    offers: [],
  });
  const [notifPrefs, setNotifPrefs] = useState({
    in_app_enabled: true,
    email_enabled: true,
    whatsapp_enabled: true,
  });

  const [language, setLanguage] = useState<SupportedLanguage>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === "ta" || saved === "kn" || saved === "te" || saved === "en") return saved;
    } catch {
      // ignore storage errors
    }
    return "en";
  });

  const [fetching, setFetching] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);

  const [coordBookingId, setCoordBookingId] = useState<string>("");
  const [docBookingFilter, setDocBookingFilter] = useState<string>("all");
  const [supportBookingId, setSupportBookingId] = useState<string>("");

  const [profileForm, setProfileForm] = useState({
    full_name: "",
    phone: "",
    city: "Bengaluru",
    address: "",
  });

  function updateLanguage(nextLang: SupportedLanguage) {
    setLanguage(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore
    }
  }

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
        { data: fbData },
        { data: fbReqData },
        { data: compData },
        { data: compUpdData },
        { data: vouchData },
        { data: cvData },
        { data: vrData },
        { data: rwData },
        { data: rtxData },
        { data: refData },
        { data: smartData },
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
        supabase.from("customer_feedback").select("*").order("created_at", { ascending: false }),
        supabase.from("feedback_requests").select("*").order("created_at", { ascending: false }),
        supabase.from("complaints").select("*").order("created_at", { ascending: false }),
        supabase.from("complaint_updates").select("*").order("created_at", { ascending: true }),
        supabase.from("vouchers").select("*").eq("is_active", true).order("created_at", { ascending: false }),
        supabase.from("customer_vouchers").select("*, vouchers(*)").order("assigned_at", { ascending: false }),
        supabase.from("voucher_redemptions").select("*").order("created_at", { ascending: false }),
        supabase.from("customer_reward_wallets").select("*").maybeSingle(),
        supabase.from("reward_transactions").select("*").order("created_at", { ascending: false }).limit(60),
        supabase.from("customer_referrals").select("*").order("created_at", { ascending: false }),
        supabase.rpc("get_customer_smart_offers"),
      ]);

      // Auto-attribute signup referral code cleanly once if present
      const signupRefCode = user.user_metadata?.referral_code;
      if (signupRefCode && cust?.customer_id && !cust.referred_by_customer_id) {
        await supabase.rpc("attribute_customer_referral", { p_referral_code: String(signupRefCode) });
      }

      setCustomerFeedback(fbData || []);
      setFeedbackRequests(fbReqData || []);
      setComplaints(compData || []);
      setComplaintUpdates(compUpdData || []);
      setActiveVouchers(vouchData || []);
      setCustomerVouchers(cvData || []);
      setVoucherRedemptions(vrData || []);
      setRewardWallet(rwData || null);
      setRewardTx(rtxData || []);
      setCustomerReferrals(refData || []);
      if (smartData && typeof smartData === "object") {
        setSmartOffers({
          segments: Array.isArray(smartData.segments) ? smartData.segments : [],
          offers: Array.isArray(smartData.offers) ? smartData.offers : [],
        });
      }

      if (cust?.customer_id) {
        setCustomerId(cust.customer_id);
        setCustomerRow(cust);
        setProfileForm({
          full_name: cust.full_name || prof?.full_name || "",
          phone: cust.phone || prof?.phone || "",
          city: cust.city || prof?.city || "Bengaluru",
          address: cust.address || "",
        });
        const prefLang = cust.preferences?.preferred_language;
        if (prefLang === "en" || prefLang === "ta" || prefLang === "kn" || prefLang === "te") {
          setLanguage(prefLang);
        }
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
        const ids = safeBookings.slice(0, 12).map((b: any) => b.booking_id);
        const { data: hist } = await supabase
          .from("booking_status_history")
          .select("*")
          .in("booking_id", ids)
          .order("timestamp", { ascending: false })
          .limit(15);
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
  const initials = displayName
    .split(" ")
    .map((p: string) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navGroups: Array<{
    groupLabel: string;
    items: Array<{ id: CustomerTabId; label: string; icon: React.ElementType; badge?: number }>;
  }> = [
    {
      groupLabel: "MY WORKSPACE",
      items: [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "services", label: "Explore Services", icon: Compass },
        { id: "bookings", label: "My Bookings", icon: CalendarCheck, badge: bookings.length },
      ],
    },
    {
      groupLabel: "FAMILY & CARE",
      items: [
        { id: "family", label: "Family Circle", icon: Users, badge: family.filter((m) => m.is_active !== false).length },
        { id: "coordination", label: "Care Coordination", icon: UserCheck },
        { id: "documents", label: "Documents", icon: FileText },
      ],
    },
    {
      groupLabel: "ENGAGEMENT & REWARDS",
      items: [
        { id: "vouchers", label: "My Vouchers", icon: TicketPercent, badge: activeVouchers.length },
        { id: "rewards", label: "My Rewards", icon: Award },
        { id: "referrals", label: "Sakhi Share", icon: Share2, badge: customerReferrals.length },
        { id: "feedback", label: "My Feedback", icon: Star, badge: feedbackRequests.filter((r) => r.status === "pending").length },
        { id: "complaints", label: "My Complaints", icon: MessageSquareWarning, badge: complaints.length },
      ],
    },
    {
      groupLabel: "ACCOUNT & SUPPORT",
      items: [
        { id: "notifications", label: "Notifications", icon: Bell, badge: unreadCount },
        { id: "profile", label: "Profile & Address", icon: UserCircle2 },
        { id: "support", label: "Help & Support", icon: LifeBuoy, badge: tickets.length },
      ],
    },
  ];

  function selectTab(nextTab: CustomerTabId) {
    setTab(nextTab);
    setMobileMenuOpen(false);
    setNotifPopoverOpen(false);
    setProfileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#F6EDE5] text-[#302B2B] flex flex-col pb-16 md:pb-0">
      {/* Top South-India Utility Strip */}
      <div className="bg-[#344C42] text-[#F6EDE5] text-[11px] px-4 sm:px-8 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-emerald-400 inline-block" />
          <span className="truncate">Active South India Desks: Bengaluru · Chennai · Hyderabad · Coimbatore</span>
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

      {/* Compact Branded Header */}
      <header className="bg-[#FFFDFB]/95 backdrop-blur border-b border-[#E2D5C8] px-4 sm:px-6 py-3 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Open workspace navigation"
              className="md:hidden size-9 rounded-xl border border-[#DCCEC0] bg-white grid place-items-center text-[#302B2B]"
            >
              {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
            <div className="size-9 rounded-full bg-[#344C42] text-[#F6EDE5] grid place-items-center font-display font-bold text-base shadow-xs">
              L
            </div>
            <div>
              <a
                href={APP_CONFIG.websiteUrl}
                className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#302B2B] hover:text-[#344C42]"
              >
                LifeSakhi <span className="text-[#5C5552] font-normal">|</span>{" "}
                <span className="text-[#344C42]">Customer</span>
              </a>
              <p className="hidden sm:block text-[11px] text-[#5C5552]">
                Personal Care Management Workspace
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 relative">
            <Link
              to="/booking"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-4 py-2 text-xs font-semibold shadow-xs transition-colors"
            >
              <PlusCircle className="size-4" /> Book Care
            </Link>

            {/* Notification Bell + Unread Indicator */}
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications (${unreadCount} unread)`}
                onClick={() => {
                  setNotifPopoverOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                className="relative size-9 rounded-full border border-[#DCCEC0] bg-white hover:bg-[#F6EDE5] grid place-items-center text-[#302B2B]"
              >
                <Bell className="size-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#B9583F] text-white text-[10px] font-bold grid place-items-center px-1">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl border border-[#E2D5C8] bg-[#FFFDFB] shadow-xl p-4 space-y-3 z-40 text-xs">
                  <div className="flex items-center justify-between border-b border-[#EDE0D4] pb-2">
                    <span className="font-bold text-[#302B2B]">Notifications ({unreadCount} unread)</span>
                    <button
                      type="button"
                      onClick={() => selectTab("notifications")}
                      className="text-[#344C42] font-semibold hover:underline"
                    >
                      Open Centre &rarr;
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-[#5C5552]">No recent alerts yet.</p>
                  ) : (
                    <ul className="space-y-2 max-h-56 overflow-y-auto">
                      {notifications.slice(0, 4).map((n) => (
                        <li
                          key={n.id}
                          className={`rounded-xl p-2.5 ${n.read_at ? "bg-[#F6EDE5]/40" : "bg-[#E4ECE7]/55"}`}
                        >
                          <p className="font-semibold text-[#302B2B]">{n.title}</p>
                          <p className="text-[#5C5552] line-clamp-2">{n.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Customer Profile & Account Dropdown (Password Management moved here) */}
            <div className="relative">
              <button
                type="button"
                aria-label="Open account menu"
                aria-expanded={profileMenuOpen}
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifPopoverOpen(false);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[#DCCEC0] bg-white hover:bg-[#F6EDE5] pl-1.5 pr-3 py-1 text-xs font-semibold text-[#302B2B]"
              >
                <span className="size-7 rounded-full bg-[#344C42] text-white grid place-items-center text-[11px] font-bold">
                  {initials || "LS"}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{displayName}</span>
                <ChevronDown className="size-3.5 text-[#5C5552]" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E2D5C8] bg-[#FFFDFB] shadow-xl py-2 z-40 text-xs">
                  <div className="px-4 py-2 border-b border-[#EDE0D4]">
                    <p className="font-semibold text-[#302B2B] truncate">{displayName}</p>
                    <p className="text-[11px] text-[#5C5552] truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTab("profile")}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#F6EDE5] flex items-center gap-2.5"
                  >
                    <UserCircle2 className="size-4 text-[#344C42]" /> Profile Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("profile")}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#F6EDE5] flex items-center gap-2.5"
                  >
                    <MapPin className="size-4 text-[#B9583F]" /> Saved Addresses
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setPwModalOpen(true);
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#F6EDE5] flex items-center gap-2.5"
                  >
                    <KeyRound className="size-4 text-[#344C42]" /> Change Password
                  </button>
                  <div className="border-t border-[#EDE0D4] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={() => signOut()}
                      className="w-full px-4 py-2.5 text-left hover:bg-red-50 text-red-700 font-semibold flex items-center gap-2.5"
                    >
                      <LogOut className="size-4" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <ChangePasswordModal open={pwModalOpen} onClose={() => setPwModalOpen(false)} />

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40 bg-black/40" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="w-72 max-w-[85vw] h-full bg-[#FFFDFB] border-r border-[#E2D5C8] p-4 overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EDE0D4] pb-3">
              <span className="font-display text-lg font-semibold text-[#344C42]">Workspace Menu</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="text-xs text-[#5C5552]">
                Close
              </button>
            </div>
            {navGroups.map((group) => (
              <div key={group.groupLabel} className="space-y-1">
                <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-[#742F43]">
                  {group.groupLabel}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold ${
                        active ? "bg-[#344C42] text-white" : "text-[#302B2B] hover:bg-[#F6EDE5]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="size-4" /> {item.label}
                      </span>
                      {typeof item.badge === "number" && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EDE0D4] text-[#302B2B]">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Workspace Grid */}
      <div
        className={`max-w-7xl w-full mx-auto flex-1 px-4 sm:px-6 py-6 grid gap-6 ${
          sidebarCollapsed ? "md:grid-cols-[76px_1fr]" : "md:grid-cols-[248px_1fr]"
        }`}
      >
        {/* Collapsible Grouped Desktop Sidebar */}
        <aside className="hidden md:block space-y-4">
          <div className="card-soft p-2.5 space-y-4">
            <div className="flex items-center justify-between px-2 pt-1">
              {!sidebarCollapsed && (
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#5C5552]">
                  Navigation
                </span>
              )}
              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                className="size-7 rounded-lg hover:bg-[#F6EDE5] grid place-items-center text-[#5C5552] ml-auto"
              >
                {sidebarCollapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
              </button>
            </div>

            <nav aria-label="Customer workspace modules" className="space-y-4">
              {navGroups.map((group) => (
                <div key={group.groupLabel} className="space-y-1">
                  {!sidebarCollapsed && (
                    <p className="px-2.5 text-[10px] font-bold uppercase tracking-widest text-[#742F43]">
                      {group.groupLabel}
                    </p>
                  )}
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTab(item.id)}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={`w-full flex items-center ${
                          sidebarCollapsed ? "justify-center" : "justify-between"
                        } gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                          active ? "bg-[#344C42] text-white" : "text-[#302B2B] hover:bg-[#F6EDE5]"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="size-4 shrink-0" />
                          {!sidebarCollapsed && <span>{item.label}</span>}
                        </span>
                        {!sidebarCollapsed && typeof item.badge === "number" && (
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
                </div>
              ))}
            </nav>
          </div>

          {!sidebarCollapsed && (
            <div className="card-soft p-3.5 bg-[#E4ECE7]/70 border-[#344C42]/20 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#344C42]">
                <ShieldCheck className="size-4 shrink-0" /> Verified Care Guarantee
              </div>
              <p className="text-[11px] text-[#5C5552] leading-snug">
                Sahas are ID &amp; police-screened, keeping non-clinical assistance clearly separated from registered nursing.
              </p>
            </div>
          )}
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
            <DashboardSkeleton />
          ) : (
            <>
              {tab === "overview" && (
                <AnalyticsAndOverviewSection
                  displayName={displayName}
                  language={language}
                  bookings={bookings}
                  family={family.filter((m) => m.is_active !== false)}
                  invoices={invoices}
                  payments={payments}
                  tickets={tickets}
                  recentHistory={recentHistory}
                  rewardBalanceInr={Number(rewardWallet?.available_balance_inr || 0)}
                  activeVouchersCount={activeVouchers.length}
                  pendingFeedbackCount={
                    feedbackRequests.filter((r) => r.status === "pending").length +
                    bookings.filter(
                      (b) =>
                        ["completed", "in_progress", "assigned", "saha_accepted"].includes(b.booking_status) &&
                        !customerFeedback.some((f) => f.booking_id === b.booking_id)
                    ).length
                  }
                  onNavigateTab={selectTab}
                  onOpenBookingsFilter={(nextFilter) => {
                    setBookingsFilter(nextFilter);
                    selectTab("bookings");
                  }}
                  onOpenCoordination={(bookingId) => {
                    setCoordBookingId(bookingId);
                    selectTab("coordination");
                  }}
                  onOpenSupportForBooking={(bookingId) => {
                    setSupportBookingId(bookingId);
                    selectTab("support");
                  }}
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
                  initialFilter={bookingsFilter}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                  onOpenCoordination={(bookingId) => {
                    setCoordBookingId(bookingId);
                    selectTab("coordination");
                  }}
                  onOpenDocuments={(bookingId) => {
                    setDocBookingFilter(bookingId);
                    selectTab("documents");
                  }}
                  onOpenSupportForBooking={(bookingId) => {
                    setSupportBookingId(bookingId);
                    selectTab("support");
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
                    selectTab("support");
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
                  onNavigateTab={selectTab}
                />
              )}

              {tab === "profile" && (
                <ProfileAndAddressModule
                  userId={user.id}
                  userEmail={user.email || ""}
                  customerId={customerId}
                  profileId={profileId}
                  customerRow={customerRow}
                  profileForm={profileForm}
                  notifPrefs={notifPrefs}
                  language={language}
                  onChangeLanguage={updateLanguage}
                  onOpenPasswordModal={() => setPwModalOpen(true)}
                  onSignOut={signOut}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                />
              )}

              {tab === "vouchers" && (
                <MyVouchersModule
                  activeVouchers={activeVouchers}
                  customerVouchers={customerVouchers}
                  redemptions={voucherRedemptions}
                  smartOffers={smartOffers}
                />
              )}

              {tab === "rewards" && (
                <MyRewardsModule wallet={rewardWallet} transactions={rewardTx} />
              )}

              {tab === "referrals" && (
                <MyReferralsModule
                  customerRow={customerRow}
                  referrals={customerReferrals}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                />
              )}

              {tab === "feedback" && (
                <CustomerFeedbackModule
                  bookings={bookings}
                  feedbackList={customerFeedback}
                  feedbackRequests={feedbackRequests}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                />
              )}

              {tab === "complaints" && (
                <CustomerComplaintsModule
                  bookings={bookings}
                  complaints={complaints}
                  complaintUpdates={complaintUpdates}
                  onRefresh={refreshData}
                  onFeedbackMsg={setFeedbackMsg}
                />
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

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFDFB]/95 backdrop-blur border-t border-[#E2D5C8] px-2 py-1.5 grid grid-cols-5 gap-1 text-[10px] font-semibold"
      >
        <button
          type="button"
          onClick={() => selectTab("overview")}
          className={`flex flex-col items-center py-1 rounded-xl ${
            tab === "overview" ? "text-[#344C42]" : "text-[#5C5552]"
          }`}
        >
          <Home className="size-4 mb-0.5" /> Home
        </button>
        <button
          type="button"
          onClick={() => selectTab("bookings")}
          className={`flex flex-col items-center py-1 rounded-xl ${
            tab === "bookings" ? "text-[#344C42]" : "text-[#5C5552]"
          }`}
        >
          <CalendarCheck className="size-4 mb-0.5" /> Bookings
        </button>
        <Link
          to="/booking"
          className="flex flex-col items-center justify-center rounded-xl bg-[#B9583F] text-white py-1 shadow-xs"
        >
          <PlusCircle className="size-4 mb-0.5" /> Book Care
        </Link>
        <button
          type="button"
          onClick={() => selectTab("family")}
          className={`flex flex-col items-center py-1 rounded-xl ${
            tab === "family" ? "text-[#344C42]" : "text-[#5C5552]"
          }`}
        >
          <Users className="size-4 mb-0.5" /> Family
        </button>
        <button
          type="button"
          onClick={() => selectTab("profile")}
          className={`flex flex-col items-center py-1 rounded-xl ${
            tab === "profile" ? "text-[#344C42]" : "text-[#5C5552]"
          }`}
        >
          <UserCircle2 className="size-4 mb-0.5" /> Profile
        </button>
      </nav>
    </div>
  );
}

import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { CalendarCheck, Users, LifeBuoy, LogOut, PlusCircle, Loader2, XCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export function DashboardPage() {
  const { user, loading, signOut } = useAuth();
  const [tab, setTab] = useState<"bookings" | "family" | "support">("bookings");
  const [customerId, setCustomerId] = useState<string>("");
  const [profileId, setProfileId] = useState<string>("");
  const [bookings, setBookings] = useState<any[]>([]);
  const [family, setFamily] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [fetching, setFetching] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [famForm, setFamForm] = useState({ full_name: "", relationship: "Mother", age: "", primary_language: "Tamil", mobility_level: "independent" });
  const [ticketForm, setTicketForm] = useState({ subject: "", description: "", booking_id: "" });

  async function refreshData() {
    if (!user || !supabase) return;
    setFetching(true);
    try {
      const [{ data: cust }, { data: prof }, { data: bData }, { data: fData }, { data: tData }] = await Promise.all([
        supabase.from("customers").select("customer_id").eq("auth_user_id", user.id).maybeSingle(),
        supabase.from("profiles").select("id").eq("auth_user_id", user.id).maybeSingle(),
        supabase.from("bookings").select("*").order("created_at", { ascending: false }).limit(30),
        supabase.from("family_members").select("*").order("created_at", { ascending: false }),
        supabase.from("support_tickets").select("*").order("created_at", { ascending: false }),
      ]);
      if (cust?.customer_id) setCustomerId(cust.customer_id);
      if (prof?.id) setProfileId(prof.id);
      setBookings(bData || []);
      setFamily(fData || []);
      setTickets(tData || []);
    } finally {
      setFetching(false);
    }
  }

  useEffect(() => {
    refreshData();
  }, [user]);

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
      setFeedbackMsg("Family member saved.");
      await refreshData();
    }
  }

  async function handleCancelBooking(bookingId: string) {
    if (!supabase) return;
    const { error } = await supabase
      .from("bookings")
      .update({ booking_status: "cancelled", cancellation_reason: "Cancelled by customer", updated_at: new Date().toISOString() })
      .eq("booking_id", bookingId);
    if (!error) {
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
      priority: "normal",
      status: "open",
    });
    if (error) setFeedbackMsg(`Error: ${error.message}`);
    else {
      setTicketForm({ subject: "", description: "", booking_id: "" });
      setFeedbackMsg(`Support ticket ${ticketCode} created.`);
      await refreshData();
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="size-6 animate-spin text-emerald-700" /></div>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-stone-200 px-4 sm:px-8 py-4 flex items-center justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">LifeSakhi Customer App</span>
          <h1 className="text-lg font-bold text-slate-900">Welcome, {user.user_metadata?.full_name || user.email}</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/booking" className="inline-flex items-center gap-1.5 rounded-xl bg-[#c2410c] text-white px-4 py-2 text-xs font-semibold hover:bg-[#9a3412]">
            <PlusCircle className="size-4" /> New Booking
          </Link>
          <button onClick={() => signOut()} className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-stone-50">
            <LogOut className="size-3.5" /> Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-8 space-y-6">
        {feedbackMsg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">{feedbackMsg}</div>}

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-5">
            <div className="text-xs text-slate-500 flex items-center gap-1.5"><CalendarCheck className="size-4 text-emerald-700" /> Bookings</div>
            <div className="text-2xl font-bold mt-1">{bookings.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-5">
            <div className="text-xs text-slate-500 flex items-center gap-1.5"><Users className="size-4 text-emerald-700" /> Family Beneficiaries</div>
            <div className="text-2xl font-bold mt-1">{family.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-5">
            <div className="text-xs text-slate-500 flex items-center gap-1.5"><LifeBuoy className="size-4 text-sky-700" /> Support Tickets</div>
            <div className="text-2xl font-bold mt-1">{tickets.length}</div>
          </div>
        </div>

        <div className="flex gap-2">
          {(["bookings", "family", "support"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-xl text-xs font-semibold capitalize ${tab === t ? "bg-emerald-800 text-white" : "bg-white border border-stone-200 text-slate-700"}`}>
              {t === "family" ? "Family Members" : t === "support" ? "Support Tickets" : "My Bookings"}
            </button>
          ))}
        </div>

        {tab === "bookings" && (
          <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Your Bookings</h2>
            {fetching ? <p className="text-xs text-slate-500">Loading...</p> : bookings.length === 0 ? (
              <p className="text-xs text-slate-500">No bookings yet. Click &ldquo;New Booking&rdquo; to schedule care.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-stone-200 text-slate-500">
                    <tr><th className="py-2 pr-3">ID</th><th className="pr-3">Service</th><th className="pr-3">City</th><th className="pr-3">Start</th><th className="pr-3">Assigned Saha</th><th className="pr-3">Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.booking_id} className="border-b border-stone-100">
                        <td className="py-2.5 pr-3 font-mono font-semibold">{b.booking_id}</td>
                        <td className="pr-3">{b.service_category}</td>
                        <td className="pr-3">{b.city}</td>
                        <td className="pr-3">{b.start_date}</td>
                        <td className="pr-3">{b.assigned_attendant_name || "Awaiting allocation"}</td>
                        <td className="pr-3 capitalize font-semibold text-emerald-800">{b.booking_status}</td>
                        <td>
                          {["submitted", "under_review", "requested", "confirmed"].includes(b.booking_status) && (
                            <button onClick={() => handleCancelBooking(b.booking_id)} className="inline-flex items-center gap-1 text-red-700 hover:underline">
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
        )}

        {tab === "family" && (
          <section className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
              <h2 className="text-sm font-bold">Add Care Recipient / Family Member</h2>
              <form onSubmit={handleAddFamily} className="space-y-3 text-xs">
                <input required value={famForm.full_name} onChange={(e) => setFamForm({ ...famForm, full_name: e.target.value })} placeholder="Full Name *" className="w-full h-10 rounded-xl border border-stone-300 px-3" />
                <div className="grid grid-cols-2 gap-2">
                  <select value={famForm.relationship} onChange={(e) => setFamForm({ ...famForm, relationship: e.target.value })} className="h-10 rounded-xl border border-stone-300 px-3">
                    <option>Mother</option><option>Father</option><option>Grandparent</option><option>Spouse</option><option>Child</option><option>Self</option>
                  </select>
                  <input type="number" value={famForm.age} onChange={(e) => setFamForm({ ...famForm, age: e.target.value })} placeholder="Age" className="h-10 rounded-xl border border-stone-300 px-3" />
                </div>
                <input value={famForm.primary_language} onChange={(e) => setFamForm({ ...famForm, primary_language: e.target.value })} placeholder="Preferred Language" className="w-full h-10 rounded-xl border border-stone-300 px-3" />
                <button type="submit" className="w-full h-10 rounded-xl bg-emerald-700 text-white font-semibold">Save Family Member</button>
              </form>
            </div>
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
              <h2 className="text-sm font-bold">Saved Family Members ({family.length})</h2>
              {family.length === 0 ? <p className="text-xs text-slate-500">No family profiles added yet.</p> : (
                <ul className="space-y-2 text-xs">
                  {family.map((m) => (
                    <li key={m.member_id} className="p-3 rounded-xl bg-stone-50 flex justify-between">
                      <div><strong>{m.full_name}</strong> · {m.relationship} {m.age ? `(${m.age}y)` : ""}</div>
                      <span className="text-slate-500">{m.primary_language}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {tab === "support" && (
          <section className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
              <h2 className="text-sm font-bold">Raise Support Request</h2>
              <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
                <input required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} placeholder="Subject *" className="w-full h-10 rounded-xl border border-stone-300 px-3" />
                <textarea required rows={3} value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} placeholder="Describe your request or issue *" className="w-full rounded-xl border border-stone-300 p-3" />
                <button type="submit" className="w-full h-10 rounded-xl bg-sky-700 text-white font-semibold">Submit Ticket</button>
              </form>
            </div>
            <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
              <h2 className="text-sm font-bold">Your Support Tickets ({tickets.length})</h2>
              {tickets.length === 0 ? <p className="text-xs text-slate-500">No open support tickets.</p> : (
                <ul className="space-y-2 text-xs">
                  {tickets.map((t) => (
                    <li key={t.id} className="p-3 rounded-xl bg-stone-50 flex justify-between">
                      <div><strong className="font-mono">{t.ticket_code}</strong> — {t.subject}</div>
                      <span className="uppercase font-semibold text-emerald-700">{t.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

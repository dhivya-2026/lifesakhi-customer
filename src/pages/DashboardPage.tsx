import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { CalendarCheck, Users, CreditCard, LifeBuoy, LogOut, PlusCircle, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";

export function DashboardPage() {
  const { user, loading, signOut } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [family, setFamily] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!user || !supabase) {
      setFetching(false);
      return;
    }

    (async () => {
      try {
        const [{ data: bData }, { data: fData }, { data: pData }] = await Promise.all([
          supabase.from("bookings").select("*").order("created_at", { ascending: false }).limit(20),
          supabase.from("family_members").select("*").order("created_at", { ascending: false }),
          supabase.from("payments").select("*").order("created_at", { ascending: false }),
        ]);
        setBookings(bData || []);
        setFamily(fData || []);
        setPayments(pData || []);
      } finally {
        setFetching(false);
      }
    })();
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="size-6 animate-spin text-emerald-700" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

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
        <div className="grid sm:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-5">
            <div className="text-xs text-slate-500 flex items-center gap-1.5"><CalendarCheck className="size-4 text-emerald-700" /> Bookings</div>
            <div className="text-2xl font-bold mt-1">{bookings.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-5">
            <div className="text-xs text-slate-500 flex items-center gap-1.5"><Users className="size-4 text-emerald-700" /> Family Members</div>
            <div className="text-2xl font-bold mt-1">{family.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-5">
            <div className="text-xs text-slate-500 flex items-center gap-1.5"><CreditCard className="size-4 text-amber-700" /> Payments</div>
            <div className="text-2xl font-bold mt-1">{payments.length}</div>
          </div>
          <div className="bg-white rounded-2xl border border-stone-200 p-5">
            <div className="text-xs text-slate-500 flex items-center gap-1.5"><LifeBuoy className="size-4 text-sky-700" /> Support</div>
            <div className="text-sm font-semibold mt-2 text-emerald-800">24/7 Care Desk Active</div>
          </div>
        </div>

        <section className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Your Bookings</h2>
          {fetching ? (
            <p className="text-xs text-slate-500">Loading bookings...</p>
          ) : bookings.length === 0 ? (
            <p className="text-xs text-slate-500">No bookings yet. Click &ldquo;New Booking&rdquo; to schedule care.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-stone-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Booking ID</th>
                    <th className="py-2 pr-4">Service</th>
                    <th className="py-2 pr-4">City</th>
                    <th className="py-2 pr-4">Start Date</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b.booking_id} className="border-b border-stone-100">
                      <td className="py-2.5 pr-4 font-mono font-semibold">{b.booking_id}</td>
                      <td className="py-2.5 pr-4">{b.service_category}</td>
                      <td className="py-2.5 pr-4">{b.city}</td>
                      <td className="py-2.5 pr-4">{b.start_date}</td>
                      <td className="py-2.5 capitalize font-medium text-emerald-800">{b.booking_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

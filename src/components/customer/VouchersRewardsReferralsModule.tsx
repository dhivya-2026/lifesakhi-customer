import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  Check,
  Copy,
  Gift,
  HeartHandshake,
  Share2,
  Sparkles,
  Tag,
  TicketPercent,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { EmptyState, StatusBadge } from "./StatusBadge";

function formatInr(n: number) {
  return `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
}

export function MyVouchersModule({
  activeVouchers,
  customerVouchers,
  redemptions,
  smartOffers,
}: {
  activeVouchers: any[];
  customerVouchers: any[];
  redemptions: any[];
  smartOffers: { segments: string[]; offers: any[] };
}) {
  const [subTab, setSubTab] = useState<"available" | "redeemed" | "expired">("available");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const now = Date.now();
  const redeemedVoucherIds = new Set(
    customerVouchers.filter((cv) => cv.status === "redeemed").map((cv) => cv.voucher_id)
  );

  const availableList = activeVouchers.filter(
    (v) =>
      v.is_active &&
      (!v.expires_at || new Date(v.expires_at).getTime() >= now) &&
      !redeemedVoucherIds.has(v.id)
  );

  const expiredList = customerVouchers
    .filter((cv) => cv.status === "expired" || (cv.expires_at && new Date(cv.expires_at).getTime() < now))
    .map((cv) => ({ ...(cv.vouchers || {}), expires_at: cv.expires_at || cv.vouchers?.expires_at }));

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // fallback
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#302B2B]">
            My Vouchers &amp; Personalised Offers
          </h2>
          <p className="text-xs text-[#5C5552]">
            All offers are server-verified and managed transparently by LifeSakhi Operations.
          </p>
        </div>
        <div className="flex gap-1.5">
          {[
            { id: "available", label: `Available (${availableList.length})` },
            { id: "redeemed", label: `Redeemed (${redemptions.length})` },
            { id: "expired", label: `Expired (${expiredList.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3.5 py-2 rounded-full text-xs font-semibold border ${
                subTab === t.id
                  ? "bg-[#344C42] text-white border-[#344C42]"
                  : "bg-white text-[#5C5552] border-[#DCCEC0]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Personalised Offers Banner */}
      {smartOffers.offers.length > 0 && subTab === "available" && (
        <div className="card-soft p-5 bg-[#E4ECE7]/60 border-[#344C42]/20 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#344C42] uppercase tracking-wider">
            <Sparkles className="size-4 text-[#B9583F]" /> Matched for Your Family Profile
          </div>
          <p className="text-xs text-[#5C5552]">
            Active customer segments:{" "}
            {smartOffers.segments.map((s) => s.replace(/_/g, " ")).join(" · ") || "Standard Care"}
          </p>
        </div>
      )}

      {subTab === "available" && (
        <>
          {availableList.length === 0 ? (
            <EmptyState
              icon={<TicketPercent className="size-5" />}
              title="No active campaign vouchers right now"
              description="When LifeSakhi launches seasonal, care-plan, or loyalty offers applicable to your account, they will appear here ready to copy and apply at checkout."
              action={
                <Link
                  to="/booking"
                  className="inline-flex rounded-full bg-[#344C42] text-white px-5 py-2 text-xs font-semibold"
                >
                  Schedule Care
                </Link>
              }
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {availableList.map((v) => (
                <div
                  key={v.id}
                  className="card-soft p-5 flex flex-col justify-between space-y-4 border-[#E2D5C8] bg-[#FFFDFB]"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E4ECE7] text-[#344C42] text-[10px] font-bold">
                        {v.discount_type === "percentage"
                          ? `${v.discount_value}% OFF${v.max_discount_inr ? ` (up to ₹${v.max_discount_inr})` : ""}`
                          : `₹${v.discount_value} OFF`}
                      </span>
                      <StatusBadge status="available" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#302B2B]">{v.title}</h3>
                    <p className="text-xs text-[#5C5552]">{v.description}</p>
                    <div className="text-[11px] text-[#5C5552] space-y-0.5 pt-1">
                      <p>Min Booking: {formatInr(v.min_booking_value_inr)} · Min Days: {v.min_duration_days || 1}</p>
                      {v.new_customer_only && <p>• First-time customers only</p>}
                      {v.expires_at && <p>• Expires: {new Date(v.expires_at).toLocaleDateString()}</p>}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#EDE0D4] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => copyCode(v.code)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[#344C42]/40 bg-[#F6EDE5] px-3 py-1.5 font-mono text-xs font-bold text-[#344C42]"
                    >
                      {copiedCode === v.code ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      {v.code}
                    </button>
                    <Link
                      to={`/booking?voucher=${encodeURIComponent(v.code)}`}
                      className="rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-4 py-1.5 text-xs font-semibold"
                    >
                      Apply Now
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {subTab === "redeemed" && (
        <div className="card-soft p-5 space-y-3">
          {redemptions.length === 0 ? (
            <EmptyState
              icon={<Tag className="size-5" />}
              title="No voucher redemptions yet"
              description="Discount breakdowns from vouchers applied during checkout appear here."
            />
          ) : (
            redemptions.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/60 p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#302B2B]">
                    <span className="font-mono text-[#344C42]">{r.voucher_code}</span> · Booking {r.booking_id}
                  </p>
                  <p className="text-[#5C5552]">
                    Base: {formatInr(r.base_amount_inr)} · Saved: {formatInr(r.discount_amount_inr)} · Final: {formatInr(r.final_payable_inr)}
                  </p>
                </div>
                <StatusBadge status={r.status || "applied"} />
              </div>
            ))
          )}
        </div>
      )}

      {subTab === "expired" && (
        <div className="card-soft p-5 space-y-3">
          {expiredList.length === 0 ? (
            <EmptyState
              icon={<TicketPercent className="size-5" />}
              title="No expired vouchers"
              description="Expired campaign vouchers from your wallet are archived here."
            />
          ) : (
            expiredList.map((e, i) => (
              <div key={`${e.code}-${i}`} className="rounded-2xl border border-[#E2D5C8] p-4 flex justify-between items-center text-xs">
                <div>
                  <p className="font-semibold text-[#302B2B]">{e.title || e.code}</p>
                  <p className="text-[#5C5552]">{e.description}</p>
                </div>
                <StatusBadge status="expired" />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function MyRewardsModule({
  wallet,
  transactions,
}: {
  wallet: any | null;
  transactions: any[];
}) {
  const available = Number(wallet?.available_balance_inr || 0);
  const pending = Number(wallet?.pending_balance_inr || 0);
  const earned = Number(wallet?.lifetime_earned_inr || 0);
  const redeemed = Number(wallet?.lifetime_redeemed_inr || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#B9583F]">
            Every Booking Builds Trust
          </span>
          <h2 className="font-display text-2xl font-semibold text-[#302B2B]">LifeSakhi Rewards</h2>
          <p className="text-xs text-[#5C5552]">
            Earn loyalty credits on completed care bookings and verified Sakhi Share referrals. Redeem directly against future bookings.
          </p>
        </div>
        <Link
          to="/booking"
          className="rounded-full bg-[#344C42] text-white px-5 py-2.5 text-xs font-semibold"
        >
          Redeem on Next Booking
        </Link>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-soft p-5 bg-[#344C42] text-[#F6EDE5] border-[#344C42]">
          <p className="text-xs text-[#F6EDE5]/80">Available Reward Balance</p>
          <p className="font-display text-3xl font-bold mt-1">{formatInr(available)}</p>
        </div>
        <div className="card-soft p-5">
          <p className="text-xs text-[#5C5552]">Pending Rewards</p>
          <p className="font-display text-2xl font-bold text-[#302B2B] mt-1">{formatInr(pending)}</p>
        </div>
        <div className="card-soft p-5">
          <p className="text-xs text-[#5C5552]">Lifetime Earned</p>
          <p className="font-display text-2xl font-bold text-emerald-800 mt-1">{formatInr(earned)}</p>
        </div>
        <div className="card-soft p-5">
          <p className="text-xs text-[#5C5552]">Total Redeemed</p>
          <p className="font-display text-2xl font-bold text-[#B9583F] mt-1">{formatInr(redeemed)}</p>
        </div>
      </div>

      <div className="card-soft p-5 space-y-3">
        <h3 className="font-display text-lg font-semibold text-[#302B2B]">
          Immutable Reward Ledger ({transactions.length})
        </h3>
        {transactions.length === 0 ? (
          <EmptyState
            icon={<Award className="size-5" />}
            title="No reward transactions yet"
            description="Completed bookings and verified Sakhi Share referrals credit your immutable loyalty ledger automatically once active campaign rules apply."
          />
        ) : (
          <div className="space-y-2.5">
            {transactions.map((tx) => {
              const isCredit = tx.tx_type === "earn" || tx.tx_type === "reverse_redeem";
              return (
                <div
                  key={tx.id}
                  className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/55 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#302B2B]">{tx.description}</p>
                    <p className="text-[11px] text-[#5C5552]">
                      Ref: {tx.reference_id} · {new Date(tx.created_at).toLocaleDateString()}
                      {tx.expires_at ? ` · Expires ${new Date(tx.expires_at).toLocaleDateString()}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`font-bold text-sm ${isCredit ? "text-emerald-800" : "text-[#B9583F]"}`}>
                      {isCredit ? "+" : "-"}
                      {formatInr(tx.amount_inr)}
                    </p>
                    <p className="text-[11px] text-[#5C5552]">Balance: {formatInr(tx.balance_after_inr)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function MyReferralsModule({
  customerRow,
  referrals,
  onRefresh,
  onFeedbackMsg,
}: {
  customerRow: any;
  referrals: any[];
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [enterCode, setEnterCode] = useState("");
  const [busy, setBusy] = useState(false);

  const referralCode = customerRow?.referral_code || "Generating...";
  const shareUrl =
    typeof window !== "undefined" && customerRow?.referral_code
      ? `${window.location.origin}/register?ref=${encodeURIComponent(customerRow.referral_code)}`
      : "";

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const applyReferralCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !enterCode.trim()) return;
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("attribute_customer_referral", {
        p_referral_code: enterCode.trim(),
      });
      if (error) onFeedbackMsg(error.message);
      else if (data?.attributed) {
        setEnterCode("");
        await onRefresh();
        onFeedbackMsg(`Referral linked to ${data.referrer_name || "your Sakhi Share sponsor"}!`);
      } else {
        onFeedbackMsg(data?.reason || "Referral code could not be applied.");
      }
    } finally {
      setBusy(false);
    }
  };

  const totalEarned = referrals.reduce((sum, r) => sum + Number(r.referrer_reward_inr || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#B9583F]">
          Share Care. Spread Happiness.
        </span>
        <h2 className="font-display text-2xl font-semibold text-[#302B2B]">Sakhi Share Referral Programme</h2>
        <p className="text-xs text-[#5C5552]">
          Invite friends and families in South India to LifeSakhi. When their first eligible care booking completes, referral rewards credit automatically.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-soft p-6 space-y-4 bg-[#344C42] text-[#F6EDE5] border-[#344C42]">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D9A94D]">
            <HeartHandshake className="size-4" /> Your Unique Sakhi Share Code
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/10 p-4">
            <span className="font-mono text-2xl font-bold tracking-wider">{referralCode}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-[#344C42] px-4 py-2 text-xs font-semibold"
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? "Copied Link!" : "Copy Invite Link"}
              </button>
              {typeof navigator !== "undefined" && "share" in navigator && (
                <button
                  type="button"
                  onClick={() =>
                    navigator
                      .share({
                        title: "Join LifeSakhi Family Care",
                        text: `Use my Sakhi Share code ${referralCode} when signing up for verified family care.`,
                        url: shareUrl,
                      })
                      .catch(() => {})
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#B9583F] text-white px-4 py-2 text-xs font-semibold"
                >
                  <Share2 className="size-3.5" /> Share
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="rounded-xl bg-white/10 p-3">
              Invited Families: <strong>{referrals.length}</strong>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              Earned Rewards: <strong>{formatInr(totalEarned)}</strong>
            </div>
          </div>
        </div>

        <form onSubmit={applyReferralCode} className="lg:col-span-5 card-soft p-6 space-y-3 text-xs">
          <h3 className="font-display text-lg font-semibold text-[#302B2B] flex items-center gap-2">
            <Gift className="size-4 text-[#B9583F]" /> Were You Invited?
          </h3>
          <p className="text-[#5C5552]">
            {customerRow?.referred_by_customer_id
              ? "Your account is already linked to a Sakhi Share referral sponsor."
              : "Enter a friend's Sakhi Share code before completing your first booking."}
          </p>
          {!customerRow?.referred_by_customer_id && (
            <>
              <input
                value={enterCode}
                onChange={(e) => setEnterCode(e.target.value.toUpperCase())}
                placeholder="e.g. SAKHI-A1B2C3"
                className="w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3 font-mono uppercase"
              />
              <button
                type="submit"
                disabled={busy || !enterCode.trim()}
                className="w-full rounded-full bg-[#344C42] text-white py-2.5 font-semibold disabled:opacity-50"
              >
                {busy ? "Verifying..." : "Link Referral Code"}
              </button>
            </>
          )}
        </form>
      </div>

      <div className="card-soft p-5 space-y-3">
        <h3 className="font-display text-lg font-semibold text-[#302B2B]">
          Referral Invitations Status ({referrals.length})
        </h3>
        {referrals.length === 0 ? (
          <EmptyState
            icon={<Share2 className="size-5" />}
            title="No invitations converted yet"
            description="Share your referral link above with friends and relatives looking for trusted home care."
          />
        ) : (
          referrals.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-[#E2D5C8] bg-[#F6EDE5]/55 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-semibold text-[#302B2B]">
                  Referred Customer ID: {r.referred_customer_id}
                </p>
                <p className="text-[11px] text-[#5C5552]">
                  Code Used: {r.referral_code_used} · Reward: {formatInr(r.referrer_reward_inr)}
                </p>
              </div>
              <StatusBadge status={r.status} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

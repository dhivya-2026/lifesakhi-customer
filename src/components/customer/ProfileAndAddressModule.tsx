import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Edit3,
  FileCheck2,
  Globe,
  KeyRound,
  LogOut,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  UserCircle2,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { LANGUAGE_OPTIONS, type SupportedLanguage } from "../../lib/i18n";
import { getKycBadgeStyle } from "../../lib/kycValidation";
import { CustomerKycModule } from "./CustomerKycModule";
import { ConfirmDialog } from "./StatusBadge";

export interface SavedAddress {
  id: string;
  label: string;
  city: string;
  line: string;
  landmark?: string;
  pincode?: string;
  isDefault?: boolean;
}

export function ProfileAndAddressModule({
  userId,
  userEmail,
  customerId,
  profileId,
  customerRow,
  profileForm,
  notifPrefs,
  language,
  initialSection = "personal",
  kycState,
  onChangeLanguage,
  onOpenPasswordModal,
  onSignOut,
  onRefresh,
  onFeedbackMsg,
}: {
  userId: string;
  userEmail: string;
  customerId: string;
  profileId: string;
  customerRow: any;
  profileForm: { full_name: string; phone: string; city: string; address: string };
  notifPrefs: { in_app_enabled: boolean; email_enabled: boolean; whatsapp_enabled: boolean };
  language: SupportedLanguage;
  initialSection?: "personal" | "kyc";
  kycState?: {
    kycProfile: any | null;
    documents: any[];
    consents: any[];
    history: any[];
    documentTypes: any[];
    policy: any | null;
  };
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onOpenPasswordModal: () => void;
  onSignOut: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [section, setSection] = useState<"personal" | "kyc">(initialSection);
  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const kycBadge = getKycBadgeStyle(kycState?.kycProfile?.verification_status || customerRow?.kyc_status);
  const [form, setForm] = useState({
    full_name: profileForm.full_name,
    phone: profileForm.phone,
    city: profileForm.city || "Bengaluru",
    emergency_contact: customerRow?.preferences?.emergency_contact || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const initialAddresses: SavedAddress[] = Array.isArray(customerRow?.preferences?.saved_addresses)
    ? customerRow.preferences.saved_addresses
    : profileForm.address
      ? [
          {
            id: "addr-primary",
            label: "Primary Home",
            city: profileForm.city || "Bengaluru",
            line: profileForm.address,
            isDefault: true,
          },
        ]
      : [];

  const [addresses, setAddresses] = useState<SavedAddress[]>(initialAddresses);
  const [addrForm, setAddrForm] = useState<{
    id: string | null;
    label: string;
    city: string;
    line: string;
    landmark: string;
    pincode: string;
  }>({
    id: null,
    label: "Home",
    city: profileForm.city || "Bengaluru",
    line: "",
    landmark: "",
    pincode: "",
  });
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [prefs, setPrefs] = useState(notifPrefs);

  async function savePersonalInfo(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId) return;
    setSavingProfile(true);
    try {
      const { error: pErr } = await supabase
        .from("profiles")
        .update({
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          city: form.city,
        })
        .eq("auth_user_id", userId);

      if (customerId) {
        const nextPrefs = {
          ...(customerRow?.preferences || {}),
          emergency_contact: form.emergency_contact.trim(),
          preferred_language: language,
          saved_addresses: addresses,
        };
        await supabase
          .from("customers")
          .update({
            full_name: form.full_name.trim(),
            phone: form.phone.trim(),
            city: form.city,
            preferences: nextPrefs,
          })
          .eq("customer_id", customerId);
      }

      if (pErr) onFeedbackMsg(`Error saving profile: ${pErr.message}`);
      else {
        onFeedbackMsg("Personal & contact information saved cleanly.");
        await onRefresh();
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function persistAddresses(nextList: SavedAddress[], successMessage: string) {
    setAddresses(nextList);
    if (!supabase || !customerId) return;
    const defaultAddr = nextList.find((a) => a.isDefault) || nextList[0];
    const nextPrefs = {
      ...(customerRow?.preferences || {}),
      emergency_contact: form.emergency_contact.trim(),
      preferred_language: language,
      saved_addresses: nextList,
    };
    const { error } = await supabase
      .from("customers")
      .update({
        address: defaultAddr ? `${defaultAddr.line}${defaultAddr.landmark ? `, ${defaultAddr.landmark}` : ""}` : "",
        city: defaultAddr?.city || form.city,
        preferences: nextPrefs,
      })
      .eq("customer_id", customerId);

    if (error) onFeedbackMsg(`Could not save address: ${error.message}`);
    else {
      onFeedbackMsg(successMessage);
      await onRefresh();
    }
  }

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!addrForm.line.trim()) return;
    let nextList: SavedAddress[];
    if (addrForm.id) {
      nextList = addresses.map((a) =>
        a.id === addrForm.id
          ? {
              ...a,
              label: addrForm.label.trim() || "Home",
              city: addrForm.city,
              line: addrForm.line.trim(),
              landmark: addrForm.landmark.trim(),
              pincode: addrForm.pincode.trim(),
            }
          : a
      );
    } else {
      const created: SavedAddress = {
        id: `addr-${Date.now().toString(36)}`,
        label: addrForm.label.trim() || "Home",
        city: addrForm.city,
        line: addrForm.line.trim(),
        landmark: addrForm.landmark.trim(),
        pincode: addrForm.pincode.trim(),
        isDefault: addresses.length === 0,
      };
      nextList = [...addresses, created];
    }
    setShowAddrForm(false);
    setAddrForm({ id: null, label: "Home", city: form.city, line: "", landmark: "", pincode: "" });
    await persistAddresses(nextList, "Saved address updated.");
  }

  async function handleSetDefault(id: string) {
    const nextList = addresses.map((a) => ({ ...a, isDefault: a.id === id }));
    await persistAddresses(nextList, "Default care address updated.");
  }

  async function handleDeleteAddress(id: string) {
    const remaining = addresses.filter((a) => a.id !== id);
    if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    setConfirmRemoveId(null);
    await persistAddresses(remaining, "Address removed from your profile.");
  }

  async function handleTogglePref(key: "in_app_enabled" | "email_enabled" | "whatsapp_enabled") {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    if (!supabase || !profileId) return;
    const { error } = await supabase.from("notification_preferences").upsert({
      profile_id: profileId,
      ...next,
      updated_at: new Date().toISOString(),
    });
    if (!error) onFeedbackMsg("Communication preference updated.");
  }

  async function handleLanguageSelect(lang: SupportedLanguage) {
    onChangeLanguage(lang);
    if (supabase && customerId) {
      await supabase
        .from("customers")
        .update({
          preferences: {
            ...(customerRow?.preferences || {}),
            preferred_language: lang,
          },
        })
        .eq("customer_id", customerId);
    }
    onFeedbackMsg("Workspace display language updated.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
            Account &amp; Security
          </span>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">
            My Profile, Verification &amp; Privacy
          </h2>
          <p className="mt-1 text-xs text-[#5C5552]">
            Manage personal details, identity verification (KYC), family care locations, and password security.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSection("personal")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border transition ${
              section === "personal"
                ? "bg-[#344C42] text-white border-[#344C42]"
                : "bg-white text-[#302B2B] border-[#DCCEC0]"
            }`}
          >
            <UserCircle2 className="size-3.5" /> Personal &amp; Addresses
          </button>
          <button
            type="button"
            onClick={() => setSection("kyc")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold border transition ${
              section === "kyc"
                ? "bg-[#344C42] text-white border-[#344C42]"
                : "bg-white text-[#302B2B] border-[#DCCEC0]"
            }`}
          >
            <FileCheck2 className="size-3.5" /> Identity Verification
            <span className={`px-2 py-0.5 rounded-full text-[10px] border ${kycBadge.classes}`}>
              {kycBadge.label}
            </span>
          </button>
        </div>
      </div>

      {section === "kyc" && kycState ? (
        <CustomerKycModule
          userId={userId}
          userEmail={userEmail}
          customerRow={customerRow}
          kycState={kycState}
          onRefresh={onRefresh}
          onFeedbackMsg={onFeedbackMsg}
        />
      ) : (
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Personal Info & Saved Addresses */}
        <div className="lg:col-span-7 space-y-6">
          <form onSubmit={savePersonalInfo} className="card-soft p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2 border-b border-[#EDE0D4] pb-3">
              <UserCircle2 className="size-4.5 text-[#344C42]" />
              <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                Personal Information &amp; Contact Details
              </h3>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-[#302B2B]">Full Name *</label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3.5"
                />
              </div>
              <div>
                <label className="font-semibold text-[#302B2B]">Registered Email (Identity)</label>
                <input
                  readOnly
                  value={userEmail}
                  className="mt-1 w-full h-11 rounded-xl border border-[#EDE0D4] bg-[#F6EDE5]/70 px-3.5 text-[#5C5552]"
                />
              </div>
              <div>
                <label className="font-semibold text-[#302B2B]">Mobile Number</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98XXXXXXXX"
                  className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3.5"
                />
              </div>
              <div>
                <label className="font-semibold text-[#302B2B]">Primary City</label>
                <select
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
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
              <label className="font-semibold text-[#302B2B]">Backup Emergency Contact (Name &amp; Phone)</label>
              <input
                value={form.emergency_contact}
                onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
                placeholder="e.g., Arjun Kumar · +91 98XXXXXXXX"
                className="mt-1 w-full h-11 rounded-xl border border-[#DCCEC0] bg-white px-3.5"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-6 py-2.5 text-xs font-semibold"
            >
              {savingProfile ? "Saving..." : "Save Personal Information"}
            </button>
          </form>

          {/* Saved Addresses */}
          <section className="card-soft p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#EDE0D4] pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="size-4.5 text-[#B9583F]" />
                <h3 className="font-display text-lg font-semibold text-[#302B2B]">Saved Care Addresses</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddrForm({ id: null, label: "Home", city: form.city, line: "", landmark: "", pincode: "" });
                  setShowAddrForm((v) => !v);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#B9583F] text-white px-3.5 py-1.5 font-semibold"
              >
                <Plus className="size-3.5" /> Add Address
              </button>
            </div>

            {showAddrForm && (
              <form onSubmit={handleSaveAddress} className="rounded-2xl bg-[#F6EDE5]/80 p-4 space-y-3 border border-[#E2D5C8]">
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    value={addrForm.label}
                    onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                    placeholder="Label (e.g., Parents' Home)"
                    className="h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                  <select
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                    className="h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  >
                    <option value="Bengaluru">Bengaluru</option>
                    <option value="Chennai">Chennai</option>
                    <option value="Hyderabad">Hyderabad</option>
                    <option value="Coimbatore">Coimbatore</option>
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  value={addrForm.line}
                  onChange={(e) => setAddrForm({ ...addrForm, line: e.target.value })}
                  placeholder="House/Flat No., Street, Locality *"
                  className="w-full rounded-xl border border-[#DCCEC0] bg-white p-3"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    value={addrForm.landmark}
                    onChange={(e) => setAddrForm({ ...addrForm, landmark: e.target.value })}
                    placeholder="Landmark (optional)"
                    className="h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                  <input
                    value={addrForm.pincode}
                    onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                    placeholder="PIN Code"
                    className="h-10 rounded-xl border border-[#DCCEC0] bg-white px-3"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddrForm(false)}
                    className="rounded-full border border-[#DCCEC0] bg-white px-4 py-1.5 font-semibold"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="rounded-full bg-[#344C42] text-white px-5 py-1.5 font-semibold">
                    Save Address
                  </button>
                </div>
              </form>
            )}

            {addresses.length === 0 ? (
              <p className="text-[#5C5552]">
                No saved addresses yet. Add a home or hospital address to pre-fill future bookings.
              </p>
            ) : (
              <div className="space-y-2.5">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      addr.isDefault ? "border-[#344C42]/45 bg-[#E4ECE7]/40" : "border-[#E2D5C8] bg-white"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-[#302B2B]">{addr.label}</span>
                        <span className="text-[11px] font-medium text-[#5C5552]">· {addr.city}</span>
                        {addr.isDefault && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#344C42] text-white px-2 py-0.5 text-[10px] font-semibold">
                            <CheckCircle2 className="size-3" /> Default
                          </span>
                        )}
                      </div>
                      <p className="text-[#5C5552]">{addr.line}</p>
                      {(addr.landmark || addr.pincode) && (
                        <p className="text-[11px] text-[#5C5552]">
                          {addr.landmark} {addr.pincode ? `· PIN ${addr.pincode}` : ""}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(addr.id)}
                          className="rounded-full border border-[#DCCEC0] px-3 py-1 font-semibold text-[#344C42] hover:bg-[#F6EDE5]"
                        >
                          Set Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAddrForm({
                            id: addr.id,
                            label: addr.label,
                            city: addr.city,
                            line: addr.line,
                            landmark: addr.landmark || "",
                            pincode: addr.pincode || "",
                          });
                          setShowAddrForm(true);
                        }}
                        aria-label={`Edit ${addr.label}`}
                        className="size-8 rounded-full border border-[#DCCEC0] grid place-items-center text-[#302B2B]"
                      >
                        <Edit3 className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(addr.id)}
                        aria-label={`Remove ${addr.label}`}
                        className="size-8 rounded-full border border-red-200 grid place-items-center text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Account Security, Language, Preferences, Consent & Privacy */}
        <div className="lg:col-span-5 space-y-6 text-xs">
          <section className="card-soft p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#EDE0D4] pb-3">
              <KeyRound className="size-4.5 text-[#344C42]" />
              <h3 className="font-display text-lg font-semibold text-[#302B2B]">Account Security</h3>
            </div>
            <p className="text-[#5C5552] leading-relaxed">
              Your customer identity is verified for <strong>{userEmail}</strong>. Protected role attributes cannot be altered client-side.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onOpenPasswordModal}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#344C42] text-white px-4 py-2 font-semibold"
              >
                <KeyRound className="size-3.5" /> Change Password
              </button>
              <button
                type="button"
                onClick={() => onSignOut()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DCCEC0] bg-white px-4 py-2 font-semibold text-[#302B2B]"
              >
                <LogOut className="size-3.5" /> Sign Out
              </button>
            </div>
          </section>

          <section className="card-soft p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#EDE0D4] pb-3">
              <Globe className="size-4.5 text-[#742F43]" />
              <h3 className="font-display text-lg font-semibold text-[#302B2B]">
                Communication &amp; Language
              </h3>
            </div>
            <div>
              <label className="font-semibold text-[#302B2B]">Workspace Display Language</label>
              <select
                value={language}
                onChange={(e) => handleLanguageSelect(e.target.value as SupportedLanguage)}
                className="mt-1 w-full h-10 rounded-xl border border-[#DCCEC0] bg-white px-3 font-medium"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel} — {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2.5">
              {[
                { key: "in_app_enabled", label: "In-App Notification Centre" },
                { key: "email_enabled", label: "Email Booking & Invoice Summaries" },
                { key: "whatsapp_enabled", label: "WhatsApp Shift & Arrival Alerts" },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#F6EDE5]/70 cursor-pointer"
                >
                  <span className="font-medium text-[#302B2B]">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean((prefs as any)[item.key])}
                    onChange={() => handleTogglePref(item.key as any)}
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="card-soft p-6 space-y-2.5 bg-[#E4ECE7]/45 border-[#344C42]/20">
            <div className="flex items-center gap-2 font-display text-base font-semibold text-[#344C42]">
              <ShieldCheck className="size-4.5" /> Consent &amp; Family Privacy
            </div>
            <p className="text-[#5C5552] leading-relaxed">
              Beneficiary medical/care notes and uploaded prescriptions are protected under row-level ownership and signed URL access. Care coordination shares only required safety context with an assigned Saha.
            </p>
          </section>
        </div>
      </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmRemoveId)}
        title="Remove Saved Address"
        message="Remove this address from your saved locations? Existing submitted bookings keep their snapshot address."
        confirmLabel="Remove Address"
        onCancel={() => setConfirmRemoveId(null)}
        onConfirm={() => confirmRemoveId && handleDeleteAddress(confirmRemoveId)}
      />
    </div>
  );
}

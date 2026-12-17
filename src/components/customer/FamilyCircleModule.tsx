import { useState } from "react";
import { Link } from "react-router-dom";
import { Archive, Edit3, PlusCircle, ShieldCheck, UserPlus, Users } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { ConfirmDialog, EmptyState } from "./StatusBadge";

function computeAgeFromDob(dob?: string | null, fallbackAge?: number | null): number | null {
  if (dob) {
    const d = new Date(dob);
    if (!Number.isNaN(d.getTime())) {
      const diff = Date.now() - d.getTime();
      const yrs = Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
      if (yrs >= 0 && yrs <= 120) return yrs;
    }
  }
  return fallbackAge ?? null;
}

export function FamilyCircleModule({
  customerId,
  family,
  bookings,
  onRefresh,
  onFeedbackMsg,
}: {
  customerId: string;
  family: any[];
  bookings: any[];
  onRefresh: () => Promise<void>;
  onFeedbackMsg: (msg: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedView, setSelectedView] = useState<any | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<{ id: string; name: string } | null>(null);
  const [form, setForm] = useState({
    full_name: "",
    relationship: "Mother",
    date_of_birth: "",
    age: "",
    phone: "",
    address: "",
    emergency_contact: "",
    primary_language: "Tamil",
    mobility_level: "independent",
    care_notes: "",
    medical_notes: "",
    booking_authority_confirmed: true,
    authorisation_type: "family_care_authorisation",
  });
  const [saving, setSaving] = useState(false);

  const visibleMembers = family.filter((m) => m.is_active !== false);

  function startEdit(m: any) {
    setEditingId(m.member_id);
    setForm({
      full_name: m.full_name || "",
      relationship: m.relationship || "Mother",
      date_of_birth: m.date_of_birth || "",
      age: m.age ? String(m.age) : "",
      phone: m.phone || "",
      address: m.address || "",
      emergency_contact: m.emergency_contact || "",
      primary_language: m.primary_language || "Tamil",
      mobility_level: m.mobility_level || "independent",
      care_notes: m.care_notes || "",
      medical_notes: m.medical_notes || "",
      booking_authority_confirmed: m.booking_authority_confirmed !== false,
      authorisation_type: m.authorisation_type || "family_care_authorisation",
    });
  }

  function resetForm() {
    setEditingId(null);
    setForm({
      full_name: "",
      relationship: "Mother",
      date_of_birth: "",
      age: "",
      phone: "",
      address: "",
      emergency_contact: "",
      primary_language: "Tamil",
      mobility_level: "independent",
      care_notes: "",
      medical_notes: "",
      booking_authority_confirmed: true,
      authorisation_type: "family_care_authorisation",
    });
  }

  async function handleSaveMember(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !customerId) return;
    setSaving(true);
    try {
      const derivedAge = computeAgeFromDob(form.date_of_birth, form.age ? Number(form.age) : null);
      const richPayload = {
        full_name: form.full_name.trim(),
        relationship: form.relationship,
        age: derivedAge,
        primary_language: form.primary_language,
        mobility_level: form.mobility_level,
        date_of_birth: form.date_of_birth || null,
        phone: form.phone || null,
        address: form.address || null,
        emergency_contact: form.emergency_contact || null,
        care_notes: form.care_notes || null,
        medical_notes: form.medical_notes || null,
        booking_authority_confirmed: Boolean(form.booking_authority_confirmed),
        authorisation_type: form.authorisation_type || "family_care_authorisation",
        authorisation_consent_at: form.booking_authority_confirmed ? new Date().toISOString() : null,
      };

      const corePayload = {
        full_name: form.full_name.trim(),
        relationship: form.relationship,
        age: derivedAge,
        primary_language: form.primary_language,
        mobility_level: form.mobility_level,
      };

      if (editingId) {
        let { error } = await supabase.from("family_members").update(richPayload).eq("member_id", editingId);
        if (error) {
          ({ error } = await supabase.from("family_members").update(corePayload).eq("member_id", editingId));
        }
        if (error) onFeedbackMsg(`Error updating beneficiary: ${error.message}`);
        else {
          onFeedbackMsg(`Updated beneficiary profile for ${form.full_name}.`);
          resetForm();
          await onRefresh();
        }
      } else {
        const memberId = `MEM-${Date.now().toString(36).toUpperCase()}`;
        let { error } = await supabase
          .from("family_members")
          .insert({ member_id: memberId, user_id: customerId, ...richPayload });
        if (error) {
          ({ error } = await supabase
            .from("family_members")
            .insert({ member_id: memberId, user_id: customerId, ...corePayload }));
        }
        if (error) onFeedbackMsg(`Error adding beneficiary: ${error.message}`);
        else {
          onFeedbackMsg(`${form.full_name} saved to your Family Circle.`);
          resetForm();
          await onRefresh();
        }
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive(memberId: string, name: string) {
    if (!supabase) return;
    const { error } = await supabase
      .from("family_members")
      .update({ is_active: false, archived_at: new Date().toISOString() })
      .eq("member_id", memberId);
    if (error) {
      onFeedbackMsg(`Cannot archive directly: ${error.message}`);
    } else {
      if (selectedView?.member_id === memberId) setSelectedView(null);
      onFeedbackMsg(`${name} archived from active Family Circle.`);
      await onRefresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
          Private Beneficiary Management
        </span>
        <h2 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">
          Family Circle ({visibleMembers.length})
        </h2>
        <p className="mt-1 text-xs text-[#5C5552]">
          Beneficiary profiles are strictly owned by your account and shared only with authorised Sahas when a booking is confirmed.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Form: Add / Edit Beneficiary */}
        <form onSubmit={handleSaveMember} className="lg:col-span-5 card-soft p-6 space-y-3.5 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-[#302B2B] flex items-center gap-2">
              <UserPlus className="size-4 text-[#344C42]" />
              {editingId ? "Edit Family Member" : "Add Care Recipient"}
            </h3>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-[#B9583F] font-semibold hover:underline">
                Cancel Edit
              </button>
            )}
          </div>

          <input
            required
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            placeholder="Full Name *"
            className="w-full h-10 rounded-xl border border-[#DCCEC0] px-3.5 bg-white"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={form.relationship}
              onChange={(e) => setForm({ ...form, relationship: e.target.value })}
              className="h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            >
              <option>Mother</option>
              <option>Father</option>
              <option>Grandparent</option>
              <option>Spouse</option>
              <option>Child</option>
              <option>Self</option>
              <option>Other Relative</option>
            </select>
            <input
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              aria-label="Date of birth"
              className="h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="number"
              min={0}
              max={120}
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              placeholder="Age (if no DOB)"
              className="h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            />
            <select
              value={form.mobility_level}
              onChange={(e) => setForm({ ...form, mobility_level: e.target.value })}
              className="h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            >
              <option value="independent">Independent Mobility</option>
              <option value="walker_assisted">Walker / Cane Assisted</option>
              <option value="wheelchair_bound">Wheelchair Assisted</option>
              <option value="bedridden">Bedridden</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Recipient Contact"
              className="h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            />
            <input
              value={form.emergency_contact}
              onChange={(e) => setForm({ ...form, emergency_contact: e.target.value })}
              placeholder="Emergency Contact"
              className="h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              value={form.primary_language}
              onChange={(e) => setForm({ ...form, primary_language: e.target.value })}
              placeholder="Preferred Language"
              className="h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            />
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Primary Address / City"
              className="h-10 rounded-xl border border-[#DCCEC0] px-3 bg-white"
            />
          </div>

          <textarea
            rows={2}
            value={form.care_notes}
            onChange={(e) => setForm({ ...form, care_notes: e.target.value })}
            placeholder="Daily care routines, food preferences, comfort notes..."
            className="w-full rounded-xl border border-[#DCCEC0] p-3 bg-white"
          />

          <textarea
            rows={2}
            value={form.medical_notes}
            onChange={(e) => setForm({ ...form, medical_notes: e.target.value })}
            placeholder="Relevant medical/allergy info needed strictly for requested care..."
            className="w-full rounded-xl border border-[#DCCEC0] p-3 bg-white"
          />

          <div className="flex items-start gap-1.5 text-[11px] text-[#5C5552]">
            <ShieldCheck className="size-3.5 text-[#344C42] shrink-0 mt-0.5" />
            <span>
              <strong>Customer vs Beneficiary Separation:</strong> Your own KYC verifies you as the account holder. Separate care authorisation is recorded below for each beneficiary.
            </span>
          </div>

          <label className="flex items-start gap-2 rounded-xl border border-[#E2D5C8] bg-[#F6EDE5]/60 p-3 text-[11px] text-[#302B2B] cursor-pointer">
            <input
              type="checkbox"
              checked={form.booking_authority_confirmed}
              onChange={(e) => setForm({ ...form, booking_authority_confirmed: e.target.checked })}
              className="mt-0.5"
            />
            <span>
              I confirm that I am authorised by this family member / legal guardian to arrange care and share relevant comfort instructions.
            </span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full h-11 rounded-full bg-[#344C42] hover:bg-[#273932] text-white font-semibold"
          >
            {saving ? "Saving..." : editingId ? "Update Beneficiary Profile" : "Save to Family Circle"}
          </button>
        </form>

        {/* Right: Saved Beneficiaries + Detail Drawer */}
        <div className="lg:col-span-7 space-y-4">
          {visibleMembers.length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" />}
              title="Your Family Circle is ready"
              description="Add parents, grandparents, new mothers, or children here for 1-click beneficiary selection during booking."
            />
          ) : (
            <div className="grid gap-3">
              {visibleMembers.map((m) => {
                const displayAge = computeAgeFromDob(m.date_of_birth, m.age);
                const memberBookings = bookings.filter((b) => b.patient_member_id === m.member_id);
                return (
                  <article
                    key={m.member_id}
                    className="card-soft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-display text-lg font-semibold text-[#302B2B]">{m.full_name}</h4>
                        <span className="rounded-full bg-[#E4ECE7] text-[#344C42] px-2.5 py-0.5 text-[10px] font-bold">
                          {m.relationship}
                        </span>
                        {m.booking_authority_confirmed && (
                          <span className="rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold">
                            Booking Authorised
                          </span>
                        )}
                        {displayAge !== null && (
                          <span className="text-[#5C5552]">{displayAge} yrs</span>
                        )}
                      </div>
                      <p className="text-[#5C5552]">
                        Language: <strong>{m.primary_language || "English"}</strong> · Mobility:{" "}
                        <strong className="capitalize">{(m.mobility_level || "independent").replace(/_/g, " ")}</strong> ·{" "}
                        {memberBookings.length} booking{memberBookings.length === 1 ? "" : "s"}
                      </p>
                      {m.care_notes && <p className="text-[#302B2B] italic">&ldquo;{m.care_notes}&rdquo;</p>}
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs shrink-0">
                      <Link
                        to={`/booking?member=${m.member_id}`}
                        className="rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-3.5 py-1.5 font-semibold inline-flex items-center gap-1"
                      >
                        <PlusCircle className="size-3.5" /> Book Care
                      </Link>
                      <button
                        type="button"
                        onClick={() => setSelectedView(selectedView?.member_id === m.member_id ? null : m)}
                        className="rounded-full border border-[#DCCEC0] px-3 py-1.5 font-semibold text-[#302B2B]"
                      >
                        {selectedView?.member_id === m.member_id ? "Hide Profile" : "View Profile"}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        className="rounded-full border border-[#DCCEC0] px-3 py-1.5 font-medium text-[#344C42] inline-flex items-center gap-1"
                      >
                        <Edit3 className="size-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setArchiveTarget({ id: m.member_id, name: m.full_name })}
                        className="rounded-full border border-red-200 px-3 py-1.5 font-medium text-red-700 inline-flex items-center gap-1"
                      >
                        <Archive className="size-3" /> Archive
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {selectedView && (
            <div className="card-soft p-5 border-[#344C42]/30 space-y-3 text-xs">
              <h4 className="font-display text-base font-semibold text-[#302B2B]">
                Beneficiary Dossier — {selectedView.full_name}
              </h4>
              <div className="grid sm:grid-cols-2 gap-3 text-[#5C5552]">
                <p><strong>Phone:</strong> {selectedView.phone || "Not provided"}</p>
                <p><strong>Emergency Contact:</strong> {selectedView.emergency_contact || "Not provided"}</p>
                <p className="sm:col-span-2"><strong>Primary Address:</strong> {selectedView.address || "Uses account address"}</p>
                <p className="sm:col-span-2"><strong>Care Notes:</strong> {selectedView.care_notes || "None logged"}</p>
                <p className="sm:col-span-2"><strong>Medical Notes:</strong> {selectedView.medical_notes || "None logged"}</p>
              </div>
              <div className="pt-2 border-t border-[#EDE0D4]">
                <p className="font-bold uppercase text-[10px] text-[#5C5552] mb-1">Beneficiary Bookings</p>
                {bookings.filter((b) => b.patient_member_id === selectedView.member_id).length === 0 ? (
                  <p className="text-[#5C5552]">No bookings recorded for this family member yet.</p>
                ) : (
                  <ul className="space-y-1">
                    {bookings
                      .filter((b) => b.patient_member_id === selectedView.member_id)
                      .map((b) => (
                        <li key={b.booking_id} className="flex justify-between">
                          <span>{b.booking_id} — {b.service_category}</span>
                          <span className="font-semibold">{b.start_date} ({b.booking_status})</span>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={`Archive ${archiveTarget?.name || "Beneficiary"}?`}
        message="Archiving removes this profile from active booking selectors while preserving historical booking and care records."
        confirmLabel="Archive Member"
        onCancel={() => setArchiveTarget(null)}
        onConfirm={async () => {
          if (archiveTarget) {
            await handleArchive(archiveTarget.id, archiveTarget.name);
            setArchiveTarget(null);
          }
        }}
      />
    </div>
  );
}

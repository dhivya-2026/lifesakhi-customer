import type { ReactNode } from "react";

const STATUS_MAP: Record<string, { label: string; classes: string }> = {
  draft: { label: "Draft", classes: "bg-[#EDE0D4] text-[#302B2B] border-[#DCCEC0]" },
  pending: { label: "Submitted", classes: "bg-[#E4ECE7] text-[#344C42] border-[#344C42]/20" },
  requested: { label: "Submitted", classes: "bg-[#E4ECE7] text-[#344C42] border-[#344C42]/20" },
  submitted: { label: "Submitted", classes: "bg-[#E4ECE7] text-[#344C42] border-[#344C42]/20" },
  under_review: { label: "Under Review", classes: "bg-[#F7EDD5] text-[#6B4B16] border-[#D9A94D]/40" },
  awaiting_assignment: { label: "Awaiting Assignment", classes: "bg-[#F3E4E8] text-[#742F43] border-[#742F43]/25" },
  quoted: { label: "Quoted", classes: "bg-[#F7EDD5] text-[#6B4B16] border-[#D9A94D]/40" },
  confirmed: { label: "Confirmed", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  assigned: { label: "Assigned", classes: "bg-[#E4ECE7] text-[#344C42] border-[#344C42]/30" },
  saha_accepted: { label: "Confirmed", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  in_progress: { label: "In Progress", classes: "bg-sky-50 text-sky-800 border-sky-200" },
  completed: { label: "Completed", classes: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  cancelled: { label: "Cancelled", classes: "bg-red-50 text-red-700 border-red-200" },
  rejected: { label: "Declined", classes: "bg-red-50 text-red-700 border-red-200" },
  open: { label: "Open", classes: "bg-[#F7EDD5] text-[#6B4B16] border-[#D9A94D]/40" },
  resolved: { label: "Resolved", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  closed: { label: "Closed", classes: "bg-[#EDE0D4] text-[#302B2B] border-[#DCCEC0]" },
  captured: { label: "Paid", classes: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  unpaid: { label: "Invoice Pending", classes: "bg-[#EDE0D4] text-[#302B2B] border-[#DCCEC0]" },
};

export function getStatusLabel(status: string): string {
  const key = (status || "").toLowerCase();
  return STATUS_MAP[key]?.label || status.replace(/_/g, " ");
}

export function StatusBadge({ status }: { status: string }) {
  const key = (status || "").toLowerCase();
  const cfg = STATUS_MAP[key] || {
    label: status.replace(/_/g, " "),
    classes: "bg-[#EDE0D4] text-[#302B2B] border-[#DCCEC0]",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize ${cfg.classes}`}
    >
      {cfg.label}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-3xl bg-[#F6EDE5]/70 border border-dashed border-[#DCCEC0] p-8 text-center space-y-3">
      <div className="size-12 rounded-2xl bg-white border border-[#E2D5C8] text-[#344C42] grid place-items-center mx-auto">
        {icon}
      </div>
      <h3 className="font-display text-lg font-semibold text-[#302B2B]">{title}</h3>
      <p className="text-xs sm:text-sm text-[#5C5552] max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

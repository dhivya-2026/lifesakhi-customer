import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw, X } from "lucide-react";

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

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "brand";
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-[#FFFDFB] rounded-3xl border border-[#E2D5C8] max-w-md w-full p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`size-9 rounded-2xl grid place-items-center shrink-0 ${
                tone === "danger" ? "bg-red-50 text-red-700" : "bg-[#E4ECE7] text-[#344C42]"
              }`}
            >
              <AlertTriangle className="size-4.5" />
            </span>
            <h3 className="font-display text-lg font-semibold text-[#302B2B]">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="size-8 rounded-full border border-[#E2D5C8] grid place-items-center text-[#5C5552]"
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="text-xs sm:text-sm text-[#5C5552] leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-full border border-[#DCCEC0] bg-white px-4 py-2 text-xs font-semibold text-[#302B2B]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-full px-5 py-2 text-xs font-semibold text-white ${
              tone === "danger"
                ? "bg-red-700 hover:bg-red-800"
                : "bg-[#344C42] hover:bg-[#273932]"
            }`}
          >
            {busy ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-label="Loading workspace">
      <div className="h-40 rounded-3xl bg-[#344C42]/15" />
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-[#FFFDFB] border border-[#E2D5C8]" />
        ))}
      </div>
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 h-64 rounded-3xl bg-[#FFFDFB] border border-[#E2D5C8]" />
        <div className="lg:col-span-5 h-64 rounded-3xl bg-[#FFFDFB] border border-[#E2D5C8]" />
      </div>
    </div>
  );
}

export class WorkspaceErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || "Unexpected rendering error." };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[LifeSakhi Customer Workspace]", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F6EDE5] flex items-center justify-center p-6">
          <div className="card-soft max-w-md w-full p-8 text-center space-y-4">
            <div className="size-12 rounded-2xl bg-red-50 text-red-700 grid place-items-center mx-auto">
              <AlertTriangle className="size-6" />
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#302B2B]">
              Something went wrong in your workspace
            </h1>
            <p className="text-xs text-[#5C5552] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-full bg-[#344C42] text-white px-5 py-2.5 text-xs font-semibold"
            >
              <RefreshCw className="size-4" /> Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

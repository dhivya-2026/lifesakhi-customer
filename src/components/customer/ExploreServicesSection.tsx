import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Baby,
  CheckCircle2,
  Cpu,
  Heart,
  HeartHandshake,
  Info,
  Plane,
  Search,
  ShieldCheck,
  Stethoscope,
  Train,
  X,
  XCircle,
} from "lucide-react";
import {
  MASTER_SERVICE_CATALOGUE,
  SERVICE_CATEGORY_TABS,
  type CatalogueService,
  type ServiceDomainCategory,
} from "../../lib/catalogue";

const SERVICE_ICONS: Record<string, React.ElementType> = {
  "elderly-care": Heart,
  "hospital-attendants": Activity,
  "family-respite": HeartHandshake,
  "nursing-services": Stethoscope,
  "post-natal-care": Baby,
  "railway-assistance": Train,
  "airport-assistance": Plane,
  "pickup-drop": Plane,
  "assisted-living-technology": Cpu,
};

export function ExploreServicesSection({
  liveServices = [],
  websiteUrl,
}: {
  liveServices?: any[];
  websiteUrl: string;
}) {
  const [category, setCategory] = useState<"all" | ServiceDomainCategory>("all");
  const [query, setQuery] = useState("");
  const [detailService, setDetailService] = useState<CatalogueService | null>(null);

  // Merge live pricing / operational status from Supabase `public.services` while preserving full rich taxonomy
  const mergedCatalogue = useMemo(() => {
    const byId = new Map<string, any>(liveServices.map((s) => [s.service_id, s]));
    return MASTER_SERVICE_CATALOGUE.map((item) => {
      const live = byId.get(item.db_service_id) || byId.get(item.service_id);
      if (!live) return item;
      return {
        ...item,
        starting_price_inr:
          live.starting_price_inr !== undefined ? live.starting_price_inr : item.starting_price_inr,
        pricing_unit: live.pricing_unit || item.pricing_unit,
        gst_applicable: typeof live.gst_applicable === "boolean" ? live.gst_applicable : item.gst_applicable,
        operational_status: live.operational_status || item.operational_status,
        inclusions: Array.isArray(live.inclusions) && live.inclusions.length > 0 ? live.inclusions : item.inclusions,
        exclusions: Array.isArray(live.exclusions) && live.exclusions.length > 0 ? live.exclusions : item.exclusions,
      };
    });
  }, [liveServices]);

  const filtered = useMemo(() => {
    return mergedCatalogue.filter((svc) => {
      const catMatch = category === "all" || svc.category === category;
      const q = query.trim().toLowerCase();
      const qMatch =
        !q ||
        `${svc.title} ${svc.description} ${svc.who_for.join(" ")}`.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [mergedCatalogue, category, query]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
            LifeSakhi Authoritative Catalogue
          </span>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#302B2B]">
            Explore Care, Health, Travel &amp; Assisted Technology
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#5C5552]">
            Transparent published pricing, statutory GST visibility, and strict scope clarity across every service.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="size-4 text-[#5C5552] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search elderly care, nursing, train..."
            aria-label="Search LifeSakhi services"
            className="w-full h-10 rounded-full border border-[#DCCEC0] bg-white pl-10 pr-4 text-xs"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div role="tablist" aria-label="Service Categories" className="flex flex-wrap gap-2">
        {SERVICE_CATEGORY_TABS.map((t) => {
          const active = category === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(t.id)}
              className={`rounded-full px-4 py-2 text-xs font-semibold border transition-colors ${
                active
                  ? "bg-[#344C42] text-white border-[#344C42]"
                  : "bg-white text-[#302B2B] border-[#E2D5C8] hover:border-[#344C42]/50"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Service Grid */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filtered.map((svc) => {
          const Icon = SERVICE_ICONS[svc.service_id] || Heart;
          return (
            <article
              key={svc.service_id}
              className="card-soft p-6 flex flex-col justify-between gap-5 hover:border-[#344C42]/45 transition-all"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="size-10 rounded-2xl bg-[#E4ECE7] text-[#344C42] grid place-items-center shrink-0">
                    <Icon className="size-5" />
                  </span>
                  <div className="flex flex-wrap gap-1.5 justify-end">
                    <span className="rounded-full bg-[#E4ECE7] text-[#344C42] px-2.5 py-0.5 text-[10px] font-bold uppercase">
                      {svc.operational_status === "operational" ? "Operational" : "Consultation"}
                    </span>
                    {svc.requires_clinical_review && (
                      <span className="rounded-full bg-[#F7EDD5] text-[#6B4B16] px-2.5 py-0.5 text-[10px] font-bold uppercase">
                        Nurse Scope
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="font-display text-lg font-semibold text-[#302B2B]">{svc.title}</h3>
                  <p className="mt-1.5 text-xs text-[#5C5552] leading-relaxed">{svc.description}</p>
                </div>

                <div className="rounded-2xl bg-[#F6EDE5]/70 border border-[#E2D5C8]/80 p-3 space-y-1 text-[11px]">
                  <p className="font-bold uppercase tracking-wider text-[#344C42]">Who It Is For</p>
                  <p className="text-[#302B2B] leading-snug">{svc.who_for[0]}</p>
                  <p className="text-[#5C5552] pt-1">{svc.availability_note}</p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EDE0D4] space-y-3">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#5C5552] block">
                      {svc.starting_price_inr ? "Starting From" : "Pricing Model"}
                    </span>
                    <span className="font-display text-xl font-bold text-[#344C42]">
                      {svc.starting_price_inr
                        ? `₹${Number(svc.starting_price_inr).toLocaleString("en-IN")}`
                        : "Assessment Quote"}
                    </span>
                    {svc.starting_price_inr && (
                      <span className="text-xs text-[#5C5552]">
                        /{svc.pricing_unit} {svc.gst_applicable ? "+ 18% GST" : ""}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailService(svc)}
                    className="flex-1 rounded-full border border-[#DCCEC0] bg-white hover:bg-[#F6EDE5] text-[#302B2B] px-3 py-2 text-xs font-semibold transition-colors"
                  >
                    View Details
                  </button>
                  {svc.operational_status === "operational" ? (
                    <Link
                      to={`/booking?service=${svc.service_id}`}
                      className="flex-1 rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-3 py-2 text-xs font-semibold text-center inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      Book Now <ArrowRight className="size-3.5" />
                    </Link>
                  ) : (
                    <Link
                      to={`/booking?service=${svc.service_id}`}
                      className="flex-1 rounded-full bg-[#344C42] hover:bg-[#273932] text-white px-3 py-2 text-xs font-semibold text-center inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      Request Consult <ArrowRight className="size-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Service Detail Modal */}
      {detailService && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${detailService.title} Details`}
        >
          <div className="bg-[#FFFDFB] rounded-3xl border border-[#E2D5C8] max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#EDE0D4] pb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#742F43]">
                  Service Scope &amp; Pricing Transparency
                </span>
                <h3 className="mt-1 font-display text-2xl font-semibold text-[#302B2B]">
                  {detailService.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailService(null)}
                aria-label="Close service details"
                className="size-9 rounded-full border border-[#E2D5C8] grid place-items-center text-[#5C5552] hover:text-[#302B2B]"
              >
                <X className="size-4" />
              </button>
            </div>

            <p className="text-sm text-[#5C5552] leading-relaxed">{detailService.description}</p>

            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-2xl bg-[#E4ECE7]/55 border border-[#344C42]/20 p-4 space-y-2">
                <p className="font-bold uppercase tracking-wider text-[#344C42]">What Is Included</p>
                <ul className="space-y-1.5">
                  {detailService.inclusions.map((inc) => (
                    <li key={inc} className="flex items-start gap-2 text-[#302B2B]">
                      <CheckCircle2 className="size-3.5 text-[#344C42] shrink-0 mt-0.5" />
                      <span>{inc}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-[#F3E4E8]/55 border border-[#742F43]/20 p-4 space-y-2">
                <p className="font-bold uppercase tracking-wider text-[#742F43]">Out of Scope / Exclusions</p>
                <ul className="space-y-1.5">
                  {detailService.exclusions.map((exc) => (
                    <li key={exc} className="flex items-start gap-2 text-[#302B2B]">
                      <XCircle className="size-3.5 text-[#742F43] shrink-0 mt-0.5" />
                      <span>{exc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-2xl bg-[#F6EDE5] border border-[#E2D5C8] p-4 grid sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-bold uppercase text-[#5C5552]">Who Can Request</p>
                <ul className="mt-1 space-y-1 text-[#302B2B]">
                  {detailService.who_for.map((w) => <li key={w}>• {w}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-bold uppercase text-[#5C5552]">Information Required</p>
                <ul className="mt-1 space-y-1 text-[#302B2B]">
                  {detailService.required_info.map((r) => <li key={r}>• {r}</li>)}
                </ul>
              </div>
            </div>

            <div className="space-y-2 text-xs text-[#5C5552]">
              <p className="flex items-start gap-2">
                <ShieldCheck className="size-4 text-[#344C42] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#302B2B]">Availability:</strong> {detailService.availability_note}
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Info className="size-4 text-[#742F43] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#302B2B]">Rescheduling &amp; Cancellation:</strong>{" "}
                  {detailService.cancellation_policy}
                </span>
              </p>
            </div>

            <div className="pt-4 border-t border-[#EDE0D4] flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm font-bold text-[#344C42]">
                {detailService.starting_price_inr
                  ? `₹${Number(detailService.starting_price_inr).toLocaleString("en-IN")} / ${detailService.pricing_unit} ${
                      detailService.gst_applicable ? "+ 18% GST (SAC 9993)" : ""
                    }`
                  : "Free Assessment Consultation"}
              </div>
              <div className="flex gap-2">
                <a
                  href={`${websiteUrl}/offerings`}
                  className="rounded-full border border-[#DCCEC0] px-4 py-2 text-xs font-semibold text-[#302B2B] hover:bg-[#F6EDE5]"
                >
                  Learn More
                </a>
                <Link
                  to={`/booking?service=${detailService.service_id}`}
                  className="rounded-full bg-[#B9583F] hover:bg-[#a14933] text-white px-5 py-2 text-xs font-semibold inline-flex items-center gap-1"
                >
                  Proceed to Book <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

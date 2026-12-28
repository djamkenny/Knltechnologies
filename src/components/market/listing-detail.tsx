import { useEffect, useState } from "react";
import { money } from "@/lib/market-embed";
import { ShareBar, useAbsoluteUrl } from "@/components/market/share-bar";
import { WhatsAppButton } from "@/components/market/whatsapp-button";
import type { StoreService } from "@/lib/market.functions";

/** Full-screen detail sheet for one listing: gallery, full spec, share and booking. */
export function ListingDetail({
  handle,
  storeName,
  service,
  whatsapp = null,
  onClose,
  onRequest,
}: {
  handle: string;
  storeName: string;
  service: StoreService;
  whatsapp?: string | null;
  onClose: () => void;
  onRequest: () => void;
}) {
  const photos = service.images?.length
    ? service.images
    : service.image_url
      ? [service.image_url]
      : [];
  const [index, setIndex] = useState(0);
  const shareUrl = useAbsoluteUrl(`/market/${handle}/listing/${service.id}`);

  useEffect(() => setIndex(0), [service.id]);

  // Freeze the page behind the sheet so there is only ever one scrolling surface.
  useEffect(() => {
    const { body } = document;
    const prev = body.style.overflow;
    body.style.overflow = "hidden";
    return () => {
      body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (photos.length > 1 && e.key === "ArrowRight") setIndex((i) => (i + 1) % photos.length);
      if (photos.length > 1 && e.key === "ArrowLeft")
        setIndex((i) => (i - 1 + photos.length) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, photos.length]);

  const facts: [string, string][] = [
    ["Type", service.kind === "product" ? "Product" : "Service"],
    ...(service.category ? ([["Category", service.category]] as [string, string][]) : []),
    ...(service.condition ? ([["Condition", service.condition]] as [string, string][]) : []),
    ...(service.kind === "product" && service.stock != null
      ? ([["Availability", `${service.stock} in stock`]] as [string, string][])
      : []),
    ...(service.delivery_time
      ? ([[service.kind === "product" ? "Delivery" : "Turnaround", service.delivery_time]] as [
          string,
          string,
        ][])
      : []),
    ["Seller", `@${handle}`],
  ];

  return (
    <div
      className="listing-detail-backdrop fixed inset-0 z-[60] overflow-y-auto p-0 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={service.title}
      onClick={onClose}
    >
      <div
        className="listing-detail-panel mx-auto w-full max-w-[1050px] border shadow-2xl"
        style={{ borderColor: "var(--cel-line)", color: "var(--cel-fg)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between gap-3 border-b px-6 py-4"
          style={{ borderColor: "var(--cel-line)", background: "rgba(255, 255, 255, 0.02)" }}
        >
          <div className="flex items-center gap-4">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
            <p className="text-[11px] font-bold uppercase tracking-[0.3em] opacity-80">
              Listing ID :: {service.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="group flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] transition-opacity hover:opacity-70"
            style={{ color: "var(--cel-muted)" }}
          >
            <span>Exit</span>
            <span className="border border-current px-1 py-0.5 group-hover:bg-white/5">ESC</span>
          </button>
        </div>

        <div className="grid gap-0 md:grid-cols-[1.1fr_0.9fr]">
          <div className="border-r p-6" style={{ borderColor: "var(--cel-line)" }}>
            {photos.length ? (
              <>
                <div className="relative overflow-hidden rounded-sm border bg-black/20" style={{ borderColor: "var(--cel-line)" }}>
                  <img
                    src={photos[index]}
                    alt={`${service.title} photo ${index + 1}`}
                    className="max-h-[500px] w-full object-contain"
                  />
                  {photos.length > 1 ? (
                    <>
                      <button
                        type="button"
                        aria-label="Previous photo"
                        onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)}
                        className="absolute left-4 top-1/2 -translate-y-1/2 border bg-black/80 p-2 text-xl transition-colors hover:bg-black/95"
                        style={{ borderColor: "var(--cel-line)" }}
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={() => setIndex((i) => (i + 1) % photos.length)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 border bg-black/80 p-2 text-xl transition-colors hover:bg-black/95"
                        style={{ borderColor: "var(--cel-line)" }}
                      >
                        ›
                      </button>
                      <div
                        className="absolute bottom-4 right-4 border bg-black/80 px-3 py-1 font-mono text-[11px] font-bold tracking-widest"
                        style={{ borderColor: "var(--cel-line)" }}
                      >
                        {String(index + 1).padStart(2, '0')} / {String(photos.length).padStart(2, '0')}
                      </div>
                    </>
                  ) : null}
                </div>
                {photos.length > 1 ? (
                  <div className="mt-4 flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                    {photos.map((src, n) => (
                      <button
                        key={`${src}-${n}`}
                        type="button"
                        onClick={() => setIndex(n)}
                        className="flex-none border transition-all"
                        style={{
                          borderColor: n === index ? "var(--halo-a)" : "var(--cel-line)",
                          opacity: n === index ? 1 : 0.5,
                          transform: n === index ? "scale(1.05)" : "scale(1)",
                        }}
                        aria-label={`Show photo ${n + 1}`}
                      >
                        <img src={src} alt="" className="size-20 object-cover" />
                      </button>
                    ))}
                  </div>
                ) : null}
              </>
            ) : (
              <div
                className="flex h-64 items-center justify-center border text-[10px] uppercase tracking-[0.2em]"
                style={{ borderColor: "var(--cel-line)", color: "var(--cel-muted)" }}
              >
                No visual data available
              </div>
            )}
          </div>

          <div className="flex flex-col p-6 md:p-8">
            <div className="flex-1">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: "var(--halo-a)" }}>
                <span className="opacity-60">Store //</span>
                <span>{storeName}</span>
              </div>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">{service.title}</h2>
              <div className="mt-5 flex items-baseline gap-3 border-y py-4" style={{ borderColor: "var(--cel-line)" }}>
                <span className="font-mono text-3xl font-black tracking-tighter" style={{ color: "var(--halo-a)" }}>
                  {service.price > 0 ? money(service.price, service.currency) : "TBD"}
                </span>
                {service.price === 0 && (
                  <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Price on request</span>
                )}
              </div>

              {service.description ? (
                <div className="mt-6">
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-40 mb-2">Description</p>
                  <p
                    className="whitespace-pre-line text-[15px] leading-relaxed"
                    style={{ color: "var(--cel-fg)" }}
                  >
                    {service.description}
                  </p>
                </div>
              ) : null}

              <div className="mt-8">
                <p className="text-[10px] font-bold uppercase tracking-widest opacity-40 mb-3">Specifications</p>
                <dl className="grid grid-cols-2 gap-px border bg-white/5" style={{ borderColor: "var(--cel-line)" }}>
                  {facts.map(([k, v]) => (
                    <div key={k} className="flex flex-col p-3 border-r border-b" style={{ borderColor: "var(--cel-line)" }}>
                      <dt
                        className="text-[9px] font-bold uppercase tracking-[0.18em] opacity-60"
                      >
                        {k}
                      </dt>
                      <dd className="mt-1 text-[11px] font-bold uppercase tracking-wider">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              {service.tags.length ? (
                <div className="mt-6 flex flex-wrap gap-2">
                  {service.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-white/5 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.15em] border transition-colors hover:bg-white/10"
                      style={{ borderColor: "var(--cel-line)", color: "var(--cel-muted)" }}
                    >
                      #{t}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="mt-10 grid gap-3">
              <button
                type="button"
                onClick={onRequest}
                className="group relative flex items-center justify-center overflow-hidden border px-8 py-4 text-[12px] font-black uppercase tracking-[0.3em] transition-all hover:translate-y-[-2px] active:translate-y-0"
                style={{ background: "var(--halo-a)", color: "#000", borderColor: "var(--halo-a)" }}
              >
                <span className="relative z-10">{service.kind === "product" ? "Request Purchase" : "Book Service"}</span>
                <div className="absolute inset-0 z-0 bg-white/20 translate-x-[-100%] transition-transform group-hover:translate-x-0" />
              </button>

              {whatsapp ? (
                <WhatsAppButton
                  handle={handle}
                  number={whatsapp}
                  serviceId={service.id}
                  message={`Hello ${storeName}, I'm interested in "${service.title}" on KnL Mall.`}
                />
              ) : null}

              <div className="mt-4 pt-4 border-t" style={{ borderColor: "var(--cel-line)" }}>
                <p className="mb-3 text-[9px] font-bold uppercase tracking-[0.2em] opacity-40">Direct Access Link</p>
                <ShareBar url={shareUrl} text={`${service.title} — ${storeName} on KnL Mall`} tone="celestial" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

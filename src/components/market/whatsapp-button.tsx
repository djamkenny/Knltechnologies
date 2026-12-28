import { recordContactClick } from "@/lib/market.functions";

/** Buyer-facing "Chat on WhatsApp" button; each tap is recorded for the seller. */
export function WhatsAppButton({
  handle,
  number,
  serviceId = null,
  message,
  className,
  label = "Chat on WhatsApp",
}: {
  handle: string;
  number: string;
  serviceId?: string | null;
  message: string;
  className?: string;
  label?: string;
}) {
  const digits = number.replace(/[^\d]/g, "");
  if (!digits) return null;
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;

  function track() {
    void recordContactClick({
      data: {
        handle,
        service_id: serviceId,
        channel: "whatsapp",
        referrer: typeof window === "undefined" ? null : window.location.pathname,
      },
    }).catch(() => undefined);
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={track}
      className={
        className ??
        "wa-highlight"
      }
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 fill-current">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91A9.85 9.85 0 0 0 12.04 2Zm5.8 14.03c-.24.68-1.4 1.3-1.93 1.35-.53.05-1.02.24-3.44-.72-2.93-1.15-4.75-4.2-4.9-4.4-.14-.2-1.15-1.55-1.15-2.96 0-1.4.73-2.09 1-2.38.26-.29.57-.36.76-.36.19 0 .38 0 .55.01.17.01.41-.07.64.49.24.58.8 1.98.87 2.12.07.14.12.31.02.5-.09.19-.19.32-.38.5-.19.19-.28.29-.41.48-.14.19-.28.36-.14.65.14.29.62 1.02 1.34 1.66.92.82 1.68 1.07 1.92 1.19.24.12.38.1.53-.06.14-.17.6-.7.76-.94.17-.24.34-.19.57-.1.24.09 1.5.7 1.75.83.26.12.43.19.48.29.07.1.07.58-.17 1.26Z" />
      </svg>
      {label}
    </a>
  );
}

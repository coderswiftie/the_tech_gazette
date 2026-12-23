const KOLKATA_TZ = "Asia/Kolkata";

export function getNowMs(): number {
  return Date.now();
}

/**
 * Returns the YYYY-MM-DD calendar date in Asia/Kolkata (edition day).
 */
export function getKolkataDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: KOLKATA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * Formats YYYY-MM-DD as "Monday, 21 December 2026".
 */
export function formatEditionDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const utcMidday = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: KOLKATA_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(utcMidday);
}

/**
 * Formats an ISO timestamp in IST, e.g. "21 Dec 2026, 18:17 IST".
 */
export function formatKolkataTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Not yet updated";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Unknown";
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: KOLKATA_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
  return `${formatted} IST`;
}

/**
 * Formats an ISO timestamp concisely for items, e.g. "21 Dec, 14:30 IST".
 */
export function formatShortKolkataTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: KOLKATA_TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
  return `${formatted} IST`;
}

/**
 * Formats YYYY-MM-DD as "MON 21 DEC 2026" for the utility bar.
 */
export function formatUtilityDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr.toUpperCase();
  const utcMidday = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: KOLKATA_TZ,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(utcMidday)
    .replace(/,/g, "")
    .toUpperCase();
}

/**
 * Formats an ISO timestamp as "07:42" (HH:MM IST) for Wire ledger rows.
 */
export function formatWireClock(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "--:--";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: KOLKATA_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
}

/**
 * Formats a date-only string as "21 Dec 2026".
 */
export function formatShortDate(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return "Unknown";
  const date = isoOrDate.length === 10
    ? new Date(`${isoOrDate}T06:30:00Z`)
    : new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: KOLKATA_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

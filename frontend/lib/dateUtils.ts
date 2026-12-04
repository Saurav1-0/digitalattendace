/**
 * India Standard Time (IST / Asia/Kolkata, UTC+05:30) date & time utilities.
 * Ensures consistent Indian local dates and times regardless of server (UTC)
 * or client browser timezone settings.
 */

export const IST_TIMEZONE = "Asia/Kolkata";

/**
 * Returns today's calendar date string (YYYY-MM-DD) in India Standard Time.
 */
export function getTodayIST(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Parses an API timestamp into a Date object.
 * Naive ISO timestamps returned by our backend are already in IST (+05:30).
 * Explicit UTC timestamps (ending with 'Z' or '+00:00') are preserved so
 * Intl.DateTimeFormat converts them to IST automatically.
 */
function parseBackendTimestamp(isoStr: string): Date {
  const trimmed = isoStr.trim();
  const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  return new Date(hasOffset ? trimmed : `${trimmed}+05:30`);
}

/**
 * Formats an API timestamp as local Indian time (e.g. "07:10 AM IST").
 */
export function formatTimeIST(isoStr?: string | null): string {
  if (!isoStr) return "";
  const d = parseBackendTimestamp(isoStr);
  if (Number.isNaN(d.getTime())) return "";
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
  return `${formatted.toUpperCase()} IST`;
}

/**
 * Formats an API timestamp or YYYY-MM-DD date string in India Standard Time.
 */
export function formatDateIST(isoStr?: string | null): string {
  if (!isoStr) return "";
  const trimmed = isoStr.trim();
  // Pure YYYY-MM-DD calendar date
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00+05:30`);
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: IST_TIMEZONE,
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);
  }
  const d = parseBackendTimestamp(trimmed);
  if (Number.isNaN(d.getTime())) return trimmed;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

/**
 * Returns ordinal string (e.g. 1 -> "1st", 2 -> "2nd", 3 -> "3rd", 4 -> "4th").
 */
export function getOrdinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

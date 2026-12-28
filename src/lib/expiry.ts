/** Dates are plain "YYYY-MM-DD" strings here: an expiry date has no time or time zone. */

export type ExpiryGroup = "expired" | "soon" | "week" | "later" | "none";

export const EXPIRY_GROUPS: ExpiryGroup[] = ["expired", "soon", "week", "later", "none"];

export const EXPIRY_GROUP_LABEL: Record<ExpiryGroup, string> = {
  expired: "Expired",
  soon: "Next 3 days",
  week: "This week",
  later: "Later",
  none: "No date",
};

/** Today in France: the server runs in UTC, so late evenings would otherwise be a day off. */
export function todayInParis(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function toUtc(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`);
}

export function daysUntil(iso: string, today: string): number {
  return Math.round((toUtc(iso) - toUtc(today)) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  return new Date(toUtc(iso) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Same day next month, or that month's last day (31 Jan -> 28 Feb). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export function expiryGroup(expiresAt: string | null, today: string): ExpiryGroup {
  if (!expiresAt) return "none";
  const days = daysUntil(expiresAt, today);
  if (days < 0) return "expired";
  if (days <= 3) return "soon";
  if (days <= 7) return "week";
  return "later";
}

const WALK_ORDER = ["FRIDGE", "FREEZER", "CUPBOARD"];

/** Packs still waiting for a date, place by place. */
export function datePassQueue<
  T extends { expiresAt: string | null; noDate: boolean; location: string; product: { name: string } },
>(items: T[]): T[] {
  return items
    .filter((i) => !i.expiresAt && !i.noDate)
    .sort(
      (a, b) =>
        WALK_ORDER.indexOf(a.location) - WALK_ORDER.indexOf(b.location) ||
        a.product.name.localeCompare(b.product.name, "fr"),
    );
}

/** Past its "use by" date: unsafe, so it never counts as available for a recipe. */
export function isUnsafe(
  item: { expiresAt: string | null; dateKind: "USE_BY" | "BEST_BEFORE" | null },
  today: string,
): boolean {
  return !!item.expiresAt && item.dateKind === "USE_BY" && daysUntil(item.expiresAt, today) < 0;
}

export function expiryLabel(
  item: { expiresAt: string | null; dateKind: "USE_BY" | "BEST_BEFORE" | null },
  today: string,
): string {
  if (!item.expiresAt) return "No date";
  const days = daysUntil(item.expiresAt, today);
  if (days < 0) return item.dateKind === "USE_BY" ? "Do not eat" : "Check before eating";
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days <= 7) return `${days} days`;
  const [y, m, d] = item.expiresAt.split("-");
  return `${d}/${m}/${y}`;
}

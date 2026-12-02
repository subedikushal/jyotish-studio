/** Time zone validation and UTC offset resolution using the runtime's IANA zone database. */

export function isTimeZone(zone: string): boolean {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** UTC offset in hours of an IANA zone for a local wall-clock time, using the runtime's zone database. */
export function zoneOffsetHours(zone: string, y: number, mo: number, d: number, h: number, mi: number): number {
  const asUtc = new Date(0);
  asUtc.setUTCFullYear(y, mo - 1, d);
  asUtc.setUTCHours(h, mi, 0, 0);
  const offsetAt = (ms: number): number => {
    try {
      const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", era: "short" }).formatToParts(new Date(ms));
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
      const era = parts.find((p) => p.type === "era")?.value ?? "AD";
      const local = new Date(0);
      local.setUTCFullYear(era.startsWith("B") ? 1 - get("year") : get("year"), get("month") - 1, get("day"));
      local.setUTCHours(get("hour"), get("minute"), get("second"), 0);
      return (local.getTime() - ms) / 3600000;
    } catch {
      return 0;
    }
  };
  const first = offsetAt(asUtc.getTime());
  return offsetAt(asUtc.getTime() - first * 3600000);
}

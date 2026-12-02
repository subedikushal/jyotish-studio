import * as z from "zod/v4";
import { fromJulianDay, julianDay, weekdayOfJd } from "../../engine/astro.js";
import { WEEKDAYS } from "../../engine/base.js";
import { BS_FIRST, BS_LAST, BS_MONTHS, bsDaysInMonth, bsFromCivil, bsToCivil } from "../../engine/bs.js";
import { InputError, formatIsoDate } from "../format.js";

export const convertDateInput = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").describe("Date to convert as YYYY-MM-DD (month 1 is Baishakh for bikram_sambat)"),
  from: z.enum(["bikram_sambat", "gregorian"]).describe("Calendar of the input date"),
});

export const convertDateResult = z.object({
  gregorian: z.string(),
  bikram_sambat: z.string(),
  bs_month_name: z.string(),
  weekday: z.string(),
  approximate: z.boolean(),
});

export type ConvertDateInput = z.infer<typeof convertDateInput>;
export type ConvertDateResult = z.infer<typeof convertDateResult>;

export function convertDateFacts(args: ConvertDateInput): ConvertDateResult {
  const [, ys, ms, ds] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(args.date)!;
  const year = Number(ys);
  const month = Number(ms);
  const day = Number(ds);

  if (month < 1 || month > 12) {
    throw new InputError(`date: month ${month} is out of range (1 to 12).`);
  }

  if (args.from === "bikram_sambat") {
    if (year < BS_FIRST || year > BS_LAST) {
      throw new InputError(`date: Bikram Sambat year ${year} is outside the supported table (${BS_FIRST} to ${BS_LAST}).`);
    }
    const maxDay = bsDaysInMonth(year, month);
    if (day < 1 || day > maxDay) {
      throw new InputError(`date: day ${day} does not exist in ${BS_MONTHS[month - 1]} ${year} B.S. (that month has ${maxDay} days).`);
    }
    const ad = bsToCivil(year, month, day)!;
    const jd = julianDay(ad.year, ad.month, ad.day, 12, true);
    return {
      gregorian: formatIsoDate(ad.year, ad.month, ad.day),
      bikram_sambat: formatIsoDate(year, month, day),
      bs_month_name: BS_MONTHS[month - 1],
      weekday: WEEKDAYS[weekdayOfJd(jd)],
      approximate: ad.approximate,
    };
  }

  const jd = julianDay(year, month, day, 12, true);
  const rt = fromJulianDay(jd, true);
  if (rt.year !== year || rt.month !== month || rt.day !== day) {
    throw new InputError(`date: "${args.date}" is not a valid Gregorian calendar date.`);
  }
  const bs = bsFromCivil(year, month, day, true);
  if (!bs) {
    throw new InputError(`date: "${args.date}" is outside the Bikram Sambat table (B.S. ${BS_FIRST} to ${BS_LAST}).`);
  }
  return {
    gregorian: formatIsoDate(year, month, day),
    bikram_sambat: formatIsoDate(bs.year, bs.month, bs.day),
    bs_month_name: BS_MONTHS[bs.month - 1],
    weekday: WEEKDAYS[weekdayOfJd(jd)],
    approximate: bs.approximate,
  };
}

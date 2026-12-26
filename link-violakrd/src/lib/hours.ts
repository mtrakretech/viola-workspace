/**
 * Weekly opening hours, in Iraq time. Index 0 is Sunday, like Date.getDay().
 * A day is null when closed. Closing at or before the opening time means the
 * next day: 18:00–02:00 ends after midnight and 00:00–00:00 is the whole day.
 */
export type DayHours = { open: string; close: string } | null;
export type Hours = DayHours[];

const DAY = 1440;
/** Iraq is UTC+3 all year, without summer time. */
const IRAQ = 3 * 60 * 60 * 1000;
const isTime = (value: unknown): value is string => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

export const startHours = (): Hours => Array.from({ length: 7 }, () => ({ open: "09:00", close: "23:00" }));

export function normalizeHours(value: unknown): Hours | undefined {
  if (!Array.isArray(value) || value.length !== 7) return undefined;
  return value.map(day => day && isTime(day.open) && isTime(day.close) ? { open: day.open, close: day.close } : null);
}

/** Dates (Iraq time, both included) with other hours than the week: Eid, holidays. Null hours: closed. */
export type SpecialDay = { from: string; to: string; name: string; hours: DayHours };
const isDate = (value: unknown): value is string => typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value)) && dateOf(Date.parse(value)) === value;
const dateOf = (utc: number) => new Date(utc).toISOString().slice(0, 10);
/** Today in Iraq, as YYYY-MM-DD. */
export const iraqDate = (at: number) => dateOf(at + IRAQ);

export function normalizeSpecialDays(value: unknown): SpecialDay[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 30).flatMap(day => {
    if (!day || !isDate(day.from)) return [];
    const time = day.hours;
    return [{
      from: day.from, to: isDate(day.to) && day.to > day.from ? day.to : day.from,
      name: typeof day.name === "string" ? day.name.slice(0, 40) : "",
      hours: time && isTime(time.open) && isTime(time.close) ? { open: time.open, close: time.close } : null,
    }];
  });
}

const words = {
  en: { open: "Open now", until: (t: string) => `until ${t}`, closed: "Closed", opens: (t: string, day: string) => `opens ${day ? `${day} ` : ""}${t}`, tomorrow: "tomorrow", allDay: "24 hours", days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] },
  ckb: { open: "ئێستا کراوەیە", until: (t: string) => `تا ${t}`, closed: "داخراوە", opens: (t: string, day: string) => `${day ? `${day} ` : ""}${t} دەکرێتەوە`, tomorrow: "سبەی", allDay: "24 کاتژمێر", days: ["یەکشەممە", "دووشەممە", "سێشەممە", "چوارشەممە", "پێنجشەممە", "هەینی", "شەممە"] },
  ar: { open: "مفتوح الآن", until: (t: string) => `حتى ${t}`, closed: "مغلق", opens: (t: string, day: string) => `يفتح ${day ? `${day} ` : ""}${t}`, tomorrow: "غداً", allDay: "24 ساعة", days: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] },
};
export type HoursLanguage = keyof typeof words;

/** The real hours `offset` days from now: a special day wins over the weekday. */
function dayAt(hours: Hours, special: SpecialDay[], at: number, offset: number) {
  const utc = at + IRAQ + offset * DAY * 60_000;
  const date = dateOf(utc), weekday = new Date(utc).getUTCDay();
  const own = special.find(day => day.from <= date && date <= day.to);
  return { date, weekday, name: own?.name.trim() ?? "", hours: own ? own.hours : hours[weekday] };
}

/** The next seven days, today first. */
export function weekList(hours: Hours, special: SpecialDay[], at: number, language: HoursLanguage = "en") {
  const say = words[language];
  return Array.from({ length: 7 }, (_, offset) => {
    const day = dayAt(hours, special, at, offset);
    return { day: say.days[day.weekday], name: day.name, time: !day.hours ? say.closed : day.hours.open === day.hours.close ? say.allDay : `${day.hours.open} – ${day.hours.close}` };
  });
}

/** What to show at this moment, or null when no day has hours. */
export function openStatus(hours: Hours, special: SpecialDay[], at: number, language: HoursLanguage = "en"): { open: boolean; text: string } | null {
  if (!hours.some(Boolean)) return null;
  const say = words[language];
  const iraq = new Date(at + IRAQ);
  const now = iraq.getUTCHours() * 60 + iraq.getUTCMinutes();
  // Yesterday counts too: its evening may run past midnight. Far enough ahead for a long holiday.
  const times = Array.from({ length: 62 }, (_, i) => i - 1).flatMap(offset => {
    const day = dayAt(hours, special, at, offset);
    if (!day.hours) return [];
    const start = offset * DAY + minutes(day.hours.open);
    const length = minutes(day.hours.close) - minutes(day.hours.open);
    return [{ offset, day, start, end: start + (length > 0 ? length : length + DAY), opens: day.hours.open }];
  });
  const current = times.filter(time => time.start <= now && now < time.end);
  if (current.length) {
    let end = Math.max(...current.map(time => time.end));
    // Hours that continue without a break count as one.
    for (const time of times) if (time.start <= end && time.end > end) end = time.end;
    if (end - now >= DAY) return { open: true, text: say.open };
    const close = `${String(Math.floor(end % DAY / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
    return { open: true, text: `${say.open} · ${say.until(close)}` };
  }
  const today = dayAt(hours, special, at, 0);
  const closed = [say.closed, !today.hours && today.name].filter(Boolean).join(" · ");
  const next = times.find(time => time.start > now);
  if (!next) return { open: false, text: closed };
  const day = next.offset === 0 ? "" : next.offset === 1 ? say.tomorrow
    : next.offset <= 7 ? say.days[next.day.weekday] : `${Number(next.day.date.slice(8))}/${Number(next.day.date.slice(5, 7))}`;
  return { open: false, text: `${closed} · ${say.opens(next.opens, day)}` };
}

/** The same hours for search engines (schema.org). */
export function hoursForSearch(hours: Hours, special: SpecialDay[]) {
  const time = (day: DayHours) => !day ? { opens: "00:00", closes: "00:00" } : day.open === day.close ? { opens: "00:00", closes: "23:59" } : { opens: day.open, closes: day.close };
  return {
    openingHoursSpecification: hours.flatMap((day, i) => day ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${words.en.days[i]}`, ...time(day) }] : []),
    ...(special.length ? { specialOpeningHoursSpecification: special.map(day => ({ "@type": "OpeningHoursSpecification", ...(day.name ? { name: day.name } : {}), validFrom: day.from, validThrough: day.to, ...time(day.hours) })) } : {}),
  };
}

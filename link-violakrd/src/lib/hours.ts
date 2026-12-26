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

const words = {
  en: { open: "Open now", until: (t: string) => `until ${t}`, closed: "Closed", opens: (t: string, day: string) => `opens ${day ? `${day} ` : ""}${t}`, tomorrow: "tomorrow", days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] },
  ckb: { open: "ئێستا کراوەیە", until: (t: string) => `تا ${t}`, closed: "داخراوە", opens: (t: string, day: string) => `${day ? `${day} ` : ""}${t} دەکرێتەوە`, tomorrow: "سبەی", days: ["یەکشەممە", "دووشەممە", "سێشەممە", "چوارشەممە", "پێنجشەممە", "هەینی", "شەممە"] },
  ar: { open: "مفتوح الآن", until: (t: string) => `حتى ${t}`, closed: "مغلق", opens: (t: string, day: string) => `يفتح ${day ? `${day} ` : ""}${t}`, tomorrow: "غداً", days: ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] },
};

/** What to show at this moment, or null when no day has hours. */
export function openStatus(hours: Hours, at: number, language: keyof typeof words = "en"): { open: boolean; text: string } | null {
  if (!hours.some(Boolean)) return null;
  const say = words[language];
  const iraq = new Date(at + IRAQ);
  const today = iraq.getUTCDay();
  const now = iraq.getUTCHours() * 60 + iraq.getUTCMinutes();
  // Yesterday counts too: its evening may run past midnight.
  const times = Array.from({ length: 9 }, (_, i) => i - 1).flatMap(offset => {
    const day = hours[(today + offset + 7) % 7];
    if (!day) return [];
    const start = offset * DAY + minutes(day.open);
    const length = minutes(day.close) - minutes(day.open);
    return [{ offset, start, end: start + (length > 0 ? length : length + DAY), opens: day.open }];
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
  const next = times.find(time => time.start > now)!;
  const day = next.offset === 0 ? "" : next.offset === 1 ? say.tomorrow : say.days[(today + next.offset) % 7];
  return { open: false, text: `${say.closed} · ${say.opens(next.opens, day)}` };
}

"use client";
import { useEffect, useState } from "react";
import { openStatus, weekList, type Hours, type HoursLanguage, type SpecialDay } from "@/lib/hours";

/** "Open now" or "Closed", kept right while the page stays open. With `week`, a tap shows the next seven days. */
export default function OpenNow({ hours, special = [], week, at, language }: { hours: Hours; special?: SpecialDay[]; week: boolean; /** The server's time, so the first picture is the same on both sides. */ at: number; language?: HoursLanguage }) {
  const [now, setNow] = useState(at);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, []);
  const status = openStatus(hours, special, now, language);
  if (!status) return null;
  const className = `open-now${status.open ? " is-open" : ""}`;
  if (!week) return <p className={className}><i aria-hidden="true" />{status.text}</p>;
  return <details className="open-week">
    <summary className={className}><i aria-hidden="true" />{status.text}<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" /></svg></summary>
    <ul>{weekList(hours, special, now, language).map(day => <li key={day.day}><span>{day.day}{day.name && <small dir="auto">{day.name}</small>}</span><span className="open-week-time">{day.time}</span></li>)}</ul>
  </details>;
}

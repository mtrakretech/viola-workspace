"use client";
import { useEffect, useState } from "react";
import { openStatus, type Hours } from "@/lib/hours";

/** "Open now" or "Closed", kept right while the page stays open. */
export default function OpenNow({ hours, at, language }: { hours: Hours; /** The server's time, so the first picture is the same on both sides. */ at: number; language?: "en" | "ckb" | "ar" }) {
  const [now, setNow] = useState(at);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, []);
  const status = openStatus(hours, now, language);
  return status && <p className={`open-now${status.open ? " is-open" : ""}`}><i aria-hidden="true" />{status.text}</p>;
}

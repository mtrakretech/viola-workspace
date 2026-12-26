"use client";
import { startHours, type DayHours, type Hours } from "@/lib/hours";
import { ToggleField } from "./controls";

const week = [[6, "Saturday"], [0, "Sunday"], [1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"]] as const;

export function HoursSettings({ hours, onChange }: { hours?: Hours; onChange: (hours?: Hours) => void }) {
  const set = (index: number, day: DayHours) => onChange(hours!.map((old, i) => i === index ? day : old));
  const first = hours && (week.map(([index]) => hours[index]).find(Boolean) ?? null);
  return <div className="hours-settings">
    <ToggleField label="Show “Open now” or “Closed”" description="Changes by itself from the opening hours below (Iraq time)." checked={!!hours} onChange={on => onChange(on ? startHours() : undefined)} />
    {hours && <div className="hours-days">
      {week.map(([index, name]) => {
        const day = hours[index];
        return <div className="hours-day" key={index}>
          <label className="visibility-toggle">
            <input type="checkbox" checked={!!day} onChange={event => set(index, event.target.checked ? { ...(first ?? { open: "09:00", close: "23:00" }) } : null)} />
            <span className="toggle-track" aria-hidden="true" /><span>{name}</span>
          </label>
          {day ? <span className="hours-times">
            <TimeSelect label={`${name} opens`} value={day.open} onChange={open => set(index, { ...day, open })} />
            <span aria-hidden="true">–</span>
            <TimeSelect label={`${name} closes`} value={day.close} onChange={close => set(index, { ...day, close })} />
          </span> : <span className="hours-closed">Closed</span>}
        </div>;
      })}
      {first && <button type="button" className="built-in-button" onClick={() => onChange(hours.map(day => day && { ...first }))}>Use {first.open} – {first.close} for all open days</button>}
      <span className="field-hint">Closing after midnight works too, like 18:00 – 02:00. For 24 hours, use the same time twice.</span>
    </div>}
  </div>;
}

const halfHours = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
/** A list, not a time box: those show AM/PM on some devices and get cut off. */
function TimeSelect({ label, value, onChange }: { label: string; value: string; onChange: (time: string) => void }) {
  return <select className="text-input" aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
    {(halfHours.includes(value) ? halfHours : [...halfHours, value].sort()).map(time => <option key={time}>{time}</option>)}
  </select>;
}

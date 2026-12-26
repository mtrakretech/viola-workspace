"use client";
import { iraqDate, startHours, type DayHours, type Hours, type SpecialDay } from "@/lib/hours";
import { ToggleField } from "./controls";

const week = [[6, "Saturday"], [0, "Sunday"], [1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"]] as const;

export function HoursSettings({ hours, special, week: showWeek, onChange, onSpecial, onWeek }: {
  hours?: Hours; special: SpecialDay[]; week: boolean;
  onChange: (hours?: Hours) => void; onSpecial: (days: SpecialDay[]) => void; onWeek: (show: boolean) => void;
}) {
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
      <ToggleField label="Tap to see the whole week" description="Visitors tap “Open now” to open the list of days." checked={showWeek} onChange={onWeek} />
      <SpecialDays days={special} normal={first ?? null} onChange={onSpecial} />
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

/** Dates with their own hours. The first one that covers a date wins. */
function SpecialDays({ days, normal, onChange }: { days: SpecialDay[]; normal: DayHours; onChange: (days: SpecialDay[]) => void }) {
  const set = (index: number, change: Partial<SpecialDay>) => onChange(days.map((day, i) => i === index ? { ...day, ...change } : day));
  const today = iraqDate(Date.now());
  return <div className="special-days">
    <div><strong>Special days</strong><small>Eid, holidays or any dates with other hours. They replace the normal hours, then the normal hours return by themselves.</small></div>
    {days.map((day, index) => <div className="special-day" key={index}>
      <div className="special-day-top">
        <input className="text-input" aria-label="Name of the special day" maxLength={40} placeholder="Name, like Eid" value={day.name} onChange={event => set(index, { name: event.target.value })} />
        <button type="button" className="built-in-button" aria-label={`Remove ${day.name || "special day"}`} onClick={() => onChange(days.filter((_, i) => i !== index))}>Remove</button>
      </div>
      <div className="special-day-dates">
        {/* A cleared date gives "": keep the last real one. */}
        <label><span>From</span><input className="text-input" type="date" value={day.from} onChange={event => event.target.value && set(index, { from: event.target.value, to: day.to < event.target.value ? event.target.value : day.to })} /></label>
        <label><span>To</span><input className="text-input" type="date" min={day.from} value={day.to} onChange={event => event.target.value && set(index, { to: event.target.value })} /></label>
      </div>
      <div className="hours-day">
        <label className="visibility-toggle">
          <input type="checkbox" checked={!!day.hours} onChange={event => set(index, { hours: event.target.checked ? { ...(normal ?? { open: "09:00", close: "23:00" }) } : null })} />
          <span className="toggle-track" aria-hidden="true" /><span>{day.hours ? "Open" : "Closed"}</span>
        </label>
        {day.hours && <span className="hours-times">
          <TimeSelect label="Special day opens" value={day.hours.open} onChange={open => set(index, { hours: { ...day.hours!, open } })} />
          <span aria-hidden="true">–</span>
          <TimeSelect label="Special day closes" value={day.hours.close} onChange={close => set(index, { hours: { ...day.hours!, close } })} />
        </span>}
      </div>
      {day.to < today && <span className="field-hint">These dates have passed. You can remove them.</span>}
    </div>)}
    {days.length < 30 && <button type="button" className="built-in-button" onClick={() => onChange([...days, { from: today, to: today, name: "", hours: null }])}>＋ Add special days</button>}
  </div>;
}

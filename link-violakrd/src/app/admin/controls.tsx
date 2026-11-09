"use client";

import type { ColorKey, ProfileTheme, TextElementKey, TextStyle } from "@/lib/defaults";

export function PanelHeading({ title, description }: { title: string; description: string }) {
  return <div className="panel-heading"><div><h2>{title}</h2><p>{description}</p></div></div>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="form-field"><span className="field-label">{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>;
}

export function RangeField({ label, value, min, max, suffix, onChange }: { label: string; value: number; min: number; max: number; suffix: string; onChange: (value: number) => void }) {
  return (
    <label className="range-field">
      <span><strong>{label}</strong><b>{value}{suffix}</b></span>
      <input type="range" min={min} max={max} value={value || min} onChange={event => onChange(Number(event.target.value))} />
    </label>
  );
}

export function ToggleField({ label, description, checked, onChange }: { label: string; description?: string; checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="toggle-field">
      <input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} />
      <span className="toggle-track" aria-hidden="true" />
      <span className="toggle-copy"><strong>{label}</strong>{description && <small>{description}</small>}</span>
    </label>
  );
}

function isHex(value: string) { return /^#[0-9a-f]{6}$/i.test(value); }

/** Swatch + native colour picker + free-text hex, so any valid CSS colour works. */
export function ColorRow({ label, description, value, onChange }: { label: string; description?: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="color-row">
      <span className="color-swatch" style={{ backgroundColor: value }} />
      <span className="color-label"><strong>{label}</strong>{description && <small>{description}</small>}</span>
      <label className="color-picker" aria-label={`${label} picker`}>
        <input type="color" value={isHex(value) ? value : "#ffffff"} onChange={event => onChange(event.target.value)} />
      </label>
      <input className="color-hex" value={value} onChange={event => onChange(event.target.value)} aria-label={`${label} hex value`} spellCheck={false} />
    </div>
  );
}

/** One themed section of the colour editor, e.g. "Surfaces". */
export function ColorGroup({
  title, hint, colors, values, onChange, onReset,
}: {
  title: string;
  hint: string;
  colors: { key: ColorKey; label: string; description: string }[];
  values: ProfileTheme;
  onChange: (key: ColorKey, value: string) => void;
  onReset: () => void;
}) {
  return (
    <section className="color-group">
      <header className="color-group-head">
        <span><strong>{title}</strong><small>{hint}</small></span>
        <button type="button" className="color-reset-button" onClick={onReset} data-ui-copy="copy-91f45dbf691c">Reset</button>
      </header>
      <div className="color-list">
        {colors.map(color => (
          <ColorRow key={color.key} label={color.label} description={color.description} value={values[color.key]} onChange={value => onChange(color.key, value)} />
        ))}
      </div>
    </section>
  );
}

/**
 * Font controls for one text element. Numeric fields start blank so the
 * responsive CSS defaults survive until the admin actually chooses a value.
 */
type NumericKey = "size" | "weight" | "letterSpacing" | "lineHeight";
const numericFields: { key: NumericKey; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: "size", label: "Size", min: 6, max: 90, step: 1, unit: "px" },
  { key: "weight", label: "Weight", min: 100, max: 900, step: 100, unit: "" },
  { key: "letterSpacing", label: "Letter", min: -0.2, max: 1, step: 0.01, unit: "em" },
  { key: "lineHeight", label: "Line", min: 0.5, max: 3, step: 0.05, unit: "" },
];

/**
 * Font controls for one text element.
 *
 * Laid out as a fixed grid rather than a flex row so every label and unit
 * lines up down the column. The unit sits inside the input as a suffix instead
 * of below it, which is what previously let "px" collide with the next field.
 */
export function TextStyleRow({
  label, description, style, families, onChange,
}: {
  label: string;
  description: string;
  style: TextStyle;
  families: string[];
  onChange: (changes: Partial<TextStyle>) => void;
}) {
  const sampleFamily = style.font === "serif"
    ? "'Playfair Display', Georgia, serif"
    : style.font === "sans" || !style.font
      ? "'DM Sans', Arial, sans-serif"
      : `"${style.font.replace(/[^a-zA-Z0-9 _-]/g, "")}", sans-serif`;
  return (
    <div className="text-style-row">
      <div className="text-style-head">
        <span className="text-style-label"><strong>{label}</strong><small>{description}</small></span>
        <span className="text-style-sample" style={{ fontFamily: sampleFamily, textTransform: style.uppercase ? "uppercase" : "none" }} data-ui-copy="copy-0443f41b697e">Aa</span>
      </div>

      <div className="text-style-grid">
        <label className="ts-field ts-font">
          <span className="ts-label" data-ui-copy="copy-675eaf0f294a">Font</span>
          <select className="text-input" value={style.font} onChange={event => onChange({ font: event.target.value })}>
            <option value="sans" data-ui-copy="copy-24e6df877093">Built-in Sans</option>
            <option value="serif" data-ui-copy="copy-5f08f3c0a272">Built-in Serif</option>
            {families.map(family => <option key={family} value={family}>{family}</option>)}
          </select>
        </label>

        {numericFields.map(({ key, label: fieldLabel, min, max, step, unit }) => (
          <label className="ts-field" key={key}>
            <span className="ts-label">{fieldLabel}</span>
            <span className="ts-input">
              <input
                type="number"
                value={style[key] || ""}
                min={min}
                max={max}
                step={step}
                placeholder="–"
                onChange={event => onChange({ [key]: event.target.value === "" ? 0 : Number(event.target.value) } as Partial<TextStyle>)}
                aria-label={`${label} ${fieldLabel}`} data-ui-placeholder="copy-de09c85f43e5"
              />
              {unit && <i aria-hidden="true">{unit}</i>}
            </span>
          </label>
        ))}

        <label className="ts-field ts-upper" title="Force uppercase" data-ui-title="copy-7f28c4081ebf">
          <span className="ts-label" data-ui-copy="copy-2c420b18923a">Case</span>
          <span className="ts-input">
            <input
              type="checkbox"
              checked={style.uppercase}
              onChange={event => onChange({ uppercase: event.target.checked })}
              aria-label={`${label} uppercase`}
            />
            <i className="ts-upper-badge">AA</i>
          </span>
        </label>
      </div>
    </div>
  );
}

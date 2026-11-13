"use client";
import { bioPath, bioMedia } from "@/lib/base-path";

import { useState } from "react";
import { colorGroups, emptyTextStyle, initial, textElements, type ColorKey, type CustomFont, type FontFormat, type Profile, type TextElementKey } from "@/lib/defaults";
import { ColorGroup, PanelHeading, RangeField, TextStyleRow, ToggleField } from "./controls";

function safeFontSource(src: string) {
  if (/^\/uploads\/fonts\/[a-zA-Z0-9._-]+$/.test(src)) return src;
  try { const url = new URL(src); return url.protocol === "https:" ? url.href.replace(/[()'"\\\s]/g, c => encodeURIComponent(c)) : ""; }
  catch { return ""; }
}

export default function AppearanceSettings({
  profile, update,
}: { profile: Profile; update: <K extends keyof Profile["theme"]>(key: K, value: Profile["theme"][K]) => void }) {
  const [uploading, setUploading] = useState<string | null>(null);
  const [fontMessage, setFontMessage] = useState("");
  const fonts = profile.theme.customFonts ?? [];

  const fontFaces = fonts.flatMap(font => {
    const src = safeFontSource(font.src);
    if (!src || !["woff2", "woff", "ttf", "otf"].includes(font.format)) return [];
    const family = font.family.replace(/[^a-zA-Z0-9 _-]/g, "").trim() || "Custom Font";
    const format = font.format === "ttf" ? "truetype" : font.format === "otf" ? "opentype" : font.format;
    const weight = /^(100 900|[1-9]00)$/.test(font.weight) ? font.weight : "400";
    return [`@font-face{font-family:"${family}";src:url("${bioMedia(src)}") format("${format}");font-style:${font.style === "italic" ? "italic" : "normal"};font-weight:${weight};font-display:swap}`];
  }).join("\n");

  const setColor = (key: ColorKey, value: string) => update(key, value);

  const addFont = () => update("customFonts", [...fonts, { id: crypto.randomUUID(), family: `Custom Font ${fonts.length + 1}`, src: "", format: "woff2", weight: "400", style: "normal" }]);

  const changeFont = (id: string, changes: Partial<CustomFont>) => {
    update("customFonts", fonts.map(font => font.id === id ? { ...font, ...changes } : font));
  };

  const removeFont = (id: string) => {
    // Any element using this family falls back to the built-in sans, otherwise
    // it would render with a family that no longer exists.
    const family = fonts.find(font => font.id === id)?.family;
    update("customFonts", fonts.filter(font => font.id !== id));
    if (!family) return;
    const typography = { ...profile.theme.typography };
    (Object.keys(typography) as TextElementKey[]).forEach(key => {
      if (typography[key].font === family) typography[key] = { ...typography[key], font: "sans" };
    });
    update("typography", typography);
  };

  const uploadFont = async (font: CustomFont, file: File) => {
    setUploading(font.id); setFontMessage("");
    try {
      const form = new FormData(); form.set("file", file);
      const response = await fetch(bioPath("/api/admin/fonts"), { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Font upload failed.");
      changeFont(font.id, { src: result.src, format: result.format as FontFormat });
      setFontMessage(`${file.name} uploaded.`);
    } catch (error) { setFontMessage(error instanceof Error ? error.message : "Font upload failed."); }
    finally { setUploading(null); }
  };

  const fontLibrary = [...new Set(fonts.filter(font => safeFontSource(font.src)).map(font => font.family))];

  return (
    <div className="appearance-stack">
      {fontFaces && <style>{fontFaces}</style>}

      <div className="panel settings-panel">
        <PanelHeading title="Colours" description="Every colour on your profile is editable. Use the swatch picker or type a hex value." data-ui-title="copy-5ca83ffef651" />
        {colorGroups.map(group => (
          <ColorGroup
            key={group.title}
            title={group.title}
            hint={group.hint}
            colors={group.colors}
            values={profile.theme}
            onChange={setColor}
            onReset={() => group.colors.forEach(item => setColor(item.key, initial.theme[item.key]))}
          />
        ))}
      </div>

      <div className="panel settings-panel">
        <PanelHeading title="Shape & depth" description="Change the outline, spacing, and elevation of your card." data-ui-title="copy-e4c102fd9bc8" />
        <div className="range-settings">
          <RangeField label="Card corner roundness" value={profile.theme.radius} min={0} max={64} suffix="px" onChange={value => update("radius", value)} />
          <RangeField label="Link corner roundness" value={profile.theme.linkRadius} min={0} max={48} suffix="px" onChange={value => update("linkRadius", value)} />
          <RangeField label="Card width" value={profile.theme.width} min={300} max={900} suffix="px" onChange={value => update("width", value)} />
          <RangeField label="Shadow depth" value={profile.theme.shadow} min={0} max={100} suffix="%" onChange={value => update("shadow", value)} />
        </div>
        <ToggleField
          label="Decorative background rings"
          description="Show the two soft circles behind your card."
          checked={profile.theme.deco !== false}
          onChange={value => update("deco", value)}
        />
        <div className="design-tip">
          <span data-ui-copy="copy-18e78e6442d0">✦</span>
          <p><strong data-ui-copy="copy-bb7fb66d1156">Keep it easy on the eyes.</strong><span data-ui-copy="copy-18286ecb91a8">Strong contrast makes your links easier to read on every screen.</span></p>
        </div>
      </div>

      <div className="panel settings-panel font-manager">
        <PanelHeading title="Fonts & typography" description="Upload font files, then set the type for each piece of text individually." data-ui-title="copy-ab59e8bb9eaf" />
        <div className="font-list-header">
          <div><strong data-ui-copy="copy-682f71abde33">Your font library</strong><small data-ui-copy="copy-962c5d5ffd3a">WOFF2, WOFF, TTF, OTF · up to 10 MB each</small></div>
          <button className="add-link-button" onClick={addFont} data-ui-copy="copy-3a58605706c6">＋ Add font</button>
        </div>

        {fonts.length === 0 && (
          <div className="font-empty">
            <span data-ui-copy="copy-33f3eff1037c">Aa</span>
            <p><strong data-ui-copy="copy-8a132601c050">No custom fonts yet</strong><br /><span data-ui-copy="copy-d1a38be1d160">Add a font file or paste a secure font URL, then assign it to any text below.</span></p>
          </div>
        )}

        {fonts.map(font => (
          <article className="font-card" key={font.id}>
            <div className="font-card-top">
              <span className="font-preview-sample" style={{ fontFamily: `"${font.family.replace(/[^a-zA-Z0-9 _-]/g, "")}", serif` }} data-ui-copy="copy-33f3eff1037c">Aa</span>
              <div className="font-card-meta">
                <strong>{font.family || <span data-ui-copy="copy-8c3eb8f296f8">{"Unnamed font"}</span>}</strong>
                <small>{safeFontSource(font.src) ? `${font.format.toUpperCase()} · ready to use` : <span data-ui-copy="copy-341497aba90c">{"Add a file or secure URL to enable this font"}</span>}</small>
              </div>
              <button className="remove-font" onClick={() => removeFont(font.id)} aria-label={`Remove ${font.family}`} data-ui-copy="copy-694ae39a58a7">×</button>
            </div>

            <div className="font-config-grid">
              <label className="form-field">
                <span className="field-label" data-ui-copy="copy-01d819f22d9b">Font family name</span>
                <input className="text-input" value={font.family} onChange={event => changeFont(font.id, { family: event.target.value })} placeholder="e.g. Editorial Sans" data-ui-placeholder="copy-2ee60fa3ae0d" />
              </label>
              <label className="form-field">
                <span className="field-label" data-ui-copy="copy-460d96269393">File type</span>
                <select className="text-input" value={font.format} onChange={event => changeFont(font.id, { format: event.target.value as FontFormat })}>
                  <option value="woff2" data-ui-copy="copy-59b12fe202c9">WOFF2</option><option value="woff" data-ui-copy="copy-77e542018de7">WOFF</option>
                  <option value="ttf" data-ui-copy="copy-5d4294060d12">TTF</option><option value="otf" data-ui-copy="copy-246c7ee403ca">OTF</option>
                </select>
              </label>
              <label className="form-field">
                <span className="field-label" data-ui-copy="copy-b2ce2d3e08e6">Weight</span>
                <select className="text-input" value={font.weight} onChange={event => changeFont(font.id, { weight: event.target.value })}>
                  <option value="100 900" data-ui-copy="copy-f02da7bdd9c4">Variable (100–900)</option>
                  {[100, 200, 300, 400, 500, 600, 700, 800, 900].map(weight => <option value={String(weight)} key={weight}>{weight}</option>)}
                </select>
              </label>
              <label className="form-field">
                <span className="field-label" data-ui-copy="copy-186f465ab99c">Style</span>
                <select className="text-input" value={font.style} onChange={event => changeFont(font.id, { style: event.target.value as "normal" | "italic" })}>
                  <option value="normal" data-ui-copy="copy-6cda3528c0ba">Regular</option><option value="italic" data-ui-copy="copy-177cfe4a6d49">Italic</option>
                </select>
              </label>
            </div>

            <div className="font-source-row">
              <label className="form-field">
                <span className="field-label" data-ui-copy="copy-49d2ff6ab928">Secure font URL or uploaded file path</span>
                <input className="text-input" value={font.src} onChange={event => changeFont(font.id, { src: event.target.value })} placeholder="https://… or /uploads/fonts/…" spellCheck={false} data-ui-placeholder="copy-c81cb19fbed2" />
                <span className="field-hint" data-ui-copy="copy-8c7b5cf4128e">External font hosts must allow cross-origin font loading.</span>
              </label>
              <label className="font-upload-button">
                <input type="file" accept=".woff2,.woff,.ttf,.otf,.eot,font/woff2,font/woff,font/ttf,font/otf" disabled={uploading === font.id} onChange={event => { const file = event.currentTarget.files?.[0]; if (file) void uploadFont(font, file); event.currentTarget.value = ""; }} />
                <span>{uploading === font.id ? <span data-ui-copy="copy-a9343207f73d">{"Uploading…"}</span> : <span data-ui-copy="copy-6bc571c4c248">{"↑ Upload font"}</span>}</span>
              </label>
            </div>
          </article>
        ))}

        {fontMessage && <p className="font-message" role="status">{fontMessage}</p>}

        <div className="text-style-head-block">
          <div>
            <strong data-ui-copy="copy-4bdd5d3abb5b">Text styling</strong>
            <small data-ui-copy="copy-fcc83eb05db4">Blank numeric fields keep the built-in responsive sizes. Set a value to override it.</small>
          </div>
          <button type="button" className="color-reset-button" onClick={() => {
            textElements.forEach(({ key }) => update("typography", { ...profile.theme.typography, [key]: emptyTextStyle(profile.theme.typography[key].font) }));
          }} data-ui-copy="copy-51a6d7830589">Reset all text</button>
        </div>

        <div className="text-style-list">
          {textElements.map(element => (
            <TextStyleRow
              key={element.key}
              label={element.label}
              description={element.description}
              style={profile.theme.typography[element.key]}
              families={fontLibrary}
              onChange={changes => update("typography", { ...profile.theme.typography, [element.key]: { ...profile.theme.typography[element.key], ...changes } })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

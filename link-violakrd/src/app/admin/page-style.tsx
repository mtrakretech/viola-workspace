"use client";
import { colorThemes, pageStyles, type Profile, type ProfileTheme } from "@/lib/defaults";
import { useContext, useEffect, useMemo, useState } from "react";
import { bioMedia } from "@/lib/base-path";
import { brandThemes } from "@/lib/brand";
import { PageLook } from "./client-logo";
import { PanelHeading, RangeField, ToggleField } from "./controls";
import { drawLogo, hardToSee, logoToFile, readPicture, send, type Logo } from "./logo-art";
import { isPageClient, useClients } from "./workspace-clients";

type Update = <K extends keyof ProfileTheme>(key: K, value: ProfileTheme[K]) => void;

/** One-tap looks: the page's structure, then its colours. */
export function StyleGallery({ profile, change }: { profile: Profile; change: (update: (profile: Profile) => Profile) => void }) {
  const theme = profile.theme;
  const same = (values: Partial<ProfileTheme>) => (Object.keys(values) as (keyof ProfileTheme)[]).every(key => values[key] === theme[key]);
  const apply: Apply = colors => change(p => ({ ...p, theme: { ...p.theme, ...colors } }));
  return <>
    <div className="panel settings-panel">
      <PanelHeading title="Page style" description="Pick a starting point. Your links, photo and texts stay as they are." />
      <div className="style-grid" role="group" aria-label="Page style">
        {pageStyles.map(style => (
          <button type="button" key={style.id} className={`style-card${same(style.theme) ? " active" : ""}`} aria-pressed={same(style.theme)} onClick={() => change(p => ({
            ...p,
            visibility: { ...p.visibility, ...style.visibility },
            theme: {
              ...p.theme, ...style.theme,
              typography: Object.fromEntries(Object.entries(p.theme.typography).map(([key, text]) => [key, { ...text, font: style.font }])) as ProfileTheme["typography"],
            },
          }))}>
            <StyleSketch id={style.id} theme={theme} />
            <strong>{style.label}</strong><small>{style.description}</small>
          </button>
        ))}
      </div>
    </div>
    <div className="panel settings-panel">
      <PanelHeading title="Colour theme" description="Sets every colour at once. You can still change each one below." />
      <PhotoCheck profile={profile} change={change} />
      <BrandThemes same={same} apply={apply} />
      <ThemeCards label="Colour theme" items={colorThemes} same={same} apply={apply} />
    </div>
  </>;
}

type Same = (values: Partial<ProfileTheme>) => boolean;
type Apply = (colors: Partial<ProfileTheme>) => void;
function ThemeCards({ label, items, same, apply }: { label: string; items: typeof colorThemes; same: Same; apply: Apply }) {
  return <div className="theme-grid" role="group" aria-label={label}>
    {items.map(item => (
      <button type="button" key={item.id} className={`theme-card${same(item.colors) ? " active" : ""}`} aria-pressed={same(item.colors)} onClick={() => apply(item.colors)}>
        <span className="theme-swatch" style={{ background: item.colors.page }}><span style={{ background: item.colors.panel }}><i style={{ background: item.colors.text }} /><b style={{ background: item.colors.button }} /><b style={{ background: item.colors.button }} /></span></span>
        <span>{item.label}</span>
      </button>
    ))}
  </div>;
}

/** Says when the photo cannot be seen on the chosen colours, and offers to recolour it. */
function PhotoCheck({ profile, change }: { profile: Profile; change: (update: (profile: Profile) => Profile) => void }) {
  const { avatar, theme } = profile;
  const [photo, setPhoto] = useState<{ src: string; logo: Logo } | null>(null);
  const [state, setState] = useState("");
  useEffect(() => {
    let current = true;
    setState("");
    if (avatar) readPicture(bioMedia(avatar)).then(logo => { if (current) setPhoto({ src: avatar, logo }); }).catch(() => {});
    return () => { current = false; };
  }, [avatar]);
  if (!photo || photo.src !== avatar || !profile.visibility.avatar || !hardToSee(photo.logo, theme.panel)) return null;
  const fix = async () => {
    setState("Changing the photo…");
    try {
      const src = await send(await logoToFile(drawLogo(photo.logo, "photo", theme.text, ""), profile.title));
      change(p => p.avatar === avatar ? { ...p, avatar: src, theme: { ...p.theme, avatarFit: "contain" } } : p);
    } catch (reason) { setState(reason instanceof Error ? reason.message : "Could not change the photo."); }
  };
  return <div className="photo-check" role="status">
    <p>{state || "The photo is hard to see on these colours."}</p>
    <button type="button" className="built-in-button" disabled={state.endsWith("…")} onClick={() => void fix()}>Use the text colour for it</button>
  </div>;
}

/** Two themes from the brand colours saved with a client. Starts on this page's own client. */
function BrandThemes({ same, apply }: { same: Same; apply: Apply }) {
  const look = useContext(PageLook);
  const { clients } = useClients();
  const [chosen, setChosen] = useState<string | null>(null);
  const branded = useMemo(() => (clients ?? []).filter(client => client.colors), [clients]);
  const client = branded.find(item => chosen === null ? isPageClient(item, look) : item.id === chosen);
  if (!branded.length) return null;
  return <div className="brand-themes">
    <label className="form-field"><span className="field-label">Brand colours of</span>
      <select className="text-input" value={client?.id ?? ""} onChange={event => setChosen(event.target.value)}>
        <option value="">Choose a client</option>
        {branded.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>
    {client?.colors && <ThemeCards label={`Brand colours of ${client.name}`} items={brandThemes(client.colors)} same={same} apply={apply} />}
  </div>;
}

/** A tiny drawing of the layout in the page's own colours. */
function StyleSketch({ id, theme: t }: { id: string; theme: ProfileTheme }) {
  const rows = [46, 60, 74];
  const sheet = id !== "classic";
  return <svg viewBox="0 0 140 96" aria-hidden="true" className="style-sketch">
    <rect width="140" height="96" fill={t.page} />
    <rect x={sheet ? 36 : 42} y={sheet ? 8 : 7} width={sheet ? 68 : 56} height={sheet ? 100 : 82} rx="6" fill={t.panel} />
    <circle cx="70" cy={sheet ? 23 : 20} r="7" fill={t.text} opacity=".85" />
    <rect x="58" y={sheet ? 34 : 31} width="24" height="3.500" rx="1.700" fill={t.text} />
    {id === "tiles"
      ? [[42, 44], [71.5, 44], [42, 69], [71.5, 69]].map(([x, y]) => <g key={`${x}${y}`}><rect x={x} y={y} width="26.500" height="22" rx="5" fill={t.button} /><circle cx={x + 13.25} cy={y + 8} r="3.500" fill={t.text} /><rect x={x + 7} y={y + 15} width="12.500" height="2.500" rx="1.200" fill={t.text} opacity=".7" /></g>)
      : rows.map(y => id === "modern"
        ? <g key={y}><rect x="41" y={y - 1} width="58" height="10.500" rx="5.200" fill={t.button} /><circle cx="47" cy={y + 4.2} r="2.500" fill={t.text} /><rect x="58" y={y + 3} width="24" height="2.500" rx="1.200" fill={t.text} opacity=".7" /></g>
        : <g key={y}><rect x="47" y={y - 5} width="46" height="10.500" rx="3" fill={t.button} stroke={t.line} strokeWidth=".7" /><rect x="49" y={y - 3} width="6.500" height="6.500" rx="2" fill={t.iconBg} /><rect x="58" y={y - 1} width="18" height="2.500" rx="1.200" fill={t.text} opacity=".7" /><circle cx="88.500" cy={y + .2} r="2.500" fill={t.accentSoft} /></g>)}
  </svg>;
}

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  return <div className="choice-field"><span className="field-label">{label}</span><div className="choice-row" role="radiogroup" aria-label={label}>
    {options.map(([id, text]) => <button type="button" role="radio" aria-checked={value === id} className={value === id ? "active" : ""} key={id} onClick={() => onChange(id)}>{text}</button>)}
  </div></div>;
}

export function LayoutSettings({ theme, update }: { theme: ProfileTheme; update: Update }) {
  return <>
    <div className="panel settings-panel">
      <PanelHeading title="Links" description="How each link looks on the page." />
      <Choice label="Layout" value={theme.linkLayout} options={[["center", "Centred"], ["classic", "Left"], ["grid", "Tiles"], ["text", "Text only"]]} onChange={value => update("linkLayout", value)} />
      <Choice label="Right side of each link" value={theme.linkAction} options={[["menu", "3 dots"], ["arrow", "Arrow"], ["none", "Hidden"]]} onChange={value => update("linkAction", value)} />
      <div className="range-settings">
        <RangeField label="Button height" value={theme.linkHeight} min={44} max={160} suffix="px" onChange={value => update("linkHeight", value)} />
        <RangeField label="Space between" value={theme.linkGap} min={0} max={40} suffix="px" onChange={value => update("linkGap", value)} />
        <RangeField label="Corner roundness" value={theme.linkRadius} min={0} max={48} suffix="px" onChange={value => update("linkRadius", value)} />
        <RangeField label="Icon size" value={theme.iconSize} min={24} max={96} suffix="px" onChange={value => update("iconSize", value)} />
      </div>
      <div className="toggle-pair">
        <ToggleField label="Tile behind icons" checked={theme.iconTile} onChange={value => update("iconTile", value)} />
        <ToggleField label="Outline around buttons" checked={theme.linkBorder} onChange={value => update("linkBorder", value)} />
      </div>
    </div>
    <div className="panel settings-panel">
      <PanelHeading title="Photo" description="The picture above the name." />
      <Choice label="Shape" value={theme.avatarShape} options={[["circle", "Circle"], ["rounded", "Rounded"], ["square", "Square"]]} onChange={value => update("avatarShape", value)} />
      <Choice label="Fit" value={theme.avatarFit} options={[["cover", "Fill the shape"], ["contain", "Show it whole"]]} onChange={value => update("avatarFit", value)} />
      <div className="range-settings"><RangeField label="Size" value={theme.avatarSize} min={48} max={220} suffix="px" onChange={value => update("avatarSize", value)} /></div>
      <ToggleField label="Ring around the photo" checked={theme.avatarRing} onChange={value => update("avatarRing", value)} />
    </div>
    <div className="panel settings-panel">
      <PanelHeading title="Page" description="The card, its background and the top-left corner." />
      <Choice label="Card" value={theme.cardStyle} options={[["sheet", "Full height"], ["floating", "Floating"]]} onChange={value => update("cardStyle", value)} />
      <Choice label="Top-left corner" value={theme.brandStyle} options={[["logo", "Page photo"], ["viola", "Viola mark"], ["name", "Brand name"]]} onChange={value => update("brandStyle", value)} />
      <div className="range-settings">
        <RangeField label="Card width" value={theme.width} min={300} max={900} suffix="px" onChange={value => update("width", value)} />
        <RangeField label="Card corners" value={theme.radius} min={0} max={64} suffix="px" onChange={value => update("radius", value)} />
        <RangeField label="Shadow" value={theme.shadow} min={0} max={100} suffix="%" onChange={value => update("shadow", value)} />
      </div>
      <div className="toggle-pair">
        <ToggleField label="Soft light in the background" checked={theme.glow} onChange={value => update("glow", value)} />
        <ToggleField label="Rings in the background" checked={theme.deco} onChange={value => update("deco", value)} />
      </div>
    </div>
  </>;
}

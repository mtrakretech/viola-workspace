"use client";
import { contrast } from "@/lib/brand";
import type { Profile } from "@/lib/defaults";
import { ColorRow, Field } from "./controls";
import { pageAddress } from "./page-address";

/** Tab colour, title and search text, next to the tab icon. The same values are in Browser & SEO. */
export function TabSeo({ profile, updateSeo, updateTabColour }: { profile: Profile; updateSeo: (key: keyof Profile["seo"], value: string) => void; updateTabColour: (colour: string) => void }) {
  const colour = profile.theme.browserTheme;
  const page = profile.theme.panel;
  const dark = /^#[0-9a-f]{6}$/i.test(colour) && contrast(colour, "#ffffff") > 4;
  return <div className="tab-seo">
    <ColorRow label="Tab colour" description="The bar around the page on phones. Computers do not show it." value={colour} onChange={updateTabColour} />
    <div className="phone-bar" style={{ background: colour, color: dark ? "#ffffff" : "#1b1b1b" }} aria-hidden="true"><span>{pageAddress("default").replace(/^https?:\/\//, "").split("/")[0]}</span></div>
    {colour.toLowerCase() !== page.toLowerCase() && <button type="button" className="built-in-button" onClick={() => updateTabColour(page)}>Match the page colour</button>}
    <Field label="Tab and search title" hint={profile.seo.title ? "Shown in the tab, in Google and in shared links. Best under 60 characters." : `Empty now, so “${profile.title}” is used.`}>
      <input className="text-input" maxLength={70} value={profile.seo.title} onChange={event => updateSeo("title", event.target.value)} placeholder={`${profile.title} · Coffee in Erbil`} />
      <span className="character-count">{profile.seo.title.length}/70</span>
    </Field>
    <Field label="Search description" hint="The text under the title in Google and in shared links.">
      <textarea className="text-input text-area" maxLength={160} value={profile.seo.description} onChange={event => updateSeo("description", event.target.value)} placeholder={profile.description || "What you offer and where, in one sentence…"} />
      <span className="character-count">{profile.seo.description.length}/160</span>
    </Field>
  </div>;
}

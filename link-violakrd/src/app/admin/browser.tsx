"use client";
import { bioMedia } from "@/lib/base-path";

import { shareImageWarning } from "@/lib/media";
import { initial, type Profile } from "@/lib/defaults";
import { ImageField, type UploadAsset } from "./image-field";
import { ColorRow, Field, PanelHeading } from "./controls";

/**
 * Everything that affects how the page looks outside the page itself: the
 * browser tab, search results, and social link previews.
 */
export default function BrowserSettings({
  profile, updateSeo, updateTheme, upload, uploads,
}: {
  profile: Profile;
  updateSeo: (key: keyof Profile["seo"], value: string) => void;
  updateTheme: <K extends keyof Profile["theme"]>(key: K, value: Profile["theme"][K]) => void;
  upload: UploadAsset;
  uploads: Record<string, string>;
}) {
  const imageWarning = shareImageWarning(profile.seo.image);
  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/^https?:\/\//, "") || "your-domain.com";
  const faviconWarning = /\.(svg|webp|avif|gif|bmp|ico)(\?|#|$)/i.test(profile.seo.favicon)
    ? "Most browsers only accept PNG for the tab icon on iOS home screens. SVG works everywhere else."
    : null;

  return (
    <div className="appearance-stack">
      <div className="panel settings-panel">
        <PanelHeading title="Browser tab" description="What people see in the tab, and the colour of the address bar on phones." data-ui-title="copy-57210b26e64c" />

        <ImageField
          label="Tab icon (favicon)"
          hint="Shown next to the page title in the browser tab. 32×32 PNG or an SVG works best."
          value={profile.seo.favicon}
          onChange={value => updateSeo("favicon", value)}
          upload={upload}
          target="favicon"
          status={uploads.favicon}
          previewShape="favicon"
          placeholder="/uploads/media/favicon.png or https://…"
          builtIn={[{ label: "Cat mark", src: "/brand-mark.svg" }, { label: "Bundled", src: "/icon.svg" }]} data-ui-placeholder="copy-ac83e0900ab4"
        />
        {faviconWarning && <p className="field-warning" role="status">{faviconWarning}</p>}

        <ColorRow
          label="Tab colour"
          description="The address bar and status bar colour on mobile browsers."
          value={profile.theme.browserTheme}
          onChange={value => updateTheme("browserTheme", value)}
        />
        <button type="button" className="inline-reset" onClick={() => updateTheme("browserTheme", initial.theme.browserTheme)} data-ui-copy="copy-cffe0e900ed2">Reset tab colour</button>
      </div>

      <div className="panel settings-panel">
        <PanelHeading title="Search & sharing" description="Write the title and description that appear in search results and link previews." data-ui-title="copy-16533b8334e3" />

        <Field label="Browser and search title" hint="Aim for a clear title under 60 characters.">
          <input className="text-input" maxLength={70} value={profile.seo.title} onChange={event => updateSeo("title", event.target.value)} placeholder="Your name · What you do" data-ui-placeholder="copy-dd3004321050" />
          <span className="character-count">{profile.seo.title.length}/70</span>
        </Field>

        <Field label="Search description" hint="A short summary of your page (up to 160 characters).">
          <textarea className="text-input text-area" maxLength={160} value={profile.seo.description} onChange={event => updateSeo("description", event.target.value)} placeholder="Describe your page in one sentence…" data-ui-placeholder="copy-ca2aee488cc8" />
          <span className="character-count">{profile.seo.description.length}/160</span>
        </Field>

        <ImageField
          label="Share image"
          hint="Shown when someone shares your link. A PNG or JPG around 1200×630 works best."
          value={profile.seo.image}
          onChange={value => updateSeo("image", value)}
          upload={upload}
          target="shareImage"
          status={uploads.shareImage}
          previewShape="tile"
          placeholder="/uploads/media/share.png or https://…"
          builtIn={[{ label: "Cat mark", src: "/brand-mark.svg" }]} data-ui-placeholder="copy-7d8120eb99fb"
        />
        {imageWarning && <p className="field-warning" role="status">{imageWarning}</p>}

        <Field label="Search keywords" hint="Separate phrases with commas.">
          <input className="text-input" value={profile.seo.keywords} onChange={event => updateSeo("keywords", event.target.value)} placeholder="your name, brand, topic" data-ui-placeholder="copy-a638795588ec" />
        </Field>

        <div className="search-preview">
          <span className="search-preview-label" data-ui-copy="copy-34906abbcf06">SEARCH PREVIEW</span>
          <strong>{profile.seo.title || profile.title}</strong>
          <span className="search-preview-url">{site}</span>
          <p>{profile.seo.description || <span data-ui-copy="copy-a0e8fc7ab9df">{"Your page description will appear here."}</span>}</p>
          {profile.seo.image && (
            <div className="search-preview-image">
              <img src={bioMedia(profile.seo.image)} alt="" onError={event => { event.currentTarget.parentElement!.classList.add("broken"); }} />
              <span data-ui-copy="copy-bcf7bb778d2b">How your link looks when shared</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

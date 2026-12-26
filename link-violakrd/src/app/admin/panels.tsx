"use client";
import { bioMedia } from "@/lib/base-path";

import type { Profile } from "@/lib/defaults";
import { ImageField, type UploadAsset } from "./image-field";
import { TabIconField } from "./tab-icon";
import { Field, PanelHeading } from "./controls";
import { HoursSettings } from "./hours";
import { TabSeo } from "./tab-seo";

export function Overview({
  profile, visibleCount, hiddenCount, onSelect,
}: { profile: Profile; visibleCount: number; hiddenCount: number; onSelect: (section: string) => void }) {
  return (
    <>
      <div className="overview-stats">
        <div className="stat-card"><span className="stat-icon stat-icon-purple" data-ui-copy="copy-ce6da9a597d7">↗</span><span><small data-ui-copy="copy-2367eeac28b3">ACTIVE LINKS</small><strong>{String(visibleCount).padStart(2, "0")}</strong></span><em>{hiddenCount ? `${hiddenCount} hidden` : <span data-ui-copy="copy-28b3b3e63d85">{"Live on profile"}</span>}</em></div>
        <div className="stat-card"><span className="stat-icon stat-icon-green" data-ui-copy="copy-7e38b29743f0">◉</span><span><small data-ui-copy="copy-a8d1f6b49d31">PROFILE STATUS</small><strong data-ui-copy="copy-3524d477701c">Published</strong></span><em>Visible to everyone</em></div>
      </div>

      <div className="panel quick-actions">
        <div className="panel-heading"><div><h2 data-ui-copy="copy-e39632028d49">Make it yours</h2><p data-ui-copy="copy-7c7011e52393">Jump into the controls you need.</p></div><span className="panel-heading-icon" data-ui-copy="copy-8f55f34bc49c">✦</span></div>
        <div className="action-grid">
          <button onClick={() => onSelect("profile")}><span className="action-icon" data-ui-copy="copy-7e38b29743f0">◉</span><span><strong data-ui-copy="copy-68b1dbbbb250">Edit your profile</strong><small data-ui-copy="copy-f594abd97167">Name, bio, and photo</small></span><b>→</b></button>
          <button onClick={() => onSelect("links")}><span className="action-icon" data-ui-copy="copy-ce6da9a597d7">↗</span><span><strong data-ui-copy="copy-0a52fa4f1ea5">Manage your links</strong><small data-ui-copy="copy-77a5727cb698">Add or reorder links</small></span><b>→</b></button>
          <button onClick={() => onSelect("appearance")}><span className="action-icon" data-ui-copy="copy-0efa674eb634">◐</span><span><strong data-ui-copy="copy-b7e8831befb3">Change your style</strong><small data-ui-copy="copy-1a10ed98c2f8">All colours and fonts</small></span><b>→</b></button>
          <button onClick={() => onSelect("browser")}><span className="action-icon" data-ui-copy="copy-fe9bb77e13bc">⌕</span><span><strong data-ui-copy="copy-9afed1dceab1">Browser & sharing</strong><small data-ui-copy="copy-56584a20781a">Tab icon, colour, SEO</small></span><b>→</b></button>
        </div>
      </div>

      <div className="panel overview-note">
        <span className="overview-note-mark">{profile.avatar ? <img src={bioMedia(profile.avatar)} alt="" /> : profile.title.trim().charAt(0).toUpperCase() || "B"}</span>
        <span><strong>{profile.title}</strong><small data-ui-copy="copy-9891b7e08ff7">Your public page is ready to share. Use the preview to see it as visitors do.</small></span>
        <span className="overview-note-links">{profile.links.length} <span data-ui-copy="copy-9022b07a7d7a">total links</span></span>
      </div>


    </>
  );
}

type Part = { show: keyof Profile["visibility"]; label: string; text?: keyof Profile["copy"]; max?: number; fromName?: boolean };
const pageParts: Part[] = [
  { show: "avatar", label: "Photo" },
  { show: "title", label: "Name" },
  { show: "bio", label: "Bio" },
  { show: "shareButton", label: "Share button" },
  { show: "links", label: "Links" },
  { show: "brand", label: "Top-left corner", text: "brandName", max: 120, fromName: true },
  { show: "brandTag", label: "Top tagline", text: "brandTag", max: 100 },
  { show: "kicker", label: "Welcome label", text: "kicker", max: 100 },
  { show: "linksHeading", label: "Heading over the links", text: "sectionTitle", max: 100 },
  { show: "linkCount", label: "Link counter", text: "linkCountSuffix", max: 32 },
  { show: "emptyLinks", label: "Message without links", text: "emptyLinks", max: 160 },
  { show: "footer", label: "Footer" },
  { show: "footerRule", label: "Footer line" },
  { show: "footerBrand", label: "Footer name", text: "footerBrand", max: 120, fromName: true },
  { show: "madeBy", label: "Developed by Viola Agency" },
];

export function ProfileSettings({
  profile, update, updateHours, updateTabColour, updateSeo, updateCopy, updateVisibility, upload, uploads,
}: {
  profile: Profile;
  update: (key: "title" | "description" | "avatar", value: string) => void;
  updateHours: (changes: Pick<Profile, "hours"> | Pick<Profile, "specialDays">) => void;
  updateTabColour: (colour: string) => void;
  updateSeo: (key: keyof Profile["seo"], value: string) => void;
  updateCopy: (key: keyof Profile["copy"], value: string) => void;
  updateVisibility: (key: keyof Profile["visibility"], value: boolean) => void;
  upload: UploadAsset;
  uploads: Record<string, string>;
}) {
  return (
    <div className="panel settings-panel">
      <PanelHeading title="Profile information" description="The basics visitors see when they land on your page." data-ui-title="copy-9ee9a44a3d4d" />

      <ImageField
        label="Profile image"
        hint="Your photo or logo. Upload a file, or paste a public image URL."
        value={profile.avatar}
        onChange={value => update("avatar", value)}
        upload={upload}
        target="avatar"
        status={uploads.avatar}
        previewShape="circle"
        clientLogo="photo"
        builtIn={[{ label: "Cat mark", src: "/brand-mark.svg" }]}
      />
      <button type="button" className="clear-avatar-button" onClick={() => update("avatar", "")} data-ui-copy="copy-958b414c84c7">Remove image and use your initial</button>

      <TabIconField profile={profile} onChange={value => updateSeo("favicon", value)} upload={upload} status={uploads.favicon} />
      <TabSeo profile={profile} updateSeo={updateSeo} updateTabColour={updateTabColour} />

      <Field label="Profile name" hint="Keep it recognizable and easy to scan.">
        <input className="text-input" maxLength={64} value={profile.title} onChange={event => update("title", event.target.value)} placeholder="Your name or brand" data-ui-placeholder="copy-501cec2ed1c5" />
      </Field>

      <Field label="Short bio" hint="A sentence about what you do. Leave blank to hide it.">
        <textarea className="text-input text-area" maxLength={180} value={profile.description} onChange={event => update("description", event.target.value)} placeholder="Tell people a little about yourself…" data-ui-placeholder="copy-9fb68d9a7ff4" />
        <span className="character-count">{profile.description.length}/180</span>
      </Field>

      <Field label="Bottom line" hint="Shown at the bottom of the card, like opening hours or a phone number. Phone numbers can be tapped to call. Leave blank to hide it.">
        <textarea className="text-input" rows={2} maxLength={160} value={profile.copy.bottomLine} onChange={event => updateCopy("bottomLine", event.target.value)} placeholder={"Open daily 9:00 – 23:00\n0750 000 0000"} />
      </Field>

      <HoursSettings hours={profile.hours} special={profile.specialDays ?? []} week={profile.visibility.hoursWeek}
        onChange={hours => updateHours({ hours })} onSpecial={specialDays => updateHours({ specialDays })} onWeek={show => updateVisibility("hoursWeek", show)} />

      <div className="profile-copy-settings">
        <PanelHeading title="What shows on the page" description="Switch any part on or off, and write its text." data-ui-title="copy-a9d5c3c77c95" />
        <div className="part-list">
          {pageParts.map(part => {
            const shown = profile.visibility[part.show];
            return <div className={`part-row${shown ? "" : " off"}`} key={part.show}>
              <label className="visibility-toggle">
                <input type="checkbox" checked={shown} onChange={event => updateVisibility(part.show, event.target.checked)} />
                <span className="toggle-track" aria-hidden="true" />
                <span>{part.label}</span>
              </label>
              {part.text && shown && <input className="text-input" aria-label={`${part.label} text`} maxLength={part.max} value={profile.copy[part.text]} placeholder={part.fromName ? profile.title : "Write the text"} onChange={event => updateCopy(part.text!, event.target.value)} />}
            </div>;
          })}
          {profile.visibility.footer && <Field label="Footer message"><input className="text-input" maxLength={160} value={profile.copy.footerText} onChange={event => updateCopy("footerText", event.target.value)} /></Field>}
        </div>
      </div>
    </div>
  );
}

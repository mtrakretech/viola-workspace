"use client";

import type { Link as ProfileLink, Profile } from "@/lib/defaults";
import { buildLinkUrl, describeLink, linkKindMeta, linkKinds } from "@/lib/media";
import { ImageField, type UploadAsset } from "./image-field";
import IconPicker from "./icon-picker";
import { Field, PanelHeading, ToggleField } from "./controls";

export function Overview({
  profile, visibleCount, hiddenCount, onSelect, previewKey,
}: { profile: Profile; visibleCount: number; hiddenCount: number; onSelect: (section: string) => void; previewKey: number }) {
  return (
    <>
      <div className="overview-stats">
        <div className="stat-card"><span className="stat-icon stat-icon-purple">↗</span><span><small>ACTIVE LINKS</small><strong>{String(visibleCount).padStart(2, "0")}</strong></span><em>{hiddenCount ? `${hiddenCount} hidden` : "Live on profile"}</em></div>
        <div className="stat-card"><span className="stat-icon stat-icon-green">◉</span><span><small>PROFILE STATUS</small><strong>Published</strong></span><em>Visible to everyone</em></div>
      </div>

      <div className="panel quick-actions">
        <div className="panel-heading"><div><h2>Make it yours</h2><p>Jump into the controls you need.</p></div><span className="panel-heading-icon">✦</span></div>
        <div className="action-grid">
          <button onClick={() => onSelect("profile")}><span className="action-icon">◉</span><span><strong>Edit your profile</strong><small>Name, bio, and photo</small></span><b>→</b></button>
          <button onClick={() => onSelect("links")}><span className="action-icon">↗</span><span><strong>Manage your links</strong><small>Add or reorder links</small></span><b>→</b></button>
          <button onClick={() => onSelect("appearance")}><span className="action-icon">◐</span><span><strong>Change your style</strong><small>All colours and fonts</small></span><b>→</b></button>
          <button onClick={() => onSelect("browser")}><span className="action-icon">⌕</span><span><strong>Browser & sharing</strong><small>Tab icon, colour, SEO</small></span><b>→</b></button>
        </div>
      </div>

      <div className="panel overview-note">
        <span className="overview-note-mark">{profile.title.trim().charAt(0).toUpperCase() || "B"}</span>
        <span><strong>{profile.title}</strong><small>Your public page is ready to share. Use the preview to see it as visitors do.</small></span>
        <span className="overview-note-links">{profile.links.length} total links</span>
      </div>

      <div className="overview-mobile-preview">
        <div className="panel-heading"><div><h2>Visitor view</h2><p>See what your visitors see.</p></div></div>
        <div className="preview-frame"><iframe key={previewKey} src="/" title="Live profile preview" /></div>
      </div>
    </>
  );
}

export function ProfileSettings({
  profile, update, updateCopy, updateVisibility, upload, uploads,
}: {
  profile: Profile;
  update: (key: "title" | "description" | "avatar", value: string) => void;
  updateCopy: (key: keyof Profile["copy"], value: string) => void;
  updateVisibility: (key: keyof Profile["visibility"], value: boolean) => void;
  upload: UploadAsset;
  uploads: Record<string, string>;
}) {
  return (
    <div className="panel settings-panel">
      <PanelHeading title="Profile information" description="The basics visitors see when they land on your page." />

      <ImageField
        label="Profile image"
        hint="Your photo or logo. Upload a file, or paste a public image URL."
        value={profile.avatar}
        onChange={value => update("avatar", value)}
        upload={upload}
        target="avatar"
        status={uploads.avatar}
        previewShape="circle"
        builtIn={[{ label: "Cat mark", src: "/brand-mark.svg" }]}
      />
      <button type="button" className="clear-avatar-button" onClick={() => update("avatar", "")}>Remove image and use your initial</button>

      <Field label="Profile name" hint="Keep it recognizable and easy to scan.">
        <input className="text-input" maxLength={64} value={profile.title} onChange={event => update("title", event.target.value)} placeholder="Your name or brand" />
      </Field>

      <Field label="Short bio" hint="A sentence about what you do. Leave blank to hide it.">
        <textarea className="text-input text-area" maxLength={180} value={profile.description} onChange={event => update("description", event.target.value)} placeholder="Tell people a little about yourself…" />
        <span className="character-count">{profile.description.length}/180</span>
      </Field>

      <div className="profile-copy-settings">
        <PanelHeading title="Page text & visibility" description="Edit the labels around your profile, or switch any part off. Each text item has its own font controls in Appearance." />
        <Field label="Top brand name" hint="Leave blank to use your profile name."><input className="text-input" maxLength={120} value={profile.copy.brandName} onChange={event => updateCopy("brandName", event.target.value)} placeholder={profile.title} /></Field>
        <Field label="Top tagline"><input className="text-input" maxLength={100} value={profile.copy.brandTag} onChange={event => updateCopy("brandTag", event.target.value)} /></Field>
        <Field label="Welcome label"><input className="text-input" maxLength={100} value={profile.copy.kicker} onChange={event => updateCopy("kicker", event.target.value)} /></Field>
        <Field label="Links section heading"><input className="text-input" maxLength={100} value={profile.copy.sectionTitle} onChange={event => updateCopy("sectionTitle", event.target.value)} /></Field>
        <Field label="Link counter suffix"><input className="text-input" maxLength={32} value={profile.copy.linkCountSuffix} onChange={event => updateCopy("linkCountSuffix", event.target.value)} placeholder="LINKS" /></Field>
        <Field label="Footer message"><input className="text-input" maxLength={160} value={profile.copy.footerText} onChange={event => updateCopy("footerText", event.target.value)} /></Field>
        <Field label="Footer brand name" hint="Leave blank to use your profile name."><input className="text-input" maxLength={120} value={profile.copy.footerBrand} onChange={event => updateCopy("footerBrand", event.target.value)} placeholder={profile.title} /></Field>
        <Field label="Empty links message"><input className="text-input" maxLength={160} value={profile.copy.emptyLinks} onChange={event => updateCopy("emptyLinks", event.target.value)} /></Field>
        <div className="visibility-settings-grid">
          {([
            ["brand", "Top brand name"], ["brandTag", "Top tagline"], ["shareButton", "Share button"],
            ["avatar", "Profile image"], ["title", "Main profile title"], ["kicker", "Welcome label"], ["bio", "Bio"],
            ["links", "All link cards"], ["linksHeading", "Links heading"], ["linkCount", "Link count"], ["emptyLinks", "Empty links message"],
            ["footer", "Footer"], ["footerRule", "Footer divider"], ["footerBrand", "Footer brand name"],
          ] as const).map(([key, label]) => <ToggleField key={key} label={label} checked={profile.visibility[key]} onChange={value => updateVisibility(key, value)} />)}
        </div>
      </div>
    </div>
  );
}

export function LinksSettings({
  links, update, add, remove, move, upload, uploads,
}: {
  links: ProfileLink[];
  update: (index: number, change: Partial<ProfileLink>) => void;
  add: () => void;
  remove: (index: number) => void;
  move: (index: number, direction: -1 | 1) => void;
  upload: UploadAsset;
  uploads: Record<string, string>;
}) {
  const addAndFocus = () => {
    add();
    requestAnimationFrame(() => {
      const fields = document.querySelectorAll<HTMLInputElement>("[data-new-link-value]");
      fields.item(fields.length - 1)?.focus();
    });
  };
  return (
    <div className="links-editor">
      <div className="panel links-intro">
        <div><strong>Your destinations</strong><p>Use the arrows to set the order visitors see.</p></div>
        <button className="add-link-button" onClick={addAndFocus}>＋ Add a link</button>
      </div>

      {links.map((link, index) => {
        const uploading = uploads[`link-${index}`] === "Uploading…";
        const meta = linkKindMeta(link.kind);
        const url = buildLinkUrl(link.kind, link.value);
        const preview = describeLink(link.kind, link.value, url);
        return (
          <article className={`panel link-editor-card${link.enabled === false ? " link-disabled" : ""}`} key={index}>
            <div className="link-editor-top">
              <span className="link-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="link-kind-badge">{meta.label}</span>
              <span className="link-visibility">{link.enabled === false ? "Hidden" : "Visible"}</span>
              {!url && <span className="link-flag">Needs a valid {meta.valueLabel.toLowerCase()}</span>}
              <div className="link-editor-tools">
                <button onClick={() => move(index, -1)} disabled={index === 0 || uploading} aria-label={`Move ${link.title} up`}>↑</button>
                <button onClick={() => move(index, 1)} disabled={index === links.length - 1 || uploading} aria-label={`Move ${link.title} down`}>↓</button>
                <button className="remove-link-button" onClick={() => remove(index)} disabled={uploading} aria-label={`Delete ${link.title}`}>×</button>
              </div>
            </div>

            <div className="link-fields">
              <Field label="Link title">
                <input className="text-input" value={link.title} onChange={event => update(index, { title: event.target.value })} placeholder="Instagram" />
              </Field>

              <Field label="What kind of link is this?">
                <select
                  className="text-input"
                  value={link.kind}
                  onChange={event => {
                    const kind = event.target.value;
                    // Switching type clears the old value, which no longer applies,
                    // and falls back to a sensible icon for the new kind.
                    const keepIcon = link.icon === linkKindMeta(link.kind).icon;
                    update(index, { kind, value: "", ...(keepIcon ? { icon: linkKindMeta(kind).icon } : {}) });
                  }}
                >
                  {linkKinds.map(kind => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
                </select>
              </Field>

              <Field label={meta.valueLabel} hint={meta.hint}>
                <input
                  className="text-input"
                  data-new-link-value={link.title === "New link" && index === links.length - 1 ? "true" : undefined}
                  value={link.value}
                  onChange={event => update(index, { value: event.target.value })}
                  placeholder={meta.placeholder}
                  spellCheck={false}
                  inputMode={
                    link.kind === "email" ? "email"
                    : link.kind === "link" ? "url"
                    : link.kind === "phone" || link.kind === "whatsapp" || link.kind === "sms" ? "tel"
                    // A place is free text, not a URL, and a Telegram handle is
                    // neither. Asking for a URL keyboard here makes an address
                    // awkward to type on a phone.
                    : "text"
                  }
                />
              </Field>

              <Field label="Short description" hint="Leave blank to hide the second line.">
                <input className="text-input" value={link.subtitle || ""} onChange={event => update(index, { subtitle: event.target.value })} placeholder="What visitors will find" />
              </Field>

              <div className="link-destination">
                {url
                  ? <><span className="destination-label">VISITORS WILL OPEN</span><code>{preview}</code></>
                  : <><span className="destination-label">NOT YET USABLE</span><span className="destination-empty">This card is hidden from your profile until the value above is valid.</span></>}
              </div>

              <IconPicker
                id={`icon-input-${index}`}
                value={link.icon}
                onChange={value => update(index, { icon: value })}
                upload={upload}
                status={uploads[`link-${index}`]}
              />
            </div>

            <label className="visibility-toggle">
              <input type="checkbox" checked={link.enabled !== false} onChange={event => update(index, { enabled: event.target.checked })} />
              <span className="toggle-track" aria-hidden="true" />
              <span>Show this link on my profile</span>
            </label>
          </article>
        );
      })}

      {links.length === 0 && (
        <div className="panel empty-links">
          <span>＋</span>
          <strong>Your page is ready for its first link</strong>
          <p>Add your socials, store, booking page, or anything you want people to find.</p>
          <button className="add-link-button" onClick={addAndFocus}>＋ Add your first link</button>
        </div>
      )}
    </div>
  );
}

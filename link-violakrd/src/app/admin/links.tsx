"use client";
import { useState } from "react";
import LinkIcon from "@/components/link-icon";
import type { Link as ProfileLink } from "@/lib/defaults";
import { buildLinkUrl, describeLink, guessFromUrl, linkKindMeta, linkKinds } from "@/lib/media";
import { Field, ToggleField } from "./controls";
import IconPicker from "./icon-picker";
import type { UploadAsset } from "./image-field";

const NEW_TITLE = "New link";

export function LinksSettings({
  links, update, add, remove, move, upload, uploads, dots, setDots,
}: {
  links: ProfileLink[];
  update: (index: number, change: Partial<ProfileLink>) => void;
  /** Adds a link, empty unless given a start, and returns its id. */
  add: (start?: Partial<ProfileLink>) => string;
  remove: (index: number) => void;
  move: (from: number, to: number) => void;
  upload: UploadAsset;
  uploads: Record<string, string>;
  /** The 3 dots on the right of each link, which open the share window. */
  dots: boolean;
  setDots: (show: boolean) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);

  const addAndOpen = (start?: Partial<ProfileLink>) => {
    const id = add(start);
    setOpen(id);
    requestAnimationFrame(() => document.getElementById(`link-value-${id}`)?.focus());
  };

  /** A pasted address picks its own icon and name, unless someone already chose them. */
  const changeValue = (index: number, link: ProfileLink, value: string) => {
    const change: Partial<ProfileLink> = { value };
    if (link.kind === "link") {
      const before = guessFromUrl(buildLinkUrl("link", link.value));
      const after = guessFromUrl(buildLinkUrl("link", value));
      if (after && (link.icon === "website" || link.icon === before?.icon)) change.icon = after.icon;
      if (after && (!link.title || link.title === NEW_TITLE || link.title === before?.title)) change.title = after.title;
    }
    update(index, change);
  };

  return (
    <div className="links-editor">
      <div className="panel links-intro">
        <div><strong data-ui-copy="copy-bf8483c140d2">Your destinations</strong><p>Tap a link to edit it. Drag it, or use the arrows, to change the order.</p></div>
        <div className="links-add">
          <button className="save-button" onClick={() => addAndOpen()} data-ui-copy="copy-7832ba922dee">＋ Add a link</button>
          {/* These two only need a number. */}
          <button className="view-profile-button" onClick={() => addAndOpen({ title: "Call us", kind: "phone", icon: "phone" })}>＋ Call</button>
          <button className="view-profile-button" onClick={() => addAndOpen({ title: "WhatsApp", kind: "whatsapp", icon: "whatsapp" })}>＋ WhatsApp</button>
        </div>
      </div>
      {links.length > 0 && <div className="links-dots"><ToggleField label="Show the 3 dots on each link" description="They open a window to copy or share that one link." checked={dots} onChange={setDots} /></div>}

      {links.map((link, index) => {
        const id = link.id || String(index);
        const target = `icon-${id}`;
        const uploading = uploads[target] === "Uploading…";
        const meta = linkKindMeta(link.kind);
        const url = buildLinkUrl(link.kind, link.value);
        const expanded = open === id;
        const shown = link.enabled !== false;
        return (
          <article
            className={`panel link-item${expanded ? " open" : ""}${shown ? "" : " link-disabled"}${dragged === index ? " dragging" : ""}`}
            key={id}
            onDragOver={event => {
              if (dragged === null) return;
              event.preventDefault();
              if (dragged !== index) { move(dragged, index); setDragged(index); }
            }}
          >
            <div className="link-item-head">
              <span className="link-grip" draggable aria-hidden="true" title="Drag to move"
                onDragStart={event => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", id); setDragged(index); }}
                onDragEnd={() => setDragged(null)}>⠿</span>
              <button type="button" className="link-item-main" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : id)}>
                <span className="link-item-icon"><LinkIcon name={link.icon} /></span>
                <span className="link-item-copy">
                  <strong>{link.title || NEW_TITLE}</strong>
                  <small className={url ? undefined : "link-item-problem"}>{url ? url.replace(/^https?:\/\/(www\.)?/, "") : `Add a ${meta.valueLabel.toLowerCase()} to show this link`}</small>
                </span>
                <span className="link-item-chevron" aria-hidden="true">⌄</span>
              </button>
              <div className="link-item-tools">
                <button type="button" onClick={() => move(index, index - 1)} disabled={index === 0} aria-label={`Move ${link.title} up`}>↑</button>
                <button type="button" onClick={() => move(index, index + 1)} disabled={index === links.length - 1} aria-label={`Move ${link.title} down`}>↓</button>
                <label className="visibility-toggle" title={shown ? "Shown on the page" : "Hidden"}>
                  <input type="checkbox" checked={shown} onChange={event => update(index, { enabled: event.target.checked })} aria-label={`Show ${link.title} on the page`} />
                  <span className="toggle-track" aria-hidden="true" />
                </label>
              </div>
            </div>

            {expanded && <div className="link-item-body">
              <div className="link-fields">
                <Field label="Link title">
                  <input className="text-input" maxLength={120} value={link.title} onFocus={event => { if (link.title === NEW_TITLE) event.target.select(); }} onChange={event => update(index, { title: event.target.value })} placeholder="Instagram" />
                </Field>
                <Field label="What kind of link is this?">
                  <select className="text-input" value={link.kind} onChange={event => {
                    const kind = event.target.value;
                    // The old value no longer applies; a chosen icon stays.
                    const keepIcon = link.icon === meta.icon;
                    update(index, { kind, value: "", ...(keepIcon ? { icon: linkKindMeta(kind).icon } : {}) });
                  }}>
                    {linkKinds.map(kind => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
                  </select>
                </Field>
                <Field label={meta.valueLabel} hint={url ? describeLink(link.kind, link.value, url) : meta.hint}>
                  <input id={`link-value-${id}`} className="text-input" value={link.value} onChange={event => changeValue(index, link, event.target.value)} placeholder={meta.placeholder} spellCheck={false}
                    inputMode={link.kind === "email" ? "email" : link.kind === "link" ? "url" : ["phone", "whatsapp", "sms"].includes(link.kind) ? "tel" : "text"} />
                </Field>
                <Field label="Short description" hint="A second line under the title. Leave blank to hide it.">
                  <input className="text-input" maxLength={200} value={link.subtitle || ""} onChange={event => update(index, { subtitle: event.target.value })} />
                </Field>
              </div>
              <IconPicker target={target} value={link.icon} fallback={guessFromUrl(url)?.icon ?? meta.icon} onChange={value => update(index, { icon: value })} upload={upload} status={uploads[target]} />
              <div className="link-item-foot">
                <Field label="Show as">
                  <select className="text-input" value={link.place ?? "button"} onChange={event => update(index, { place: event.target.value as ProfileLink["place"] })}>
                    <option value="button">Button in the list</option>
                    <option value="icon">Small icon under the name</option>
                  </select>
                </Field>
                <button type="button" className="remove-link" disabled={uploading} onClick={() => { if (confirm(`Delete “${link.title}”?`)) remove(index); }}>Delete link</button>
              </div>
            </div>}
          </article>
        );
      })}

      {links.length === 0 && (
        <div className="panel empty-links">
          <span aria-hidden="true">＋</span>
          <strong data-ui-copy="copy-edea74207647">Your page is ready for its first link</strong>
          <p data-ui-copy="copy-b1241fa545ad">Add your socials, store, booking page, or anything you want people to find.</p>
          <button className="save-button" onClick={() => addAndOpen()} data-ui-copy="copy-1555fbd6af89">＋ Add your first link</button>
        </div>
      )}
    </div>
  );
}

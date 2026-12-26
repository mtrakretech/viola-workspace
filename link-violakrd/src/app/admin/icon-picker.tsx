"use client";
import { useState } from "react";
import LinkIcon from "@/components/link-icon";
import { iconPresets, isIconPreset, safeImageSource } from "@/lib/media";
import { ClientLogoButton } from "./client-logo";
import { UploadButton, UploadStatus, type UploadAsset } from "./image-field";

/**
 * A link's icon: the page owner's own picture, or one of the built-in glyphs.
 * The tile shows what visitors will see, drawn by the same component.
 */
export default function IconPicker({
  value, onChange, upload, status, target, fallback,
}: {
  value: string;
  onChange: (value: string) => void;
  upload: UploadAsset;
  status?: string;
  /** Names this upload; the same key carries its status back. */
  target: string;
  /** Icon to return to when the uploaded picture is removed. */
  fallback: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const custom = safeImageSource(value, 300);
  const chosen = isIconPreset(value) ? iconPresets.indexOf(value) : -1;
  const visible = showAll || chosen >= 16 ? iconPresets : iconPresets.slice(0, 16);

  return (
    <div className="icon-picker">
      <span className="field-label" data-ui-copy="copy-016f28446b4a">Icon</span>
      <div className="icon-upload-card">
        <span className="icon-picker-preview"><LinkIcon name={value} /></span>
        <div>
          <strong>{custom ? "Your own icon" : "Use your own icon"}</strong>
          <small>PNG, SVG or JPG. A PNG without background looks best.</small>
          <div className="icon-upload-row">
            <UploadButton status={status} label={custom ? "↑ Change icon" : "↑ Upload icon"} onFile={file => upload(target, file, onChange)} />
            <ClientLogoButton use="icon" target={target} upload={upload} onChange={onChange} disabled={status === "Uploading…"} />
            {custom && <button type="button" className="clear-image-button" onClick={() => onChange(fallback)}>Remove</button>}
          </div>
          <UploadStatus status={status} />
        </div>
      </div>

      <div className="icon-grid" role="radiogroup" aria-label="Icon choice" data-ui-aria-label="copy-0278572f3118">
        {visible.map(preset => (
          <button key={preset} type="button" role="radio" aria-checked={value === preset} aria-label={preset} title={preset}
            className={`icon-option${value === preset ? " active" : ""}`} onClick={() => onChange(preset)}>
            <LinkIcon name={preset} />
          </button>
        ))}
      </div>
      {visible.length < iconPresets.length && <button type="button" className="icon-more-button" onClick={() => setShowAll(true)}>Show all {iconPresets.length} icons</button>}

      <details className="icon-path-details">
        <summary data-ui-copy="copy-4ffb14bad492">Use a URL instead</summary>
        <input className="text-input" value={custom ? value : ""} onChange={event => onChange(event.target.value)} placeholder="https://…" aria-label="Icon URL" spellCheck={false} />
      </details>
    </div>
  );
}

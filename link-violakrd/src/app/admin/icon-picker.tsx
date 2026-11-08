"use client";

import { useState } from "react";
import LinkIcon from "@/components/link-icon";
import { iconPresets, isIconPreset, safeImageSource } from "@/lib/media";
import { imageAccept } from "@/lib/defaults";
import { UploadButton, type UploadAsset } from "./image-field";

/**
 * Icon picker: a grid of built-in glyphs, plus any uploaded image (PNG, JPG,
 * SVG, …). The tile on the left shows exactly what visitors will see, because
 * it renders the same component the published profile uses.
 */
export default function IconPicker({
  value, onChange, upload, status, id,
}: {
  value: string;
  onChange: (value: string) => void;
  upload: UploadAsset;
  status?: string;
  id: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const custom = safeImageSource(value, 300);
  const visible = showAll ? iconPresets : iconPresets.slice(0, 12);
  const selected = isIconPreset(value) ? value : custom ? "custom" : "";

  return (
    <div className="icon-picker">
      <span className="field-label">Icon</span>

      <div className="icon-picker-head">
        <span className="icon-picker-preview"><LinkIcon name={value} /></span>
        <span className="icon-picker-state">
          <strong>{selected === "custom" ? "Custom image" : selected || "None"}</strong>
          <small>{selected === "custom" ? "Uploaded file" : isIconPreset(selected) ? "Built-in glyph" : "Pick a glyph or upload your own"}</small>
        </span>
      </div>

      <div className="icon-grid" role="radiogroup" aria-label="Icon choice">
        {visible.map(preset => (
          <button
            key={preset}
            type="button"
            role="radio"
            aria-checked={selected === preset}
            aria-label={preset}
            title={preset}
            className={`icon-option${selected === preset ? " active" : ""}`}
            onClick={() => onChange(preset)}
          >
            <LinkIcon name={preset} />
          </button>
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={selected === "custom"}
          aria-label="Custom uploaded image"
          title="Custom image"
          className={`icon-option icon-option-custom${selected === "custom" ? " active" : ""}`}
          onClick={() => document.getElementById(id)?.click()}
        >
          {/* Must carry link-image-icon. Without it the file renders at its
              natural size, which stretches the tile and forces both scrollbars
              across the whole picker. */}
          {custom ? <img className="link-image-icon" src={custom} alt="" /> : <span aria-hidden="true">+</span>}
        </button>
      </div>

      {iconPresets.length > 12 && (
        <button type="button" className="icon-more-button" onClick={() => setShowAll(value => !value)}>
          {showAll ? "Show fewer icons" : `Show all ${iconPresets.length} icons`}
        </button>
      )}

      <div className="icon-upload-row">
        <UploadButton status={status} onFile={file => upload(id, file, onChange)} />
        <input
          id={id}
          type="file"
          accept={imageAccept}
          hidden
          onChange={event => { const file = event.currentTarget.files?.[0]; if (file) upload(id, file, onChange); event.currentTarget.value = ""; }}
        />
        {status && status !== "Uploading…" && (
          <span className={`media-upload-status${/\b(failed|invalid|do not|not a|Could not|writable)\b/i.test(status) ? " error" : ""}`} role="status">{status}</span>
        )}
        {status === "Uploading…" && <span className="media-upload-status" role="status">Uploading…</span>}
      </div>

      <details className="icon-path-details">
        <summary>Use a URL instead</summary>
        <input
          className="text-input"
          value={custom ? value : ""}
          onChange={event => onChange(event.target.value)}
          placeholder="/uploads/media/icon.svg or https://…"
          spellCheck={false}
        />
      </details>
    </div>
  );
}

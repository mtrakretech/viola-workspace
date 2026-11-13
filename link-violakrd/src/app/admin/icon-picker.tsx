"use client";
import { bioMedia } from "@/lib/base-path";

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
      <span className="field-label" data-ui-copy="copy-016f28446b4a">Icon</span>

      <div className="icon-picker-head">
        <span className="icon-picker-preview"><LinkIcon name={value} /></span>
        <span className="icon-picker-state">
          <strong>{selected === "custom" ? <span data-ui-copy="copy-b7fbc7ebf5e6">{"Custom image"}</span> : selected || <span data-ui-copy="copy-85d4136d0f65">{"None"}</span>}</strong>
          <small>{selected === "custom" ? <span data-ui-copy="copy-37c7b68cb057">{"Uploaded file"}</span> : isIconPreset(selected) ? <span data-ui-copy="copy-41baf962d365">{"Built-in glyph"}</span> : <span data-ui-copy="copy-d0cd5948b326">{"Pick a glyph or upload your own"}</span>}</small>
        </span>
      </div>

      <div className="icon-grid" role="radiogroup" aria-label="Icon choice" data-ui-aria-label="copy-0278572f3118">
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
          onClick={() => document.getElementById(id)?.click()} data-ui-title="copy-5ba890796fd1" data-ui-aria-label="copy-98e4a8220164"
        >
          {/* Must carry link-image-icon. Without it the file renders at its
              natural size, which stretches the tile and forces both scrollbars
              across the whole picker. */}
          {custom ? <img className="link-image-icon" src={bioMedia(custom)} alt="" /> : <span aria-hidden="true" data-ui-copy="copy-bf8f0f4451a0">+</span>}
        </button>
      </div>

      {iconPresets.length > 12 && (
        <button type="button" className="icon-more-button" onClick={() => setShowAll(value => !value)}>
          {showAll ? <span data-ui-copy="copy-1f77a1acf5a2">{"Show fewer icons"}</span> : `Show all ${iconPresets.length} icons`}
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
        {status === "Uploading…" && <span className="media-upload-status" role="status" data-ui-copy="copy-c22d530308e1">Uploading…</span>}
      </div>

      <details className="icon-path-details">
        <summary data-ui-copy="copy-4ffb14bad492">Use a URL instead</summary>
        <input
          className="text-input"
          value={custom ? value : ""}
          onChange={event => onChange(event.target.value)}
          placeholder="/uploads/media/icon.svg or https://…"
          spellCheck={false} data-ui-placeholder="copy-0ba29e0a37c0"
        />
      </details>
    </div>
  );
}

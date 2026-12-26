"use client";
import { bioMedia } from "@/lib/base-path";

import { useState } from "react";
import { fileTypesNote, imageAccept } from "@/lib/defaults";
import { ClientLogoButton, type LogoUse } from "./client-logo";

export type UploadAsset = (target: string, file: File, apply: (src: string) => void) => void;

const busyState = "Uploading…";

/**
 * Drag-and-drop wrapper. Gives the whole tile as a drop target so an image can
 * be pasted in without hunting for the small upload button.
 */
export function DropZone({
  onFile, busy, className, children, label,
}: { onFile: (file: File) => void; busy?: boolean; className?: string; children: React.ReactNode; label: string }) {
  const [dragging, setDragging] = useState(false);
  return (
    <div
      className={`drop-zone${dragging ? " dragging" : ""}${busy ? " busy" : ""}${className ? ` ${className}` : ""}`}
      onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
      onDragLeave={event => { event.preventDefault(); setDragging(false); }}
      onDrop={event => {
        event.preventDefault();
        setDragging(false);
        if (busy) return;
        const file = event.dataTransfer.files?.[0];
        if (file) onFile(file);
      }}
      aria-label={label}
    >
      {children}
    </div>
  );
}

/** The upload button itself, shared by every image slot in the admin. */
export function UploadStatus({ status }: { status?: string }) {
  if (!status) return null;
  const failed = status !== busyState && !status.endsWith("uploaded. Saving…") && status !== "Saved to your profile";
  return <span className={`media-upload-status${failed ? " error" : ""}`} role="status">{status}</span>;
}

export function UploadButton({ status, onFile, label = "↑ Choose file" }: { status?: string; onFile: (file: File) => void; label?: string }) {
  const busy = status === busyState;
  return (
    <DropZone onFile={onFile} busy={busy} label="Drop an image here or browse">
      <label className={`media-upload-button${busy ? " uploading" : ""}`}>
        <input
          type="file"
          accept={imageAccept}
          disabled={busy}
          onChange={event => { const file = event.currentTarget.files?.[0]; if (file) onFile(file); event.currentTarget.value = ""; }}
        />
        <span>{busy ? <span data-ui-copy="copy-3c20003b3962">{"Uploading…"}</span> : label}</span>
      </label>
    </DropZone>
  );
}

/**
 * A text field plus a direct file upload and a live preview, so every image in
 * the app can be set from a file, a pasted URL, or a built-in asset.
 */
export function ImageField({
  label, hint, value, onChange, upload, target, status,
  previewShape = "tile", placeholder, builtIn, clientLogo,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  upload: UploadAsset;
  target: string;
  status?: string;
  previewShape?: "tile" | "circle" | "favicon";
  placeholder?: string;
  builtIn?: { label: string; src: string }[];
  /** Offers the Workspace clients' logos, prepared for this use. */
  clientLogo?: LogoUse;
}) {
  const busy = status === busyState;
  return (
    <div className="image-field">
      <span className="field-label">{label}</span>
      <div className="image-field-body">
        <div className={`image-preview image-preview-${previewShape}`}>
          {value
            ? <img src={bioMedia(value)} alt="" onError={event => { event.currentTarget.style.opacity = "0.25"; }} />
            : <span aria-hidden="true" data-ui-copy="copy-3f6cd223be47">?</span>}
        </div>
        <div className="image-field-controls">
          <input
            className="text-input"
            value={value}
            onChange={event => onChange(event.target.value)}
            placeholder={placeholder ?? "/uploads/media/file.png or https://…"}
            spellCheck={false}
          />
          <div className="image-field-actions">
            <UploadButton status={status} onFile={file => upload(target, file, onChange)} />
            {clientLogo && <ClientLogoButton use={clientLogo} target={target} upload={upload} onChange={onChange} disabled={busy} />}
            {value && <button type="button" className="clear-image-button" onClick={() => onChange("")} disabled={busy} data-ui-copy="copy-6741a3f8abeb">Clear</button>}
            {builtIn?.map(asset => (
              <button key={asset.src} type="button" className={`built-in-button${value === asset.src ? " active" : ""}`} onClick={() => onChange(asset.src)} disabled={busy}>
                {asset.label}
              </button>
            ))}
          </div>
          <span className="field-hint">{hint ?? fileTypesNote}</span>
          <UploadStatus status={status} />
        </div>
      </div>
    </div>
  );
}

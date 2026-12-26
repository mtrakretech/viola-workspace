"use client";
import { bioMedia } from "@/lib/base-path";
import type { Profile } from "@/lib/defaults";
import { ImageField, type UploadAsset } from "./image-field";

/** The browser tab icon, shown in Profile and in Browser & SEO, with a sample tab. */
export function TabIconField({ profile, onChange, upload, status }: { profile: Profile; onChange: (value: string) => void; upload: UploadAsset; status?: string }) {
  const own = profile.seo.favicon;
  const photo = /^(\/uploads\/|https:)/.test(profile.avatar) ? profile.avatar : "";
  const shown = own || photo;
  return <div className="tab-icon-field">
    <ImageField
      label="Tab icon"
      hint={own ? "The small picture in the browser tab. A square PNG looks best." : "Empty now, so the tab shows the profile photo. A square PNG looks best."}
      value={own}
      onChange={onChange}
      upload={upload}
      target="favicon"
      status={status}
      previewShape="favicon"
      placeholder="Upload a file, or paste https://…"
      clientLogo="tab"
      builtIn={photo && own !== photo ? [{ label: "Use the photo", src: photo }] : undefined}
    />
    <div className="tab-strip" aria-hidden="true">
      <span className="tab-sample">{shown ? <img key={shown} src={bioMedia(shown)} alt="" /> : <i />}<span>{profile.seo.title || profile.title}</span></span>
    </div>
    {/\.(svg|webp|avif|gif|bmp|ico)(\?|#|$)/i.test(own) && <p className="field-warning" role="status">Works in the browser tab. For the iPhone home screen, use a PNG.</p>}
  </div>;
}

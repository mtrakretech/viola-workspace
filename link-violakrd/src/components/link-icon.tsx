import { bioMedia } from "@/lib/base-path";
import { isIconPreset, safeImageSource } from "@/lib/media";

/**
 * Renders a link icon. Purely presentational so the admin editor can show the
 * exact glyph the published profile will use.
 */
export default function LinkIcon({ name, className }: { name: string; className?: string }) {
  const common = {
    width: 30, height: 30, viewBox: "0 0 32 32", fill: "none", stroke: "currentColor",
    strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  const custom = safeImageSource(name, 300);
  if (custom) return <img className={className ?? `link-image-icon${/\.(png|svg)(\?|#|$)/i.test(custom) ? "" : " is-photo"}`} src={bioMedia(custom)} alt="" />;

  switch (name) {
    case "location": return <svg {...common} fill="currentColor" stroke="none"><path d="M16 2.5a11 11 0 0 0-11 11c0 8 11 18 11 18s11-10 11-18a11 11 0 0 0-11-11Zm0 15.2a4.2 4.2 0 1 1 0-8.4 4.2 4.2 0 0 1 0 8.4Z" /></svg>;
    case "instagram": return <svg {...common}><rect x="4" y="4" width="24" height="24" rx="7" /><circle cx="16" cy="16" r="5.5" /><circle cx="23.5" cy="8.8" r="1" fill="currentColor" stroke="none" /></svg>;
    case "tiktok": return <svg {...common} fill="currentColor" stroke="none"><path d="M19.3 3h-5.1v17.1a4.1 4.1 0 1 1-3.5-4.05v-5.2a9.3 9.3 0 1 0 8.6 9.25V11.3c1.9 1.35 4.2 2.15 6.7 2.15V8.3c-3.7 0-6.7-2.7-6.7-5.3Z" /></svg>;
    case "facebook": return <svg {...common} fill="currentColor" stroke="none"><path d="M18.6 3h-2.7c-2.6 0-4.4 1.8-4.4 4.5V11H8.4v3.9h3.1V29h4.1v-14.1h3.2l.6-3.9h-3.8V8.1c0-1 .3-1.6 1.7-1.6h2.3V3Z" /></svg>;
    case "whatsapp": return <svg {...common} fill="currentColor" stroke="none"><path fillRule="evenodd" d="M16 3C8.8 3 3 8.8 3 16c0 2.3.6 4.4 1.7 6.3L3 29l6.9-1.8A13 13 0 1 0 16 3Zm5.7 15.6c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.5 8.5 0 0 1-2.5-1.5 9.4 9.4 0 0 1-1.7-2.2c-.2-.3 0-.5.1-.6l.5-.6.3-.5v-.5l-1-2.4c-.2-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.5 3.5 0 0 0-1.1 2.6 6.2 6.2 0 0 0 1.3 3.3 14.2 14.2 0 0 0 5.5 4.8c2.5 1 3.4.8 4 .7a3.2 3.2 0 0 0 2.1-1.5 2.7 2.7 0 0 0 .2-1.5c-.1-.1-.3-.2-.6-.3Z" /></svg>;
    case "telegram": return <svg {...common} fill="currentColor" stroke="none"><path d="M29 4.3 2.9 13.4c-1.3.5-1.3 1.3-.2 1.6l6.6 2.1 2.5 7.8c.3.8.2 1.1.9 1.1.5 0 .7-.2 1-.5l3.2-3.1 6.6 4.9c1.2.7 2.1.3 2.4-1.1L31.6 6.2c.4-1.6-.6-2.3-1.5-1.8ZM10.6 16.7l14.4-9.1c.7-.4 1.3-.2.8.3l-12 10.9-.5 5.1-2.7-7.2Z" /></svg>;
    case "x": return <svg {...common} fill="currentColor" stroke="none"><path d="M26.2 4h4.7l-10.3 11.7L32.5 28h-9.4l-7.4-9.6L7.5 28H2.8l11-12.6L1.9 4h9.6l6.7 8.8L26.2 4Zm-1.6 21.6h2.6L9.6 6.3H6.8l17.8 19.3Z" /></svg>;
    case "youtube": return <svg {...common} fill="currentColor" stroke="none"><path d="M30.4 10.2a3.7 3.7 0 0 0-2.6-2.6C25.5 7 16 7 16 7s-9.5 0-11.8.6A3.7 3.7 0 0 0 1.6 10.2 39 39 0 0 0 1 16a39 39 0 0 0 .6 5.8 3.7 3.7 0 0 0 2.6 2.6C6.5 25 16 25 16 25s9.5 0 11.8-.6a3.7 3.7 0 0 0 2.6-2.6A39 39 0 0 0 31 16a39 39 0 0 0-.6-5.8ZM13.2 20.2V11.8L20.7 16l-7.5 4.2Z" /></svg>;
    case "spotify": return <svg {...common} fill="currentColor" stroke="none"><path d="M16 3a13 13 0 1 0 0 26 13 13 0 0 0 0-26Zm4.6 18.7a.9.9 0 0 1-1.2.3c-3.3-2-7.4-2.5-12.3-1.4a.9.9 0 0 1-.4-1.7c5.3-1.3 9.9-.7 13.6 1.6.4.2.6.7.3 1.2Zm1.4-3.7a1.1 1.1 0 0 1-1.5.4c-3.7-2.3-9.4-3-13.8-1.6a1.1 1.1 0 1 1-.6-2.1c5-1.5 11.4-.8 15.6 1.8.5.3.7 1 .3 1.5Zm.1-3.8C18.1 11.4 10 10.9 5.8 12.1a1.3 1.3 0 1 1-.8-2.5c4.8-1.4 13.6-.8 19 2.1a1.3 1.3 0 0 1-1.3 2.3Z" /></svg>;
    case "github": return <svg {...common} fill="currentColor" stroke="none"><path d="M16 2a14 14 0 0 0-4.4 27.3c.7.1 1-.3 1-.7v-2.4c-3.9.9-4.7-1.9-4.7-1.9-.6-1.6-1.6-2-1.6-2-1.2-.9.1-.9.1-.9 1.4.1 2.1 1.4 2.1 1.4 1.2 2.1 3.2 1.5 4 .9.1-.9.5-1.5.9-1.8-3.1-.4-6.4-1.6-6.4-7a5.4 5.4 0 0 1 1.5-3.7c-.2-.4-.6-1.7.1-3.5 0 0 1.2-.4 3.8 1.4a13 13 0 0 1 7 0c2.6-1.8 3.8-1.4 3.8-1.4.7 1.8.3 3.1.1 3.5a5.4 5.4 0 0 1 1.5 3.8c0 5.3-3.3 6.5-6.4 6.9.5.4 1 1.2 1 2.4v3.6c0 .4.3.8 1 .7A14 14 0 0 0 16 2Z" /></svg>;
    case "linkedin": return <svg {...common} fill="currentColor" stroke="none"><path d="M6.9 21H3.6V10h3.3v11ZM5.2 8.5a1.9 1.9 0 1 1 0-3.9 1.9 1.9 0 0 1 0 3.9ZM21 21h-3.3v-5.4c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V21H10.5V10h3.2v1.6h.1a3.5 3.5 0 0 1 3.1-1.7c3.4 0 4 2.2 4 5.1V21Z" /></svg>;
    case "discord": return <svg {...common} fill="currentColor" stroke="none"><path d="M24.5 6.6A21 21 0 0 0 19 5.2l-.2.4a19 19 0 0 1 4.3 2 15.6 15.6 0 0 0-13 0 19 19 0 0 1 4.3-2L14.2 5a21 21 0 0 0-5.7 1.5C4.9 11.3 4 15.8 4.3 20.2A21.1 21.1 0 0 0 10.7 23l1-1.6a13.6 13.6 0 0 1-2.1-1l.5-.4a15 15 0 0 0 12.8 0l.5.4a13.6 13.6 0 0 1-2.1 1l1 1.6a21.1 21.1 0 0 0 6.4-2.8c.4-5.1-.8-9.4-4.2-13.6ZM13 18.3h-2.2c-.8 0-1.4-.7-1.4-1.6s.6-1.6 1.4-1.6H13c.8 0 1.4.7 1.4 1.6s-.6 1.6-1.4 1.6Zm6 0h-2.2c-.8 0-1.4-.7-1.4-1.6s.6-1.6 1.4-1.6H19c.8 0 1.4.7 1.4 1.6s-.6 1.6-1.4 1.6Z" /></svg>;
    case "snapchat": return <svg {...common} fill="currentColor" stroke="none"><path d="M16 3c-3 0-5 2.3-5 5.2v2.3c-.6.3-1.4.2-2.1-.1-.7-.3-1.3 0-1.3.6 0 .7.9 1.2 1.8 1.6.4.2.5.4.3.8-.9.2-2.3.5-2.3 1.3 0 1.2 2.5 1.3 3.2 1.4.3 0 .5.2.4.5-.4 1.4-1.7 2-2.7 2.3-.6.2-.5.7 0 .9 1.4.5 3.2-.4 4-.9h.4c.5 1.5 1.8 2.5 3.3 2.5s2.8-1 3.3-2.5h.4c.8.5 2.6 1.4 4 .9.5-.2.6-.7 0-.9-1-.3-2.3-.9-2.7-2.3-.1-.3.1-.5.4-.5.7-.1 3.2-.2 3.2-1.4 0-.8-1.4-1.1-2.3-1.3-.2-.4-.1-.6.3-.8.9-.4 1.8-.9 1.8-1.6 0-.6-.6-.9-1.3-.6-.7.3-1.5.4-2.1.1V8.2C21 5.3 19 3 16 3Z" /></svg>;
    case "threads": return <svg {...common}><rect x="3" y="3" width="26" height="26" rx="9" /><path d="M16 9.5c-4 0-6.5 2.6-6.5 6.5s2.5 6.5 6.5 6.5c3.4 0 5.6-1.9 5.6-4.6 0-2.4-1.8-4-4.3-4-2.1 0-3.6 1.2-3.6 2.9 0 1.6 1.2 2.6 2.8 2.6 1.2 0 2.1-.7 2.1-1.7" strokeWidth="1.7" /></svg>;
    case "pinterest": return <svg {...common} fill="currentColor" stroke="none"><path d="M16 3a13 13 0 0 0-4.7 25c-.1-1 0-2.3.3-3.4l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.9 0 1.3.6 1.3 1.4 0 .9-.6 2.2-.9 3.4-.2 1 .5 1.8 1.5 1.8 1.8 0 3.2-1.9 3.2-4.7 0-2.4-1.8-4.1-4.3-4.1-2.9 0-4.6 2.2-4.6 4.4 0 .9.3 1.8.8 2.3.1.1.1.2.1.3l-.3 1.1c0 .2-.2.2-.4.1-1.2-.6-2-2.4-2-3.9 0-3.2 2.3-6.1 6.7-6.1 3.5 0 6.2 2.5 6.2 5.8 0 3.5-2.2 6.3-5.2 6.3-1 0-2-.5-2.3-1.1l-.6 2.4c-.2.8-.8 1.9-1.2 2.5A13 13 0 1 0 16 3Z" /></svg>;
    case "reddit": return <svg {...common}><circle cx="16" cy="16" r="13" /><circle cx="11" cy="14" r="1.4" /><circle cx="21" cy="14" r="1.4" /><path d="M10.5 20c1.5 1.2 3.4 1.8 5.5 1.8s4-.6 5.5-1.8" /><path d="m13 11.5 1 2h4l1-2" /></svg>;
    case "apple": return <svg {...common} fill="currentColor" stroke="none"><path d="M22.2 16.9c0-3 2.5-4.5 2.6-4.6a5.6 5.6 0 0 0-4.4-2.4c-1.9-.2-3.6 1.1-4.6 1.1s-2.4-1.1-4-1a5.9 5.9 0 0 0-4.9 3c-2.1 3.6-.5 9 1.5 12a4.8 4.8 0 0 0 4.1 2.2c1.7 0 2.3-1.1 4.3-1.1s2.6 1.1 4.3 1.1a5 5 0 0 0 4.2-2.1 10.4 10.4 0 0 0 1.5-4.7 4.9 4.9 0 0 1-2.6-3.5ZM19.2 8a4.3 4.3 0 0 0 1-3.1 4.4 4.4 0 0 0-2.9 1.5 4.1 4.1 0 0 0-1 3 3.6 3.6 0 0 0 2.9-1.4Z" /></svg>;
    case "google": return <svg {...common} strokeWidth="0"><path fill="#4285F4" d="M28 16.3c0-1-.1-2-.2-2.9H16v5.5h6.7a5.7 5.7 0 0 1-2.5 3.8v3.1h4a12 12 0 0 0 3.8-9.5Z" /><path fill="#34A853" d="M16 28.5c2.7 0 5-.9 6.6-2.4l-4-3.1a7.4 7.4 0 0 1-11-3.9H4v3.2A12.5 12.5 0 0 0 16 28.5Z" /><path fill="#FBBC05" d="M7.6 19a7.5 7.5 0 0 1 0-4.8V11H4a12.5 12.5 0 0 0 0 11.2L7.6 19Z" /><path fill="#EA4335" d="M16 6.6c1.5 0 2.8.5 3.8 1.5l2.8-2.8A12.3 12.3 0 0 0 4 11l3.6 3.1A7.4 7.4 0 0 1 16 6.6Z" /></svg>;
    case "website": return <svg {...common}><circle cx="16" cy="16" r="12" /><path d="M4 16h24M16 4a18 18 0 0 1 0 24M16 4a18 18 0 0 0 0 24" /></svg>;
    case "mail": return <svg {...common}><rect x="3" y="6" width="26" height="20" rx="3" /><path d="m4 8 12 9 12-9" /></svg>;
    case "phone": return <svg {...common}><path transform="translate(3.5 2.5)" d="M8 4H5a2 2 0 0 0-2 2c0 8 9 17 17 17a2 2 0 0 0 2-2v-3l-6-3-2 3c-3-1-5-3-6-6l3-2-3-6Z" /></svg>;
    case "link": return <svg {...common}><path d="M13.5 18.5a5 5 0 0 0 7.1 0l4-4a5 5 0 1 0-7.1-7.1l-2 2" /><path d="M18.5 13.5a5 5 0 0 0-7.1 0l-4 4a5 5 0 1 0 7.1 7.1l2-2" /></svg>;
    case "star": return <svg {...common} fill="currentColor" stroke="none"><path d="M16 2.5l4.3 8.8 9.7 1.4-7 6.8 1.7 9.6-8.7-4.5-8.7 4.5 1.7-9.6-7-6.8 9.7-1.4L16 2.5Z" /></svg>;
    case "heart": return <svg {...common} fill="currentColor" stroke="none"><path d="M16 29S3 21.3 3 13.2A7.2 7.2 0 0 1 16 9a7.2 7.2 0 0 1 13 4.2C29 21.3 16 29 16 29Z" /></svg>;
    case "cart": return <svg {...common}><path d="M3 5h3.5l2.2 12.5a2.4 2.4 0 0 0 2.4 2h9.4a2.4 2.4 0 0 0 2.4-1.8L25 9H7" /><circle cx="11" cy="26" r="2" /><circle cx="22" cy="26" r="2" /></svg>;
    case "calendar": return <svg {...common}><rect x="3.5" y="6" width="25" height="23" rx="3" /><path d="M3.5 13h25M10 3v6M22 3v6" /></svg>;
    case "music": return <svg {...common} fill="currentColor" stroke="none"><path d="M28 3.5v17.7a5 5 0 1 1-3-4.6V9.8L13 12v12.9a5 5 0 1 1-3-4.6V8.4l18-4.9Z" /></svg>;
    case "video": return <svg {...common}><rect x="3" y="7" width="18" height="18" rx="3" /><path d="m21 13 8-4v14l-8-4" /></svg>;
    case "download": return <svg {...common}><path d="M16 3v16m0 0-6-6m6 6 6-6" /><path d="M4 21v5h24v-5" /></svg>;
    case "chat": return <svg {...common}><path d="M4 6h24v16H13l-6 5v-5H4V6Z" /></svg>;
    case "menu": return <svg {...common}><path d="M8 3h16a2 2 0 0 1 2 2v22a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M11 10h10M11 16h10M11 22h6" /></svg>;
    case "coffee": return <svg {...common}><path d="M5 12h18v8a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7v-8Z" /><path d="M23 14h2a3.5 3.5 0 0 1 0 7h-2M10 4c-1.5 1.5 1.5 2.500 0 4.500M16 4c-1.500 1.500 1.500 2.500 0 4.500" /></svg>;
    case "food": return <svg {...common}><path d="M9 3v9m0 0a4 4 0 0 1-4-4V3m4 9a4 4 0 0 0 4-4V3M9 12v17M23 18v11M23 3c-3 1.500-4.500 5-4.500 9.500V18H23V3Z" /></svg>;
    case "sticker": return <svg {...common}><path d="M18 28H10a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v8L18 28Z" /><path d="M18 28v-4a6 6 0 0 1 6-6h4M12 12v1M20 12v1M11 18c1 1.300 2.500 2 4 2" /></svg>;
    case "gift": return <svg {...common}><path d="M5 15h22v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V15ZM3 9h26v6H3V9ZM16 9v20M16 9c-2-6-9-6.500-9-3 0 2.500 4 3 9 3Zm0 0c2-6 9-6.500 9-3 0 2.500-4 3-9 3Z" /></svg>;
    case "camera": return <svg {...common}><path d="M4 10h5l2.500-4h9L23 10h5v17H4V10Z" /><circle cx="16" cy="18" r="5" /></svg>;
    case "image": return <svg {...common}><rect x="4" y="5" width="24" height="22" rx="4" /><circle cx="11" cy="12" r="2" /><path d="m5 24 7-7 5 5 4-4 7 6" /></svg>;
    case "clock": return <svg {...common}><circle cx="16" cy="16" r="12" /><path d="M16 9v7l5 3" /></svg>;
    case "ticket": return <svg {...common}><path d="M4 8h24v5a3 3 0 0 0 0 6v5H4v-5a3 3 0 0 0 0-6V8ZM19 8v3M19 14.500v3M19 21v3" /></svg>;
    case "delivery": return <svg {...common}><path d="M3 8h15v14H3V8ZM18 13h6l5 5v4H18v-9Z" /><circle cx="9" cy="24" r="2.500" /><circle cx="23" cy="24" r="2.500" /></svg>;
    case "store": return <svg {...common}><path d="M6 15v13h20V15M4 11l2.500-7h19L28 11c0 5-6 5-6 0 0 5-6 5-6 0 0 5-6 5-6 0 0 5-6 5-6 0ZM13 28v-7h6v7" /></svg>;
    case "book": return <svg {...common}><path d="M16 8c-3-2.500-7-3-12-3v20c5 0 9 .500 12 3 3-2.500 7-3 12-3V5c-5 0-9 .500-12 3Zm0 0v20" /></svg>;
    case "briefcase": return <svg {...common}><rect x="4" y="10" width="24" height="17" rx="3" /><path d="M11 10V6h10v4M4 17h24" /></svg>;
    case "messenger": return <svg {...common}><path d="M16 4C9 4 4 9 4 15.500c0 3.600 1.600 6.600 4.200 8.600V28l3.700-2c1.300.400 2.700.500 4.100.500 7 0 12-4.900 12-11.200S23 4 16 4Z" /><path d="m9.500 18.500 4.500-5 4 3.500 4.500-4" /></svg>;
    case "folder": return <svg {...common}><path d="M4 9a2 2 0 0 1 2-2h7l3 4h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9Z" /></svg>;
    case "home": return <svg {...common}><path d="m4 15 12-11 12 11M7 13v15h18V13M13 28v-8h6v8" /></svg>;
    default:
      // A custom icon with no image falls back to its first letter.
      return <span className="icon-fallback">{(isIconPreset(name) ? "" : name.trim().slice(0, 1)).toUpperCase() || "•"}</span>;
  }
}

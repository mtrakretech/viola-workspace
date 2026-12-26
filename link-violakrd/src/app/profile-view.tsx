import { bioMedia } from "@/lib/base-path";
import { safeImageSource, type Profile } from "@/lib/profile";
import { shareVersion } from "@/lib/share-version";
import { contactKind, isRasterImage, latinDigits } from "@/lib/media";
import { ownAddress } from "@/lib/address";
import { readable } from "@/lib/brand";
import { hoursForSearch } from "@/lib/hours";
import { builtInFonts, textElements, type ProfileTheme, type TextStyle, type Typography } from "@/lib/defaults";
import type { Metadata, Viewport } from "next";
import LinkIcon from "@/components/link-icon";
import OpenNow from "./open-now";
import ShareButton from "./share-button";
import ClickTracker from "./click-tracker";

/**
 * One bio page, shared by the agency page ("/") and every client page
 * ("/<slug>"). `slug` is the page's key: "default" for the agency page.
 */
const pagePath = (slug: string, suffix = "") => slug === "default" ? (suffix || "/") : `/${slug}${suffix}`;

export function profileMetadata(p: Profile, slug: string): Metadata {
  // Without its own tab icon a page shows its photo, never an empty tab.
  const photo = /^(\/uploads\/|https:)/.test(p.avatar) ? p.avatar : "";
  const favicon = bioMedia(safeImageSource(p.seo.favicon || photo, 300));
  // An image the admin set still wins, but only if social apps can render it.
  // An SVG or WebP would otherwise publish a preview with no picture at all,
  // so anything unrenderable falls back to the card generated from the profile.
  // Always a full address: Next puts the site's folder (/bio-link) in front of a
  // path by itself, and apps got /bio-link/bio-link/… with no picture.
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const own = isRasterImage(p.seo.image) ? safeImageSource(p.seo.image) : "";
  const ogImage = own ? (own.startsWith("/") ? site + own : own) : `${site}${slug === "default" ? "" : `/${slug}`}/share.jpg?v=${shareVersion(p)}`;
  const faviconIsRaster = /\.(png|jpe?g|jfif|webp)$/i.test(favicon);
  // Falling back to the profile means an empty SEO block can never publish a
  // blank title, and can never fall through to a placeholder brand name.
  const seoTitle = p.seo.title || p.title;
  const seoDescription = p.seo.description || p.description;
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    title: seoTitle,    description: seoDescription,
    keywords: p.seo.keywords ? p.seo.keywords.split(",").map(k => k.trim()).filter(Boolean) : [],
    alternates: { canonical: ownAddress(p.address) || pagePath(slug) },
    openGraph: {
      type: "website",
      siteName: p.title,
      title: seoTitle,
      description: seoDescription,
      locale: "en_US",
      // Without an own share image: the picture drawn from the page (lib/share-image.tsx).
      images: [{ url: ogImage, alt: seoTitle, ...(own ? {} : { width: 1200, height: 630, type: "image/jpeg" }) }],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDescription,
      images: [ogImage],
    },
    // The admin's tab icon wins when set. When it is not set these keys are
    // omitted so the generated app/icon.tsx convention supplies the default.
    ...(favicon
      ? {
          icons: {
            icon: [favicon],
            shortcut: [favicon],
            ...(faviconIsRaster ? { apple: [favicon] } : {}),
          },
        }
      : {}),
    robots: { index: true, follow: true },
  };
}

/** Drives the browser tab / address bar colour on mobile. */
export function profileViewport(p: Profile): Viewport {
  return { width: "device-width", initialScale: 1, themeColor: p.theme.browserTheme };
}

function safeFontFamily(name: string) { return name.replace(/[^a-zA-Z0-9 _-]/g, "").trim() || "Custom Font"; }
function safeFontUrl(src: string) {
  if (/^\/uploads\/fonts\/[a-zA-Z0-9._-]+$/.test(src)) return src;
  try {
    const url = new URL(src);
    return url.protocol === "https:" ? url.href.replace(/[()'"\\\s]/g, char => encodeURIComponent(char)) : "";
  } catch { return ""; }
}

export default function ProfileView({ p, slug }: { p: Profile; slug: string }) {
  const fonts = p.theme.customFonts ?? [];

  const resolveFamily = (family: string): string => {
    const builtIn = builtInFonts.find(font => font.id === (family || "sans"));
    if (builtIn) return builtIn.stack;
    return fonts.some(font => font.family === family && safeFontUrl(font.src))
      ? `"${safeFontFamily(family)}", 'DM Sans', Arial, sans-serif`
      : "'DM Sans', Arial, sans-serif";
  };

  const fontFaces = fonts.flatMap(font => {
    const src = safeFontUrl(font.src);
    if (!src || !["woff2", "woff", "ttf", "otf"].includes(font.format)) return [];
    const weight = /^(100 900|[1-9]00)$/.test(font.weight) ? font.weight : "400";
    const style = font.style === "italic" ? "italic" : "normal";
    const format = font.format === "ttf" ? "truetype" : font.format === "otf" ? "opentype" : font.format;
    return [`@font-face{font-family:"${safeFontFamily(font.family)}";src:url("${bioMedia(src)}") format("${format}");font-style:${style};font-weight:${weight};font-display:swap}`];
  }).join("\n");

  /**
   * Per-element type settings become CSS custom properties. Font family is
   * always emitted; the numeric properties are only emitted when the admin
   * set them, so leaving one blank keeps the responsive CSS default (including
   * the mobile media-query sizes) rather than pinning a desktop value.
   */
  const typographyVars = (typography: Typography): Record<string, string> => {
    const vars: Record<string, string> = {};
    for (const { key } of textElements) {
      const style = typography[key];
      vars[`--f-${key}`] = resolveFamily(style.font);
      if (style.size) vars[`--s-${key}`] = `${style.size}px`;
      if (style.weight) vars[`--w-${key}`] = String(style.weight);
      if (style.letterSpacing) vars[`--ls-${key}`] = `${style.letterSpacing}em`;
      if (style.lineHeight) vars[`--lh-${key}`] = String(style.lineHeight);
      if (style.uppercase) vars[`--tt-${key}`] = "uppercase";
    }
    return vars;
  };

  const t = p.theme;
  const style = {
    "--page": t.page, "--panel": t.panel, "--button": t.button,
    "--text": t.text, "--muted": t.muted, "--accent": t.accent,
    "--line": t.line, "--icon-bg": t.iconBg, "--icon-text": t.iconText, "--accent-soft": t.accentSoft,
    "--avatar-bg": t.avatarBg, "--card-border": t.cardBorder,
    "--glow-1": t.glow1, "--glow-2": t.glow2,
    "--radius": `${t.radius}px`, "--width": `${t.width}px`,
    "--link-radius": `${t.linkRadius}px`, "--shadow": String(t.shadow),
    "--top-button": t.topButton, "--top-button-text": t.topButtonText,
    "--link-height": `${t.linkHeight}px`, "--link-gap": `${t.linkGap}px`, "--icon-size": `${t.iconSize}px`,
    "--avatar-size": `${t.avatarSize}px`,
    // The credit stands on the page background, and on phones on the card.
    "--credit-page": creditColour(t.text, t.page), "--credit-panel": creditColour(t.text, t.panel),
    ...typographyVars(t.typography),
  } as React.CSSProperties;

  const pageClass = [
    "profile-page", `is-${t.cardStyle}`, `links-${t.linkLayout}`, `avatar-${t.avatarShape}`, `avatar-${t.avatarFit}`,
    !t.deco && "no-deco", !t.glow && "no-glow", !t.linkBorder && "no-link-border", !t.iconTile && "no-icon-tile", !t.avatarRing && "no-avatar-ring",
  ].filter(Boolean).join(" ") + (p.visibility.madeBy ? " has-credit" : "");

  const allLinks = p.visibility.links ? p.links.filter(link => link.url && link.enabled !== false) : [];
  const links = allLinks.filter(link => link.place !== "icon");
  const iconLinks = allLinks.filter(link => link.place === "icon");
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const sameAs = allLinks
    .filter(link => /^https:\/\//i.test(link.url) && !/wa\.me|t\.me|telegram\.me|maps\./i.test(link.url))
    .map(link => link.url);

  const phone = allLinks.find(link => contactKind(link.url) === "phone")?.url.slice(4).replace(/^0(7[3-9]\d{8})$/, "+964$1");

  // JSON-LD lets search engines show the profile as a knowledge panel instead
  // of a bare page of links. Built from the same data as the visible page.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: p.seo.title || p.title,
    description: p.seo.description || undefined,
    url: ownAddress(p.address) || site + (slug === "default" ? "" : `/${slug}`),
    dateModified: undefined,
    mainEntity: {
      // Opening hours and a phone number tell search engines this is a place to visit.
      "@type": p.hours || phone ? "LocalBusiness" : "Organization",
      ...(p.hours ? hoursForSearch(p.hours, p.specialDays ?? []) : {}),
      ...(phone ? { telephone: phone } : {}),
      name: p.title,
      description: p.description || undefined,
      image: p.avatar ? new URL(bioMedia(p.avatar), site).href : undefined,
      ...(sameAs.length ? { sameAs } : {}),
    },
  };

  return <main lang={p.language || "en"} dir={p.language === "ar" || p.language === "ckb" ? "rtl" : "ltr"} className={pageClass} style={style}>{fontFaces && <style>{fontFaces}</style>}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    <ClickTracker linkCount={allLinks.length} profile={slug} />
    <section className="profile-card" aria-label={`${p.title} profile`}>
      <header className="card-top">
        {t.brandStyle !== "name" ? (p.visibility.brand ? <BrandButton p={p} /> : <span />) : p.visibility.brand || p.visibility.brandTag ? <div className="profile-wordmark">
          {p.visibility.brand && <span className="wordmark-icon">{(p.copy.brandName || p.title).trim().charAt(0).toUpperCase()}</span>}
          <span className="wordmark-copy">{p.visibility.brand && <strong>{p.copy.brandName || p.title}</strong>}{p.visibility.brandTag && p.copy.brandTag && <small>{p.copy.brandTag}</small>}</span>
        </div> : <span />}
        {p.visibility.shareButton && <ShareButton title={p.title} />}
      </header>

      <div className="profile-heading">
        {p.visibility.avatar && <div className="avatar-frame">{p.avatar ? <img className="avatar" src={bioMedia(p.avatar)} alt="" /> : <span className="avatar-letter">{p.title.trim().charAt(0).toUpperCase()}</span>}</div>}
        {p.visibility.kicker && p.copy.kicker && <span className="profile-kicker"><span className="status-dot" />{p.copy.kicker}</span>}
        {p.visibility.title && <h1>{p.title}</h1>}
        {p.visibility.bio && p.description && <p>{p.description}</p>}
        {p.hours && <OpenNow hours={p.hours} special={p.specialDays} week={p.visibility.hoursWeek} at={Date.now()} language={p.language} />}
        {iconLinks.length > 0 && <nav className="icon-links" aria-label="Social links">{iconLinks.map(link => <a className="profile-link-icon" data-track-key={`id-${link.id}`} href={link.url} key={link.id} title={link.title} aria-label={link.title} {...linkTarget(link.url)}><LinkIcon name={link.icon} /></a>)}</nav>}
      </div>

      {p.visibility.linksHeading && (p.copy.sectionTitle || p.visibility.linkCount) && <div className="links-heading">
        <span>{p.copy.sectionTitle}</span>
        {p.visibility.linkCount && <span className="link-count">{String(links.length).padStart(2, "0")} {p.copy.linkCountSuffix}</span>}
      </div>}

      {allLinks.length === 0
        ? p.visibility.emptyLinks && p.copy.emptyLinks ? <p className="links-empty">{p.copy.emptyLinks}</p> : null
        : <nav className="link-list" aria-label="Explore our links">
          {links.map((link, i) => <div className="link-row" key={link.id || i}><a className="profile-link" data-track-key={`id-${link.id}`} href={link.url} {...linkTarget(link.url)}>
            {t.linkLayout !== "text" && <span className="link-icon"><LinkIcon name={link.icon} /></span>}
            <span className="link-copy">
              <span className="link-title">{link.title}</span>
              {link.subtitle && <span className="link-subtitle">{link.subtitle}</span>}
            </span>
            {t.linkAction === "arrow" && <span className="link-arrow" aria-hidden="true"><ArrowIcon /></span>}
          </a>{t.linkAction === "menu" && <ShareButton url={link.url} title={link.title} className="link-menu" dots />}</div>)}
        </nav>}

      {(p.copy.bottomLine.trim() || (p.visibility.footer && (p.visibility.footerRule || p.copy.footerText || p.visibility.footerBrand))) && <footer className="profile-footer">
        {p.copy.bottomLine.trim() && <p className="bottom-line" dir="auto"><BottomLine text={p.copy.bottomLine.trim()} /></p>}
        {p.visibility.footer && p.visibility.footerRule && <span className="footer-rule" />}
        {p.visibility.footer && p.copy.footerText && <span className="footer-message">{p.copy.footerText}</span>}
        {p.visibility.footer && p.visibility.footerBrand && <span className="footer-mark">{p.copy.footerBrand || p.title}</span>}
      </footer>}
    </section>
    {p.visibility.madeBy && <a className="made-by" href="https://violakrd.com" target="_blank" rel="noopener" dir="ltr">Developed by <strong>Viola Agency</strong></a>}
  </main>;
}

const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value);
const creditColour = (text: string, on: string) => isHex(text) && isHex(on) ? readable(text, on, 4.5) : text;

/** Calls, messages and mail open their app; a new tab would only stay behind empty. */
const linkTarget = (url: string) => /^https?:/i.test(url) ? { target: "_blank", rel: "noopener noreferrer nofollow" } : { rel: "nofollow" };

/** The text with its phone numbers (also in Arabic and Kurdish digits) as links that call. */
function BottomLine({ text }: { text: string }) {
  return text.split(/(\+?[\d٠-٩۰-۹][\d٠-٩۰-۹ ()-]{8,}[\d٠-٩۰-۹])/).map((part, i) => {
    const digits = latinDigits(part).replace(/\D/g, "");
    // Fewer than 10 digits is a time or a date, not a phone number.
    if (i % 2 === 0 || digits.length < 10 || digits.length > 15) return part;
    return <a key={i} data-track-key="bottom-call" href={`tel:${part.startsWith("+") ? "+" : ""}${digits}`} dir="ltr">{part}</a>;
  });
}

/** The square button in the top-left corner: the page's own photo, or the Viola mark. */
function BrandButton({ p }: { p: Profile }) {
  if (p.theme.brandStyle === "viola") return <a className="brand-button" href="https://violakrd.com" target="_blank" rel="noopener" aria-label="Made by Viola Agency"><ViolaMark /></a>;
  return <span className="brand-button">{p.avatar ? <img src={bioMedia(p.avatar)} alt="" /> : p.title.trim().charAt(0).toUpperCase()}</span>;
}

function ArrowIcon() { return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" /></svg>; }

function ViolaMark() { return <svg width="22" height="22" viewBox="28 22 208 208" fill="currentColor" aria-hidden="true"><path opacity=".62" d="M81 48l51 32 51-32v47l-51 33-51-33z" /><path d="M35 64l46 31v25l51 34 51-34V95l46-31v76l-97 64-97-64z" /></svg>; }

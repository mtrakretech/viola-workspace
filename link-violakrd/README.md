# Bio Shex

A link-in-bio profile page with a password-protected admin editor. Everything
visible on the public page — colours, fonts, icons, links, tab icon, tab colour,
and social preview text — is editable from `/admin` and stored in MySQL.

## Stack

Next.js 16 (App Router) · React 19 · MySQL/MariaDB · `mysql2`

## Run locally

1. Install Node.js 20.9 or newer.
2. `npm install`
3. Create the database, table, user, **and grants** by running `db/setup.sql`
   (see the note below). Copy `.env.example` to `.env.local` and fill it in.
4. `npm run dev`, then open http://localhost:3000
5. Sign in at http://localhost:3000/admin

Run `db/analytics.sql` as well to enable the Insights tab. Without it the tab
shows a clear "not installed yet" message instead of failing, and the public
page is unaffected.

## The one setup step people miss

Creating a MySQL user does **not** give it access to a database. A user with
only `USAGE` connects fine and then fails every query:

```
ER_DBACCESS_DENIED_ERROR (1044)
Access denied for user 'bio_shex_app'@'127.0.0.1' to database 'bio_shex'
```

Because authentication succeeded, this looks like an application bug rather
than a permissions problem. `db/setup.sql` includes the `GRANT` statements and
a verification query. Confirm with:

```sql
SHOW GRANTS FOR 'bio_shex_app'@'127.0.0.1';
-- expect: GRANT SELECT, INSERT, UPDATE, DELETE ON `bio_shex`.* TO ...
```

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | `mysql://user:pass@host:3306/database` |
| `ADMIN_PASSWORD` | yes | Password for `/admin`. Long and random. |
| `ADMIN_SESSION_SECRET` | yes | Signs the session cookie. Changing it signs you out. |
| `NEXT_PUBLIC_SITE_URL` | recommended | Public origin, used for absolute social preview URLs. |
| `UPLOAD_DIR` | optional | Where uploads are written. Defaults to `<app>/uploads`. |

Never commit `.env.local`.

## What the admin can control

**Profile** — name, bio, and profile image (upload, URL, or built-in asset).

**My links** — add, delete, reorder, and hide links. Each row declares what kind
of destination it is, so you type a phone number or a handle instead of a raw
URL:

| Kind | You type | Visitors get |
| --- | --- | --- |
| Website or link | any URL | opens the site |
| Phone number | `+964 750 000 0000` | `tel:` — opens the dialler |
| WhatsApp | `+964 750 000 0000` | `wa.me` chat (country code required) |
| Email address | `hello@example.com` | `mailto:` draft |
| Text message (SMS) | mobile number | `sms:` composer |
| Telegram | `zofiacafe` or `@zofiacafe` | `t.me` chat |
| Map location | an address | Google Maps search |

The final URL is derived from the kind and the value by a single shared
function, so the preview and the published link can never disagree. A row
whose value cannot produce a valid destination is hidden from the public page
rather than shown as a dead button.

Each link also has a title, description, and an icon chosen from 30 built-in
glyphs or any uploaded image.

**Appearance** — 14 editable colours in four groups (surfaces, text & icons,
details, background glow), plus card and link corner roundness, card width,
shadow depth, and a toggle for the decorative background rings.

**Typography** is controlled per text element rather than by four global
roles. Ten elements (brand name, brand tagline, profile title, welcome label,
bio, section heading, link counter, link title, link description, footer) each
get their own font family, size, weight, letter-spacing, line-height, and
uppercase toggle. Numeric fields start blank, which keeps the built-in
responsive sizes — including the smaller mobile sizes — until you choose a
value. Fonts are uploaded as WOFF2/WOFF/TTF/OTF and become available in every
dropdown.

A profile saved before per-text control keeps its fonts: the old
`body`/`headings`/`links`/`interface` roles are migrated onto the elements that
used to share them.

**Browser & SEO** — tab icon (favicon) and tab colour, browser/search title
and description, keywords, and a share image. When no share image is uploaded,
a correctly sized 1200×630 card is generated from the profile itself, so
previews are always right without the admin hand-making a PNG. The editor warns
when an uploaded share image format will not be understood by social platforms,
because SVG, WebP and GIF are ignored by several of them.

**Insights** — page views and per-link taps over 7/30/90 days, with a bar per
link. Counts are fully anonymous: no IP address, user agent, referrer, or
visitor identifier is stored, so there is nothing personal to leak and no
consent banner to implement. Recording starts when the site goes live; there is
no backfill.

## Security and performance

- **Login throttling.** Eight failures in ten minutes locks an IP out for
  fifteen minutes. Tracked in memory, so it needs no schema and no cleanup job —
  correct for the single Node process shared hosting gives you. Behind multiple
  instances, swap the store for Redis or a table.
- **Security headers** on every route: `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, and `X-DNS-Prefetch-Control`.
  `/admin` additionally sends `X-Robots-Tag: noindex, nofollow` and
  `X-Frame-Options: DENY`. The framework banner is switched off.
- **Uploads are sandboxed.** Served from a dedicated route with `nosniff`, a
  `default-src 'none'` CSP, and `Cross-Origin-Resource-Policy`, so a hostile SVG
  cannot reach the page that embeds it.
- **`robots.txt` and `sitemap.xml`** are generated, and both use
  `NEXT_PUBLIC_SITE_URL`, so point that at the real origin or they will advertise
  localhost.
- **Fonts are self-hosted.** DM Sans and Playfair Display are committed as
  woff2 subsets in `public/fonts`, so there is no render-blocking request to a
  third-party host and no third-party font request to disclose.
- **JSON-LD** (`ProfilePage`) is emitted from the same data as the page, listing
  your public social profiles as `sameAs`.
- **Graceful failure.** `error.tsx` and `not-found.tsx` render styled pages
  instead of a framework stack trace. A corrupt database row or a failed
  analytics write degrades quietly rather than breaking the page.

## Housekeeping

Unreferenced uploads accumulate: every re-upload leaves the old file behind.
`POST /api/admin/cleanup` lists them and deletes them on a second, explicit
confirmation, and only for files older than 24 hours so a fresh upload can never
be caught by a race with the save that stores it. If the profile cannot be read,
it deletes nothing — losing assets is worse than leaving clutter.

## Deploying to shared hosting

See **[DEPLOY.md](DEPLOY.md)** for the full Hostinger runbook, including the
step-by-step verification sequence for `link.shexkitchen.com` and a table of
common first-deploy failures.

The app needs a Node.js process, not static hosting. In summary: set the
environment variables in the panel (not in a committed file), import
`db/setup.sql` for the database and grants, run `npm ci --omit=dev`, then build
with `npm run build` and start with `npm run start`.

### Why `/` must stay dynamic

The public page is rendered from live database data, so it is marked
`dynamic = "force-dynamic"`. Without it, `next build` prerenders the page and
freezes the profile at deploy time — every later admin edit would silently fail
to appear in production while still showing as saved in the dashboard.

Confirm the correct classification after building:

```
npm run build
# expect: ┌ ƒ /          (ƒ = server-rendered on demand)
# not:     ┌ ○ /         (○ = prerendered at build time)
```

Uploads are created at runtime and never exist during a build, so the upload
paths carry `turbopackIgnore` markers. Without them, Turbopack traces the whole
project into the server output, which bloats the deployment and can exceed a
host's size limit.

### Why uploads are not stored in `public/`

Next.js copies `public/` into the build output when you run `next build`.
Anything uploaded afterwards 404s in production even though the file is sitting
on disk — verified against `next start`, where files uploaded before the build
resolve and files uploaded after it do not. Since uploads only ever happen
*after* a deploy, storing them in `public/` breaks every uploaded logo, icon and
favicon.

They are therefore written to `uploads/` and streamed by the
`/uploads/[...path]` route handler, which resolves the path against the upload
root, rejects traversal attempts, and serves only the known media and font
extensions with correct content types and long-lived immutable caching.

## Uploads and file safety

Accepted images: SVG, PNG, JPG, JFIF, WEBP, GIF, AVIF, APNG, ICO, BMP, up to
10 MB. Accepted fonts: WOFF2, WOFF, TTF, OTF, EOT, up to 10 MB.

Every upload is checked against its extension's magic bytes before being
written, so a renamed executable is rejected rather than served as static
content. SVG uploads are parsed and stripped down to a known-safe set of tags
and attributes, removing scripts, event handlers, and external references.
Stored filenames are random and written with an exclusive flag so an upload
can never overwrite an existing file.

All profile data is normalised on both read and write: colours must be valid CSS
colours, numeric fields are clamped, strings are length-limited, and image and
link URLs are restricted to safe schemes. `javascript:` and `data:text/html`
values are discarded, and invalid or hand-edited JSON in the database falls back
to defaults instead of taking the page down. Link destinations are never taken
from raw input — they are rebuilt from the declared kind and value on every
read and write.

## Project layout

```
db/setup.sql              database, table, user, and grants
db/analytics.sql          click-tracking table (optional but recommended)
public/fonts/             self-hosted woff2 subsets, no third-party requests
src/app/page.tsx          public profile (force-dynamic) + metadata + viewport
src/app/icon.tsx          generated app icon from the profile
src/app/apple-icon.tsx    generated 180x180 home-screen icon
src/app/opengraph-image.tsx  generated 1200x630 share card
src/app/robots.ts         generated robots.txt
src/app/sitemap.ts        generated sitemap.xml
src/app/uploads/          route handler that streams uploaded media and fonts
src/app/admin/            admin dashboard (shell + one file per panel)
src/app/api/profile/      GET public profile, PUT admin-authenticated save
src/app/api/track/        public analytics beacon
src/app/api/admin/        login, logout, uploads, stats, cleanup
src/components/           link-icon.tsx (shared by page and admin previews)
src/lib/profile.ts        normalisation + MySQL persistence (server-only)
src/lib/analytics.ts      event recording and aggregation
src/lib/defaults.ts       profile shape, defaults, editor labels (client-safe)
src/lib/media.ts          URL sanitising, icon presets, link kinds (client-safe)
src/lib/session.ts        admin cookies and login throttling
src/lib/upload.ts         upload paths and admin auth check
src/lib/db.ts             MySQL pool
uploads/                  uploaded files at runtime (gitignored)
```

### Workspace administration

The admin studio uses neutral black surfaces independently of the public profile's saved theme. A single responsive live-preview iframe replaces the separate desktop/mobile previews. Appearance, browser settings, tools and analytics load when selected; analytics aborts superseded range requests. Saving an unchanged revision does not send another write or reload the preview.

Workspace writes compare Origin with the HTTP request Host (not Next's internal bind address). A configured WORKSPACE_PUBLIC_ORIGIN remains authoritative, and super-admin session verification is unchanged. Run `npx tsx scripts/check-bio-request-origin.ts` from the parent Workspace to check origin rejection. When rebuilding a running local production-mode Next service, restart it after the build so its manifest and static assets remain in sync.

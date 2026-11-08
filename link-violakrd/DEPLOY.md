# Deploying to Hostinger — link.shexkitchen.com

A concrete runbook for this specific subdomain. Read `README.md` first for how
the app works; this file is only the deployment sequence.

## Before you start

You need, from hPanel:

- A **MySQL database** and its user (hPanel usually creates both at once and
  prefixes the names, e.g. `u1234567890_bio_shex`).
- The **exact database name, username, and password** — you need all three for
  `DATABASE_URL`.
- A **fresh admin password and session secret**. Do not reuse the values from
  local `.env.local`; they are not secret any more.

---

## Step 1 — Add the subdomain

**hPanel → Websites → Domains → Subdomains → Create**

| Field | Value |
| --- | --- |
| Subdomain | `link` |
| Domain | `shexkitchen.com` |
| Document root | leave the default |
| PHP / Node version | Node **20.9 or newer** |

That gives you `https://link.shexkitchen.com`. Turn on **SSL** now so the
session cookie is issued correctly from the first request.

---

## Step 2 — Create and seed the database

**hPanel → Databases → MySQL Databases → Create**, note the credentials, then
open **phpMyAdmin** and import the two files in `db/`.

**First `db/setup.sql`.** It creates the database, the `profiles` table, the app
user, and — critically — the `GRANT` statements. Edit the file first: replace
`bio_shex_app` and `replace-with-password` with the real prefixed username and
password hPanel gave you.

```sql
-- run this when finished, to prove the grant landed
SHOW GRANTS FOR 'YOUR_PREFIX_bio_shex'@'localhost';
-- expect a line containing: GRANT SELECT, INSERT, UPDATE, DELETE ON ...
```

If that errors with "no such grant defined", the `GRANT` did not apply and the
app will fail with `ER_DBACCESS_DENIED_ERROR (1044)`. This is the single most
common first-deploy failure.

**Then `db/analytics.sql`** for the Insights tab. Skipping it is survivable —
Insights shows "not installed yet" and nothing else breaks.

> hPanel may route connections via `127.0.0.1` rather than `localhost`, so the
> setup file grants to both hosts. If your panel exposes a different host name,
> grant from that too.

---

## Step 3 — Get the code onto the server

Upload the project **without** `node_modules`, `.next`, `.git`, and `uploads/`.
FTP, File Manager, or `git` all work. Keep `package.json`, `package-lock.json`,
`next.config.ts`, `public/`, and `src/` intact.

Then in hPanel's **Terminal** (or SSH), inside the application root:

```bash
npm ci --omit=dev --no-audit --no-fund
```

`--omit=dev` skips TypeScript, which is not needed at runtime and saves time.

---

## Step 4 — Set environment variables

**hPanel → Advanced → Node.js → Environment variables**, or the app's
Environment tab. Add:

| Name | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | `mysql://USER:PASSWORD@127.0.0.1:3306/DBNAME` |
| `ADMIN_PASSWORD` | a long random string |
| `ADMIN_SESSION_SECRET` | a different long random string |
| `NEXT_PUBLIC_SITE_URL` | `https://link.shexkitchen.com` |
| `UPLOAD_DIR` | `/home/USER/bio-shex-uploads` |

Generate the two secrets rather than typing them:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

**`NEXT_PUBLIC_SITE_URL` must be your real origin.** It is baked into the build,
so it is read at build time — set it *before* you build, or share previews,
robots.txt, the sitemap, and JSON-LD will all say `localhost:3000`.

**`UPLOAD_DIR` must be outside the application root.** Create it and make it
writable:

```bash
mkdir -p /home/USER/bio-shex-uploads
chmod 755 /home/USER/bio-shex-uploads
```

Without this, every image and font is lost whenever the panel replaces the
application directory.

---

## Step 5 — Point the upload directory at it

The app reads `UPLOAD_DIR` on every request, so nothing else is needed. Confirm
after deploy by uploading an image in the admin — if it 404s, this variable is
wrong or the folder is not writable.

---

## Step 6 — Build and start

In **hPanel → Advanced → Node.js**, set:

| Field | Value |
| --- | --- |
| Node version | 20.9+ |
| Application root | the folder containing `package.json` |
| Application mode | `production` |
| Application startup file | see below |
| Install command | `npm ci --omit=dev` |

**Startup file — confirm this in your panel**, because it is the one setting
that differs between Hostinger plans and Node.js versions:

```bash
npm run build && npm run start
```

If your panel expects a single JavaScript entry point instead of a command, use
`node_modules/next/dist/bin/next` and set the arguments to `start`. If it offers
only a "startup file" field with no argument box, create a launcher:

```bash
cat > start.js <<'EOF'
const { spawn } = require("node:child_process");
const child = spawn("node", ["node_modules/next/dist/bin/next", "start"], {
  stdio: "inherit", env: { ...process.env, PORT: process.env.PORT || "3000" },
});
child.on("exit", code => process.exit(code ?? 0));
EOF
```

then point the startup file at `start.js`.

---

## Step 7 — Verify, in this order

Do these in sequence. Each one catches a different class of failure.

**1. The app boots and the page renders**

```bash
curl -I https://link.shexkitchen.com
```

Expect `HTTP/2 200`. If you get 500, read the Node.js log in hPanel — it will
name the cause.

**2. The database is reachable and the profile loads**

```bash
curl -s https://link.shexkitchen.com/api/profile | head -c 200
```

Real JSON means the credentials and grants are correct. An empty body or a 500
means step 2 failed.

**3. Generated assets exist**

```bash
for p in robots.txt sitemap.xml favicon.ico icon apple-icon opengraph-image; do
  printf "%-18s %s\n" "$p" "$(curl -s -o /dev/null -w '%{http_code}' https://link.shexkitchen.com/$p)"
done
```

All six should print `200`.

**4. Admin edits reach the live page — the critical one**

Sign in at `https://link.shexkitchen.com/admin`, change any colour, wait for
"All changes saved", then re-fetch the HTML in a private window:

```bash
curl -s https://link.shexkitchen.com | grep -o 'ZOFIA CAFE'
```

If your edit does not appear here, the page is being served from a build-time
snapshot. Confirm `src/app/page.tsx` still has `export const dynamic =
"force-dynamic"` and that the build log printed `ƒ /` and not `○ /`.

**5. Analytics records**

Load the public page once in a private window, then open Insights in the admin.
Page views should tick up.

---

## Step 8 — Import your local content (optional)

Your local profile, uploads, and settings are not in the repository. To move
them across, either re-enter them in the deployed admin, or copy the single
row directly:

```bash
# 1. export locally
mysqldump -u LOCAL_USER -p LOCAL_DB bio_shex profiles > profiles.sql

# 2. import on the server, then edit the JSON if the avatar path changed
mysql -u SERVER_USER -p SERVER_DB bio_shex < profiles.sql
```

If you do this, also copy `uploads/` to the server's `UPLOAD_DIR` so every
referenced file exists.

---

## Common failures

| Symptom | Cause | Fix |
| --- | --- | --- |
| `ER_DBACCESS_DENIED_ERROR (1044)` | user exists but has no grant | rerun the `GRANT` in step 2 |
| `Can't connect to MySQL server` | wrong host or port | use `127.0.0.1`, not the panel's external host |
| Admin edits save but the page never changes | page served from build snapshot | check `ƒ /` in the build output |
| Uploaded images 404 | uploads not being served | confirm `UPLOAD_DIR` and that it is writable |
| Logged out on every page load | cookie `Secure` over plain HTTP | enable SSL for the subdomain |
| Share previews show `localhost:3000` | `NEXT_PUBLIC_SITE_URL` unset at build time | set it, then rebuild |
| `Module not found` on startup | dev dependencies skipped that are needed | use plain `npm ci` |
| Build killed part-way | shared-host memory limit | build locally, upload `.next`, start with `npm run start` |

That last row is the escape hatch if Hostinger's memory limit is too tight to
run `next build`: build on your machine, upload `.next` alongside the rest, and
start the server only.

---

## Keeping it healthy

- **Back up the database** on a schedule from hPanel. Your entire site is one
  row in one table; there is no history and no undo.
- **Watch disk.** Repeated uploads accumulate; run the admin cleanup endpoint
  when it gets large.
- **Rotate secrets** if you ever suspect the admin password leaked. Changing
  `ADMIN_SESSION_SECRET` signs out every session immediately.

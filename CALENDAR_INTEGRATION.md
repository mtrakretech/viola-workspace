# Clients Calendar inside Viola Workspace

The supplied application in `clients__calendar/cc_mtr_1` runs under `/clients-calendar` and is displayed inside the Workspace navigation. Its original React/Inertia screens and design are preserved, including task planning, clients, production, reports, users, roles, activity logs, settings, and Telegram configuration. The older `clients-calendar-main` folder is retained as source history and is not the integrated application.

## Local restored data

The supplied final SQL snapshot was restored into the separate `viola_calendar` database on the existing loopback MySQL instance at port 3307. It contains 42 clients, 1,056 tasks, and 45 users. All migrations in this application were already recorded as applied; no baseline migrations or seeders were run against restored data. Passwords and the original Laravel application key were preserved.

Of 192 distinct client-logo/avatar references, 187 files are present and five logo files are absent from both the supplied directory and archive. The private list is in `.local-runtime/calendar-asset-audit.json`. `public/storage` links to `storage/app/public`, so newly uploaded files and restored files use the same storage location.

## Authentication

Workspace now authenticates against Calendar's existing accounts, with server-side sessions, CSRF validation, throttling and inactive-account rejection. The browser's old demo-login marker does not grant access. Calendar's existing permissions and account restrictions continue to apply on every backend route.

The AI Workspace credentials provider validates the Calendar session server-side and connects only to an existing approved AI account with the same normalized email. It preserves the AI account's own role; Calendar administrator status never grants AI administrator access. AI API authentication rechecks the Workspace identity. Calendar logout within the Workspace also clears the AI browser session.

The supplied databases originally had **zero matching account emails**. The local workspace admin now has a separate approved AI staff profile so that this account can use AI; it was not merged with an existing account or given AI administrator access. Other accounts still need individual review and matching AI access. A private review list is in `.local-runtime/account-review.csv`. AI-only accounts cannot enter Workspace using their AI password. An existing AI session cannot bypass Calendar authentication. The local AI database is private and is not included in Git; restore or provision account access separately on other installations.

## Run locally

Build Workspace, Calendar, AI, Logo and Bio Link with `npm run build`. Start services together with `npm start` (or `npm run dev`). AI and Bio Link use built Next.js servers, avoiding request-time development compilation. Stop running Next.js services before rebuilding their output. Keep the startup terminal running. Services started by this runner restart up to three times after an unexpected exit; unrelated healthy services remain available. Reused services are not supervised by this runner.

Run `node scripts/check-services.mjs` to check shared health endpoints and Logo asset caching. Set `WORKSPACE_URL=http://192.168.1.6:3000` to test the LAN origin. Generate Calendar display logos with `php artisan logos:display`; originals remain unchanged. Private API responses intentionally remain uncached.

From the workspace root, run `npm run dev`. It starts MySQL, Calendar, AI, the logo brief service and the workspace, and builds the logo frontend. Existing healthy services are reused; Ctrl+C stops only the services started by this command. The individual `dev:db`, `dev:calendar`, `dev:ai`, `dev:logo` and `dev:web` scripts remain available for troubleshooting.

Open `http://localhost:3000` and use an existing Calendar account. Use the same hostname consistently for session cookies. Local PHP 8.4 and Composer are in the ignored `.local-runtime` folder; `dev:calendar` uses this machine's installed runtime. Other machines should install PHP 8.2+ with required Laravel/MySQL extensions, run `composer install` and `npm ci` inside the Calendar directory, and configure their own private `.env`.

Calendar frontend build: `npm run build --prefix clients__calendar/cc_mtr_1`.
Calendar tests: from `clients__calendar/cc_mtr_1`, run `../../.local-runtime/php/php artisan test`. Tests use in-memory SQLite and fake outbound HTTP; they do not mutate the restored database.

## Telegram

The local database's Telegram enabled flag is off. `TELEGRAM_NETWORK_ENABLED=false` also blocks outbound requests to Telegram even if settings are toggled on. Restored queue/delivery history remains in place. Before any future enablement, review pending deliveries and recipients so historical queued messages cannot unexpectedly send.

## Workspace announcements

Super admins can send announcements from Tools → Notifications. All active accounts in the selected audience get an inbox entry. Open workspace tabs refresh on push, focus, and every 15 seconds. Background Web Push is delivered to each subscribed device independently. Users can enable, test, or turn off device alerts from the bell or Profile → Notifications. On iOS and iPadOS, open the installed Home Screen app before enabling alerts.

For an existing workspace deployment:

1. Install the locked Calendar Composer dependencies and apply the migrations with `php artisan migrate --force` from `clients__calendar/cc_mtr_1`.
2. Run `php artisan workspace:push-setup https://YOUR-WORKSPACE-HOST` once. The command preserves existing keys. Preserve the Calendar database and Laravel application key across deployments so existing subscriptions remain usable.
3. Build with `npm run build:web` from the workspace root. Serve the built app at its existing HTTPS origin, including `/service-worker.js` as JavaScript and `/manifest.webmanifest` as a manifest. Serve the worker with revalidation so installed apps can pick up changes. Keep the Calendar API on the same origin at `/clients-calendar`.
4. Run `php artisan queue:work workspace-push --queue=workspace-push --sleep=1 --timeout=25` as a supervised process. If the host uses `php artisan schedule:run` each minute, the configured scheduler also drains the dedicated push queue. Allow HTTPS egress to the supported browser push providers (Apple, Google, Mozilla, Microsoft). Queue jobs retry transient failures and remove expired subscriptions. A queued push means it is awaiting delivery, and device permissions and OS settings control lock-screen display.
5. From the live HTTPS site, enable device alerts on a phone and use **Send test alert**. Lock the phone before the test arrives. Also verify the bell and the on-screen banner from an open session. Previously sent announcements remain in the inbox; opting in does not broadcast old announcements again.

For local development, `npm run dev` starts the push worker. For an already running stack, start it separately with `npm run dev:workspace-push`. Desktop browsers can use `localhost`; a separate phone needs a reachable HTTPS origin.

For a private Wi-Fi test, use a certificate trusted by the phone with the Mac's LAN IP in its SAN. Run a separate Vite listener with `VIOLA_LAN_TLS_CERT=/path/to/server.pem VIOLA_LAN_TLS_KEY=/path/to/server.key npm exec -- vite --host LAN_IP --port 3443 --strictPort`. It uses the same Calendar database and services as the local HTTP workspace. Reinstall the Home Screen app from the HTTPS address; changing the scheme or port creates a different browser origin. Keep the Mac, local services, and push worker running. For everyday access across networks, deploy to a stable HTTPS hostname with a publicly trusted certificate.

## Production hosting

GitHub contains source code only; it is not a running deployment. Credentials, dumps, uploads, archives, and local runtimes are excluded from Git.

Configure a protected PHP host and a same-origin `/clients-calendar` reverse proxy that preserves this path. Set `WORKSPACE_PREFIX=clients-calendar`, `APP_URL` to the Workspace origin without a path, and `ASSET_URL` to that origin plus `/clients-calendar`. Serve `/clients-calendar/build`, fonts, icons, logo and storage from the Calendar public directory. Keep PHP source, `.env`, database snapshots and private storage inaccessible. Replace the development PHP router with the production web server and PHP-FPM configuration.

Set AI's private `WORKSPACE_CALENDAR_URL` to the internal Calendar URL including `/clients-calendar`. Configure secure session cookies and trusted proxy handling for HTTPS. Restore the supplied private database/uploads separately, preserve the original application key, and verify login, permissions, upload writes, printing, schedule imports and same-origin proxy routing on the actual host before cutover. Do not enable Telegram until verified.

## Verification

121 Laravel tests pass (1,235 assertions), including the new shared-session tests. Calendar and Workspace production frontend builds and Workspace/AI TypeScript checks pass. Browser verification confirmed real sign-in and the restored Calendar with original design and client images inside Workspace. Automated original tests cover task workflows, client isolation, production planning/reporting, schedule import, roles and Telegram with HTTP fakes. HTTP checks also verified all 12 main Calendar screens, shared Calendar-to-AI sign-in with temporary accounts, preservation of the AI role, and rejection of AI API access after Workspace logout. Temporary accounts were removed afterward. Production hosting and real Telegram sending have not been tested.

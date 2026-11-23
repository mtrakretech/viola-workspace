# Viola Workspace production release

Target: `https://workspace.violakrd.com`. The Hostinger Cloud website, DNS and
HTTPS are provisioned. The app requires the routing below; the existing Vite
proxy and `scripts/dev-all.mjs` are development tools.

| Public route | Runtime and data |
| --- | --- |
| `/` and Workspace UI assets | Root Vite build; keep API and tool routes ahead of the SPA fallback |
| `/clients-calendar/`, `/flux/`, `/livewire*` | Laravel public root, Calendar MySQL, public assets and private uploads; Social Brief uses the same database and permissions |
| `/api/`, `/mcp`, `/chat`, AI pages and `/_next/` | Viola AI Next.js, AI MySQL and a persistent private attachment directory; stream chat responses without proxy buffering |
| `/logo-brief/` | Express, SQLite; strip the public prefix upstream; build assets with `LOGO_BASE_PATH=/logo-brief/` |
| `/branding-presentation/` | Branding PHP public root; SQLite, uploads and matching encryption key; configure the public HTTPS base URL and same-origin framing when embedded |
| `/monthly-report/` | Workspace report gateway; SQLite and its matching private config; route every request through the gateway and keep the standalone report directory private |
| `/bio-link/` | Next.js with a production base path, separate MySQL and uploads; the editor checks the Workspace administrator session |
| `/review-google-maps/` | Public review assets from the root build |

Use host-only, secure Workspace cookies. Configure server-to-server Calendar
session validation for AI, Logo, Branding, Reports and Bio Link; verify the
intended roles and enforce the production origin on writes. For Reports, set
`WORKSPACE_REPORT_ORIGIN` to the public origin and
`WORKSPACE_REPORT_SESSION_URL` to that origin plus
`/clients-calendar/workspace/session`. For AI, set `VIOLA_AI_UPLOAD_DIR` to an
absolute private path outside the release tree.

For an initial installation, use fresh target databases and a private release data directory. Before cutover,
reconcile each local dataset with its live counterpart where one exists; the
local snapshots contain current checkout data, and live sites may have received
additional edits. Restore to an isolated environment, apply migrations there,
and preserve the matching keys for encrypted data. Review imported example data,
pending jobs and integration settings before enabling scheduled commands.
Verify attachments against their database records: the local AI database
referenced 18 attachments at the audit and seven files were missing locally.

Verify staff sign-in, role restrictions, AI chat streaming and file downloads,
Calendar and Social Brief invitations, Logo form submissions, Branding shares,
report access and asset loading, and Bio Link editing and public rendering.
Check that private files are inaccessible from the web and prepare a rollback
before switching traffic.

The shared-hosting release uses the Hostinger assigned port for each Node app.
Deploy Viola AI as an Express-type custom entry on the Workspace domain.
Deploy Logo and Bio as custom Node entries on dedicated sites, and deploy the
PHP entry from `deploy/hostinger/php/public` on a dedicated PHP site. The
Workspace entry forwards only the declared service routes over HTTPS and
streams their responses. A private key authenticates those requests at each
backend; the browser keeps its host-only Workspace cookie.

Build Workspace, Calendar and Logo locally, then run
`node scripts/package-hostinger.mjs`. Use the generated Node directories as
the three deploy inputs, Node 22, Express application type and `server.js`
entry. For the PHP site, put the generated PHP code outside the document root
and install Laravel's Composer dependencies there. Publish only the PHP
entry and its rewrite rules. Put the PHP configuration one level above the
document root. Set `VIOLA_WORKSPACE_ORIGIN`, `VIOLA_PHP_ORIGIN`,
`VIOLA_BIO_ORIGIN`, and `VIOLA_LOGO_ORIGIN` on the Workspace entry. Set
`VIOLA_GATEWAY_KEY` consistently across all four sites. Build Bio with
`NEXT_PUBLIC_BIO_BASE_PATH=/bio-link`.

The Node packages read private JSON from `~/.viola-workspace/config` during
build and startup. Hostinger Passenger uses the site's domain directory as
its home, so install the private runtime copy under that directory as well.
The JSON values are never placed in a deploy archive.


## November 24 role release on an existing live installation

1. Back up the live Calendar database, Logo SQLite database, uploads, AI database/attachments and matching private encryption/config keys. Keep the previous application release for rollback. Do not copy local databases or fixture data over live data.
2. Build Web, Calendar, AI and Logo from the same reviewed commit. Generate the Hostinger inputs with node scripts/package-hostinger.mjs. The package includes release migrations and seeders, including newly created nonignored source files; review git status before packaging.
3. Install Laravel dependencies, then run php artisan migrate --force in the Calendar application. This applies the nullable Social Brief business link and additive standard-role defaults to existing server data. Do not run migrate:fresh or reset live roles. DatabaseSeeder is for bootstrap, not a required release step.
4. Restart Logo against its existing persistent SQLite path. Startup adds the nullable workspace_client_id column/index without replacing submissions. Restart the AI/Web production entry and Laravel workers; refresh application caches using the existing server configuration.
5. As Super Admin, link existing Logo/Social Brief submissions to their correct Client businesses. Unlinked submissions remain invisible to Clients. No automatic name/email inference is performed.
6. Smoke-test Super Admin, Viola Staff, Manager, Content Writer, Designer, Production and two separate Client accounts. Verify cross-business denial, AI Client scoping, own-task mutation restrictions, brief revocation, Sponsor assigned Pages and mobile navigation before declaring the live rollout complete.

Local verification does not change live role assignments or publish this release. Role grants are additive; rolling code back does not automatically revoke grants. Restore backups only with an explicit data-loss/reconciliation plan.

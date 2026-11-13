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
| Bio Link | Next.js, separate MySQL and uploads; the current editor URL uses port 3006. Allocate an HTTPS endpoint and update the editor URL, framing policy and session handoff before release |
| `/review-google-maps/` | Public review assets from the root build |

Use host-only, secure Workspace cookies. Configure server-to-server Calendar
session validation for AI, Logo, Branding, Reports and Bio Link; verify the
intended roles and enforce the production origin on writes. For Reports, set
`WORKSPACE_REPORT_ORIGIN` to the public origin and
`WORKSPACE_REPORT_SESSION_URL` to that origin plus
`/clients-calendar/workspace/session`. For AI, set `VIOLA_AI_UPLOAD_DIR` to an
absolute private path outside the release tree.

Use fresh target databases and a private release data directory. Before cutover,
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

Hostinger Web and Cloud plans provide managed Node applications but do not
provide the custom ports and web server routing needed to run the current
multi-service layout as a single site. Keep the placeholder until there is a
compatible runtime: a VPS for this layout, or a separate redesign around
individually hosted apps with an explicit session handoff.

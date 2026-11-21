# Hosting recovery — 21 November 2026

Workspace launch is paused. Do not restart full services or build on this account until resource headroom is verified.

## Observed

- Hostinger account process limit: 200.
- Account process/thread count observed via SSH: 323, dropping to 83 after terminating account-owned File Manager processes.
- Ten File Manager sessions were automatically recreated, consuming about 80 additional threads.
- Temporarily set the account's ~/.filebrowser directory mode to 000, then terminated only account-owned filebrowser processes. No site files or databases were deleted.
- Subsequent observations: 109 threads, zero filebrowser processes.
- Workspace, Workspace Bio and Workspace Logo were replaced with a minimal maintenance responder. Private databases/uploads remain preserved.
- All 25 pre-existing domain endpoints responded without timeout or 5xx in the first recovery sweep. Authentication responses and redirects are not application failures.

## Restore File Manager

Resolve or expire the repeating hPanel File Manager sessions with Hostinger support first. Restore ~/.filebrowser to the mode recorded in ~/.viola-workspace/filebrowser-original-mode. Recheck thread count before reopening a single File Manager session. SSH remains available.

## Before relaunch

- Prefer SSH transfer; avoid repeated deploy API sessions which launch File Manager processes.
- Build locally; deploy services serially.
- Verify idle process/thread headroom and monitor startup before exposing traffic.
- Complete authenticated application/data checks. Seven pre-existing missing AI attachments remain unresolved.

## Production repair follow-up

Workspace resumed with native CPU affinity constrained before Next/Prisma initialization. The main process fell from 72 threads to 9–11; account observations after warmup were 89–100 threads. UV_THREADPOOL_SIZE, VIPS_CONCURRENCY, TOKIO_WORKER_THREADS and RAYON_NUM_THREADS are set to 1 on the new Node sites.

Logo's separate Hostinger route could not start reliably. Its Express application is now bundled as CommonJS with its listener replaced by module.exports and loaded through VIOLA_LOGO_LOCAL_MODULE inside Workspace. The existing service files and SQLite data remain in their private paths. Save the process environment around loading this module so Logo configuration cannot replace AI configuration.

VIOLA_PHP_CODE_ROOT enables direct serving of explicitly listed public asset directories. Private uploads and API routes still pass through authorization. The HTTPS relay reuses a bounded connection pool and times out at 25 seconds. Root images now include JPEG/GIF/AVIF/WOFF MIME types.

WeatherKit's private key was transferred to private server configuration and its production path corrected. MySQL Node URLs use 127.0.0.1; Prisma has a three-connection limit. No API keys or database passwords are stored in this document.

Observed checks: authenticated Calendar with no broken loaded images; report library; Branding library with two presentations; Logo questionnaire and designer view; Social Brief questionnaire; AI interface and health; Live Sponsor with real campaign totals; dashboard WeatherKit forecast. HTTP checks are not a load test or proof of every mutation flow.

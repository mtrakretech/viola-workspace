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

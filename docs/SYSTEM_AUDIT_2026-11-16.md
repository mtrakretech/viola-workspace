# Workspace audit — 16 November 2026

## Scope
Reviewed workspace shell, integrated Calendar/reminders, AI and Bio Link entry points and schemas, and Branding/Reports source and storage boundaries. This is a bounded audit, not a claim that every line or production database row has been examined or that all possible bugs are eliminated.

## Changes
- Removed the initial shell font-ready mount delay (previously up to 1.5 seconds), and made Calendar font loading nonblocking.
- Lazy-loaded Notes and Profile, reducing the main production JavaScript bundle from approximately 826 kB to 761 kB before gzip.
- Constrained Social modal height; long handles and notification titles wrap.
- Added super-admin reminder delivery settings in Tools → Notifications: title, message template, sound, and push opt-in delivery switch.
- Reminder delivery checks active recipient/access, serializes deletion and delivery, queues pushes after transaction commit, and respects configured settings.
- Calendar reminders expire five minutes after delivery; visible lists refresh while open.
- Reminder asset lookup queries are batched rather than repeated per row.
- Shared dashboard/calendar reminder deletion and responsive image pickers are implemented.

- Report media fetching now validates redirect and extracted-image destinations; new API-key encryption fails closed without a valid application key, while legacy reads remain supported.

## Validation
- Root TypeScript and web production build pass.
- Calendar TypeScript and production build pass.
- Full Calendar feature suite: 222 tests passed, 2,355 assertions.
- AI and Bio Link TypeScript checks pass without rebuilding running Next servers.
- Branding: 10 PHP files linted and 3 JavaScript syntax checks pass.
- Reports: 8 PHP files linted and 2 JavaScript syntax checks pass. Security remediation: 61 synthetic checks and six PHP lint checks pass.
- Health probes passed for AI, Calendar session endpoint, Logo, and Logo conditional asset caching.
- Dashboard/reminder rendering observed in browser.

## Remaining limits
- Real lock-screen alerts on every phone/OS have not been tested; each device needs permission and a supported secure origin. Delivery timing also depends on the host scheduler, queue, network and OS.
- Large web bundles still produce build warnings; further splitting needs section-specific behavior checks.
- Existing Calendar font references generate build-time unresolved-font warnings and require runtime asset verification.
- Exhaustive per-role, per-route, per-device UI testing and live external-provider inference are not completed.
- Report legacy fallback ciphertext still requires a separately planned key migration; live provider behavior, aggregate concurrency and DNS latency have not been verified.
- No private database rows, keys, or uploads are included in this report. No schema resets, seeders or destructive data migrations were run.

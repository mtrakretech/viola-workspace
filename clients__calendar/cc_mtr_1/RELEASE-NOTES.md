# Clients Calendar release — 2026-10-12

Deployed to `https://clientscalendar.violakrd.com` on the verified Viola hosting account.

## Included

- Client PDF suggested filenames, SVG UI icons, monthly client planning quantities, and batch calendar task creation.
- Production Team monthly tracking, admin count overrides, archived history, exclusive Production-only access, and a quick access preset in Users.
- Production Team Reports: month/client/status filtering, client progress, saved row details, protected CSV export, and last-editor/save timestamps.
- Unsaved production changes warn before leaving or changing monthly plans.
- Tasks workspace redesign: phase tabs, labeled primary filters, collapsible secondary filters, reset controls, desktop table and mobile cards.
- Compatible dependency security updates: Laravel 12.69.3; Composer and npm audits report zero known advisories at release time.

## Verification

- Local suite: 62 tests, 602 assertions; TypeScript/Vite build passed.
- Redesigned Tasks, Production report and Users mounted without horizontal overflow at 320/768/1440px.
- Live admin login, Tasks, Calendar, Users, Roles, Reports, Production report, Production Team and CSV export verified successfully.
- Live Production-only test login verified: only Production Team navigation; other application/report areas return 403.
- Live existing data preserved: 40 clients and 939 calendar tasks. Only the requested test user was added; existing users were not reassigned.

## Deployment recovery and security

Initial release extraction accidentally applied restrictive permissions to web files, making `.htaccess` unreadable. Corrected all release-file modes to 0644 and added explicit sensitive-file denial rules. Login and asset delivery verified afterward.

The legacy `production_env` file was briefly web-accessible during that fault; its contents were not fetched over HTTP. A private server-side comparison confirmed it contained the active application key. With user approval, the file was quarantined outside the web root and the live key was rotated without keeping the old key as a decryption fallback. Users must sign in again; passwords and database credentials were not changed. Other environment settings were verified unchanged.

Protected site/database backups: `/home/u621208804/backups/clientscalendar/20261012-162930`. Keep backups private. Do not automatically restore the old exposed key or import an old database during rollback.

## Follow-up

- Change or disable the temporary test user's password after testing.
- Populate client monthly Reels targets or monthly plan overrides; migrated defaults are zero, so no production rows are fabricated.
- Zero known dependency advisories is not a guarantee of no future vulnerabilities.
- Screenshot capture was unavailable because the Review window was hidden; responsive checks used real mounted browser frames and interaction/HTTP checks instead.

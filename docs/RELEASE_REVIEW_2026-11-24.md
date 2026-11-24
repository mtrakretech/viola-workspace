# November 24 release review

Production target is workspace.violakrd.com. Preserve live databases, uploads,
private keys, and the custom recovery startup. Do not deploy with the generic
Hostinger overwrite flow before inspecting the existing runtime over SSH.

## Verified locally

- Calendar suite passed 250 tests and 2,599 assertions using isolated SQLite.
- Profile email changes enforce destination/current-address binding, expiry,
  five attempts, and consumption after save. SMTP failure returns an error
  without creating a challenge. New addresses remain unverified.
- Standalone Calendar profile includes the required email-code controls.
- Web and Calendar builds, root TypeScript, Logo build/TypeScript/time checks
  passed. Earlier full build also passed AI and Bio.
- Production dependency audits report no known vulnerabilities in root,
  Calendar, AI, Logo, and Bio after compatible lockfile updates. This is not
  a guarantee that dependencies contain no vulnerabilities.
- Browser checks covered Packages scrolling to the final content on a phone,
  Services selection at phone/tablet widths, and profile dialog inside-click
  retention and Escape dismissal. No live email or password was changed.
- Local health checks returned AI 28ms, Calendar session 94ms, Logo 3ms.
  Logo immutable caching and conditional 304 responses passed.
- Public production health probes passed; .env and .git/config probes were
  denied. These probes tested the previous live release, not this candidate.

## Remaining release gates

- SSH agent has no loaded identity. Server inspection, fresh backups, release
  installation, migrations, worker restart, and post-deployment tests pending.
- Interface-copy catalog contains 518 missing source targets, including old
  removed UI. Do not delete entries or silently discard saved overrides.
  Monthly runtime-copy check also fails on removed runtime labels.
- Task-mode fallback colors now match the existing gray design in the color
  catalog. Its source-check script still assumes alpha composition and old
  chart labels that changed in prior work; inspect remaining assertions.
- Full authenticated production role matrix, real email delivery, AI streaming,
  uploads, and device/network performance testing remain unverified.
- Web/Logo large-chunk build warnings remain. No universal instant-load or
  zero-bug claim is justified.

Approved wording changes only were applied. Existing Package/Services layout
choices and production data were not replaced.

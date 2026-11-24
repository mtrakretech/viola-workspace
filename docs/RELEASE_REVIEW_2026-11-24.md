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
- Appearance follow-up restored 22 existing text hooks. Validation covers
  2,988 active targets. The 496 unmatched legacy keys remain preserved, not
  deleted. Legacy entries without saved values are hidden from the editor;
  retained saved values remain editable.
- All 19 CommonJS source-check scripts now pass, including monthly runtime
  copy and task-mode checks updated for the current controls and five charts.
  The additional regression check verifies legacy entries stay editable when
  a saved override exists.
- Full authenticated production role matrix, real email delivery, AI streaming,
  uploads, and device/network performance testing remain unverified.
- Web/Logo large-chunk build warnings remain. No universal instant-load or
  zero-bug claim is justified.

Approved wording changes only were applied. Existing Package/Services layout
choices and production data were not replaced.

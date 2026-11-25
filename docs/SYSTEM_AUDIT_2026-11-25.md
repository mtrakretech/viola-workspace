# Workspace audit, November 25

This audit records local verification. The Web and Calendar updates were subsequently deployed to workspace.violakrd.com.

## Fixes from this audit

- Embedded pages restore visibility on pageshow, covering browser cache
  restoration after pagehide without a new iframe load event.
- Password Manager locks editable fields during saving, distinguishes write
  failure from refresh failure, and removes deleted accounts from local state
  after server confirmation. Existing error wording is retained as requested.
- Spaces creation uses Inertia form processing and validation errors, locks
  submissions during the request, and clears the name after success.
- Tool-directory controls become inert behind open tools and dialogs.
- Inspiration image previews have an accessible close control and Escape
  dismissal. The close control receives focus on opening.
- AI upload polling prevents overlapping batches, pauses in hidden tabs and
  aborts pending requests when the effect is cleaned up.

Earlier local Dashboard chrome removal and notification styling/client-logo
changes remain in the working tree and are not new findings from this audit.

## Browser coverage

Direct navigation confirmed no document-level horizontal overflow at actual
CSS viewport widths 375, 424, 768 and 1350 for Dashboard, Calendar, Production,
Spaces, Reports, Users, Roles, Activity Log and Telegram. Body background was
near-black. Fresh navigations were used to avoid confusing resize transitions
with settled layout defects. These measurements do not prove all nested
components fit at every size.

AI composer and Font Studio also passed document-overflow checks at those
widths. Calendar task creation was opened and cancelled. User creation and
role creation were opened without saving. The role editor had internal
scrollable content on a short phone viewport.

Other interactions inspected through the Workspace included all eight service
selections, Password Manager's empty editor and cancellation, feedback rotation
and composer, Notes/search entry, Inspiration category/image preview and Escape,
Client Assets folder expansion and Fonts contents, Monthly Report tabs and
builder, campaign date options and a campaign report, Branding shared-links
and create-dialog entry, Logo Brief questionnaire/designer views, Social Brief
questionnaire/designer views, profile editor/Escape, Activity Tracker periods,
announcement settings, and AI client selector/memory/developer/admin entries.

Opening an entry does not verify all its save/delete actions. No existing
passwords were revealed and no credentials, API keys, permissions, announcements,
Telegram messages, paid AI requests or client records were changed by UI tests.
The user selected isolated tests and mocks for outgoing operations.

## Checks

- Calendar suite passed 251 tests and 2,602 assertions using isolated storage.
- New vault regression covers successful save, failed write and failed refresh.
- New upload regression covers hidden tabs, overlap prevention and abort cleanup.
- Root TypeScript, Web and Calendar builds passed.
- AI security utilities and client-memory scope checks passed.
- Report security passed 61 synthetic checks without network/config reads.
- Font validation passed 18 fixtures and unsupported-format rejection.
- Access grants/revocation, gateway checks, Calendar overlays, interface-copy
  catalog and tool-header checks passed.
- Local health probes measured AI 30ms, Calendar session 100ms and Logo 3ms.
  These are single local samples, not before/after performance improvements.
  Logo immutable caching and conditional 304 responses passed.

## Remaining verification and blockers

- Users reports the attendance service unavailable. Attendance-link workflows
  need that dependency restored or a dedicated fixture service.
- Bio Link rendered, but repeated attempts to activate its nested controls
  failed in browser automation. Its full nested edit/save behavior remains
  unverified. The public light preview is intentional content.
- Every individual record, destructive action and nested state across the
  entire system has not been exercised. This is not a production-readiness signoff.
- Uploads, actual mobile keyboards, physical-device swipes, offline/slow-network
  behavior and real provider delivery require further verification.
- Initial Web bundle remains large. No universal instant-load claim is made.
- The production release applied the notification client-logo migration after a
  fresh Calendar database backup. The new Web bundle and Calendar sign-in and
  session routes responded. Authenticated production flows remain unverified.

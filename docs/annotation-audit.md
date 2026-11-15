# Annotation audit — 15 November 2026

115 numbered comments in the supplied history (8 batches: 2, 1, 28, 3, 19, 8, 40, 14). Many repeat requirements; later instructions supersede earlier ones. This is not 115 independent outstanding tasks. No historical per-comment completion ledger exists; an exact unfinished-comment count cannot be established from passing builds.

## Corrected in this pass
- Restored original committed client-directory and inner-folder SVG paths, rather than a newly drawn approximation. Kept requested counts, active colors, inactive dimming and working menus. Restored inner grid's original 768px maximum.
- Connected previously backend-only manager work-time endpoint to a glass native dialog: circular photo, name, hours/minutes/seconds, loading/error/retry. No permission expansion.
- Delete confirmation now remains open after a rejected operation instead of closing as though successful.

## Known incomplete requirement groups: 4
1. Universal search: missing complete cross-module coverage, indexed lookup, client logos, exact destination for every local-file/dispatch/inspiration result. Existing SQL LIKE search is not a completed indexed global search.
2. Cross-module client identity: automatic linking currently bounded to report-name matching; not unified across every app. Ambiguous names must not merge records or expand access.
3. Device notifications: browser/OS permission remains required per device. Cannot silently enable locked-screen notifications for everyone. In-app announcements are separate.
4. Whole-system reliability/performance: no exhaustive production/database/network/mobile audit exists. Passing builds/tests do not mean all errors are fixed.

## Implemented previously; not exhaustively reverified this pass
Profile layout/removals, English-only display, dark-only theme, username validation, cover preview/crop/removal; manual AI client picker; double-click navigation reset; swipe-back; compact day-sheet controls; mobile tasks/reports/production; inspiration persistence; portfolio; password-manager redesign; confirmation sizing.

## Verification
TypeScript check; web/calendar builds; 208 backend tests / 2188 assertions. Browser verified original SVG silhouettes, directory/detail navigation, team-time popup with actual response, no document horizontal overflow at observed desktop viewport. Temporary viewport overrides did not resize the temporary tab reliably; do not claim narrow-mobile screenshots from that tab.

## Design correction
Previous plain rectangular directory/subfolder redesign overrode the requested folder identity. Reverted that shape change only; preserved requested behavior and security. No unrelated worktree changes reverted.

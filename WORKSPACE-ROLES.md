# Workspace roles: implementation and verification

Status: implementation in progress. This document is not a completion claim.

Updated requirement: role capabilities must be represented by editable permissions, not only hardcoded role checks. Current implementation still has hardcoded capability ceilings. Converting those to editable permissions, while retaining server-enforced business/user isolation, is required before completion. Do not run role seeders against customized roles: current sync operations replace their permission selections.

## Required access matrix

Super Admin has unrestricted access. All other roles have their own profile editing/password changes, Notes, notifications/settings, scoped search, Google Reviews, and read-only packages/services. Account deletion is unavailable to non-admins.

| Area | Designer | Production Team | Client/business owner |
| --- | --- | --- | --- |
| Dashboard | Assigned clients only | All tasks, own first | Linked businesses only |
| Client records | Read assigned; no edits | Read assigned; no edits | Read linked only |
| Calendar | Own tasks; mark post done only | Own tasks; mark post done only | Own businesses; read-only |
| Production/XAM | Locked | Shared queue; create/date/edit/status/cancel | Locked |
| Spaces | Full staff access | Full staff access | No access |
| AI | Personal, assigned businesses | Personal, assigned businesses | Linked businesses only |
| Memory/Developer | Allowed personal/scoped access | Same as Designer | Visible locked; ask-admin hint |
| Inspiration | Images/categories management | Same as Designer | Visible locked |
| Client Assets | Assigned downloads | Assigned uploads/downloads; no client mutation | Linked assets view/download |
| Password Manager | Add accounts | Add accounts | Visible locked |
| Monthly Report | Assigned-client reports/export | Assigned-client reports/export | Linked-client report data only |
| Font Studio | Full | Full | Hidden |
| Bio Link | Locked | Locked | Hidden |
| Briefs/branding | Visible locked | Visible locked | Visible locked |
| Attendance | Own work time | Own work time | Hidden |

Signup always creates an inactive Client, regardless of saved legacy default-role settings. Approval requires business association. Multiple linked businesses are supported. Designers cannot edit client records; clients cannot change task status; Production AI follows Designer rules (confirmed by user).

## Verification checklist

- [x] Laravel role/scoping feature tests added, including cross-client denial and private assets.
- [x] Isolated five-account HTTP checks executed (admin, designer, production, two owners); synthetic provider/report data only.
- [x] Root and Calendar builds completed; AI TypeScript/security checks completed.
- [x] Signup role selection removed from settings; server forces Client. Regression test added.
- [x] Personal Inspiration persistence/deletion/category isolation and unsafe image URL rejection verified.
- [x] Staff password creation, edit/delete denial, encrypted storage and cross-user isolation verified.
- [x] All four roles' personal Notes create/edit/delete and forged-user-filter isolation verified.
- [x] Explicit multiple-business assignments work without Calendar tasks; inactive businesses excluded; assignment removal immediately denies access (Designer, Production, Client).
- [ ] Repeat full suites after final changes; record final counts.
- [ ] Audit every direct API/file route, permission-grant bypass, role revocation and AI legacy bindings.
  - AI legacy client-directory reads now exclude other owners' shared records for scoped staff; cross-account HTTP verification still pending. Personal memory reads/listing/injection now require ownership.
- [ ] Verify every role manually in browser, including narrow layouts.
- [ ] Verify attendance integration and personal profile/notification controls.
- [ ] Resolve Spaces linked-task behavior versus Calendar no-edit restriction.
- [ ] Verify report export fidelity; current staff export is CSV, not branded PDF.
- [ ] Document final migration/rollout and remaining limitations after verification.

## Reproducible checks

Latest full local Laravel run: **184 tests, 2004 assertions passed**. Latest targeted role suite: **15 tests, 357 assertions passed** (includes a subsequently added Calendar phase check). Root TypeScript, AI TypeScript, security utilities and memory-scope checks passed. AI `test:security` now includes the memory-scope regression check. These checks do not replace pending browser or integration verification.

Additional evidence: all roles can update avatars via JSON; staff cannot forge Spaces task links; staff attendance ignores forged employee IDs (synthetic upstream); Production can append dated recordings after filling the plan.

```sh
npm run lint
npm run build:calendar
npm run build:web
(cd clients__calendar/cc_mtr_1 && ../../.local-runtime/php/php artisan test --compact)
(cd viola-ai && ./node_modules/.bin/tsc --noEmit && npm run test:security)
```

HTTP role checks live in `scripts/tests/workspace-role-http.mjs`. Use only an isolated fixture database and synthetic data. Fixture credentials remain outside tracked files. Do not run fixture seeders against normal databases.

## Current operational limitations

- Integrated AI API-key requests currently also require the matching live AI/Workspace browser session. This closes stale-role and approval bypasses; headless keys need a server-to-server Workspace authorization mechanism before they can safely work independently. Isolated HTTP checks verified matching-session success, absent-session denial, revoked-key denial and wrong-business memory API/MCP denial. Live role-change verification remains pending.
- API conversation creation requires an authorized Workspace business for scoped staff. Isolated HTTP tests verify missing-business/wrong-business denial and successful assigned-business creation/read for Designer/Production. Report write attempts and global-directory reads are denied for all non-admin fixtures.

- Calendar clients need an explicit admin-selected Report Studio link; no name-based matching.
- The report gateway must remain in front of Report Studio; raw Report Studio access is not a scoped user entry point.
- Local additive AI schema statements were applied, but migration-history reconciliation still needs verification before deployment.
- No production deployment or external paid-provider validation has been performed.

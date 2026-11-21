# Responsive/report release audit

Production: https://workspace.violakrd.com/

Verified November 21, 2026 using the authenticated browser:

- Monthly Report: loads; eight selected-client previews loaded; no save-failure banner after gateway connection-pool fix. Retry saving previously recovered a transport failure without a new provider fetch.
- Client Assets, 320px: no page overflow; Back hides when scrolling, returns at top.
- Logo Brief, 320px: inner document width equals scroll width (314px).
- Social Brief, 320px and 768px: inner document has no horizontal overflow; no broken images or captured console errors.
- Live Sponsor: inline section; campaign report loads at 390px and 768px without page overflow. Sort menu at 320px occupies x=68–308, within viewport.
- Feedback, 390px: saved rating/comment restored; existing-rating editor uses Edit your rating / Save rating; add-rating absent from rated feed. No public feedback submitted in browser tests.
- Branding Presentation, Bio Link, Google Maps Review, 320px: each inner document width and scroll width are 320px; content loads. External review submission not performed.
- Password Manager, Over Task, Font Studio, 320px: screens load; document scroll width equals viewport width. No saved account secrets revealed, tasks submitted, or fonts uploaded during this audit.
- Services and Packages, 320px: no page overflow; Team opens with Back control. No purchases or contact submissions performed.
- Contact, Jobs and Portfolio, 320px: no page overflow, Back controls present. No contact message, job application or external communication submitted.
- Public report JavaScript responds HTTP 200 without authentication. Workspace root supplies no Permissions-Policy header; supplied unsupported-feature warnings cannot be attributed to that root response.

Automated checks: TypeScript; nine Laravel cache/authorization/rating tests (62 assertions); 61 report security checks; gateway auth pool, header scroll, campaign/report refresh, preview reuse, save error/retry checks pass.

Budget limitation: upstream live campaigns omit some budgets. Saved snapshot budgets are labeled. Aggregate budget/remaining estimate is Unavailable when any listed campaign lacks a budget. Campaign names are not treated as financial data.

After limiting media to two gateway connections, fresh Smart City loaded 9/9 previews (zero fallbacks), followed by Wellbeing 8/8 in the same browser session. Neither load produced a save-failure banner. Root HTTP 200 in 0.24s; report JavaScript HTTP 200 in 0.65s (single samples, not load-test guarantees).

Remaining verification: remaining tool screens across representative breakpoints; longer-running authentication reliability. Do not treat this audit as proof that every device or external service is fault-free.

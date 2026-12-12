# Local development

Before making workspace changes, refresh localhost from the live SQL behind workspace.violakrd.com on Hostinger. Reuse the existing local production snapshot and transfer only new or changed data and uploads. Avoid downloading the full roughly 7 GB archive. Keep production read-only, back up affected local data before applying changes, and verify the refreshed database and localhost routes before proceeding. If a delta cannot be verified or would discard local-only work, report the blocker before applying it.

Use the SSH alias `viola` and the latest baseline under `.local-runtime/live-sync/source/` when available. Fetch database snapshots using rsync delta transfer and compare them to the prior baseline before merging changed rows. Keep local notification subscriptions isolated from production.

# Workspace browser and design

- Design mobile first. Whenever opening or working on `https://workspace.violakrd.com/` in the browser, start in responsive mobile view at **440 × 956 CSS pixels and 100% zoom**. Use browser preview controls, and leave the tab in that view when finished. If a tool cannot set or verify zoom, say so.
- For responsive UI changes, check the primary view at 440 × 956, a narrower phone, and wider tablet and desktop layouts. Restore 440 × 956 after wider checks. Check overflow, touch targets, readable text, keyboard focus, and the floating navigation where relevant.
- Reuse the Workspace glass design system. Look for existing components, styles, tokens, typography, icons, and interaction patterns across the codebase before adding equivalents. Put genuinely shared patterns in reusable components so future updates carry through consistently.
- Respect reduced motion and keep visual effects lightweight on mobile. Check Sorani RTL and mixed-direction text when changing localized UI or notifications.

# Reporting and verification

- Keep final updates brief and concrete. Say what changed and where, why it changed, what remains, and how to complete anything still pending.
- After every request, explicitly report **Tested, Committed, Pushed, and Deployed**. Use `Not applicable` when a step does not apply. State what was tested and where, and include the commit or live link when useful.
- Give one practical suggestion when it helps the user decide what to do next.
- Verify the affected workflow on the deployed site after an authorized release. Prefer a real interaction over a homepage status check, and distinguish browser checks from build or server checks.
- Use isolated fixtures for tests that send notifications or change shared data. Preserve unrelated work and confirm the target branch and Hostinger site before publishing.

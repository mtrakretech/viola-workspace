# Local development

Before making workspace changes, refresh localhost from the live SQL behind workspace.violakrd.com on Hostinger. Reuse the existing local production snapshot and transfer only new or changed data and uploads. Avoid downloading the full roughly 7 GB archive. Keep production read-only, back up affected local data before applying changes, and verify the refreshed database and localhost routes before proceeding. If a delta cannot be verified or would discard local-only work, report the blocker before applying it.

Use the SSH alias `viola` and the latest baseline under `.local-runtime/live-sync/source/` when available. Fetch database snapshots using rsync delta transfer and compare them to the prior baseline before merging changed rows. Keep local notification subscriptions isolated from production.

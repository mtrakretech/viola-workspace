# Viola AI local copy

Downloaded from the Viola Hostinger account on 2026-11-05. Production was not modified.

- The project root contains the original application source from `ai/hbuilds/last-source`.
- `_private-backup/hosting-complete.tar.gz` contains the complete `ai` hosting directory (source, configuration, builds, logs and uploads) and `public_html/ai` web root.
- `_private-backup/database.sql` is a completed MySQL dump: 18 tables, including data, routines, triggers and events where present.
- `_private-backup/SHA256SUMS.txt` records local archive and SQL checksums.

The private backup contains production secrets and personal data. Do not publish it. It is excluded by `.gitignore` and restricted to the current Windows user.

Windows extraction cannot recreate several Linux symlinks. The original archive preserves them; restore the archive on Linux if needed. The editable source was copied separately and is unaffected.

Git has not been initialized and nothing has been published. Review source and configuration for secrets before publishing. Live credentials remain only inside the private backup; local development configuration has not been created.

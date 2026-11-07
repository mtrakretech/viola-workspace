# logo.violakrd.com local copy

Original application source is at this directory's root, copied from the server's `hbuilds/last-source`.

Private backups (excluded from Git):

- `backups/logo.violakrd.com-full.tar.gz`: complete domain directory, including deployed builds, dependencies, logs, original database files, and hosting configuration. Contains secrets and private data; do not publish.
- `backups/logo-questionnaire.sqlite`: consistent online SQLite backup, including committed WAL transactions.
- `backups/logo-questionnaire.sql`: SQLite-format SQL export of the consistent snapshot (not a MySQL dump).

The live app uses Node.js 20 and SQLite. Its public document root contains only Passenger configuration; actual builds are under `hbuilds/` and persistent data under `private-data/`.

The archive preserves Linux symlinks and is intentionally not extracted wholesale on Windows. Raw database files inside the archive were captured while the site was running; use the separate consistent SQLite snapshot for restoration.

No deployment, Git initialization, or GitHub publication is performed by the download script. Before publishing, review source for embedded credentials and private content. Never commit the backup directory or live environment configuration.

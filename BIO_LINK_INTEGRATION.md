# Bio Link local integration

The Bio Link card opens the supplied Next.js editor on local port 3006. Workspace super administrators authenticate through the Calendar session; other users cannot edit. The public profile remains available at `http://localhost:3006/`.

The supplied SQL snapshot was imported into the separate `link_viola_local` database on the local MySQL instance at port 3307. The original upload files remain in `link-violakrd/uploads`; keep them and the SQL snapshot private and backed up. The database connection is in `link-violakrd/.env.local`.

Run `npm run dev` at the workspace root, or `npm run dev:bio` when MySQL and Calendar are already running. Use the same hostname (`localhost` or `127.0.0.1`) for Workspace and Bio Link so session cookies match.

This integration is for local development. Production requires HTTPS, a production reverse proxy, a persistent database and upload directory, and a configured frame-ancestor policy. Do not expose the local development server publicly.

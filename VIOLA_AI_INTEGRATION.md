# Viola AI inside Viola Workspace

The workspace renders native React AI screens and calls the AI application in `viola-ai/` through same-origin API routes. The backend retains its real authentication and authorization. The native interface includes chat, conversation history, attachments, model and client selection, memory, API key management, and the original administration workflows for users, models, memory, clients, usage and settings. The interface uses the existing AI backend APIs; production cutover requires the verification below. The workspace demo login is separate and does not grant AI access. Vite proxies the AI routes to port 3001; production requires an equivalent same-origin reverse proxy and a protected application host.

## Local restored copy

The November 5, 2026 backup was imported into an isolated MySQL 8.4 instance in `.local-runtime/data`. The imported snapshot has 15 accounts, 27 conversations, 158 messages, 9 personal memory files and 18 attachment records. Eleven uploaded files were restored; seven referenced attachment files are absent from the supplied archive. The original dump and archive remain unchanged. This is a snapshot, not a live sync.

The database, AI backend and Vite server listen only on 127.0.0.1. The local AI configuration is in the ignored, permission-restricted `viola-ai/.env.local`; it contains sensitive credentials and the original encryption key needed for migrated settings. The database, uploads, backup and downloaded MySQL runtime are ignored and must not be published. The local server may use the configured external model provider when a message is sent; inference was not tested during the restore.

To restart after stopping the services, run these commands in separate terminals from the workspace root, in order:

1. `npm run dev:db`
2. `npm run dev:ai`
3. `npm run dev`

Open `http://localhost:3000/` and select Viola AI. The AI service requires Node 20.16–22; the command uses Node 22 via npx. MySQL binaries are local to this machine and are not part of the source distribution.

## Before production cutover

Do not retire the old service yet. Obtain and verify a fresh consistent backup and all upload files, establish a production database and secure storage, review AI dependencies and their reported vulnerabilities, configure provider credentials and the same-origin proxy, and test login, access controls, chat streaming, uploads, memory, admin and restore procedures. Reconcile changes made to the old service after the snapshot. The migration directory does not contain a complete baseline; do not blindly run migrations or schema synchronization against existing data.

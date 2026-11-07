# Local development

Production files and a database snapshot have been downloaded. Production is unchanged.

## Run

1. Start MySQL from the XAMPP control panel (port 3306).
2. In this folder, run:

```powershell
php artisan serve --host=127.0.0.1 --port=8000
```

Open `http://localhost:8000`. Existing accounts from the copied database retain their passwords; no passwords were reset.

For frontend edits, run `npm run dev` in another terminal. Alternatively, run `npm run build` to refresh the built assets.

## Production Team

- Open `/production-team` to see all clients; the grid uses 3 columns on desktop, 2 on tablets and 1 on phones.
- Rows default to each client's monthly **Reels** target. Admin can override the count per client/month in **Admin monthly plan**. A zero target means no rows until admin sets a target or override.
- First save snapshots that month's source count. Leave the admin override blank and save to refresh that month from the latest client target. Other months' entries stay separate.
- Each row has **XAM Recording Dat**, recording date/time (Asia/Baghdad, defaults to now), **Editing**, **POSTED**, and **Note**. Save rows individually; these checkboxes do not update calendar task statuses.
- Reducing the monthly count archives saved extra rows read-only. Increasing it restores them; saved notes and statuses are not deleted.
- In **Users**, assign the **Production Team** role by itself. These users land on Production Team and are blocked from other screens. No existing users were reassigned.
- **Roles** includes **View Production Team** and **Fill Production Team Forms** permissions. The built-in Production Team role starts with both; monthly counts remain super-admin only. The role cannot be deleted.
- New migration: `2026_10_12_000002_create_production_tracking`, applied only to the verified local database after backup.

## Sensitive local files

- `.env` targets the local MySQL database `clientscalendar_local`.
- Sessions and cache use files; queues run synchronously; mail uses the log driver.
- `.env.production.local` and `.local/backups/` contain sensitive production snapshots and must never be committed or shared.
- Uploaded files are available through the local `public/storage` link.
- Do not copy the local `.env` to the live server.

## Verification

Client planning fields use the `2026_10_12_000001_add_monthly_targets_to_clients` migration, already applied to `clientscalendar_local`. For a new local installation, confirm `.env` targets your local database before running `php artisan migrate`.

Calendar **Add Task** supports up to 50 tasks per batch, with shared client/employee selections and independent row types, dates, and notes. Existing task editing remains single-task. Monthly Reels/Posts/Stories values are planning targets, not task counts or automatic task creation.

Client calendar printing suggests `Client Name & Viola Agency - Month.pdf` for either layout. The browser controls the final Save as PDF filename.

```powershell
php artisan migrate:status
php artisan test
npm run build
```

# Local development

Production files and a database snapshot have been downloaded. Production is unchanged.

## Run

1. Start MySQL from the XAMPP control panel (port 3306).
2. In this folder, run:

```powershell
php artisan serve --host=127.0.0.1 --port=8010
```

Open `http://127.0.0.1:8010`. Sign in as `admin@viola.com` with the localhost test password (`password`). This is a local-only credential in the snapshotted copy; never use it on production, and never reuse this database dump elsewhere.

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

- `.env` targets the local MySQL database `clientscalendar_prod_snapshot`, a read-only-exported copy of production imported on 2026-11-03. It is separate from the older `clientscalendar_local` database and from the isolated SQLite preview.
- Local-only changes already applied to that copy: the `admin@viola.com` password is the localhost test password, sessions/cache were cleared, and outbound Telegram was disabled.
- Sessions and cache use files; queues run synchronously; mail uses the log driver.
- A compressed SQL dump of the snapshot is kept outside the repository at `C:\Users\pc\AppData\Local\Temp\opencode\clients-calendar-production-snapshot-20261103.sql`.
- `.local/backups/` and any production dump must never be committed or shared.
- Uploaded files are available through the local `public/storage` link.
- Do not copy the local `.env` to the live server.

## Schedule PDF import

- **Import PDF** opens a draft built from the parsed PDF. The target month always starts at the current month when the dialog opens.
- Every draft date, client name, client match, and both employee columns are editable before anything is sent. Adding or removing task rows is allowed.
- Only active non-client accounts can receive imported tasks; text printed on the PDF is never trusted as an employee or client name.
- All task dates must stay inside the selected target month; out-of-month rows block submission with an inline message.
- Each import is recorded as a batch and can be removed later from **Recent PDF batches** without touching tasks from other sources.


## Verification

Client planning fields use the `2026_10_12_000001_add_monthly_targets_to_clients` migration, already applied to `clientscalendar_local`. For a new local installation, confirm `.env` targets your local database before running `php artisan migrate`.

Calendar **Add Task** supports up to 50 tasks per batch, with shared client/employee selections and independent row types, dates, and notes. Existing task editing remains single-task. Monthly Reels/Posts/Stories values are planning targets, not task counts or automatic task creation.

Client calendar printing suggests `Client Name & Viola Agency - Month.pdf` for either layout. The browser controls the final Save as PDF filename.

```powershell
php artisan migrate:status
php artisan test
npm run build
```

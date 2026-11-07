# Viola Calendar

This guide is the production checklist for deploying the app to shared hosting with SSH access.

## 1. Prepare the release locally

1. Build frontend assets locally:

```bash
npm run build
```

2. Keep the deployment package clean. Do not upload:

- `node_modules/`
- local `.env`
- `storage/logs/*`
- test/debug files

3. Use `.env.production.example` as the template for the live `.env`.

## 2. Recommended hosting layout

Primary deployment pattern:

- Point the domain document root directly to `public/`

Fallback only:

- Upload the project to the web root and rely on the root `.htaccess` rewrite into `public/`

The `public/` document root is the preferred setup.

## 3. Production environment

Create the real server `.env` from `.env.production.example` and set real values only on the server.

Important launch defaults:

- `APP_ENV=production`
- `APP_DEBUG=false`
- `CACHE_STORE=file`
- `SESSION_DRIVER=file`
- `QUEUE_CONNECTION=sync`
- `FILESYSTEM_DISK=public`
- `LOG_LEVEL=error`

Notes:

- Public signup is disabled
- Public forgot-password is disabled
- Mail is not required for launch
- No queue worker or scheduler is required for the current feature set

## 4. SSH commands

Run these on the server inside the project directory:

```bash
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan storage:link
php artisan optimize
```

First install only:

```bash
php artisan key:generate
php artisan db:seed --force
```

Do not rotate `APP_KEY` on normal deployments. Only generate it once for a new install, or keep the existing live key in the server `.env`.

If the app was previously cached with bad settings, clear it first:

```bash
php artisan optimize:clear
```

## 5. Final checks

Open the live site and verify:

1. Login works
2. Dashboard loads
3. Calendar loads and switches months
4. Clients and logos render correctly
5. Uploads work through `/storage`
6. No debug output or stack traces are visible

## 6. Troubleshooting

- If logos do not load, re-run `php artisan storage:link`
- If the app keeps old env values, run `php artisan optimize:clear` and then `php artisan optimize`
- If the domain is not pointed to `public/`, use the root `.htaccess` fallback and verify rewrite support is enabled

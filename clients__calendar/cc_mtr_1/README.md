# Viola Calendar

Internal calendar and task management system built with Laravel 12, Inertia, React, and Vite.

## Launch profile

- Staff-only application
- Public registration disabled
- Public forgot-password flow disabled at launch
- No mail-dependent verification gate
- Shared-hosting friendly production defaults

## Local development

1. Copy `.env.example` to `.env`
2. Set your local database credentials
3. Install dependencies:

```bash
composer install
npm install
```

4. Generate the app key and run migrations:

```bash
php artisan key:generate
php artisan migrate --force
```

5. Start local development:

```bash
composer run dev
```

## Build and QA

```bash
npm run build
php artisan about
php artisan route:list --except-vendor
php artisan migrate:status
php artisan test
```

If `php artisan test` is missing locally, your Composer install was likely done without dev dependencies. Run `composer install` again locally.

## Production deployment

Use `.env.production.example` as the template for the live server. Do not commit the real production `.env`.

Recommended shared-hosting runtime:

- `APP_ENV=production`
- `APP_DEBUG=false`
- `CACHE_STORE=file`
- `SESSION_DRIVER=file`
- `QUEUE_CONNECTION=sync`
- `FILESYSTEM_DISK=public`

Recommended document root:

- Point the domain directly to `public/`

Fallback only:

- If the host cannot point to `public/`, the root `.htaccess` can still rewrite requests into `public/`

Server steps:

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

Do not rotate `APP_KEY` on later deployments unless you are intentionally re-encrypting the entire app.

Frontend assets must be built before upload:

```bash
npm run build
```

Upload the generated `public/build` folder with the application.

## Notes

- Production mail is intentionally not required for launch.
- There are no scheduled tasks or queue workers required for the current launch profile.

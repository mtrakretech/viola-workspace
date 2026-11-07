# Viola Calendar - Deployment Guide

This document outlines the standard procedure for deploying updates to the Viola Calendar application on shared hosting or a generic VPS without using Git.

## 1. Preparing the Deployment ZIP

Do NOT manually zip the folder, as this can accidentally overwrite crucial server files (like the database configuration and user uploads) or include unnecessary bloat.

**Run the preparation script:**
```bash
php create_update_zip.php
```

*What this does:*
1. Automatically runs `npm run build` to compile the latest CSS and JavaScript.
2. Packages the project into `update_viola.zip`.
3. Explicitly excludes `.env`, the `storage/` directory, `node_modules/`, and `vendor/`.

## 2. Server Deployment Steps

1. Upload `update_viola.zip` to the root of your project on the server (e.g., `/home/username/domains/violakrd.com/public_html/clientscalendar/`).
2. Connect to your server via SSH and navigate to the project directory.
3. Extract the ZIP file:
   ```bash
   unzip -o update_viola.zip
   ```
   *(The `-o` flag forces overwrite. Since `.env` and `storage` are excluded, your data is completely safe).*
4. Install PHP dependencies:
   ```bash
   composer install
   ```
5. Run Database Migrations (if any schema changes were made):
   ```bash
   php artisan migrate
   ```
6. Clear caches to ensure the server uses the fresh code:
   ```bash
   php artisan optimize:clear
   ```

## 3. Common Errors & Troubleshooting

### Issue: White Screen or `ERR_CONNECTION_REFUSED` on `https://[::1]:5173/`
**Symptom:** The website loads a blank white screen, and the browser console shows errors trying to load Vite assets from `localhost` or `[::1]:5173`.
**Cause:** The local development server (`npm run dev`) creates a temporary file named `hot` in the `public/` directory. If this file accidentally gets uploaded to the production server, Laravel thinks it should connect to a dev server instead of using the compiled production assets in `public/build/`.
**Fix:** 
Delete the `hot` file from the `public/` directory on your server.
```bash
rm public/hot
```
After deleting this file, refresh the page and Laravel will instantly switch back to production mode.

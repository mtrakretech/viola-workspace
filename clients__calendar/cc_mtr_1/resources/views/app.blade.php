<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', 'Viola Calendar') }}</title>

        <!-- Browser Branding -->
        <link rel="icon" type="image/png" href="/clients-calendar/logo.png">
        <meta name="theme-color" content="#D4A017">
        
        <!-- Open Graph / Link Preview -->
        <meta property="og:type" content="website">
        <meta property="og:title" content="Viola Calendar - Reports & Analytics">
        <meta property="og:description" content="Visualizing operational excellence. Gold-standard reporting and task management.">
        <meta property="og:image" content="/clients-calendar/logo.png">

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" rel="stylesheet">

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/Pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body>
        @inertia
    </body>
</html>

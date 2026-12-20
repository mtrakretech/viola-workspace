<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head><meta name="color-scheme" content="dark"><style>html,body{margin:0;background:#0c0c0c!important;color:#f4f4f5;color-scheme:only dark;overscroll-behavior-y:none}</style>
        <meta charset="utf-8">
        <script defer src="/workspace-date-picker.js?v=1"></script>
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <link rel="stylesheet" href="/viola-fonts.css">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', 'Viola Calendar') }}</title>

        <!-- Browser Branding -->
        <link rel="icon" type="image/png" sizes="192x192" href="/viola-app-192-v2.png?v=3">
        <meta name="theme-color" content="#0c0c0c">
        
        <!-- Open Graph / Link Preview -->
        <meta property="og:type" content="website">
        <meta property="og:title" content="Viola Calendar - Reports & Analytics">
        <meta property="og:description" content="Visualizing operational excellence. Gold-standard reporting and task management.">
        <meta property="og:image" content="/clients-calendar/logo.png">

        <link rel="preload" href="/fonts/ViolaEng-Regular.ttf" as="font" type="font/ttf" crossorigin>
        <link rel="preload" href="/fonts/ViolaEng-Bold.ttf" as="font" type="font/ttf" crossorigin>
        <link rel="preload" href="/fonts/ViolaEng-Black.ttf" as="font" type="font/ttf" crossorigin>
        @php
            $primary = \App\Models\Setting::get('workspace_primary_color', '#f4e8be');
            if (!preg_match('/^#[0-9a-fA-F]{6}$/', $primary)) $primary = '#f4e8be';
        @endphp
        <style>:root { --workspace-primary: {{ $primary }}; --color-primary: {{ $primary }}; --color-text-gold: {{ $primary }}; --color-text-gold-light: {{ $primary }}; @foreach([50,100,200,300,400,500,600,700,800,900] as $shade) --gold-{{ $shade }}: {{ $primary }}; @endforeach }</style>
        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/Pages/{$page['component']}.tsx"])
        @inertiaHead
        <link rel="stylesheet" href="/workspace-canvas.css">
    <link rel="stylesheet" href="/calendar-actions.css?v=2">
</head>
    <body>
        @inertia
    </body>
</html>

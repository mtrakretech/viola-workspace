<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex,nofollow,noarchive">
    <meta name="theme-color" content="#f4e8be">
    <title>Brief link unavailable · Viola Agency</title>
    <link rel="icon" href="{{ asset('social-brief/favicon.png') }}?v=20260927-pin" type="image/png" sizes="128x128">
    <link rel="apple-touch-icon" href="{{ asset('social-brief/apple-touch-icon.png') }}?v=20260927">
    @include('partials.font-preloads')
    <link rel="stylesheet" href="{{ asset('social-brief/build/assets/interface.css') . '?v=' . filemtime(public_path('social-brief/build/assets/interface.css')) }}">
<script defer src="{{ asset('social-brief/app.js') }}"></script>
</head>
<body class="min-h-screen bg-stone-100 px-4 py-12 text-zinc-900">
    <main class="mx-auto w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-xl">
        <img src="{{ asset('social-brief/Viola-Logo.png') }}" alt="Viola Agency" class="mx-auto mb-7 h-10 w-auto">
        <h1 class="text-2xl font-black">{{ $reason === 'expired' ? 'This link has expired' : ($reason === 'revoked' ? 'This link is no longer active' : 'This link is unavailable') }}</h1>
        <p class="mt-3 text-sm text-zinc-600" data-ui-copy="copy-671b3150f998">Please contact Viola Agency for an updated brief link.</p>
    </main>
</body>
</html>

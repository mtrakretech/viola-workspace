<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex,nofollow,noarchive">
    <meta name="referrer" content="no-referrer">
    <meta name="theme-color" content="#f4e8be">
    <meta property="og:title" content="Private client brief · Viola Agency">
    <meta property="og:description" content="A guided creative brief from Viola Agency. Enter your access code to continue.">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Viola Agency">
    <meta property="og:url" content="{{ $shareUrl }}">
    <meta property="og:image" content="{{ asset('social-brief/viola-og.png') }}?v=20260927">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="canonical" href="{{ $shareUrl }}">
    <meta name="twitter:title" content="Private client brief · Viola Agency">
    <meta name="twitter:description" content="A guided creative brief from Viola Agency. Enter your access code to continue.">
    <meta name="twitter:image" content="{{ asset('social-brief/viola-og.png') }}?v=20260927">
    <link rel="icon" href="{{ asset('social-brief/favicon.png') }}?v=20260927-pin" type="image/png" sizes="128x128">
    <link rel="apple-touch-icon" href="{{ asset('social-brief/apple-touch-icon.png') }}?v=20260927">
    @include('partials.font-preloads')
    <title>Private client brief</title>
    <link rel="stylesheet" href="{{ asset('social-brief/build/assets/interface.css') . '?v=' . filemtime(public_path('social-brief/build/assets/interface.css')) }}">
<script defer src="{{ asset('social-brief/app.js') }}"></script>
</head>
<body class="brief-access-body min-h-[100dvh] bg-stone-100 px-4 py-8 text-zinc-900">
    <main class="mx-auto w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl sm:p-7">
        <img src="{{ asset('social-brief/Viola-Logo.png') }}" alt="Viola Agency" class="mb-7 h-10 w-auto">
        <p class="text-xs font-bold uppercase tracking-[0.18em] text-amber-700" data-ui-copy="copy-f1742634e84a">Private client brief</p>
        <h1 class="mt-2 text-2xl font-black" data-ui-copy="copy-dec5983480dd">Enter your access code</h1>
        <p class="mt-2 text-sm text-zinc-600">{{ $label }} is protected. Enter the code Viola Agency shared with you.</p>

        @if ($showExpiryCountdown)
            @include('brief.partials.expiry-countdown')
        @endif

        @if ($errors->has('code'))
            <p role="alert" class="mt-5 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{{ $errors->first('code') }}</p>
        @endif

        <form method="POST" action="{{ $action }}" class="mt-6 space-y-4">
            @csrf
            <label for="code" class="block text-sm font-bold">{{ $mode === 'pin' ? 'Six-digit PIN' : 'Password' }}</label>
            <input id="code" name="code" type="password" lang="en" dir="ltr" required autofocus autocomplete="one-time-code"
                inputmode="{{ $mode === 'pin' ? 'numeric' : 'text' }}" maxlength="128"
                @if($mode === 'pin') pattern="[0-9]{6}" minlength="6" maxlength="6" @endif
                class="w-full rounded-xl border border-zinc-300 px-4 py-3 text-lg tracking-widest outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-200"
                aria-describedby="code-help">
            <p id="code-help" class="text-xs text-zinc-500" data-ui-copy="copy-f2387cb26c07">For your privacy, brief details and uploaded files stay hidden until the code is verified.</p>
            <button type="submit" class="w-full rounded-xl bg-zinc-900 px-4 py-3 font-bold text-white hover:bg-zinc-700" data-ui-copy="copy-95370d6d99d6">Open brief</button>
        </form>
        <p class="mt-6 text-center text-xs text-zinc-400">Viola Agency · {{ now('Asia/Baghdad')->format('Y') }}</p>
    </main>
</body>
</html>

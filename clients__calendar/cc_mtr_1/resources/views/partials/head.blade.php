<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="csrf-token" content="{{ csrf_token() }}">

<title>{{ $title ?? 'Viola Agency Brief' }}</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#f4e8be">
<meta property="og:title" content="Viola Agency Client Creative Brief">
<meta property="og:description" content="A guided client onboarding brief for Viola Agency.">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Viola Agency">
<meta property="og:image" content="{{ asset('social-brief/viola-og.png') }}?v=20260927">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Viola Agency creative brief invitation in warm cream and gold">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Viola Agency Client Creative Brief">
<meta name="twitter:description" content="A guided client onboarding brief for Viola Agency.">
<meta name="twitter:image" content="{{ asset('social-brief/viola-og.png') }}?v=20260927">
<link rel="icon" href="{{ asset('favicon.ico') }}?v=20260927" sizes="any">
<link rel="icon" href="{{ asset('social-brief/favicon.png') }}?v=20260927-pin" type="image/png" sizes="128x128">
<link rel="apple-touch-icon" href="{{ asset('social-brief/apple-touch-icon.png') }}?v=20260927">
@include('partials.font-preloads')

<link rel="stylesheet" href="{{ asset('social-brief/build/assets/app-C5lDhXHk.css') }}">
<link rel="stylesheet" href="{{ asset('social-brief/select-controls.css') }}">
<script defer src="{{ asset('social-brief/app.js') }}"></script>
@fluxAppearance
<script>
    document.documentElement.classList.remove('dark');
    if (window.Flux) window.Flux.applyAppearance('light');
    window.localStorage.setItem('flux.appearance', 'light');
</script>

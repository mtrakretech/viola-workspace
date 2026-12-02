<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="brief-base" content="{{ route('brief.home') }}">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="robots" content="noindex, nofollow">
    <meta name="referrer" content="no-referrer">
    <meta name="theme-color" content="#f4e8be">
    <meta property="og:title" content="Viola Agency Client Creative Brief">
    <meta property="og:description" content="A guided client onboarding brief for Viola Agency clients.">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Viola Agency">
    <meta property="og:url" content="{{ $resumeUrl }}">
    <meta property="og:image" content="{{ asset('social-brief/viola-og.png') }}?v=20260927">
    <meta property="og:image:type" content="image/png">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:image:alt" content="Viola Agency creative brief invitation in warm cream and gold">
    <meta name="twitter:card" content="summary_large_image">
    <link rel="canonical" href="{{ $resumeUrl }}">
    <meta name="twitter:title" content="Viola Agency Client Creative Brief">
    <meta name="twitter:description" content="A guided client onboarding brief for Viola Agency.">
    <meta name="twitter:image" content="{{ asset('social-brief/viola-og.png') }}?v=20260927">
    <link rel="icon" href="{{ asset('social-brief/favicon.png') }}?v=20260927-pin" type="image/png" sizes="128x128">
    <link rel="apple-touch-icon" href="{{ asset('social-brief/apple-touch-icon.png') }}?v=20260927">
    @include('partials.font-preloads')
    <title>Viola Agency - Client Creative Brief</title>
    <link rel="stylesheet" href="{{ asset('social-brief/build/assets/interface.css') . '?v=' . filemtime(public_path('social-brief/build/assets/interface.css')) }}">
    <link rel="stylesheet" href="{{ asset('social-brief/select-controls.css') }}">
@if ($workspaceMode ?? false)<link rel="stylesheet" href="{{ asset('social-brief/workspace-questionnaire.css') }}?v=20261123-2">@endif
<script defer src="{{ asset('social-brief/app.js') . '?v=' . filemtime(public_path('social-brief/app.js')) }}"></script>
</head>
<body class="brief-body {{ ($workspaceMode ?? false) ? 'workspace-questionnaire' : '' }}">
    <main
        id="brief-app"
        data-client-questionnaire="{{ ($clientQuestionnaire ?? false) ? '1' : '0' }}"
        data-token="{{ $linkToken ?? $submission?->draft_token }}"
        data-resume-url="{{ $resumeUrl ?? '' }}"
        data-current-section="{{ $submission?->current_section ?? 1 }}"
        data-status="{{ ($wasSubmitted ?? false) ? 'draft' : ($submission?->status ?? 'new') }}"
        data-initial='@json($initialData)'
        data-sections='@json(config('brief.sections'))'
        data-attachments='@json($attachments)'
        class="brief-shell"
    >
        <section class="brief-frame" aria-label="Viola Agency client brief" data-ui-aria-label="copy-5ff084d61b61">
            <header class="brief-topbar">
                <a href="{{ route('brief.home') }}" class="brief-brand" aria-label="Viola Agency brief home">
                    <img src="{{ asset('social-brief/Viola-Logo.png') }}" alt="Viola Agency" class="brief-logo-img" width="32" height="22">
                    <span id="brief-brand-name">Viola Agency</span>
                </a>

                <div class="brief-top-title">
                    <span id="brief-top-title">Client Creative Brief</span>
                </div>

                <div class="brief-top-actions">
                    <div class="brief-save-state" aria-live="polite">
                        <span id="save-status-dot" class="brief-status-dot"></span>
                        <strong id="save-status-text">Local draft ready</strong>
                    </div>

                    <div class="brief-resume-wrap" id="resume-card" hidden>
                        <button type="button" class="brief-resume-trigger">
                            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/></svg>
                            <span id="resume-button-text">Resume link</span>
                        </button>
                        <div class="brief-resume-popover">
                            <span id="resume-title">Private resume link</span>
                            <button type="button" id="copy-resume-link" data-ui-copy="copy-4a1e3caec062">Copy</button>
                            <code id="resume-link-text"></code>
                        </div>
                    </div>

                    <div class="brief-language" aria-label="Language selector" data-ui-aria-label="copy-79b0c4d312b7">
                        <div class="brief-language-buttons">
                            <button type="button" data-language-switch="en" aria-pressed="true" data-ui-copy="copy-6a3663cbe159">EN</button>
                            <button type="button" data-language-switch="ar" aria-pressed="false" data-ui-copy="copy-df382e3aa9bd">AR</button>
                            <button type="button" data-language-switch="ku" aria-pressed="false" data-ui-copy="copy-943fdca93f2a">KU</button>
                        </div>
                    </div>
                </div>
            </header>

            @if ($showExpiryCountdown)
                @include('brief.partials.expiry-countdown')
            @endif

            <section class="brief-workspace">
                <aside class="brief-sidebar" aria-label="Brief sections" data-ui-aria-label="copy-251d828e7a32">
                    <div class="brief-progress">
                        <span id="progress-label">0%</span>
                        <strong id="progress-percent">0%</strong>
                    </div>
                    <div class="brief-progress-track">
                        <span id="progress-bar"></span>
                    </div>
                    <ol id="section-nav" class="brief-section-nav"></ol>
                </aside>

                <form id="brief-form" class="brief-form" novalidate>
                    <input type="text" name="company_website" tabindex="-1" autocomplete="off" class="brief-honeypot">

                    <section class="brief-panel" aria-live="polite">
                        <div class="brief-panel-head">
                            <h1 id="section-title" data-ui-copy="copy-3d1612439a04">Business Foundation</h1>
                            <p id="section-subtitle" data-ui-copy="copy-60ae099ce66a">Let us start with the essentials about your business.</p>
                        </div>

                        <div id="field-container" class="brief-fields"></div>

                        <div id="form-error" class="brief-error" hidden></div>

                        <div class="brief-actions">
                            <button type="button" id="prev-section" class="brief-button brief-button-secondary" data-ui-copy="copy-7d61a0883bea">Previous</button>
                            <button type="button" id="next-section" class="brief-button brief-button-primary" data-ui-copy="copy-36c214624a56">Next section</button>
                            <button type="button" id="submit-brief" class="brief-button brief-button-primary" hidden data-ui-copy="copy-adcb074d9266">Submit brief</button>
                        </div>
                    </section>
                </form>
            </section>
        </section>

        <section id="submission-complete" class="brief-complete" hidden>
            <img src="{{ asset('social-brief/Viola-Logo.png') }}" alt="Viola Agency" class="brief-complete-logo" width="48" height="32">
            <h2 id="complete-title" data-ui-copy="copy-fb35b7d32fc2">Brief submitted</h2>
            <p id="complete-text" data-ui-copy="copy-dec372699afa">Thank you. Viola Agency has received your client brief.</p>
            <p id="complete-subtext" data-ui-copy="copy-8f7e2dcfeeca">You may submit another brief for a different business at any time.</p>
            <button type="button" id="new-brief-button" class="brief-button brief-button-primary" data-ui-copy="copy-f50cce1ea5de">Submit another brief</button>
        </section>

        <footer class="brief-footer">
            <p id="brief-footer-text"><a href="https://violakrd.com" target="_blank" rel="noopener">Viola Agency</a> - {{ now('Asia/Baghdad')->format('Y') }} - Client brief information is used only to prepare your strategy and creative work.</p>
        </footer>
    </main>
</body>
</html>

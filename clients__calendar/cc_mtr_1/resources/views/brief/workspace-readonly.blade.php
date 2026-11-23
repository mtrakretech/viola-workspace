<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Social Media Briefs</title>
<style>body{background:#080b0e;color:#eee;font:16px system-ui;padding:24px}a{color:#f4e8be}article{padding:20px;border:1px solid #ffffff20;border-radius:16px;margin:12px 0}small{display:block;margin-top:8px;color:#aaa}</style></head>
<body><h1>Social Media Briefs</h1><p>Read-only designer dashboard</p>
@forelse($submissions as $submission)
<article><a href="{{ url('/social-brief/workspace/submissions/'.$submission->id) }}">{{ $submission->business_name ?: 'Untitled brief' }}</a><small>{{ $submission->status }} · {{ $submission->created_at->format('d M Y') }}</small></article>
@empty<p>No briefs available.</p>@endforelse
{{ $submissions->links() }}</body></html>

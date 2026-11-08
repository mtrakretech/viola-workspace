<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Brief — {{ $submission->business_name }} | Viola Agency</title>
    <style>
        /* === Reset & Base === */
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html { font-size: 11px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            color: #1a1a1a;
            line-height: 1.55;
            padding: 15mm 14mm 15mm 14mm;
            max-width: 210mm;
            margin: 0 auto;
            background: #fff;
        }

        /* === Header === */
        .print-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding-bottom: 14px;
            border-bottom: 3px solid #a88820;
            margin-bottom: 18px;
        }
        .print-header-left { display: flex; align-items: center; gap: 12px; }
        .print-header-left img { width: 38px; height: auto; }
        .print-header-left h1 { font-size: 22px; font-weight: 800; color: #a88820; letter-spacing: -0.3px; }
        .print-header-left span { display: block; font-size: 9px; font-weight: 600; color: #777; text-transform: uppercase; letter-spacing: 1px; }
        .print-header-right { text-align: right; font-size: 9px; color: #777; }
        .print-header-right strong { color: #1a1a1a; font-size: 13px; display: block; }
        .print-header-right .badge {
            display: inline-block; background: #a88820; color: #fff; font-size: 8px; font-weight: 700;
            padding: 2px 8px; border-radius: 3px; text-transform: uppercase; letter-spacing: 0.6px; margin-top: 3px;
        }

        /* === Meta bar === */
        .print-meta {
            display: flex; flex-wrap: wrap; gap: 18px; margin-bottom: 18px;
            padding: 8px 12px; background: #f9f7f2; border-radius: 5px;
            font-size: 9px; color: #666;
        }
        .print-meta-item { display: flex; gap: 4px; }
        .print-meta-item strong { color: #444; min-width: 55px; }

        /* === Section === */
        .print-section { margin-bottom: 14px; break-inside: avoid; page-break-inside: avoid; }
        .print-section-title {
            display: flex; align-items: center; gap: 8px;
            font-size: 13px; font-weight: 700; color: #1a1a1a;
            border-bottom: 1px solid #e5d9b0; padding-bottom: 5px; margin-bottom: 8px;
        }
        .print-section-num {
            display: inline-flex; align-items: center; justify-content: center;
            width: 22px; height: 22px; border-radius: 50%;
            background: #a88820; color: #fff; font-size: 10px; font-weight: 800;
            flex-shrink: 0;
        }

        /* === Fields grid === */
        .print-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; }
        .print-field { break-inside: avoid; page-break-inside: avoid; }
        .print-field.full { grid-column: 1 / -1; }
        .print-field-label {
            font-size: 7.5px; font-weight: 700; color: #888; text-transform: uppercase;
            letter-spacing: 0.4px; margin-bottom: 1px;
        }
        .print-field-value {
            font-size: 9.5px; color: #1a1a1a; white-space: pre-wrap; word-break: break-word;
        }
        .print-field-value.empty { color: #bbb; font-style: italic; }

        /* === Complex types === */
        .print-tags { display: flex; flex-wrap: wrap; gap: 3px; }
        .print-tag {
            display: inline-block; background: #f4e8be; color: #6d5a0a; font-size: 8px;
            font-weight: 600; padding: 1px 7px; border-radius: 10px;
        }
        .print-ol { padding-left: 16px; }
        .print-ol li { font-size: 9px; margin-bottom: 1px; }
        .print-ul { padding-left: 14px; list-style: disc; }
        .print-ul li { font-size: 9px; margin-bottom: 1px; }
        .print-stars { color: #a88820; font-size: 10px; letter-spacing: 1px; }
        .print-rating-row { display: flex; align-items: center; gap: 6px; margin-bottom: 2px; }
        .print-rating-label { font-size: 9px; color: #555; min-width: 120px; }
        .print-social-row { font-size: 9px; margin-bottom: 1px; }

        /* === Attachments === */
        .print-attachment {
            display: flex; align-items: center; gap: 8px; margin-bottom: 4px;
            padding: 5px 8px; background: #f9f7f2; border-radius: 4px; font-size: 9px;
        }
        .print-att-icon {
            width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;
            border-radius: 4px; background: #e5d9b0; color: #a88820; font-size: 8px; font-weight: 700;
            flex-shrink: 0;
        }
        .print-att-icon.img { background: #d4e8d0; color: #3a6b30; }
        .print-att-info { flex: 1; min-width: 0; }
        .print-att-name { font-weight: 600; color: #1a1a1a; word-break: break-all; }
        .print-att-meta { font-size: 7.5px; color: #999; }
        .print-att-missing { color: #dc2626; font-weight: 600; font-size: 8px; }

        /* === Footer === */
        .print-footer {
            margin-top: 22px; padding-top: 10px; border-top: 2px solid #e5d9b0;
            text-align: center; font-size: 8px; color: #aaa;
        }

        /* === Print media === */
        @media print {
            @page { size: A4 portrait; margin: 0; }
            body { padding: 13mm 12mm 13mm 12mm; }
        }
    </style>
</head>
<body>

    {{-- Header --}}
    <header class="print-header">
        <div class="print-header-left">
            <img src="{{ asset('social-brief/Viola-Logo.png') }}" alt="Viola" onerror="this.style.display='none'">
            <div>
                <span>Viola Agency</span>
                <h1>Client Creative Brief</h1>
            </div>
        </div>
        <div class="print-header-right">
            <strong>{{ $submission->business_name }}</strong>
            #{{ $submission->id }} &middot; {{ optional($submission->submitted_at?->setTimezone('Asia/Baghdad'))->format('M j, Y') }}
            <br><span class="badge">{{ $submission->industry }}</span>
        </div>
    </header>

    {{-- Meta --}}
    <div class="print-meta">
        <div class="print-meta-item"><strong>Business:</strong> {{ $submission->business_name }}</div>
        <div class="print-meta-item"><strong>Industry:</strong> {{ $submission->industry }}</div>
        @if ($submission->website)
            <div class="print-meta-item"><strong>Website:</strong> {{ $submission->website }}</div>
        @endif
        <div class="print-meta-item"><strong>Contact:</strong> {{ $submission->contactSummary() ?: 'Not provided' }}</div>
        <div class="print-meta-item"><strong>Submitted:</strong> {{ optional($submission->submitted_at?->setTimezone('Asia/Baghdad'))->format('M j, Y H:i') }} Iraq time</div>
    </div>

    {{-- Sections --}}
    @foreach ($sections as $section)
        <section class="print-section">
            <h2 class="print-section-title">
                <span class="print-section-num">{{ $section['number'] }}</span>
                {{ $section['title'] }}
            </h2>
            <div class="print-fields">
                @foreach ($section['fields'] as $field)
                    @php
                        $value = data_get($submission->data ?? [], $field['key']);
                        $fieldAttachments = $field['type'] === 'upload'
                            ? $submission->attachments->where('field_key', $field['key'])
                            : collect();
                        $isEmpty = blank($value) || (is_array($value) && count($value) === 0);
                        $isCheckboxes = $field['type'] === 'checkboxes';
                        $isRatings = $field['type'] === 'ratings';
                        $isTriple = $field['type'] === 'triple';
                        $isRepeatable = $field['type'] === 'repeatable';
                        $isSocialLinks = $field['type'] === 'social_links';
                        $isListType = ($isRepeatable || $isSocialLinks) && is_array($value) && count($value) > 0;
                        $fullWidth = $field['type'] === 'upload' || $field['type'] === 'textarea';
                    @endphp

                    <div class="print-field {{ $fullWidth ? 'full' : '' }}">
                        <div class="print-field-label">{{ $field['label'] }}</div>
                        <div class="print-field-value {{ $isEmpty && $field['type'] !== 'upload' ? 'empty' : '' }}">
                            {{-- Upload --}}
                            @if ($field['type'] === 'upload')
                                @forelse ($fieldAttachments as $attachment)
                                    @php $fileExists = \Illuminate\Support\Facades\Storage::disk($attachment->disk)->exists($attachment->path); @endphp
                                    <div class="print-attachment">
                                        <div class="print-att-icon {{ $attachment->mime_type && str_starts_with($attachment->mime_type, 'image/') ? 'img' : '' }}">
                                            {{ $attachment->mime_type && str_starts_with($attachment->mime_type, 'image/') ? 'IMG' : 'FILE' }}
                                        </div>
                                        <div class="print-att-info">
                                            <div class="print-att-name">{{ $attachment->original_name }}</div>
                                            <div class="print-att-meta">
                                                {{ $attachment->humanSize() }} &middot; {{ $attachment->mime_type ?? 'unknown' }}
                                                @if (!$fileExists)
                                                    <span class="print-att-missing">[file missing]</span>
                                                @endif
                                            </div>
                                        </div>
                                    </div>
                                @empty
                                    <span class="empty">No files uploaded.</span>
                                @endforelse
                            {{-- Checkboxes --}}
                            @elseif ($isCheckboxes && is_array($value) && count($value) > 0)
                                <div class="print-tags">
                                    @foreach ($value as $option)
                                        <span class="print-tag">{{ $option }}</span>
                                    @endforeach
                                </div>
                            {{-- Ratings --}}
                            @elseif ($isRatings && is_array($value) && count($value) > 0)
                                @foreach ($value as $option => $rating)
                                    <div class="print-rating-row">
                                        <span class="print-rating-label">{{ $option }}:</span>
                                        <span class="print-stars">{{ str_repeat('★', (int) $rating) }}{{ str_repeat('☆', 5 - (int) $rating) }}</span>
                                    </div>
                                @endforeach
                            {{-- Triple --}}
                            @elseif ($isTriple && is_array($value) && count($value) > 0)
                                <ol class="print-ol">
                                    @foreach ($value as $item)
                                        <li>{{ is_array($item) ? \App\Models\BriefSubmission::formatAnswer($item) : $item }}</li>
                                    @endforeach
                                </ol>
                            {{-- List types (repeatable, social_links) --}}
                            @elseif ($isListType)
                                <ul class="print-ul">
                                    @foreach ($value as $item)
                                        <li>{{ \App\Models\BriefSubmission::formatAnswer($item) }}</li>
                                    @endforeach
                                </ul>
                            {{-- Rankings --}}
                            @elseif ($field['type'] === 'rankings' && is_array($value) && count($value) > 0)
                                @foreach ($value as $option => $rank)
                                    <div class="print-rating-row">
                                        <span class="print-rating-label">{{ $option }}:</span>
                                        <strong style="font-size:9px;">#{{ (int) $rank }}</strong>
                                    </div>
                                @endforeach
                            {{-- Plain --}}
                            @else
                                {{ \App\Models\BriefSubmission::formatAnswer($value) }}
                            @endif
                        </div>
                    </div>
                @endforeach
            </div>
        </section>
    @endforeach

    {{-- Footer --}}
    <footer class="print-footer">
        Viola Agency &copy; {{ now('Asia/Baghdad')->format('Y') }} &mdash; Client Creative Brief #{{ $submission->id }} &mdash;
        {{ $submission->business_name }} &mdash; Printed {{ now('Asia/Baghdad')->format('M j, Y') }} Iraq time
    </footer>

</body>
</html>

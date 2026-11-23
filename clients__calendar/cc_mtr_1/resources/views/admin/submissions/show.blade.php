<x-layouts.app>
    <form method="POST" action="{{ route('admin.submissions.business', $submission) }}" class="rounded-xl border p-4 mb-4">
        @csrf @method('PUT')
        <label for="brief-business">Client business</label>
        <select id="brief-business" name="client_id" class="max-w-full border rounded p-2">
            <option value="">Unlinked — hidden from Clients</option>
            @foreach(\App\Models\Client::orderBy('name')->get(['id','name']) as $business)
                <option value="{{ $business->id }}" @selected($submission->client_id === $business->id)>{{ $business->name }}</option>
            @endforeach
        </select>
        <button type="submit" class="border rounded p-2">Save business link</button>
        @error('client_id')<p role="alert">{{ $message }}</p>@enderror
    </form>
    @php
        $editLink = $submission->preferredShareLink();
        $displayResumeLink = $submission->displayResumeLink();
        $resumeUrl = $displayResumeLink?->shareUrl() ?? route('brief.resume', $submission->draft_token);
        $resumeLinkState = $displayResumeLink?->revoked_at ? 'Revoked' : ($displayResumeLink?->unavailableReason() === 'expired' ? 'Expired' : null);
    @endphp
    <div class="admin-submission-detail min-w-0 space-y-6" x-data="{
        editing: false,
        saving: false,
        saved: false,
        async save() {
            this.saving = true;
            try {
                const resp = await fetch('{{ route('admin.submissions.update', $submission) }}', {
                    method: 'PATCH',
                    headers: {
                        'Accept': 'application/json',
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.getAttribute('content') || '',
                    },
                    body: JSON.stringify({
                        business_name: document.getElementById('edit-business_name').value,
                        industry: document.getElementById('edit-industry').value,
                        website: document.getElementById('edit-website').value,
                        phone: document.getElementById('edit-phone').value,
                        email: document.getElementById('edit-email').value,
                    }),
                });
                if (!resp.ok) throw new Error('Save failed');
                this.saved = true;
                setTimeout(() => { this.saved = false; this.editing = false; }, 1200);
            } catch (e) {
                alert('Could not save. Please try again.');
            } finally {
                this.saving = false;
            }
        }
    }">
        {{-- Header --}}
        <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-4">
                <div class="min-w-0 flex-1">
                    <a href="{{ route('admin.submissions.index') }}" class="inline-flex items-center gap-1 text-sm font-bold text-[#a88820] hover:text-[#c7a835] transition-colors">
                        <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
                        Back to submissions
                    </a>
                    <h1 class="mt-2 break-words text-2xl font-black tracking-tight text-zinc-900">{{ $submission->business_name }}</h1>
                    <p class="mt-1 text-sm text-zinc-500">
                        {{ $submission->industry }}
                        @if($submission->contactSummary())
                            &middot; {{ $submission->contactSummary() }}
                        @endif
                        &middot; Submitted {{ optional($submission->submitted_at?->setTimezone('Asia/Baghdad'))->format('M j, Y H:i') }} Iraq time
                    </p>
                </div>
                <div class="admin-submission-actions grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
                    <a href="{{ route('admin.submissions.links', $submission) }}" class="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-bold text-zinc-700 hover:bg-zinc-50 transition-colors">Manage links</a>
                    @if($editLink)
                    <a href="{{ $editLink->shareUrl() }}" target="_blank" rel="noopener" class="rounded-lg border border-[#c7a835] bg-[#fefcf5] px-4 py-2.5 text-sm font-bold text-[#a88820] hover:bg-[#f4e8be] transition-colors">
                        <svg class="size-4 inline mr-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Edit in Wizard
                    </a>
                    @endif
                    <button type="button" x-on:click="editing = ! editing" x-show="!editing" class="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-bold text-zinc-700 hover:bg-zinc-50 transition-colors">
                        <svg class="size-4 inline mr-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Edit Metadata
                    </button>
                    <a href="{{ route('admin.submissions.print', $submission) }}" class="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-bold text-zinc-700 hover:bg-zinc-50 transition-colors">
                        <svg class="size-4 inline mr-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 12H4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                        Print Brief
                    </a>
                </div>
            </div>

            {{-- Resume Link bar --}}
            <div class="admin-resume-link-bar flex flex-wrap items-center gap-3 rounded-xl border border-[#c7a835]/30 bg-[#fefcf5] px-4 py-3">
                <span class="shrink-0 text-xs font-bold uppercase tracking-wide text-[#a88820]">Client Resume Link:</span>
                @if ($resumeLinkState)
                    <span class="shrink-0 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600">{{ $resumeLinkState }}</span>
                @endif
                <a href="{{ $resumeUrl }}" target="_blank" rel="noopener" class="min-w-0 flex-1 break-all text-sm font-semibold text-[#a88820] hover:text-[#c7a835] transition-colors">{{ $resumeUrl }}</a>
                <button type="button" data-resume-url="{{ $resumeUrl }}"
                    onclick="navigator.clipboard.writeText(this.dataset.resumeUrl); this.textContent='Copied!'; this.classList.add('text-green-600'); setTimeout(() => { this.textContent='Copy'; this.classList.remove('text-green-600'); }, 1500);"
                    class="shrink-0 rounded-lg bg-[#f4e8be] px-3 py-1.5 text-xs font-bold text-zinc-900 hover:bg-[#e0cc6a] transition-colors cursor-pointer">
                    Copy
                </button>
                @if ($resumeLinkState)
                    <span class="w-full text-xs text-zinc-500">This link is {{ strtolower($resumeLinkState) }}. Update or replace it in <a href="{{ route('admin.submissions.links', $submission) }}" class="font-semibold text-amber-800 underline">Manage links</a>.</span>
                @else
                    <span class="text-xs text-zinc-400">Send to client to update info</span>
                @endif
            </div>
        </div>

        {{-- Inline Edit Panel --}}
        <div x-show="editing" x-transition class="rounded-xl border border-[#c7a835]/30 bg-[#fefcf5] p-5 space-y-4" x-cloak>
            <div class="flex items-center justify-between">
                <h3 class="text-sm font-black text-[#a88820] uppercase">Edit Metadata</h3>
                @if ($editLink)
                    <a href="{{ $editLink->shareUrl() }}" target="_blank" rel="noopener" class="text-xs font-bold text-[#a88820] hover:text-[#c7a835] transition-colors">Edit all fields in Wizard →</a>
                @endif
            </div>
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                    <label class="block text-xs font-bold text-zinc-600 mb-1">Business Name</label>
                    <input id="edit-business_name" type="text" value="{{ $submission->business_name }}" class="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold focus:border-[#c7a835] focus:ring-2 focus:ring-[#c7a835]/30 outline-none">
                </div>
                <div>
                    <label class="block text-xs font-bold text-zinc-600 mb-1">Industry</label>
                    <input id="edit-industry" type="text" value="{{ $submission->industry }}" class="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold focus:border-[#c7a835] focus:ring-2 focus:ring-[#c7a835]/30 outline-none">
                </div>
                <div>
                    <label class="block text-xs font-bold text-zinc-600 mb-1">Website</label>
                    <input id="edit-website" type="url" value="{{ $submission->website }}" class="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold focus:border-[#c7a835] focus:ring-2 focus:ring-[#c7a835]/30 outline-none">
                </div>
                <div>
                    <label class="block text-xs font-bold text-zinc-600 mb-1">Phone</label>
                    <input id="edit-phone" type="tel" lang="en" dir="ltr" value="{{ $submission->phone }}" class="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold focus:border-[#c7a835] focus:ring-2 focus:ring-[#c7a835]/30 outline-none">
                </div>
                <div>
                    <label class="block text-xs font-bold text-zinc-600 mb-1">Email</label>
                    <input id="edit-email" type="email" value="{{ $submission->email }}" class="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold focus:border-[#c7a835] focus:ring-2 focus:ring-[#c7a835]/30 outline-none">
                </div>
            </div>
            <div class="flex gap-2 pt-2">
                <button type="button" x-on:click="save()" :disabled="saving" class="rounded-lg bg-[#f4e8be] px-4 py-2 text-sm font-bold text-zinc-900 hover:bg-[#e0cc6a] transition-colors disabled:opacity-60">
                    <span x-show="!saving && !saved">Save Metadata</span>
                    <span x-show="saving">Saving...</span>
                    <span x-show="saved">Saved!</span>
                </button>
                <button type="button" x-on:click="editing = false" class="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-bold text-zinc-600 hover:bg-zinc-50 transition-colors">Cancel</button>
            </div>
        </div>

        {{-- Bridge: Brief Wizard Content --}}
        <div class="rounded-2xl border border-[#c7a835]/20 bg-[#fefcf5] overflow-hidden">
            {{-- Wizard-style top bar --}}
            <div class="flex items-center gap-4 border-b border-[#c7a835]/20 bg-[#f4e8be]/30 px-5 py-3">
                <img src="{{ asset('social-brief/Viola-Logo.png') }}" alt="Viola Agency" class="size-7 object-contain">
                <span class="text-sm font-extrabold text-[#a88820] tracking-wide uppercase">Client Creative Brief</span>
                <span class="ml-auto text-xs font-bold text-zinc-500">#{{ $submission->id }} &middot; {{ count($sections) }} sections</span>
            </div>

            {{-- Section list --}}
            <div class="divide-y divide-[#c7a835]/10">
                <?php foreach ($sections as $sectionIndex => $section) { ?>
                    <section class="{{ $sectionIndex % 2 === 0 ? 'bg-white' : 'bg-[#f4e8be]/10' }} p-5">
                        {{-- Section header with number badge --}}
                        <div class="flex items-center gap-3 mb-4">
                            <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#a88820] text-sm font-black text-white">
                                {{ $section['number'] }}
                            </span>
                            <h2 class="text-base font-black text-zinc-800">{{ $section['title'] }}</h2>
                        </div>

                        {{-- Fields grid --}}
                        <div class="grid gap-3 sm:grid-cols-2">
                            <?php foreach ($section['fields'] as $field) { ?>
                                <?php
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
                                    $fullWidth = $field['type'] === 'upload' || $field['type'] === 'textarea' || $field['type'] === 'rankings' || $isListType;
                                ?>

                                <div class="rounded-lg bg-zinc-50/70 p-4 {{ $fullWidth ? 'sm:col-span-2' : '' }}">
                                    <dt class="text-xs font-bold uppercase tracking-wide text-zinc-500">{{ $field['label'] }}</dt>
                                    <dd class="mt-2 text-sm leading-6 text-zinc-900">
                                        <?php if ($field['type'] === 'upload' && $fieldAttachments->isEmpty()) { ?>
                                            <span class="text-zinc-400 italic">No files uploaded.</span>
                                        <?php } elseif ($field['type'] === 'upload') { ?>
                                            <?php foreach ($fieldAttachments as $attachment) { ?>
                                                <?php
                                                    $fileExists = \Illuminate\Support\Facades\Storage::disk($attachment->disk)->exists($attachment->path);
                                                    $isImage = $attachment->mime_type && str_starts_with($attachment->mime_type, 'image/');
                                                    $isPdf = $attachment->mime_type === 'application/pdf';
                                                ?>
                                                <div class="flex items-center gap-3 mb-2 last:mb-0">
                                                    {{-- Thumbnail --}}
                                                    @if ($fileExists && $isImage)
                                                        <a href="{{ route('admin.submissions.attachments.view', [$submission, $attachment]) }}" target="_blank" class="shrink-0">
                                                            <img src="{{ route('admin.submissions.attachments.view', [$submission, $attachment]) }}"
                                                                 alt="{{ $attachment->original_name }}"
                                                                 class="h-20 w-20 rounded-lg border border-zinc-200 object-cover hover:opacity-80 transition-opacity"
                                                                 loading="lazy">
                                                        </a>
                                                    @elseif ($fileExists && $isPdf)
                                                        <a href="{{ route('admin.submissions.attachments.view', [$submission, $attachment]) }}" target="_blank" class="shrink-0">
                                                            <div class="flex h-20 w-20 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-[#a88820] hover:bg-zinc-200 transition-colors">
                                                                <svg class="size-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                                                                    <polyline points="14 2 14 8 20 8"/>
                                                                    <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
                                                                </svg>
                                                            </div>
                                                        </a>
                                                    @elseif ($fileExists)
                                                        <div class="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-zinc-400">
                                                            <svg class="size-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                                                <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                                                            </svg>
                                                        </div>
                                                    @else
                                                        <div class="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg border-2 border-dashed border-red-200 bg-red-50 text-red-400">
                                                            <svg class="size-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                                                                <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
                                                            </svg>
                                                        </div>
                                                    @endif

                                                    {{-- File info --}}
                                                    <div class="min-w-0">
                                                        <span class="font-bold text-zinc-800 text-sm truncate block">
                                                            {{ $attachment->original_name }}
                                                        </span>
                                                        <span class="text-xs text-zinc-400">{{ $attachment->humanSize() }} &middot; {{ $attachment->mime_type ?? 'unknown' }}</span>

                                                        @if ($fileExists)
                                                            <div class="mt-0.5 flex gap-2">
                                                                @if ($isImage || $isPdf)
                                                                    <a href="{{ route('admin.submissions.attachments.view', [$submission, $attachment]) }}" target="_blank"
                                                                       class="text-xs font-semibold text-[#a88820] hover:text-[#c7a835] transition-colors">View</a>
                                                                @endif
                                                                <a href="{{ route('admin.submissions.attachments.download', [$submission, $attachment]) }}"
                                                                   class="text-xs font-semibold text-[#a88820] hover:text-[#c7a835] transition-colors">Download</a>
                                                            </div>
                                                        @else
                                                            <p class="mt-0.5 text-xs font-semibold text-red-500">
                                                                File missing from storage &mdash; not included in database export
                                                            </p>
                                                        @endif
                                                    </div>
                                                </div>
                                            <?php } ?>
                                        <?php } elseif ($isListType) { ?>
                                            @if (!empty($value))
                                                <ul class="list-disc list-inside space-y-1">
                                                    @foreach ($value as $item)
                                                        <li>{{ \App\Models\BriefSubmission::formatAnswer($item) }}</li>
                                                    @endforeach
                                                </ul>
                                            @else
                                                <span class="text-zinc-400 italic">No answer</span>
                                            @endif
                                        <?php } elseif ($isCheckboxes && is_array($value) && count($value) > 0) { ?>
                                            <div class="flex flex-wrap gap-1.5">
                                                @foreach ($value as $option)
                                                    <span class="inline-flex items-center rounded-full bg-[#f4e8be]/40 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">{{ $option }}</span>
                                                @endforeach
                                            </div>
                                        <?php } elseif ($isRatings && is_array($value) && count($value) > 0) { ?>
                                            <div class="space-y-1">
                                                @foreach ($value as $option => $rating)
                                                    <div class="flex items-center gap-2 text-sm">
                                                        <span class="font-medium text-zinc-700 w-48 truncate" title="{{ $option }}">{{ $option }}:</span>
                                                        <span class="text-[#a88820] font-bold">{{ str_repeat('★', (int) $rating) }}{{ str_repeat('☆', 5 - (int) $rating) }}</span>
                                                    </div>
                                                @endforeach
                                            </div>
                                        <?php } elseif ($isTriple && is_array($value) && count($value) > 0) { ?>
                                            <ol class="list-decimal list-inside space-y-1">
                                                @foreach ($value as $item)
                                                    <li>{{ \App\Models\BriefSubmission::formatAnswer($item) }}</li>
                                                @endforeach
                                            </ol>
                                        <?php } elseif ($isEmpty) { ?>
                                            <span class="text-zinc-400 italic">No answer</span>
                                        <?php } else { ?>
                                            {!! nl2br(e(\App\Models\BriefSubmission::formatAnswer($value))) !!}
                                        <?php } ?>
                                    </dd>
                                </div>
                            <?php } ?>
                        </div>
                    </section>
                <?php } ?>
            </div>
        </div>

        <footer class="border-t border-zinc-200 pt-6 pb-4 text-center">
            <p class="text-xs text-zinc-400 font-semibold"><a href="https://violakrd.com" target="_blank" rel="noopener" class="hover:text-[#a88820] transition-colors">Viola Agency</a> &copy; {{ now('Asia/Baghdad')->format('Y') }}</p>
        </footer>
    </div>
</x-layouts.app>

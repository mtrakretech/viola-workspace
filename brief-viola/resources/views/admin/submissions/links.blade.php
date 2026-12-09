<x-layouts.app>
    <div class="admin-link-manager mx-auto min-w-0 max-w-5xl space-y-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
                <a href="{{ route('admin.submissions.index') }}" class="text-sm font-bold text-zinc-500 hover:text-zinc-900"><svg class="inline-block h-4 w-4 align-[-3px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg> All briefs</a>
                <h1 class="mt-3 text-2xl font-black text-zinc-900">Share links</h1>
                <p class="mt-1 text-sm text-zinc-600">{{ $submission->business_name ?: 'Untitled brief' }} · manage access, expiry, and editing.</p>
            </div>
            <div class="flex flex-wrap gap-2">
                <a href="#create-link" class="rounded-lg bg-amber-700 px-4 py-2 text-sm font-bold text-white hover:bg-amber-800">+ Create link</a>
                <a href="{{ route('admin.submissions.show', $submission) }}" class="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-bold text-zinc-700 hover:bg-zinc-50">View brief</a>
            </div>
        </div>

        @if (session('success'))
            <div role="status" class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{{ session('success') }}</div>
        @endif

        @if ($errors->any())
            <div role="alert" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <p class="font-bold">Please fix the link settings:</p>
                <ul class="mt-1 list-inside list-disc">@foreach ($errors->all() as $error)<li>{{ $error }}</li>@endforeach</ul>
            </div>
        @endif

        <section class="space-y-4">
            @forelse ($links as $link)
                @php
                    $state = $link->unavailableReason();
                    $expiresLocal = $link->expires_at?->setTimezone('Asia/Baghdad')->format('Y-m-d\TH:i');
                    $stateLabel = $link->revoked_at ? 'Revoked' : ($state === 'expired' ? 'Expired' : 'Active');
                @endphp
                <article class="link-card-enter min-w-0 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm" x-data="{ mode: @js($link->access_mode), showCode: false, saving: false, customSlug: @js(old('custom_slug', $link->custom_slug ?? '')), baseUrl: @js(url('/')), fallbackPath: @js(parse_url($link->shareUrl(), PHP_URL_PATH)) }">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div>
                            <div class="flex flex-wrap items-center gap-2">
                                <h2 class="text-lg font-black text-zinc-900">{{ $link->label }}</h2>
                                <span class="rounded-full px-2.5 py-1 text-xs font-bold {{ $link->revoked_at || $state === 'expired' ? 'bg-zinc-100 text-zinc-600' : 'bg-emerald-100 text-emerald-700' }}">{{ $stateLabel }}</span>
                                @if ($link->is_legacy)<span class="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">Existing link</span>@endif
                            </div>
                            <p class="mt-1 text-xs text-zinc-500">
                                {{ $link->access_mode === 'none' ? 'No access code' : ($link->access_mode === 'pin' ? 'Six-digit PIN' : 'Password') }}
                                · {{ $link->expires_at ? 'Expires '.$link->expires_at->setTimezone('Asia/Baghdad')->format('M j, Y · g:i A').' Iraq time' : 'Never expires' }}
                                · {{ $link->show_expiry_countdown && $link->expires_at ? 'Countdown shown to client' : 'Countdown hidden from client' }}
                                · {{ $link->allow_edit_after_submit ? 'Client edits after submit allowed' : 'Edits close after submit' }}
                            </p>
                        </div>
                        <div class="flex flex-wrap gap-2">
                            @if (! $link->revoked_at)
                                <button type="button" data-share-url="{{ $link->shareUrl() }}" x-data="{ copying: false, copied: false, failed: false }" x-on:click="copying = true; navigator.clipboard.writeText($el.dataset.shareUrl).then(() => { copied = true; setTimeout(() => copied = false, 1400) }).catch(() => { failed = true; setTimeout(() => failed = false, 1800) }).finally(() => copying = false)" :disabled="copying" class="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-bold text-white transition hover:bg-zinc-700 disabled:cursor-wait disabled:opacity-70" aria-live="polite">
                                    <svg x-show="copying" x-cloak class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" class="opacity-25"/><path d="M4 12a8 8 0 018-8" stroke="currentColor" stroke-width="4" class="opacity-75"/></svg>
                                    <span x-text="copying ? 'Copying…' : (copied ? 'Copied!' : (failed ? 'Copy failed' : 'Copy link'))"></span>
                                </button>
                            @endif
                            <form method="POST" action="{{ route('admin.submissions.links.rotate', [$submission, $link]) }}" x-data="{ rotating: false }" x-on:submit.prevent="if (!rotating) $refs.rotateDialog.showModal()" :aria-busy="rotating">
                                @csrf
                                <button type="submit" :disabled="rotating" class="inline-flex items-center gap-2 rounded-lg border border-zinc-300 px-3 py-2 text-sm font-bold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-wait disabled:opacity-70">
                                    <svg x-show="rotating" x-cloak class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" class="opacity-25"/><path d="M4 12a8 8 0 018-8" stroke="currentColor" stroke-width="4" class="opacity-75"/></svg>
                                    <span x-text="rotating ? 'Rotating…' : 'Rotate URL'"></span>
                                </button>
                                <dialog x-ref="rotateDialog" aria-label="Confirm link rotation" class="fixed inset-0 m-auto w-[min(420px,calc(100%-32px))] rounded-3xl border border-white/20 bg-zinc-900 p-6 text-white shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm">
                                    <h2 class="text-lg font-bold">Rotate this link?</h2>
                                    <p class="mt-2 text-sm text-zinc-300">Its previous URL and custom slug will stop working.</p>
                                    <div class="mt-5 flex justify-end gap-2">
                                        <button type="button" autofocus x-on:click="$refs.rotateDialog.close()" class="rounded-xl border border-white/20 px-4 py-2">Cancel</button>
                                        <button type="button" x-on:click="rotating = true; $el.closest('form').submit()" class="rounded-xl bg-rose-950 px-4 py-2 text-rose-100">Rotate link</button>
                                    </div>
                                </dialog>
                            </form>
                        </div>
                    </div>

                    <div class="mt-4 rounded-lg bg-zinc-50 px-3 py-2">
                        <p class="break-all font-mono text-xs text-zinc-700">{{ $link->shareUrl() }}</p>
                        @if ($link->last_accessed_at)
                            <p class="mt-1 text-xs text-zinc-500">Last opened {{ $link->last_accessed_at->setTimezone('Asia/Baghdad')->format('M j, Y · g:i A') }} Iraq time · {{ $link->access_count }} opens</p>
                        @else
                            <p class="mt-1 text-xs text-zinc-500">Not opened yet · {{ $link->access_count }} opens</p>
                        @endif
                    </div>

                    <details class="mt-4">
                        <summary class="cursor-pointer text-sm font-bold text-amber-800">Edit link settings</summary>
                        <form method="POST" action="{{ route('admin.submissions.links.update', [$submission, $link]) }}" class="mt-4 grid min-w-0 gap-4 border-t border-zinc-100 pt-4 md:grid-cols-2" x-on:submit="saving = true" :aria-busy="saving">
                            @csrf
                            @method('PATCH')
                            <label class="block min-w-0 text-sm font-semibold text-zinc-700">Link name
                                <input name="label" value="{{ old('label', $link->label) }}" required maxlength="100" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
                            </label>
                            <label class="block min-w-0 text-sm font-semibold text-zinc-700">Custom URL slug <span class="font-normal text-zinc-500">(optional)</span>
                                <span class="mt-1 block text-xs font-normal text-amber-800">A custom URL is easier to share but easier to guess. Keep a PIN or password for private briefs.</span>
                                <div class="mt-1 flex rounded-lg border border-zinc-300 focus-within:border-amber-600">
                                    <span class="border-r border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500">/b/</span>
                                    <input name="custom_slug" x-model.trim="customSlug" value="{{ old('custom_slug', $link->custom_slug) }}" pattern="[A-Za-z0-9][A-Za-z0-9-]*" maxlength="80" class="min-w-0 flex-1 rounded-r-lg px-3 py-2 text-sm outline-none">
                                </div>
                                <span class="mt-1 block min-w-0 text-xs font-normal text-zinc-500">Preview: <code class="admin-link-preview-code" x-text="baseUrl.slice(0, -1) + (customSlug ? '/b/' + customSlug.toLowerCase() : fallbackPath)"></code>. Save settings to apply this URL.</span>
                            </label>
                            <label class="block text-sm font-semibold text-zinc-700">Access
                                <select name="access_mode" x-model="mode" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
                                    <option value="none">No PIN or password</option>
                                    <option value="pin">Six-digit PIN</option>
                                    <option value="password">Custom password</option>
                                </select>
                            </label>
                            <label class="block text-sm font-semibold text-zinc-700">New PIN or password <span class="font-normal text-zinc-500">(leave blank to keep current)</span>
                                <input name="access_code" lang="en" dir="ltr" :type="showCode ? 'text' : 'password'" :inputmode="mode === 'pin' ? 'numeric' : 'text'" :maxlength="mode === 'pin' ? 6 : 128" autocomplete="new-password" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" placeholder="Enter only to set or change it">
                                <span class="mt-1 flex items-center gap-2 text-xs font-normal text-zinc-500"><input type="checkbox" x-model="showCode"> Show code while editing</span>
                            </label>
                            <label class="block text-sm font-semibold text-zinc-700">Expires at <span class="font-normal text-zinc-500">(Iraq time; blank means never)</span>
                                <input type="datetime-local" name="expires_at" lang="en" dir="ltr" value="{{ old('expires_at', $expiresLocal) }}" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
                            </label>
                            <label class="block text-sm font-semibold text-zinc-700">Link status
                                <select name="link_state" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
                                    <option value="active" @selected(! $link->revoked_at)>Active</option>
                                    <option value="revoked" @selected((bool) $link->revoked_at)>Revoked</option>
                                </select>
                            </label>
                            <label class="flex items-center gap-2 text-sm font-semibold text-zinc-700 md:col-span-2">
                                <input type="checkbox" name="allow_edit_after_submit" value="1" @checked(old('allow_edit_after_submit', $link->allow_edit_after_submit))>
                                Allow the client to reopen and edit after submitting
                            </label>
                            <label class="flex items-start gap-2 text-sm font-semibold text-zinc-700 md:col-span-2">
                                <input type="checkbox" name="show_expiry_countdown" value="1" @checked(old('show_expiry_countdown', $link->show_expiry_countdown))>
                                <span>Show expiry date and live countdown to the client <span class="block text-xs font-normal text-zinc-500">Shown on the access screen and while the brief is open, in Iraq time.</span></span>
                            </label>
                            <div class="md:col-span-2"><button type="submit" :disabled="saving" class="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-amber-800 disabled:cursor-wait disabled:opacity-70">
                                <svg x-show="saving" x-cloak class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" class="opacity-25"/><path d="M4 12a8 8 0 018-8" stroke="currentColor" stroke-width="4" class="opacity-75"/></svg>
                                <span x-text="saving ? 'Saving…' : 'Save settings'"></span>
                            </button></div>
                        </form>
                    </details>
                </article>
            @empty
                <div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No share links exist for this brief yet.</div>
            @endforelse
        </section>

        <section id="create-link" class="scroll-mt-6 min-w-0 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
            <h2 class="text-lg font-black text-zinc-900">Create a new link</h2>
            <p class="mt-1 text-sm text-zinc-600">Each link can have its own code, expiry, and custom URL. New links start with a PIN and a 30-day expiry.</p>
            <form method="POST" action="{{ route('admin.submissions.links.store', $submission) }}" class="mt-4 grid min-w-0 gap-4 md:grid-cols-2" x-data="{ mode: 'pin', showCode: false, submitting: false, customSlug: @js(old('custom_slug', '')), baseUrl: window.location.origin }" x-on:submit="submitting = true" :aria-busy="submitting">
                @csrf
                <label class="block text-sm font-semibold text-zinc-700">Link name
                    <input name="label" value="{{ old('label', 'Client link') }}" required maxlength="100" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
                </label>
                <label class="block min-w-0 text-sm font-semibold text-zinc-700">Custom URL slug <span class="font-normal text-zinc-500">(optional)</span>
                    <span class="mt-1 block text-xs font-normal text-amber-800">A custom URL is easier to share but easier to guess. Keep a PIN or password for private briefs.</span>
                    <div class="mt-1 flex rounded-lg border border-zinc-300"><span class="border-r border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500">/b/</span><input name="custom_slug" x-model.trim="customSlug" value="{{ old('custom_slug') }}" pattern="[A-Za-z0-9][A-Za-z0-9-]*" maxlength="80" class="min-w-0 flex-1 rounded-r-lg px-3 py-2 text-sm outline-none"></div>
                    <span class="mt-1 block min-w-0 text-xs font-normal text-zinc-500">Preview: <code class="admin-link-preview-code" x-text="window.location.origin + (customSlug ? '/b/' + customSlug.toLowerCase() : '/resume/…')"></code></span>
                </label>
                <label class="block text-sm font-semibold text-zinc-700">Access
                    <select name="access_mode" x-model="mode" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"><option value="pin">Six-digit PIN</option><option value="password">Custom password</option><option value="none">No PIN or password</option></select>
                </label>
                <label class="block text-sm font-semibold text-zinc-700">PIN or password
                    <input name="access_code" lang="en" dir="ltr" :type="showCode ? 'text' : 'password'" :inputmode="mode === 'pin' ? 'numeric' : 'text'" :maxlength="mode === 'pin' ? 6 : 128" autocomplete="new-password" :required="mode !== 'none'" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" placeholder="PIN: six digits · Password: 8+ characters">
                    <span class="mt-1 flex items-center gap-2 text-xs font-normal text-zinc-500"><input type="checkbox" x-model="showCode"> Show code</span>
                </label>
                <label class="block text-sm font-semibold text-zinc-700">Expires at <span class="font-normal text-zinc-500">(Iraq time; blank means never)</span>
                    <input type="datetime-local" name="expires_at" lang="en" dir="ltr" value="{{ old('expires_at', $defaultExpiry) }}" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
                </label>
                <label class="flex items-center gap-2 text-sm font-semibold text-zinc-700">
                    <input type="checkbox" name="allow_edit_after_submit" value="1" checked>
                    Allow edits after submit
                </label>
                <label class="flex items-start gap-2 text-sm font-semibold text-zinc-700">
                    <input type="checkbox" name="show_expiry_countdown" value="1" checked>
                    <span>Show live expiry countdown to the client <span class="block text-xs font-normal text-zinc-500">Uses Iraq time on both the access screen and brief.</span></span>
                </label>
                <div class="md:col-span-2"><button type="submit" :disabled="submitting" class="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-zinc-700 disabled:cursor-wait disabled:opacity-70">
                    <svg x-show="submitting" x-cloak class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" class="opacity-25"/><path d="M4 12a8 8 0 018-8" stroke="currentColor" stroke-width="4" class="opacity-75"/></svg>
                    <span x-text="submitting ? 'Creating link…' : 'Create share link'"></span>
                </button></div>
            </form>
        </section>

        <p class="text-xs leading-relaxed text-zinc-500">Existing links are imported without a PIN or expiry and remain unchanged until you edit them. Expiry and revocation stop link access but keep the brief and its files in the admin.</p>
    </div>
</x-layouts.app>

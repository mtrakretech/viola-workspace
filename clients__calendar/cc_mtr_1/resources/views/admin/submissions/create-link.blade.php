<x-layouts.app>
    <div class="admin-link-create mx-auto min-w-0 max-w-3xl space-y-6">
        <div>
            <a href="{{ route('admin.submissions.index') }}" class="text-sm font-bold text-zinc-500 hover:text-zinc-900"><svg class="inline-block h-4 w-4 align-[-3px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg> All briefs</a>
            <h1 class="mt-3 text-2xl font-black text-zinc-900">Create a client invitation</h1>
            <p class="mt-1 text-sm text-zinc-600">Create a blank client brief with its private invitation link. The brief will appear in submissions immediately.</p>
        </div>

        @if ($errors->any())
            <div role="alert" class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <p class="font-bold">Please fix the link settings:</p>
                <ul class="mt-1 list-inside list-disc">@foreach ($errors->all() as $error)<li>{{ $error }}</li>@endforeach</ul>
            </div>
        @endif

        <form method="POST" action="{{ route('admin.brief-links.store') }}" class="link-card-enter grid min-w-0 gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm md:grid-cols-2" x-data="{ mode: 'pin', showCode: false, submitting: false, customSlug: @js(old('custom_slug', '')), baseUrl: @js(rtrim(route('brief.home'), '/')) }" x-on:submit="submitting = true" :aria-busy="submitting">
            @csrf
            <label class="block text-sm font-semibold text-zinc-700">Link name
                <input name="label" value="{{ old('label', 'Client link') }}" required maxlength="100" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
            </label>
            <label class="block min-w-0 text-sm font-semibold text-zinc-700">Custom URL slug <span class="font-normal text-zinc-500">(optional)</span>
                <span class="mt-1 block text-xs font-normal text-amber-800">Custom URLs are easier to guess. Keep a PIN or password for private briefs.</span>
                <div class="mt-1 flex rounded-lg border border-zinc-300 focus-within:border-amber-600">
                    <span class="border-r border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500">/b/</span>
                    <input name="custom_slug" x-model.trim="customSlug" value="{{ old('custom_slug') }}" pattern="[A-Za-z0-9][A-Za-z0-9-]*" maxlength="80" class="min-w-0 flex-1 rounded-r-lg px-3 py-2 text-sm outline-none">
                </div>
                <span class="mt-1 block min-w-0 text-xs font-normal text-zinc-500">Preview: <code class="admin-link-preview-code" x-text="baseUrl + (customSlug ? '/b/' + customSlug.toLowerCase() : '/resume/…')"></code></span>
            </label>
            <label class="block text-sm font-semibold text-zinc-700">Access
                <select name="access_mode" x-model="mode" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
                    <option value="pin">Six-digit PIN</option>
                    <option value="password">Custom password</option>
                    <option value="none">No PIN or password</option>
                </select>
            </label>
            <label class="block text-sm font-semibold text-zinc-700">PIN or password
                <input name="access_code" lang="en" dir="ltr" :type="showCode ? 'text' : 'password'" :inputmode="mode === 'pin' ? 'numeric' : 'text'" :maxlength="mode === 'pin' ? 6 : 128" autocomplete="new-password" :required="mode !== 'none'" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm" placeholder="PIN: six digits · Password: 8+ characters">
                <span class="mt-1 flex items-center gap-2 text-xs font-normal text-zinc-500"><input type="checkbox" x-model="showCode"> Show code while entering it</span>
            </label>
            <label class="block text-sm font-semibold text-zinc-700 md:col-span-2">Expires at <span class="font-normal text-zinc-500">(Iraq time; blank means never)</span>
                <input type="datetime-local" name="expires_at" lang="en" dir="ltr" value="{{ old('expires_at', $defaultExpiry) }}" class="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm">
            </label>
            <label class="flex items-center gap-2 text-sm font-semibold text-zinc-700 md:col-span-2">
                <input type="checkbox" name="allow_edit_after_submit" value="1" @checked(old('allow_edit_after_submit', true))>
                Allow the client to reopen and edit after submitting
            </label>
            <label class="flex items-start gap-2 text-sm font-semibold text-zinc-700 md:col-span-2">
                <input type="checkbox" name="show_expiry_countdown" value="1" @checked(old('show_expiry_countdown', true))>
                <span>Show the expiry date and live countdown to the client <span class="block text-xs font-normal text-zinc-500">Displayed on the access screen and while the brief is open, in Iraq time.</span></span>
            </label>
            <div class="flex flex-wrap gap-2 md:col-span-2">
                <button type="submit" :disabled="submitting" class="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-amber-800 disabled:cursor-wait disabled:opacity-70">
                    <svg x-show="submitting" x-cloak class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" class="opacity-25"/><path d="M4 12a8 8 0 018-8" stroke="currentColor" stroke-width="4" class="opacity-75"/></svg>
                    <span x-text="submitting ? 'Creating invitation…' : 'Create invitation'"></span>
                </button>
                <a href="{{ route('admin.submissions.index') }}" class="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-bold text-zinc-700 hover:bg-zinc-50">Cancel</a>
            </div>
        </form>
    </div>
</x-layouts.app>

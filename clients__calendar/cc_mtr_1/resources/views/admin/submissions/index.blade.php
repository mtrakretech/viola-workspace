<x-layouts.app>
    <div
        class="admin-submissions-page mx-auto max-w-[1440px] space-y-6 px-1 pb-5 sm:space-y-7 sm:px-2"
        x-data="{
            pageIds: @js($submissions->getCollection()->modelKeys()).map(String),
            selectedIds: [],
            showModal: false,
            deleteIds: [],
            deleteName: '',
            deleting: false,
            columnsOpen: false,
            preferencesSaved: false,
            tableStorageKey: 'viola-submissions-view-v1',
            columnOrder: ['status', 'business', 'industry', 'contact', 'date', 'files', 'email', 'phone', 'website'],
            defaultColumnOrder: ['status', 'business', 'industry', 'contact', 'date', 'files', 'email', 'phone', 'website'],
            visibleColumns: ['status', 'business', 'industry', 'contact', 'date', 'files'],
            defaultVisibleColumns: ['status', 'business', 'industry', 'contact', 'date', 'files'],
            columnLabels: { status: 'Status', business: 'Business', industry: 'Industry', contact: 'Contact', date: 'Date · Iraq time', files: 'Files', email: 'Email', phone: 'Phone', website: 'Website' },
            init() {
                this.restoreDefaultView();
                this.$nextTick(() => this.syncTableColumns());
                this.$watch('visibleColumns', () => { this.syncTableColumns(); this.persistView(); });
                this.$watch('columnOrder', () => { this.syncTableColumns(); this.persistView(); });
            },
            restoreDefaultView() {
                try {
                    const saved = JSON.parse(window.localStorage.getItem(this.tableStorageKey) || 'null');
                    if (!saved) return;
                    const keys = Object.keys(this.columnLabels);
                    if (Array.isArray(saved.columnOrder)) this.columnOrder = saved.columnOrder.filter((key) => keys.includes(key)).concat(keys.filter((key) => !saved.columnOrder.includes(key)));
                    if (Array.isArray(saved.visibleColumns)) this.visibleColumns = keys.filter((key) => saved.visibleColumns.includes(key));
                    const url = new URL(window.location.href);
                    let changed = false;
                    for (const [key, fallback] of [['per_page', '20'], ['sort', 'date'], ['direction', 'desc']]) {
                        if (!url.searchParams.has(key) && saved[key] && saved[key] !== fallback) {
                            url.searchParams.set(key, saved[key]);
                            changed = true;
                        }
                    }
                    if (changed) window.location.replace(url.toString());
                } catch (error) {
                    try { window.localStorage.removeItem(this.tableStorageKey); } catch (storageError) {}
                }
            },
            persistView() {
                const params = new URLSearchParams(window.location.search);
                const perPage = params.get('per_page') || @js((string) $perPage);
                const sort = params.get('sort') || @js($sortField);
                const direction = params.get('direction') || @js($sortDirection);
                window.localStorage.setItem(this.tableStorageKey, JSON.stringify({ columnOrder: this.columnOrder, visibleColumns: this.visibleColumns, per_page: perPage, sort, direction }));
            },
            saveDefaultView() {
                const form = this.$refs.filterForm;
                const url = new URL(window.location.href);
                this.columnOrder = this.columnOrder.filter((key) => Object.prototype.hasOwnProperty.call(this.columnLabels, key));
                window.localStorage.setItem(this.tableStorageKey, JSON.stringify({
                    columnOrder: this.columnOrder,
                    visibleColumns: this.visibleColumns,
                    per_page: form.elements.per_page.value,
                    sort: form.elements.sort.value,
                    direction: form.elements.direction.value,
                }));
                this.preferencesSaved = true;
                window.setTimeout(() => this.preferencesSaved = false, 2000);
                url.searchParams.set('per_page', form.elements.per_page.value);
                url.searchParams.set('sort', form.elements.sort.value);
                url.searchParams.set('direction', form.elements.direction.value);
                if (url.toString() !== window.location.href) window.location.assign(url.toString());
            },
            resetDefaultView() {
                window.localStorage.removeItem(this.tableStorageKey);
                this.columnOrder = [...this.defaultColumnOrder];
                this.visibleColumns = [...this.defaultVisibleColumns];
                const form = this.$refs.filterForm;
                form.elements.per_page.value = '20';
                form.elements.sort.value = 'date';
                form.elements.direction.value = 'desc';
                form.requestSubmit();
            },
            syncTableColumns() {
                const table = this.$root.querySelector('[data-submissions-table]');
                if (!table) return;
                const order = ['select', ...this.columnOrder, 'actions'];
                for (const row of table.querySelectorAll('thead tr, tbody tr')) {
                    for (const key of order) {
                        const cell = row.querySelector(`[data-column='${key}']`);
                        if (cell) row.appendChild(cell);
                    }
                }
                const colgroup = table.querySelector('colgroup');
                if (colgroup) {
                    for (const key of order) {
                        const column = colgroup.querySelector(`[data-column='${key}']`);
                        if (column) colgroup.appendChild(column);
                    }
                }
                for (const item of table.querySelectorAll('[data-column]')) {
                    const key = item.dataset.column;
                    item.hidden = !['select', 'actions'].includes(key) && !this.visibleColumns.includes(key);
                }
            },
            moveColumn(key, offset) {
                const index = this.columnOrder.indexOf(key);
                const next = index + offset;
                if (index < 0 || next < 0 || next >= this.columnOrder.length) return;
                const updated = [...this.columnOrder];
                [updated[index], updated[next]] = [updated[next], updated[index]];
                this.columnOrder = updated;
            },
            togglePage() {
                const selected = new Set(this.selectedIds);
                if (this.pageIds.every((id) => selected.has(id))) this.selectedIds = this.selectedIds.filter((id) => !this.pageIds.includes(id));
                else this.selectedIds = [...new Set([...this.selectedIds, ...this.pageIds])];
            },
            exportUrl(format) {
                const url = new URL(format === 'csv' ? @js(route('admin.submissions.export.csv')) : @js(route('admin.submissions.export')), window.location.origin);
                const current = new URL(window.location.href);
                for (const key of ['search', 'status', 'industry', 'from', 'to', 'sort', 'direction']) {
                    if (current.searchParams.has(key)) url.searchParams.set(key, current.searchParams.get(key));
                }
                this.selectedIds.forEach((id) => url.searchParams.append('ids[]', id));
                return url.toString();
            },
            confirmDelete(id, name) {
                this.deleteIds = [String(id)];
                this.deleteName = name;
                this.showModal = true;
            },
            confirmBulkDelete() {
                this.deleteIds = [...this.selectedIds];
                this.deleteName = `${this.deleteIds.length} selected briefs`;
                this.showModal = true;
            },
            async doDelete() {
                if (this.deleting || !this.deleteIds.length) return;
                this.deleting = true;
                try {
                    const resp = await fetch(@js(route('admin.submissions.bulk-destroy')), {
                        method: 'POST',
                        headers: {
                            'Accept': 'application/json',
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': document.querySelector('meta[name=csrf-token]')?.getAttribute('content') || '',
                        },
                        body: JSON.stringify({ ids: this.deleteIds }),
                    });
                    if (!resp.ok) throw new Error('Delete failed');
                    window.location.reload();
                } catch (e) {
                    alert('Could not delete. Please try again.');
                    this.deleting = false;
                }
            },
            async copyLink(url, button) {
                if (button.disabled) return;
                const label = button.querySelector('[data-copy-label]');
                const icon = button.querySelector('[data-copy-icon]');
                const spinner = button.querySelector('[data-copy-spinner]');
                button.disabled = true;
                button.setAttribute('aria-busy', 'true');
                if (label) label.textContent = 'Copying…';
                if (icon) icon.hidden = true;
                if (spinner) spinner.hidden = false;
                try {
                    await navigator.clipboard.writeText(url);
                    if (label) label.textContent = 'Copied!';
                    button.dataset.copyState = 'copied';
                } catch (e) {
                    if (label) label.textContent = 'Copy failed';
                    button.dataset.copyState = 'failed';
                } finally {
                    if (spinner) spinner.hidden = true;
                    if (icon) icon.hidden = false;
                    window.setTimeout(() => {
                        if (label) label.textContent = 'Copy link';
                        button.disabled = false;
                        button.removeAttribute('aria-busy');
                        delete button.dataset.copyState;
                    }, 1500);
                }
            }
        }"
    >
        {{-- Delete confirmation --}}
        <div x-show="showModal" x-transition.opacity.duration.200ms class="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 backdrop-blur-sm" @click.self="if (!deleting) showModal = false" x-cloak>
            <section x-show="showModal" x-transition:enter="transition ease-out duration-200" x-transition:enter-start="translate-y-2 scale-[.98] opacity-0" x-transition:enter-end="translate-y-0 scale-100 opacity-100" class="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="delete-dialog-title" @click.stop>
                <div class="flex items-start gap-3 border-b border-zinc-100 p-5 sm:p-6">
                    <span class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                        <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 9v4m0 4h.01M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3l-7.5-13.1a2 2 0 0 0-3.4 0Z"/></svg>
                    </span>
                    <div>
                        <h2 id="delete-dialog-title" class="text-base font-bold text-zinc-950">Delete this brief?</h2>
                        <p class="mt-1 text-sm leading-6 text-zinc-600">This permanently removes <strong class="text-zinc-900" x-text="deleteName"></strong> and all associated uploaded files.</p>
                    </div>
                </div>
                <div class="flex flex-col-reverse gap-2 p-5 sm:flex-row sm:justify-end sm:p-6 sm:pt-4">
                    <button type="button" @click="showModal = false" :disabled="deleting" class="admin-button-secondary">Cancel</button>
                    <button type="button" @click="doDelete()" :disabled="deleting" class="admin-button-danger">
                        <svg x-show="deleting" x-cloak class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" class="opacity-25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3"/></svg>
                        <span x-text="deleting ? 'Deleting…' : (deleteIds.length > 1 ? 'Delete briefs' : 'Delete brief')"></span>
                    </button>
                </div>
            </section>
        </div>

        {{-- Page heading --}}
        <header class="social-brief-hero admin-page-enter flex flex-col gap-5 rounded-3xl border border-amber-100 bg-gradient-to-br from-white via-white to-amber-50/70 p-5 shadow-sm shadow-amber-950/[0.03] sm:p-7 xl:flex-row xl:items-end xl:justify-between">
            <div class="min-w-0">
                <div class="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-200/80 bg-amber-50 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-amber-800">
                    <span class="size-1.5 rounded-full bg-amber-600"></span> SOCIAL MEDIA BRIEF
                </div>
                <h1 class="text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl">Submissions</h1>
                <p class="mt-1.5 max-w-xl text-sm leading-6 text-zinc-600">Your client briefs, all in one place.</p>
                <div class="mt-5 flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-600" aria-label="Submission summary">
                    <span class="rounded-full border border-zinc-200 bg-white px-3 py-1.5"><strong class="text-zinc-950">{{ $totalCount }}</strong> total</span>
                    <span class="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5"><strong class="text-emerald-800">{{ $submittedCount }}</strong> submitted</span>
                    <span class="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5"><strong class="text-amber-900">{{ $draftCount }}</strong> drafts</span>
                </div>
            </div>
            <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-nowrap xl:shrink-0">
                <a href="{{ route('admin.brief-links.create') }}" class="admin-button-primary group">
                    <svg class="size-4 transition-transform duration-200 group-hover:rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                    New client link
                </a>
                <a href="{{ route('admin.submissions.export', request()->except(['page', 'ids'])) }}" class="admin-button-export">
                    <svg class="size-4 transition-transform duration-200 group-hover:translate-y-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/></svg>
                    Export XLSX
                </a>
                <a href="{{ route('admin.submissions.export.csv', request()->except(['page', 'ids'])) }}" class="admin-button-secondary whitespace-nowrap">Export CSV</a>
            </div>
        </header>

        @if (session('success'))
            <div role="status" class="admin-page-enter flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-semibold text-emerald-900">
                <svg class="mt-0.5 size-5 shrink-0 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>{{ session('success') }}
            </div>
        @endif

        @if ($errors->any())
            <div role="alert" class="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <p class="font-bold">Please check the filter values:</p>
                <ul class="mt-1 list-inside list-disc">@foreach ($errors->all() as $error)<li>{{ $error }}</li>@endforeach</ul>
            </div>
        @endif

        {{-- Responsive filters --}}
        <form method="GET" x-ref="filterForm" class="social-brief-filters admin-page-enter rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm shadow-zinc-950/[0.025] sm:p-5" x-data="{ filtering: false }" @submit="filtering = true" :aria-busy="filtering">
            <div class="mb-3 flex items-center gap-2 text-sm font-bold text-zinc-800">
                <svg class="size-4 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16M7 12h10m-7 6h4"/></svg>
                Find a brief
            </div>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-12">
                <label class="sm:col-span-2 xl:col-span-4">
                    <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Search</span>
                    <span class="relative block">
                        <svg class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
                        <input type="search" name="search" value="{{ request('search') }}" placeholder="Search name, industry, email, phone, or ID…" class="admin-filter-input admin-submissions-search-input w-full">
                    </span>
                </label>
                <label class="xl:col-span-2">
                    <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Status</span>
                    <select name="status" class="admin-filter-input w-full bg-white">
                        <option value="all" {{ $statusFilter === 'all' ? 'selected' : '' }}>All statuses</option>
                        <option value="submitted" {{ $statusFilter === 'submitted' ? 'selected' : '' }}>Submitted</option>
                        <option value="draft" {{ $statusFilter === 'draft' ? 'selected' : '' }}>Drafts</option>
                    </select>
                </label>
                <label class="min-w-0 xl:col-span-2">
                    <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Industry</span>
                    <select name="industry" class="admin-filter-input w-full bg-white">
                        <option value="">All industries</option>
                        @foreach($industries as $ind)
                            <option value="{{ $ind }}" {{ request('industry') === $ind ? 'selected' : '' }}>{{ $ind }}</option>
                        @endforeach
                    </select>
                </label>
                <label class="xl:col-span-2">
                    <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">From · Iraq time</span>
                    <input type="date" name="from" lang="en" dir="ltr" value="{{ request('from') }}" class="admin-filter-input w-full">
                </label>
                <label class="xl:col-span-2">
                    <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">To · Iraq time</span>
                    <input type="date" name="to" lang="en" dir="ltr" value="{{ request('to') }}" class="admin-filter-input w-full">
                </label>
                <label class="xl:col-span-4">
                    <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Sort by</span>
                    <select name="sort" class="admin-filter-input w-full bg-white">
                        <option value="date" {{ $sortField === 'date' ? 'selected' : '' }}>Sort: date</option>
                        <option value="business" {{ $sortField === 'business' ? 'selected' : '' }}>Sort: business</option>
                        <option value="status" {{ $sortField === 'status' ? 'selected' : '' }}>Sort: status</option>
                        <option value="industry" {{ $sortField === 'industry' ? 'selected' : '' }}>Sort: industry</option>
                        <option value="email" {{ $sortField === 'email' ? 'selected' : '' }}>Sort: email</option>
                        <option value="files" {{ $sortField === 'files' ? 'selected' : '' }}>Sort: files</option>
                    </select>
                </label>
                <label class="xl:col-span-4">
                    <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Direction</span>
                    <select name="direction" class="admin-filter-input w-full bg-white">
                        <option value="desc" {{ $sortDirection === 'desc' ? 'selected' : '' }}>Descending</option>
                        <option value="asc" {{ $sortDirection === 'asc' ? 'selected' : '' }}>Ascending</option>
                    </select>
                </label>
                <label class="xl:col-span-4">
                    <span class="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Rows per page</span>
                    <select name="per_page" x-ref="perPage" class="admin-filter-input w-full bg-white">
                        @foreach ([10, 20, 50, 100] as $size)
                            <option value="{{ $size }}" {{ $perPage === $size ? 'selected' : '' }}>Show {{ $size }}</option>
                        @endforeach
                    </select>
                </label>
            </div>
            <div class="mt-4 flex flex-col-reverse gap-2 border-t border-zinc-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p class="text-xs text-zinc-500">Dates use Asia/Baghdad. Showing {{ $submissions->firstItem() ?? 0 }}–{{ $submissions->lastItem() ?? 0 }} of {{ $submissions->total() }}.</p>
                <div class="flex items-center gap-2">
                    @if(request()->anyFilled(['search', 'industry', 'from', 'to']) || (request()->filled('status') && request('status') !== 'all'))
                        <a href="{{ route('admin.submissions.index') }}" class="admin-button-secondary">Clear filters</a>
                    @endif
                    <button type="submit" :disabled="filtering" class="admin-button-filter">
                        <svg x-show="filtering" x-cloak class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" class="opacity-25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3"/></svg>
                        <svg x-show="!filtering" class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16M7 12h10m-7 6h4"/></svg>
                        <span x-text="filtering ? 'Filtering…' : 'Apply filters'"></span>
                    </button>
                </div>
            </div>
        </form>

        <section class="social-brief-controls admin-page-enter rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm shadow-zinc-950/[0.025] sm:p-5" aria-label="Table controls">
            <div class="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" @click="togglePage()" class="admin-button-secondary whitespace-nowrap">Select this page</button>
                    <span class="px-1 text-xs font-semibold text-zinc-500" aria-live="polite" x-text="`${selectedIds.length} selected`"></span>
                    <div x-show="selectedIds.length > 0" x-cloak class="flex flex-wrap items-center gap-2">
                        <a :href="exportUrl('xlsx')" class="admin-button-export whitespace-nowrap">Export selected XLSX</a>
                        <a :href="exportUrl('csv')" class="admin-button-secondary whitespace-nowrap">Export selected CSV</a>
                        <button type="button" @click="confirmBulkDelete()" class="admin-button-danger whitespace-nowrap">Delete selected</button>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-2 xl:justify-end">
                    <button type="button" @click="columnsOpen = !columnsOpen" :aria-expanded="columnsOpen" class="admin-button-secondary whitespace-nowrap">
                        Columns <span class="text-zinc-500" x-text="`(${visibleColumns.length})`"></span>
                    </button>
                    <button type="button" @click="saveDefaultView()" class="admin-button-secondary whitespace-nowrap">
                        <span x-text="preferencesSaved ? 'Default view saved' : 'Save default view'"></span>
                    </button>
                    <button type="button" @click="resetDefaultView()" class="admin-button-secondary whitespace-nowrap">Reset view</button>
                </div>
            </div>
            <div x-show="columnsOpen" x-transition x-cloak class="mt-4 grid gap-4 border-t border-zinc-100 pt-4 md:grid-cols-2">
                <div>
                    <h2 class="text-xs font-bold uppercase tracking-wide text-zinc-500">Visible columns</h2>
                    <div class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        <template x-for="key in columnOrder" :key="`visible-${key}`">
                            <label class="flex min-h-10 items-center gap-2 rounded-lg border border-zinc-200 px-3 text-sm font-medium text-zinc-700">
                                <input type="checkbox" x-model="visibleColumns" :value="key" class="admin-row-select">
                                <span x-text="columnLabels[key]"></span>
                            </label>
                        </template>
                    </div>
                </div>
                <div>
                    <h2 class="text-xs font-bold uppercase tracking-wide text-zinc-500">Column order</h2>
                    <ol class="mt-2 grid gap-1.5">
                        <template x-for="(key, index) in columnOrder" :key="`order-${key}`">
                            <li class="flex min-h-10 items-center justify-between gap-2 rounded-lg border border-zinc-200 px-3 text-sm font-medium text-zinc-700">
                                <span x-text="columnLabels[key]"></span>
                                <span class="flex items-center gap-1">
                                    <button type="button" @click="moveColumn(key, -1)" :disabled="index === 0" :aria-label="`Move ${columnLabels[key]} up`" class="admin-column-order-button" title="Move up">↑</button>
                                    <button type="button" @click="moveColumn(key, 1)" :disabled="index === columnOrder.length - 1" :aria-label="`Move ${columnLabels[key]} down`" class="admin-column-order-button" title="Move down">↓</button>
                                </span>
                            </li>
                        </template>
                    </ol>
                </div>
                <p class="text-xs leading-5 text-zinc-500 md:col-span-2">Your column selection and order are saved in this browser. Sort order and page size are included when you save the default view.</p>
            </div>
        </section>

        {{-- Mobile and tablet cards --}}
        <section class="space-y-3 2xl:hidden" aria-label="Client submissions">
            @forelse ($submissions as $submission)
                @php($shareLink = $submission->preferredShareLink())
                <article class="admin-submission-card admin-page-enter rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5" style="--row-index: {{ $loop->index }}">
                    <div class="flex items-start justify-between gap-3">
                        <div class="min-w-0">
                            <div class="flex flex-wrap items-center gap-2">
                                <input type="checkbox" x-model="selectedIds" value="{{ $submission->id }}" class="admin-row-select" aria-label="Select {{ $submission->business_name ?: 'unnamed brief' }}">
                                <h2 class="break-words text-base font-bold text-zinc-950">{{ $submission->business_name ?: '(no name)' }}</h2>
                                @if ($submission->status === 'submitted')
                                    <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"><span class="size-1.5 rounded-full bg-emerald-500"></span>Submitted</span>
                                @else
                                    <span class="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600"><span class="size-1.5 rounded-full bg-zinc-400"></span>Draft</span>
                                @endif
                            </div>
                            <p class="mt-1 truncate text-sm text-zinc-600">{{ $submission->industry ?: 'Industry not set' }}</p>
                        </div>
                        <a href="{{ route('admin.submissions.show', $submission) }}" class="admin-button-view shrink-0">View brief <span aria-hidden="true">→</span></a>
                    </div>

                    <div class="mt-4 grid grid-cols-1 gap-3 rounded-xl bg-zinc-50/80 p-3 sm:grid-cols-2">
                        <div class="min-w-0">
                            <p class="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">Contact</p>
                            <p class="mt-1 break-words text-xs leading-5 text-zinc-700">{{ $submission->contactSummary() ?: 'No contact added' }}</p>
                        </div>
                        <div class="flex items-end justify-between gap-3 sm:justify-end">
                            <div>
                                <p class="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">Files</p>
                                <p class="mt-1 text-sm font-bold {{ $submission->attachments_count > 0 ? 'text-amber-800' : 'text-zinc-500' }}">{{ $submission->attachments_count }}</p>
                            </div>
                            <div class="text-right">
                                <p class="text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-400">Date · Iraq time</p>
                                <p class="mt-1 text-xs font-semibold text-zinc-700">{{ optional($submission->submitted_at?->setTimezone('Asia/Baghdad') ?? $submission->created_at?->setTimezone('Asia/Baghdad'))->format('M j, Y') }}</p>
                            </div>
                        </div>
                    </div>

                    <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4 pb-1">
                        @if ($shareLink)
                            <button type="button" data-share-url="{{ $shareLink->shareUrl() }}" @click="copyLink($el.dataset.shareUrl, $el)" class="admin-button-secondary admin-copy-button whitespace-nowrap">
                                <svg data-copy-icon class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4"/></svg>
                                <svg data-copy-spinner hidden class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" class="opacity-25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3"/></svg>
                                <span data-copy-label>Copy link</span>
                            </button>
                        @endif
                        <a href="{{ route('admin.submissions.links', $submission) }}#create-link" class="admin-button-primary whitespace-nowrap"><span aria-hidden="true">+</span> Create link</a>
                        <a href="{{ route('admin.submissions.links', $submission) }}" class="admin-button-secondary whitespace-nowrap">Manage links</a>
                        <button type="button" @click="confirmDelete(@js($submission->id), @js($submission->business_name ?: '(no name)'))" class="admin-icon-danger" aria-label="Delete {{ $submission->business_name ?: 'unnamed brief' }}" title="Delete brief">
                            <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg>
                        </button>
                    </div>
                </article>
            @empty
                <div class="rounded-2xl border border-dashed border-zinc-300 bg-white px-5 py-12 text-center">
                    <span class="mx-auto flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-800"><svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v6h6M9 14h6m-6 4h6"/></svg></span>
                    <h2 class="mt-4 text-base font-bold text-zinc-900">No briefs match these filters</h2>
                    <p class="mt-1 text-sm text-zinc-500">Clear the filters or create a new private client link.</p>
                    <a href="{{ route('admin.submissions.index') }}" class="admin-button-secondary mt-4">Clear filters</a>
                </div>
            @endforelse
        </section>

        {{-- Wide-screen table --}}
        <section class="admin-page-enter hidden overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm shadow-zinc-950/[0.025] 2xl:block" aria-label="Client submissions">
            <div class="w-full min-w-0">
                <table data-submissions-table class="admin-submissions-table w-full min-w-0 text-left text-sm">
                    <colgroup>
                        <col data-column="select" style="width: 3%">
                        <col data-column="status">
                        <col data-column="business">
                        <col data-column="industry">
                        <col data-column="contact">
                        <col data-column="date">
                        <col data-column="files">
                        <col data-column="email">
                        <col data-column="phone">
                        <col data-column="website">
                        <col data-column="actions" style="width: 23%">
                    </colgroup>
                    <thead>
                        <tr class="border-b border-zinc-200 bg-zinc-50/90 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
                            <th data-column="select" class="px-2 py-4"><input type="checkbox" @click.prevent="togglePage()" :checked="pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id))" aria-label="Select all briefs on this page" class="admin-row-select"></th>
                            <th data-column="status" class="px-3 py-4">Status</th>
                            <th data-column="business" class="px-3 py-4">Business</th>
                            <th data-column="industry" class="px-3 py-4">Industry</th>
                            <th data-column="contact" class="px-3 py-4">Contact</th>
                            <th data-column="date" class="px-3 py-4">Date · Iraq time</th>
                            <th data-column="files" class="px-3 py-4 text-center">Files</th>
                            <th data-column="email" class="px-3 py-4">Email</th>
                            <th data-column="phone" class="px-3 py-4">Phone</th>
                            <th data-column="website" class="px-3 py-4">Website</th>
                            <th data-column="actions" class="px-2 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-zinc-100">
                        @forelse ($submissions as $submission)
                            @php($shareLink = $submission->preferredShareLink())
                            <tr class="admin-submission-row" style="--row-index: {{ $loop->index }}">
                                <td data-column="select" class="px-2 py-4"><input type="checkbox" x-model="selectedIds" value="{{ $submission->id }}" class="admin-row-select" aria-label="Select {{ $submission->business_name ?: 'unnamed brief' }}"></td>
                                <td data-column="status" class="px-3 py-4">
                                    @if ($submission->status === 'submitted')
                                        <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800"><span class="size-1.5 rounded-full bg-emerald-500"></span>Submitted</span>
                                    @else
                                        <span class="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600"><span class="size-1.5 rounded-full bg-zinc-400"></span>Draft</span>
                                    @endif
                                </td>
                                <td data-column="business" class="min-w-0 px-3 py-4"><a href="{{ route('admin.submissions.show', $submission) }}" class="group block min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-amber-600"><p class="break-words font-bold text-zinc-950 group-hover:text-amber-800">{{ $submission->business_name ?: '(no name)' }}</p><span class="sr-only">View brief</span></a></td>
                                <td data-column="industry" class="min-w-0 break-words px-3 py-4 text-zinc-700">{{ $submission->industry ?: '—' }}</td>
                                <td data-column="contact" class="min-w-0 break-words px-3 py-4"><p class="line-clamp-3 text-xs leading-5 text-zinc-600">{{ $submission->contactSummary() ?: 'No contact added' }}</p></td>
                                <td data-column="date" class="whitespace-nowrap px-3 py-4 text-xs font-medium text-zinc-600">{{ optional($submission->submitted_at?->setTimezone('Asia/Baghdad') ?? $submission->created_at?->setTimezone('Asia/Baghdad'))->format('M j, Y') }}</td>
                                <td data-column="files" class="px-3 py-4 text-center"><span class="inline-flex min-w-8 items-center justify-center rounded-lg {{ $submission->attachments_count > 0 ? 'bg-amber-50 text-amber-800' : 'bg-zinc-50 text-zinc-500' }} px-2 py-1 text-xs font-bold">{{ $submission->attachments_count }}</span></td>
                                <td data-column="email" class="min-w-0 break-words px-3 py-4 text-xs text-zinc-700">{{ $submission->email ?: '—' }}</td>
                                <td data-column="phone" class="min-w-0 break-words px-3 py-4 text-xs text-zinc-700">{{ $submission->phone ?: '—' }}</td>
                                <td data-column="website" class="min-w-0 break-all px-3 py-4 text-xs text-zinc-700">{{ $submission->website ?: '—' }}</td>
                                <td data-column="actions" class="px-2 py-4">
                                    <div class="flex flex-nowrap items-center justify-end gap-1 whitespace-nowrap">
                                        @if ($shareLink)
                                            <button type="button" data-share-url="{{ $shareLink->shareUrl() }}" @click="copyLink($el.dataset.shareUrl, $el)" class="admin-button-secondary admin-copy-button flex-nowrap whitespace-nowrap px-2 py-2" title="Copy client link">
                                                <svg data-copy-icon class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4"/></svg>
                                                <svg data-copy-spinner hidden class="size-4 shrink-0 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" class="opacity-25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3"/></svg>
                                                <span data-copy-label>Copy</span>
                                            </button>
                                        @endif
                                        <a href="{{ route('admin.submissions.links', $submission) }}#create-link" class="admin-button-primary flex-nowrap whitespace-nowrap gap-1 px-2 py-2"><span aria-hidden="true">+</span> Create</a>
                                        <a href="{{ route('admin.submissions.links', $submission) }}" class="admin-button-secondary flex-nowrap whitespace-nowrap px-2 py-2">Manage</a>
                                        <button type="button" @click="confirmDelete(@js($submission->id), @js($submission->business_name ?: '(no name)'))" class="admin-icon-danger shrink-0" aria-label="Delete {{ $submission->business_name ?: 'unnamed brief' }}" title="Delete brief"><svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg></button>
                                    </div>
                                </td>
                            </tr>
                        @empty
                            <tr><td colspan="11" class="px-5 py-16 text-center">
                                <span class="mx-auto flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-800"><svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v6h6M9 14h6m-6 4h6"/></svg></span>
                                <h2 class="mt-4 text-base font-bold text-zinc-900">No briefs match these filters</h2><p class="mt-1 text-sm text-zinc-500">Clear your filters or create a new private client link.</p>
                                <a href="{{ route('admin.submissions.index') }}" class="admin-button-secondary mt-4">Clear filters</a>
                            </td></tr>
                        @endforelse
                    </tbody>
                </table>
            </div>
        </section>

        @if ($submissions->hasPages())
            <nav class="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:px-5" aria-label="Pagination">
                <p class="text-xs font-medium text-zinc-500">Page {{ $submissions->currentPage() }} of {{ $submissions->lastPage() }}</p>
                <div>{{ $submissions->links() }}</div>
            </nav>
        @endif

        <footer class="border-t border-zinc-200 pt-5 pb-2 text-center">
            <p class="text-xs text-zinc-400"><a href="https://violakrd.com" target="_blank" rel="noopener" class="transition-colors hover:text-zinc-700">Viola Agency</a> &copy; {{ now('Asia/Baghdad')->format('Y') }}</p>
        </footer>
    </div>
</x-layouts.app>

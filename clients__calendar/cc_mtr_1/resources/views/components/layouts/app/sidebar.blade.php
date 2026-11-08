<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        @include('partials.head')
    </head>
    <body class="viola-admin-shell min-h-[100dvh] min-w-0 bg-white">
        <flux:sidebar sticky stashable class="border-r border-zinc-200 bg-zinc-50">
            <flux:sidebar.toggle class="lg:hidden" icon="x-mark" />
            <a href="{{ route('admin.submissions.index') }}" class="mr-5 flex items-center gap-2">
                <img src="{{ asset('social-brief/Viola-Logo.png') }}" alt="Viola" class="size-7 object-contain">
                <span class="text-sm font-black text-zinc-800">Viola Briefs</span>
            </a>
            <flux:navlist variant="outline">
                <flux:navlist.group heading="Viola" class="grid">
                    <flux:navlist.item icon="squares-2x2" :href="route('admin.submissions.index')" :current="request()->routeIs('admin.submissions.*')">Client Briefs</flux:navlist.item>
                    <flux:navlist.item icon="home" :href="route('brief.home')" class="!text-zinc-900">Invitation page</flux:navlist.item>
                </flux:navlist.group>
            </flux:navlist>
        </flux:sidebar>
        <flux:header class="lg:hidden">
            <flux:sidebar.toggle class="lg:hidden" icon="bars-2" inset="left" />
        </flux:header>
        {{ $slot }}
        @fluxScripts
    </body>
</html>

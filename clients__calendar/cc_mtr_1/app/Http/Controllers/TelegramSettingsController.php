<?php

namespace App\Http\Controllers;

use App\Models\TelegramConfig;
use App\Models\TelegramDelivery;
use App\Models\TelegramDestination;
use App\Models\TelegramEvent;
use App\Models\TelegramSavedTemplate;
use App\Models\User;
use App\Services\TelegramNotifications;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class TelegramSettingsController extends Controller
{
    private function authorizeAdmin(Request $request): void { abort_unless($request->user()->isSuperAdmin(), 403); }

    public function index(Request $request)
    {
        $this->authorizeAdmin($request);
        $config = TelegramConfig::find(1);
        return Inertia::render('Settings/Telegram', [
            'config' => ['enabled' => $config?->enabled ?? false, 'has_token' => (bool) $config?->getRawOriginal('bot_token'),
                'notification_method' => $config?->notification_method ?? 'existing', 'production_destination_ids' => $config?->production_destination_ids ?? [],
                'bot_username' => $config?->bot_username, 'rules' => $config?->rules ?? TelegramConfig::defaults(),
                'max_attempts' => $config?->max_attempts ?? 5, 'delay_seconds' => $config?->delay_seconds ?? 60, 'date_condition' => $config?->date_condition ?? 'any', 'worker_heartbeat' => $config?->worker_heartbeat?->toIso8601String()],
            'changeConfig' => ['combine_changes' => $config?->combine_changes ?? false, 'notify_date' => $config?->notify_date ?? false, 'notify_xam' => $config?->notify_xam ?? false],
            'messageConfig' => ['template' => $config?->message_template ?: \App\Services\TelegramMessageTemplate::DEFAULT,
                'templates' => $config?->message_templates ?: \App\Services\TelegramMessageTemplate::templates($config?->message_template), 'active' => $config?->active_template ?: 'en',
                'defaults' => \App\Services\TelegramMessageTemplate::templates(),
                'silent' => $config?->silent ?? false, 'disable_link_preview' => $config?->disable_link_preview ?? true],
            'destinations' => TelegramDestination::with('savedTemplate:id,name')->orderBy('name')->get(['id', 'name', 'type', 'chat_id', 'thread_id', 'enabled', 'telegram_saved_template_id']),
            'savedTemplates' => TelegramSavedTemplate::orderBy('name')->get(['id', 'name', 'template', 'direction', 'type']),
            'users' => User::orderBy('name')->get(['id', 'name', 'email', 'is_active', 'telegram_usernames']),
            'productionTemplateDefault' => \App\Services\TelegramMessageTemplate::PRODUCTION_DEFAULT,
            'discoveredChats' => session('telegram_discovered_chats', []),
            'counts' => TelegramDelivery::selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status'),
            'deliveries' => TelegramDelivery::with('event:id,kind,payload')->latest('id')->paginate(25)->withQueryString(),
        ]);
    }

    public function update(Request $request)
    {
        $this->authorizeAdmin($request);
        $validated = $request->validate([
            'enabled' => 'required|boolean', 'bot_token' => ['nullable', 'string', 'max:200', 'regex:/^\d{5,}:[A-Za-z0-9_-]{20,}$/'],
            'clear_token' => 'sometimes|boolean', 'max_attempts' => 'required|integer|min:1|max:10',
            'delay_seconds' => 'required|integer|min:0|max:86400',
            'date_condition' => 'sometimes|required|in:any,set,blank',
            'notification_method' => 'sometimes|required|in:existing,production_team',
            'production_destination_ids' => 'sometimes|array|max:100',
            'production_destination_ids.*' => 'integer|distinct|exists:telegram_destinations,id',
            'combine_changes' => 'sometimes|boolean', 'notify_date' => 'sometimes|boolean', 'notify_xam' => 'sometimes|boolean',
            'message_template' => 'sometimes|required|string|max:3000', 'silent' => 'sometimes|boolean', 'disable_link_preview' => 'sometimes|boolean',
            'active_template' => 'sometimes|required|in:en,ku,ar',
            'message_templates' => 'sometimes|required|array:en,ku,ar',
            'message_templates.en' => 'required_with:message_templates|array:text,direction',
            'message_templates.ku' => 'required_with:message_templates|array:text,direction',
            'message_templates.ar' => 'required_with:message_templates|array:text,direction',
            'message_templates.*.text' => 'required|string|max:3000',
            'message_templates.*.direction' => 'required|in:ltr,rtl',
            'rules' => 'required|array:editing,posted,cancelled',
            'rules.editing' => 'required|in:off,both,checked,unchecked', 'rules.posted' => 'required|in:off,both,checked,unchecked', 'rules.cancelled' => 'required|in:off,both,checked,unchecked',
        ]);
        $config = TelegramConfig::find(1) ?? new TelegramConfig(['id' => 1]);
        if (!empty($validated['clear_token'])) {
            $config->bot_token = null;
            $config->bot_username = null;
        } elseif (!empty($validated['bot_token'])) {
            $config->bot_token = $validated['bot_token'];
            $config->bot_username = null;
        }
        $method = $validated['notification_method'] ?? $config->notification_method ?? 'existing';
        $selectedIds = $validated['production_destination_ids'] ?? $config->production_destination_ids ?? [];
        $hasDestination = $method === 'production_team'
            ? TelegramDestination::whereIn('id', $selectedIds)->where('enabled', true)->exists()
            : TelegramDestination::where('enabled', true)->exists();
        if ($validated['enabled'] && (!$config->bot_token || !$hasDestination)) {
            throw ValidationException::withMessages(['enabled' => 'Save a bot token and at least one enabled destination before enabling notifications.']);
        }
        if (isset($validated['message_template'])) $this->validateTemplate($validated['message_template']);
        foreach ($validated['message_templates'] ?? [] as $template) $this->validateTemplate($template['text']);
        $config->fill(array_intersect_key($validated, array_flip(['enabled', 'rules', 'max_attempts', 'delay_seconds', 'date_condition', 'notification_method', 'production_destination_ids', 'combine_changes', 'notify_date', 'notify_xam', 'message_template', 'message_templates', 'active_template', 'silent', 'disable_link_preview'])))->save();
        return back()->with('success', 'Telegram configuration saved. Bot token is never returned to your browser.');
    }

    public function verify(Request $request, TelegramNotifications $telegram)
    {
        $this->authorizeAdmin($request);
        $config = TelegramConfig::find(1);
        if (!$config?->bot_token) throw ValidationException::withMessages(['bot_token' => 'Save the bot token first.']);
        $result = $telegram->request($config->bot_token, 'getMe');
        if (!$result['ok']) return back()->with('error', $result['error']);
        $username = $result['result']['username'] ?? null;
        $config->update(['bot_username' => $username]);
        return back()->with('success', 'Connected to Telegram bot'.($username ? ' @'.$username : '').'.');
    }

    public function discover(Request $request, TelegramNotifications $telegram)
    {
        $this->authorizeAdmin($request);
        $config = TelegramConfig::find(1);
        if (!$config?->bot_token) throw ValidationException::withMessages(['bot_token' => 'Save the bot token first.']);
        $webhook = $telegram->request($config->bot_token, 'getWebhookInfo');
        if (!$webhook['ok']) return back()->with('error', $webhook['error']);
        if (!empty($webhook['result']['url'])) {
            return back()->with('error', 'This bot already uses a webhook. It has not been changed. Enter the group chat ID manually or use a dedicated bot for chat discovery.');
        }
        // No offset: do not acknowledge/drop updates or alter existing bot setup.
        $updates = $telegram->request($config->bot_token, 'getUpdates', ['limit' => 100, 'timeout' => 0]);
        if (!$updates['ok']) return back()->with('error', 'Could not discover chats. Verify the bot connection and try again.');
        $chats = [];
        foreach ($updates['result'] as $update) {
            $chat = $update['message']['chat'] ?? $update['channel_post']['chat'] ?? $update['my_chat_member']['chat'] ?? null;
            if (!$chat || !in_array($chat['type'] ?? '', ['private', 'group', 'supergroup', 'channel'])) continue;
            $id = (string) $chat['id'];
            $chats[$id] = ['chat_id' => $id, 'name' => \Illuminate\Support\Str::limit($chat['title'] ?? $chat['first_name'] ?? $chat['username'] ?? 'Telegram chat', 95, ''),
                'type' => $chat['type'] === 'supergroup' ? 'group' : $chat['type']];
        }
        return back()->with('telegram_discovered_chats', array_slice(array_values($chats), 0, 20))
            ->with('success', $chats ? 'Recent chats found. Choose Use chat, then save the destination.' : 'No recent chats found. Add the bot to your group and send /start@'.$config->bot_username.', then discover again.');
    }

    private function validateTemplate(string $template): void
    {
        if (substr_count($template, '```') % 2 !== 0) throw ValidationException::withMessages(['message_template' => 'Close each code/table block with three backticks.']);
        preg_match_all('/\{\{([a-z_]+)\}\}/', $template, $matches);
        $valid = array_keys(app(\App\Services\TelegramMessageTemplate::class)->values([]));
        if (array_diff($matches[1], $valid)) throw ValidationException::withMessages(['message_template' => 'Unknown placeholder. Use the placeholder buttons in the editor.']);
        if (mb_strlen(strip_tags(app(\App\Services\TelegramMessageTemplate::class)->render($template, app(\App\Services\TelegramMessageTemplate::class)->sample()))) > 4096) {
            throw ValidationException::withMessages(['message_template' => 'The message preview exceeds 4096 characters. Shorten the template.']);
        }
    }

    public function saveTemplate(Request $request, ?TelegramSavedTemplate $template = null)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', \Illuminate\Validation\Rule::unique('telegram_saved_templates', 'name')->ignore($template?->id)],
            'template' => 'required|string|max:3000',
            'direction' => 'required|in:ltr,rtl',
            'type' => 'sometimes|required|in:text,graphic,text_logo',
        ]);
        $this->validateTemplate($data['template']);
        $saved = $template ?? new TelegramSavedTemplate();
        $saved->fill($data)->save();
        return back()->with('success', 'Telegram template saved. Assign it to a destination to use it.');
    }

    public function destroyTemplate(Request $request, TelegramSavedTemplate $template)
    {
        $this->authorizeAdmin($request);
        $template->delete();
        return back()->with('success', 'Saved template removed. Assigned destinations now use their method default.');
    }

    public function assignTemplate(Request $request, TelegramSavedTemplate $template)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate([
            'destination_ids' => 'required|array|min:1|max:100',
            'destination_ids.*' => 'required|integer|distinct|exists:telegram_destinations,id',
        ]);
        TelegramDestination::whereIn('id', $data['destination_ids'])
            ->update(['telegram_saved_template_id' => $template->id]);
        return back()->with('success', 'Template assigned to selected Telegram destinations.');
    }

    public function saveUserUsernames(Request $request, User $user)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate([
            'telegram_usernames' => 'present|array|max:10',
            'telegram_usernames.*' => ['string', 'regex:/^@[A-Za-z][A-Za-z0-9_]{4,31}$/', 'distinct'],
        ]);
        $user->update(['telegram_usernames' => array_values(array_unique($data['telegram_usernames']))]);
        return back()->with('success', 'Telegram usernames updated for '.$user->name.'.');
    }

    public function clearUserAssignments(Request $request)
    {
        $this->authorizeAdmin($request);
        $request->validate(['confirmed' => 'required|accepted']);
        User::query()->update(['telegram_usernames' => json_encode([])]);
        return back()->with('success', 'All Telegram username assignments cleared. Website accounts were kept.');
    }

    public function bulkAddUserUsernames(Request $request)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate([
            'user_ids' => 'required|array|min:1|max:500',
            'user_ids.*' => 'required|integer|distinct|exists:users,id',
            'telegram_usernames' => 'required|array|min:1|max:10',
            'telegram_usernames.*' => ['required', 'string', 'regex:/^@[A-Za-z][A-Za-z0-9_]{4,31}$/', 'distinct'],
        ]);
        $users = User::whereIn('id', $data['user_ids'])->get();
        foreach ($users as $user) {
            $merged = array_unique(array_merge($user->telegram_usernames ?? [], $data['telegram_usernames']));
            if (count($merged) > 10) {
                throw ValidationException::withMessages([
                    'telegram_usernames' => $user->name.' would have more than 10 usernames. Remove some current usernames or select fewer usernames.',
                ]);
            }
        }
        DB::transaction(function () use ($users, $data) {
            foreach ($users as $user) {
                $user->update(['telegram_usernames' => array_values(array_unique(array_merge($user->telegram_usernames ?? [], $data['telegram_usernames'])))]);
            }
        });
        return back()->with('success', 'Telegram usernames added to '.$users->count().' selected users. Existing usernames were kept.');
    }

    public function preview(Request $request)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate(['message_template' => 'required|string|max:3000', 'language' => 'sometimes|in:en,ku,ar', 'direction' => 'sometimes|in:ltr,rtl']);
        $this->validateTemplate($data['message_template']);
        if (in_array($request->input('type'), ['graphic', 'text_logo'], true)) {
            $renderer = app(\App\Services\TelegramMessageTemplate::class);
            $payload = $renderer->sample();
            $client = \App\Models\Client::where('is_active', true)->whereNotNull('main_logo_path')->orderBy('name')->first();
            if ($client) { $payload['client_id'] = $client->id; $payload['client'] = $client->name; }
            $graphic = app(\App\Services\TelegramGraphicTemplate::class);
            $banner = $request->input('type') === 'text_logo';
            $bytes = $banner ? $graphic->banner($payload) : $graphic->render($payload, $data['message_template']);
            return response()->json(['image' => 'data:image/png;base64,'.base64_encode($bytes), 'html' => $banner ? $renderer->render($data['message_template'], $payload) : '']);
        }
        $renderer = app(\App\Services\TelegramMessageTemplate::class);
        return response()->json(['html' => $renderer->render($data['message_template'], array_merge($renderer->sample(), array_intersect_key($data, array_flip(['language', 'direction']))))]);
    }

    public function templateTest(Request $request, TelegramDestination $destination, TelegramNotifications $telegram)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate(['message_template' => 'required|string|max:3000', 'language' => 'sometimes|in:en,ku,ar', 'direction' => 'sometimes|in:ltr,rtl', 'type' => 'sometimes|in:text,graphic,text_logo']);
        $this->validateTemplate($data['message_template']);
        $config = TelegramConfig::find(1);
        if (!$config?->bot_token || !$destination->enabled) throw ValidationException::withMessages(['message_template' => 'Save a bot token and enable the destination first.']);
        DB::transaction(function () use ($data, $config, $destination, $telegram) {
            $payload = app(\App\Services\TelegramMessageTemplate::class)->sample();
            $payload['message_template'] = $data['message_template'];
            $payload['template_type'] = $data['type'] ?? 'text';
            $payload['language'] = $data['language'] ?? 'en';
            $payload['direction'] = $data['direction'] ?? 'ltr';
            $payload['silent'] = $config->silent;
            $payload['disable_link_preview'] = $config->disable_link_preview;
            $event = TelegramEvent::create(['kind' => 'test', 'payload' => $payload]);
            $telegram->enqueue($event, $destination);
            DB::afterCommit(fn () => \Illuminate\Support\defer(fn () => \Illuminate\Support\Facades\Artisan::call('telegram:deliver', ['--limit' => 5])));
        });
        return back()->with('success', 'Sample template message queued. No production row was changed.');
    }

    public function destination(Request $request, ?TelegramDestination $destination = null)
    {
        $this->authorizeAdmin($request);
        $data = $request->validate(['name' => 'required|string|max:100', 'type' => 'required|in:private,group,channel',
            'chat_id' => ['required', 'string', 'max:80', 'regex:/^(?:-?[1-9]\d*|@[A-Za-z][A-Za-z0-9_]{4,})$/'],
            'thread_id' => 'nullable|integer|min:1|max:2147483647', 'enabled' => 'required|boolean',
            'telegram_saved_template_id' => 'nullable|integer|exists:telegram_saved_templates,id']);
        $data['thread_id'] = (int) ($data['thread_id'] ?? 0);
        if ($data['type'] === 'private' && !preg_match('/^[1-9]\d*$/', $data['chat_id'])) {
            throw ValidationException::withMessages(['chat_id' => 'Private messages need a numeric user chat ID. The user must first start the bot.']);
        }
        $match = TelegramDestination::withTrashed()->where('chat_id', $data['chat_id'])->where('thread_id', $data['thread_id'])->first();
        if ($match && (!$destination || $match->id !== $destination->id)) {
            if ($match->trashed() && !$destination) { $match->restore(); $destination = $match; }
            else throw ValidationException::withMessages(['chat_id' => 'This destination and topic already exist.']);
        }
        $destination ? $destination->update($data) : TelegramDestination::create($data);
        return back()->with('success', 'Telegram destination saved.');
    }

    public function destroy(Request $request, TelegramDestination $destination)
    {
        $this->authorizeAdmin($request);
        $destination->update(['enabled' => false]);
        $destination->delete();
        TelegramDelivery::where('telegram_destination_id', $destination->id)->where('status', 'pending')->update(['status' => 'cancelled', 'last_error' => 'Destination removed.']);
        return back()->with('success', 'Destination removed; existing delivery history is preserved.');
    }

    public function test(Request $request, TelegramDestination $destination, TelegramNotifications $telegram)
    {
        $this->authorizeAdmin($request);
        $config = TelegramConfig::find(1);
        if (!$config?->bot_token || !$destination->enabled) throw ValidationException::withMessages(['enabled' => 'Save the bot token and enable this destination before sending a test.']);
        DB::transaction(function () use ($request, $destination, $telegram) {
            $event = TelegramEvent::create(['kind' => 'test', 'payload' => ['test' => 'Requested by '.$request->user()->name.' at '.now()->timezone('Asia/Baghdad')->format('Y-m-d H:i:s').' (Asia/Baghdad)']]);
            $telegram->enqueue($event, $destination);
            DB::afterCommit(fn () => \Illuminate\Support\defer(fn () => \Illuminate\Support\Facades\Artisan::call('telegram:deliver', ['--limit' => 5])));
        });
        return back()->with('success', 'Test message queued. Check delivery logs after the next worker run.');
    }

    public function retry(Request $request, TelegramDelivery $delivery)
    {
        $this->authorizeAdmin($request);
        abort_unless($delivery->status === 'failed', 409, 'Only failed deliveries can be retried.');
        $delivery->update(['status' => 'pending', 'attempts' => 0, 'available_at' => now(), 'last_error' => null, 'claimed_at' => null]);
        return back()->with('success', 'Failed notification queued for retry.');
    }
}

<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\Role;
use App\Models\User;
use App\Models\TelegramConfig;
use App\Models\TelegramDelivery;
use App\Models\TelegramDestination;
use App\Models\TelegramEvent;
use App\Services\TelegramNotifications;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TelegramNotificationsTest extends TestCase
{
    use RefreshDatabase;
    private const FAKE_TOKEN = '123456:TEST_TOKEN_NOT_A_REAL_BOT_TOKEN';

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
    }

    private function admin(): User
    {
        $user = User::factory()->create();
        $user->roles()->attach(Role::firstOrCreate(['slug' => 'super-admin'], ['name' => 'Super Admin']));
        return $user;
    }

    private function setupBot(): TelegramDestination
    {
        TelegramConfig::find(1)->update(['enabled' => true, 'bot_token' => self::FAKE_TOKEN, 'rules' => TelegramConfig::defaults(), 'delay_seconds' => 0]);
        return TelegramDestination::create(['name' => 'Test group', 'type' => 'group', 'chat_id' => '-100123456', 'thread_id' => 0, 'enabled' => true]);
    }

    private function saveRow(Client $client, array $attributes = [])
    {
        return $this->put('/production-team/'.$client->id.'/entries/1', array_merge([
            'month' => '2026-10', 'recording_name' => 'Shoot [A] * B', 'recorded_at' => '2026-10-13',
            'editing' => false, 'posted' => false, 'cancelled' => false, 'notes' => '', 'version' => 0,
        ], $attributes));
    }

    public function test_token_is_encrypted_hidden_and_settings_are_admin_only(): void
    {
        $this->setupBot();
        $stored = DB::table('telegram_configs')->value('bot_token');
        $this->assertNotSame(self::FAKE_TOKEN, $stored);
        $this->assertSame(self::FAKE_TOKEN, TelegramConfig::find(1)->bot_token);
        $this->assertArrayNotHasKey('bot_token', TelegramConfig::find(1)->toArray());
        $user = User::factory()->create();
        $this->actingAs($user)->get('/settings/telegram')->assertForbidden();
        $this->put('/settings/telegram', [])->assertForbidden();
        $this->post('/settings/telegram/verify')->assertForbidden();
        $response = $this->actingAs($this->admin())->get('/settings/telegram');
        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page->component('Settings/Telegram')->where('config.has_token', true)->missing('config.bot_token'));
        $response->assertDontSee(self::FAKE_TOKEN);
    }

    public function test_only_real_status_changes_queue_after_successful_save_and_no_network_is_used(): void
    {
        Http::fake();
        $this->setupBot();
        TelegramConfig::find(1)->update(['delay_seconds' => 60]);
        TelegramDestination::create(['name' => 'Disabled', 'type' => 'private', 'chat_id' => '321', 'enabled' => false]);
        $client = Client::create(['name' => 'Client_[A]', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client)->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 0);
        $this->saveRow($client, ['editing' => true, 'posted' => true, 'version' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
        $this->assertDatabaseCount('telegram_deliveries', 1);
        $this->assertCount(2, TelegramEvent::first()->payload['changes']);
        $this->saveRow($client, ['editing' => true, 'posted' => true, 'recording_name' => 'Text-only edit', 'version' => 2])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
        $this->saveRow($client, ['version' => 0])->assertSessionHasErrors('version');
        $this->assertDatabaseCount('telegram_events', 1);
        Http::assertNothingSent();
    }

    public function test_selectable_rules_and_pausing_are_respected(): void
    {
        $this->setupBot();
        TelegramConfig::find(1)->update(['delay_seconds' => 60, 'rules' => ['editing' => 'checked', 'posted' => 'off', 'cancelled' => 'unchecked']]);
        $client = Client::create(['name' => 'Rules', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true, 'posted' => true, 'cancelled' => true])->assertSessionHasNoErrors();
        $this->assertSame(['editing'], array_keys(TelegramEvent::first()->payload['changes']));
        $this->saveRow($client, ['version' => 1])->assertSessionHasNoErrors();
        $this->assertSame(['cancelled'], array_keys(TelegramEvent::latest('id')->first()->payload['changes']));
        TelegramConfig::find(1)->update(['enabled' => false]);
        $this->saveRow($client, ['editing' => true, 'version' => 2])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 2);
    }

    public function test_worker_sends_escaped_markdown_and_does_not_resend_successes(): void
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 7]])]);
        $this->setupBot();
        $client = Client::create(['name' => 'A_[B]!', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('telegram_deliveries', ['status' => 'sent', 'attempts' => 1]);
        $this->artisan('telegram:deliver')->assertSuccessful();
        $this->assertDatabaseHas('telegram_deliveries', ['status' => 'sent', 'attempts' => 1]);
        Http::assertSent(fn ($request) => $request['parse_mode'] === 'MarkdownV2' && str_contains($request['text'], 'A\\_\\[B\\]\\!') && str_contains($request['text'], 'Asia/Baghdad'));
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertSentCount(1);
    }

    public function test_retries_rate_limits_and_permanent_errors_do_not_leak_tokens(): void
    {
        Http::fake(['api.telegram.org/*' => Http::sequence()->push(['ok' => false, 'error_code' => 429, 'description' => self::FAKE_TOKEN, 'parameters' => ['retry_after' => 180]], 429)->push(['ok' => false, 'error_code' => 403], 403)]);
        $this->setupBot();
        $client = Client::create(['name' => 'Retry', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['posted' => true])->assertSessionHasNoErrors();
        $this->artisan('telegram:deliver')->assertSuccessful();
        $delivery = TelegramDelivery::first();
        $this->assertSame('pending', $delivery->status);
        $this->assertGreaterThanOrEqual(now()->addSeconds(175)->timestamp, $delivery->available_at->timestamp);
        $this->assertStringNotContainsString(self::FAKE_TOKEN, $delivery->last_error);
        $delivery->update(['available_at' => now()->subSecond()]);
        $this->artisan('telegram:deliver')->assertSuccessful();
        $this->assertSame('failed', $delivery->fresh()->status);
        $this->post('/settings/telegram/deliveries/'.$delivery->id.'/retry')->assertSessionHasNoErrors();
        $this->assertSame(0, $delivery->fresh()->attempts);
    }

    public function test_destination_controls_validation_and_removal_preserve_logs(): void
    {
        $destination = $this->setupBot();
        $this->actingAs($this->admin());
        $this->post('/settings/telegram/destinations', ['name' => 'Duplicate', 'type' => 'group', 'chat_id' => $destination->chat_id, 'enabled' => true])->assertSessionHasErrors('chat_id');
        $this->post('/settings/telegram/destinations', ['name' => 'Private', 'type' => 'private', 'chat_id' => '@username', 'enabled' => true])->assertSessionHasErrors('chat_id');
        $this->post('/settings/telegram/destinations/'.$destination->id.'/test')->assertSessionHasNoErrors();
        $this->delete('/settings/telegram/destinations/'.$destination->id)->assertSessionHasNoErrors();
        $this->assertDatabaseHas('telegram_deliveries', ['status' => 'cancelled']);
        $this->assertSoftDeleted($destination);
        $this->assertDatabaseCount('telegram_events', 1);
    }

    public function test_config_can_rotate_token_without_exposing_it_and_requires_destinations(): void
    {
        $this->actingAs($this->admin());
        $settings = ['enabled' => true, 'bot_token' => self::FAKE_TOKEN, 'rules' => TelegramConfig::defaults(), 'max_attempts' => 5, 'delay_seconds' => 60];
        $this->put('/settings/telegram', $settings)->assertSessionHasErrors('enabled');
        $this->assertNull(TelegramConfig::find(1)->bot_token);
        $this->put('/settings/telegram', array_merge($settings, ['enabled' => false]))->assertSessionHasNoErrors();
        $this->assertSame(self::FAKE_TOKEN, TelegramConfig::find(1)->bot_token);
        $this->put('/settings/telegram', array_merge($settings, ['enabled' => false, 'bot_token' => '', 'clear_token' => true]))->assertSessionHasNoErrors();
        $this->assertNull(TelegramConfig::find(1)->bot_token);
    }

    public function test_custom_delay_does_not_send_early_and_worker_sends_when_due(): void
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 1]])]);
        $this->setupBot();
        TelegramConfig::find(1)->update(['delay_seconds' => 75]);
        $client = Client::create(['name' => 'Delayed', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true])->assertSessionHasNoErrors();
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertNothingSent();
        $this->travel(76)->seconds();
        $this->artisan('telegram:deliver')->assertSuccessful();
        $this->assertDatabaseHas('telegram_deliveries', ['status' => 'sent']);
    }

    public function test_explicit_tests_work_while_paused_without_sending_production_backlog(): void
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 1]])]);
        $destination = $this->setupBot();
        TelegramConfig::find(1)->update(['delay_seconds' => 60]);
        $client = Client::create(['name' => 'Paused', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true])->assertSessionHasNoErrors();
        TelegramDelivery::query()->update(['available_at' => now()->subSecond()]);
        TelegramConfig::find(1)->update(['enabled' => false]);
        $this->post('/settings/telegram/destinations/'.$destination->id.'/test')->assertSessionHasNoErrors();
        $this->assertSame('pending', TelegramDelivery::orderBy('id')->first()->status);
        $this->assertSame('sent', TelegramDelivery::latest('id')->first()->status);
        Http::assertSentCount(1);
    }

    public function test_template_renderer_supports_formatting_tables_and_escapes_dynamic_values(): void
    {
        $renderer = app(\App\Services\TelegramMessageTemplate::class);
        $sample = $renderer->sample();
        $sample['client'] = '<script>alert(1)</script> *unsafe*';
        $html = $renderer->render('*{{client}}*\n_Italic_ __Underline__ ~~Strike~~ ||Spoiler|| `Code`\n```' . "\nEdited | {{edited}}\n" . '```', $sample);
        $this->assertStringNotContainsString('<script>', $html);
        $this->assertStringContainsString('&lt;script&gt;', $html);
        $this->assertStringContainsString('*unsafe*', $html);
        $this->assertStringContainsString('<i>Italic</i>', $html);
        $this->assertStringContainsString('<u>Underline</u>', $html);
        $this->assertStringContainsString('<pre>Edited | ✅ Checked</pre>', $html);
        $this->assertStringContainsString('<code>Code</code>', $html);
    }

    public function test_saved_template_is_snapshotted_and_delivery_options_are_respected(): void
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 1]])]);
        $this->setupBot();
        TelegramConfig::find(1)->update(['delay_seconds' => 15, 'message_template' => '*{{client}}*\n{{changes}}', 'silent' => true, 'disable_link_preview' => false]);
        $client = Client::create(['name' => 'A&B', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true])->assertSessionHasNoErrors();
        TelegramConfig::find(1)->update(['message_template' => 'Different']);
        $this->travel(16)->seconds();
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertSent(fn ($request) => $request['parse_mode'] === 'HTML' && str_contains($request['text'], '<b>A&amp;B</b>') && $request['disable_notification'] === true && $request['link_preview_options']['is_disabled'] === false);
    }

    public function test_preview_validates_templates_and_discovery_does_not_overwrite_webhooks(): void
    {
        $this->setupBot();
        $this->actingAs($this->admin());
        $this->postJson('/settings/telegram/preview', ['message_template' => '*{{client}}*'])->assertOk()->assertJsonFragment(['html' => '<b>Example client</b>']);
        $this->postJson('/settings/telegram/preview', ['message_template' => '{{unknown}}'])->assertUnprocessable();
        $this->postJson('/settings/telegram/preview', ['message_template' => '```open'])->assertUnprocessable();
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['url' => 'https://example.com/existing-webhook']])]);
        $this->post('/settings/telegram/discover')->assertSessionHas('error');
        Http::assertSentCount(1);
        Http::assertNotSent(fn ($request) => str_contains($request->url(), 'setWebhook'));
    }

    public function test_discovered_group_id_can_be_used_without_consuming_updates(): void
    {
        $this->setupBot();
        Http::fake(['api.telegram.org/*' => Http::sequence()->push(['ok' => true, 'result' => ['url' => '']])->push(['ok' => true, 'result' => [['message' => ['chat' => ['id' => -100555, 'type' => 'supergroup', 'title' => 'Test group']]]]])]);
        $this->actingAs($this->admin())->post('/settings/telegram/discover')->assertSessionHas('telegram_discovered_chats', [['chat_id' => '-100555', 'name' => 'Test group', 'type' => 'group']]);
        Http::assertSent(fn ($request) => str_contains($request->url(), 'getUpdates') && !isset($request['offset']));
    }

    public function test_date_condition_controls_notifications_without_blocking_row_saves(): void
    {
        Http::fake();
        $this->setupBot();
        TelegramConfig::find(1)->update(['delay_seconds' => 15, 'date_condition' => 'set']);
        $client = Client::create(['name' => 'Date condition', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true, 'recorded_at' => null])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 0);
        $this->assertDatabaseHas('production_entries', ['editing' => true, 'recorded_at' => null]);
        // Selecting the date alone does not retroactively notify the earlier change.
        $this->saveRow($client, ['editing' => true, 'version' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 0);
        $this->saveRow($client, ['editing' => false, 'version' => 2])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
        TelegramConfig::find(1)->update(['date_condition' => 'blank']);
        $this->saveRow($client, ['editing' => true, 'version' => 3])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
        $this->saveRow($client, ['editing' => false, 'recorded_at' => '', 'version' => 4])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 2);
        TelegramConfig::find(1)->update(['date_condition' => 'any']);
        $this->saveRow($client, ['editing' => true, 'recorded_at' => null, 'version' => 5])->assertSessionHasNoErrors();
        $this->saveRow($client, ['editing' => false, 'version' => 6])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 4);
        Http::assertNothingSent();
    }

    public function test_admin_can_save_and_validate_date_condition(): void
    {
        $this->setupBot();
        $settings = ['enabled' => true, 'rules' => TelegramConfig::defaults(), 'delay_seconds' => 15, 'max_attempts' => 5, 'date_condition' => 'set'];
        $this->actingAs($this->admin())->put('/settings/telegram', $settings)->assertSessionHasNoErrors();
        $this->get('/settings/telegram')->assertInertia(fn (Assert $page) => $page->where('config.date_condition', 'set'));
        $this->put('/settings/telegram', array_merge($settings, ['date_condition' => 'invalid']))->assertSessionHasErrors('date_condition');
        $this->assertSame('set', TelegramConfig::find(1)->date_condition);
    }

    public function test_language_templates_default_to_english_and_can_be_saved_independently(): void
    {
        $this->setupBot();
        $this->actingAs($this->admin())->get('/settings/telegram')->assertInertia(fn (Assert $page) => $page
            ->where('messageConfig.active', 'en')->where('messageConfig.templates.ku.direction', 'rtl')->where('messageConfig.templates.ar.direction', 'rtl'));
        $templates = \App\Services\TelegramMessageTemplate::templates();
        $templates['ku']['text'] .= "\n📌 تێبینی";
        $settings = ['enabled' => true, 'rules' => TelegramConfig::defaults(), 'delay_seconds' => 15, 'max_attempts' => 5, 'message_templates' => $templates, 'active_template' => 'ku'];
        $this->put('/settings/telegram', $settings)->assertSessionHasNoErrors();
        $this->assertSame($templates, TelegramConfig::find(1)->message_templates);
        $this->assertSame('ku', TelegramConfig::find(1)->active_template);
        $this->put('/settings/telegram', array_merge($settings, ['active_template' => 'bad']))->assertSessionHasErrors('active_template');
        $templates['ar']['direction'] = 'bad';
        $this->put('/settings/telegram', array_merge($settings, ['message_templates' => $templates]))->assertSessionHasErrors('message_templates.ar.direction');
    }

    public function test_language_direction_and_template_are_snapshotted_per_event(): void
    {
        Http::fake();
        $this->setupBot();
        $templates = \App\Services\TelegramMessageTemplate::templates();
        TelegramConfig::find(1)->update(['delay_seconds' => 15, 'message_templates' => $templates, 'active_template' => 'ar']);
        $client = Client::create(['name' => 'عميل <example>', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true])->assertSessionHasNoErrors();
        TelegramConfig::find(1)->update(['active_template' => 'en']);
        $payload = TelegramEvent::first()->payload;
        $this->assertSame('ar', $payload['language']);
        $this->assertSame('rtl', $payload['direction']);
        $message = app(TelegramNotifications::class)->message($payload);
        $this->assertStringStartsWith("\u{200F}", $message['text']);
        $this->assertStringContainsString('تم التعديل', $message['text']);
        $this->assertStringContainsString('&lt;example&gt;', $message['text']);
        foreach (['ku', 'ar'] as $language) {
            $this->postJson('/settings/telegram/preview', ['message_template' => $templates[$language]['text'], 'language' => $language, 'direction' => 'rtl'])->assertOk();
        }
        Http::assertNothingSent();
    }

    public function test_client_status_summary_uses_formatted_date_blank_xam_and_actual_icons(): void
    {
        $renderer = app(\App\Services\TelegramMessageTemplate::class);
        $payload = ['client' => 'Example client', 'recorded_at' => '2026-10-13', 'recording_name' => '', 'statuses' => ['editing' => true, 'posted' => true]];
        $this->assertSame("Client: Example client\nDate: 13 - 10 - 2026\nXAM: ⬜\nEdited: ✅\nPosted: ✅\nCanceled: ⬜", $renderer->render(\App\Services\TelegramMessageTemplate::SUMMARY, $payload));
        $payload['recorded_at'] = null;
        $payload['statuses'] = ['editing' => false, 'posted' => false];
        $this->assertSame("Client: Example client\nDate: ——\nXAM: ⬜\nEdited: ⬜\nPosted: ⬜\nCanceled: ⬜", $renderer->render(\App\Services\TelegramMessageTemplate::SUMMARY, $payload));
        $payload['recording_name'] = 'Filled';
        $payload['statuses']['cancelled'] = true;
        $this->assertStringContainsString("XAM: ✅", $renderer->render(\App\Services\TelegramMessageTemplate::SUMMARY, $payload));
        $this->assertStringContainsString("Canceled: ✅", $renderer->render(\App\Services\TelegramMessageTemplate::SUMMARY, $payload));
    }

    private function setupCombinedBot(): void
    {
        $this->setupBot();
        $templates = \App\Services\TelegramMessageTemplate::templates();
        $templates['en']['text'] = \App\Services\TelegramMessageTemplate::SUMMARY;
        TelegramConfig::find(1)->update(['delay_seconds' => 15, 'combine_changes' => true, 'notify_date' => true, 'notify_xam' => true, 'message_templates' => $templates]);
    }

    public function test_date_text_and_checkbox_changes_restart_countdown_and_send_one_latest_snapshot(): void
    {
        $this->freezeTime();
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 1]])]);
        $this->setupCombinedBot();
        $client = Client::create(['name' => 'Combined', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        // A date selection triggers even without checkbox changes.
        $this->saveRow($client, ['recording_name' => 'Initial name'])->assertSessionHasNoErrors();
        $eventId = TelegramEvent::first()->id;
        $this->travel(10)->seconds();
        $this->saveRow($client, ['recording_name' => 'Finishing the name', 'version' => 1])->assertSessionHasNoErrors();
        $this->travel(10)->seconds();
        $this->saveRow($client, ['recording_name' => 'Final name', 'editing' => true, 'posted' => true, 'cancelled' => true, 'version' => 2])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
        $this->assertDatabaseCount('telegram_deliveries', 1);
        $this->assertSame($eventId, TelegramEvent::first()->id);
        $this->assertSame(now()->addSeconds(15)->timestamp, TelegramDelivery::first()->available_at->timestamp);
        $this->travel(14)->seconds();
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertNothingSent();
        $this->travel(1)->seconds();
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertSent(fn ($request) => str_starts_with($request['text'], "Client: Combined\nDate: 13 - 10 - 2026\nXAM: ✅ ")
            && str_ends_with($request['text'], "\nEdited: ✅\nPosted: ✅\nCanceled: ✅"));
        Http::assertSentCount(1);
        // A later change starts another independent countdown.
        $this->saveRow($client, ['recording_name' => 'Final name', 'editing' => true, 'posted' => false, 'cancelled' => true, 'version' => 3])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 2);
        $this->travel(15)->seconds();
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertSentCount(2);
        Http::assertSent(fn ($request) => str_contains($request['text'], 'Posted: ⬜'));
    }

    public function test_date_changes_trigger_but_clear_and_noop_saves_do_not_start_notifications(): void
    {
        $this->freezeTime();
        Http::fake();
        $this->setupCombinedBot();
        TelegramConfig::find(1)->update(['notify_xam' => false]);
        $client = Client::create(['name' => 'Dates', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['recorded_at' => null])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 0);
        $this->saveRow($client, ['version' => 1])->assertSessionHasNoErrors();
        $due = TelegramDelivery::first()->available_at->timestamp;
        $this->travel(5)->seconds();
        $this->saveRow($client, ['version' => 2])->assertSessionHasNoErrors();
        $this->assertSame($due, TelegramDelivery::first()->available_at->timestamp);
        $this->saveRow($client, ['recorded_at' => '2026-10-14', 'version' => 3])->assertSessionHasNoErrors();
        $this->assertSame(now()->addSeconds(15)->timestamp, TelegramDelivery::first()->available_at->timestamp);
        $this->assertSame('2026-10-14', TelegramEvent::first()->payload['recorded_at']);
        $this->assertSame('', TelegramEvent::first()->payload['row_changes']['recorded_at']['before']);
        $this->saveRow($client, ['version' => 0])->assertSessionHasErrors('version');
        $this->assertDatabaseCount('telegram_events', 1);
        // With required dates, clearing cancels the unattempted batch.
        TelegramConfig::find(1)->update(['date_condition' => 'set']);
        $this->saveRow($client, ['recorded_at' => null, 'version' => 4])->assertSessionHasNoErrors();
        $this->assertSame('cancelled', TelegramDelivery::first()->status);
        $this->assertDatabaseCount('telegram_events', 1);
        $this->saveRow($client, ['recorded_at' => '2026-10-15', 'version' => 5])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 2);
        Http::assertNothingSent();
    }

    public function test_changing_mind_and_typing_updates_the_pending_snapshot_even_without_a_new_trigger(): void
    {
        $this->freezeTime();
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 1]])]);
        $this->setupCombinedBot();
        TelegramConfig::find(1)->update(['notify_date' => false, 'notify_xam' => false, 'rules' => ['editing' => 'checked', 'posted' => 'off', 'cancelled' => 'off']]);
        $client = Client::create(['name' => 'Changed mind', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true])->assertSessionHasNoErrors();
        $this->travel(10)->seconds();
        $this->saveRow($client, ['editing' => false, 'recording_name' => 'Final recording', 'version' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
        $this->assertFalse(TelegramEvent::first()->payload['statuses']['editing']);
        $this->assertFalse(TelegramEvent::first()->payload['changes']['editing']['after']);
        $this->assertSame(now()->addSeconds(15)->timestamp, TelegramDelivery::first()->available_at->timestamp);
        $this->travel(15)->seconds();
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertSentCount(1);
        Http::assertSent(fn ($request) => str_contains($request['text'], 'Edited: ⬜'));
    }

    public function test_combined_batches_are_isolated_by_client_month_and_row(): void
    {
        $this->setupCombinedBot();
        $actor = $this->admin();
        $a = Client::create(['name' => 'A', 'monthly_reels' => 2, 'is_active' => true]);
        $b = Client::create(['name' => 'B', 'monthly_reels' => 1, 'is_active' => true]);
        $after = ['recorded_at' => '2026-10-13', 'recording_name' => 'A', 'editing' => true, 'posted' => false, 'cancelled' => false];
        DB::transaction(function () use ($actor, $a, $b, $after) {
            $service = app(TelegramNotifications::class);
            $service->record($a, $actor, '2026-10', 1, [], $after);
            $service->record($a, $actor, '2026-10', 2, [], $after);
            $service->record($a, $actor, '2026-11', 1, [], $after);
            $service->record($b, $actor, '2026-10', 1, [], $after);
        });
        $this->assertDatabaseCount('telegram_events', 4);
        $this->assertDatabaseCount('telegram_deliveries', 4);
        $this->assertCount(4, TelegramEvent::pluck('merge_key')->unique());
    }

    public function test_attempted_or_partially_delivered_batches_are_never_modified(): void
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => false, 'error_code' => 429, 'parameters' => ['retry_after' => 60]], 429)]);
        $this->setupCombinedBot();
        TelegramDestination::create(['name' => 'Second', 'type' => 'group', 'chat_id' => '-100999', 'enabled' => true]);
        $client = Client::create(['name' => 'Retry isolation', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true])->assertSessionHasNoErrors();
        $initial = TelegramEvent::first()->payload;
        $this->travel(15)->seconds();
        $this->artisan('telegram:deliver')->assertSuccessful();
        $this->assertSame(1, TelegramDelivery::first()->attempts);
        $this->saveRow($client, ['editing' => true, 'posted' => true, 'version' => 1])->assertSessionHasNoErrors();
        $this->assertSame($initial, TelegramEvent::first()->payload);
        $this->assertDatabaseCount('telegram_events', 2);
        $this->assertDatabaseCount('telegram_deliveries', 4);
        $second = TelegramEvent::latest('id')->first();
        TelegramDelivery::where('telegram_event_id', $second->id)->first()->update(['status' => 'sending', 'attempts' => 1, 'claimed_at' => now()]);
        $snapshot = $second->payload;
        $this->saveRow($client, ['cancelled' => true, 'version' => 2])->assertSessionHasNoErrors();
        $this->assertSame($snapshot, $second->fresh()->payload);
        $this->assertDatabaseCount('telegram_events', 3);
    }

    public function test_admin_can_save_combining_and_date_xam_triggers(): void
    {
        $this->setupBot();
        $settings = ['enabled' => true, 'rules' => TelegramConfig::defaults(), 'delay_seconds' => 15, 'max_attempts' => 5, 'combine_changes' => true, 'notify_date' => true, 'notify_xam' => true];
        $this->actingAs($this->admin())->put('/settings/telegram', $settings)->assertSessionHasNoErrors();
        $this->get('/settings/telegram')->assertInertia(fn (Assert $page) => $page->where('changeConfig.combine_changes', true)->where('changeConfig.notify_date', true)->where('changeConfig.notify_xam', true));
        $this->put('/settings/telegram', array_merge($settings, ['combine_changes' => 'invalid']))->assertSessionHasErrors('combine_changes');
    }

    public function test_production_team_method_only_sends_status_changes_to_selected_groups_with_mentions_and_baghdad_times(): void
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 19]])]);
        $destination = $this->setupBot();
        $actor = $this->admin();
        $actor->update(['telegram_usernames' => ['@ahmed_1', '@second_name']]);
        TelegramConfig::find(1)->update(['notification_method' => 'production_team', 'production_destination_ids' => [$destination->id], 'delay_seconds' => 0]);
        $client = Client::create(['name' => 'Shkoy Sha', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($actor);

        $this->saveRow($client, ['recording_name' => 'This video is real-estate reel', 'editing' => true])->assertSessionHasNoErrors();
        $event = TelegramEvent::where('kind', 'production_team')->firstOrFail();
        $this->assertSame(['@ahmed_1', '@second_name'], $event->payload['telegram_usernames']);
        $this->assertNotEmpty($event->payload['status_times']['editing_at']);
        $this->assertDatabaseCount('telegram_deliveries', 1);
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertSent(fn ($request) => str_contains($request['text'], '<b>Client:</b> Shkoy Sha')
            && str_contains($request['text'], '@ahmed_1')
            && !str_contains($request['text'], 'Baghdad')
            && $request['parse_mode'] === 'HTML');

        $this->saveRow($client, ['recording_name' => 'Changed note only', 'editing' => true, 'version' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
    }

    public function test_production_team_method_requires_an_enabled_selected_destination(): void
    {
        $this->setupBot();
        $this->actingAs($this->admin());
        $settings = [
            'enabled' => true, 'rules' => TelegramConfig::defaults(), 'max_attempts' => 5,
            'delay_seconds' => 60, 'notification_method' => 'production_team',
            'production_destination_ids' => [], 'message_template' => \App\Services\TelegramMessageTemplate::DEFAULT,
            'active_template' => 'en', 'message_templates' => \App\Services\TelegramMessageTemplate::templates(),
            'silent' => false, 'disable_link_preview' => true,
        ];
        $this->put('/settings/telegram', $settings)->assertSessionHasErrors('enabled');
        $this->put('/settings/telegram', array_merge($settings, ['enabled' => false]))->assertSessionHasNoErrors();
        $this->assertDatabaseHas('telegram_configs', ['notification_method' => 'production_team']);
    }

    public function test_saved_templates_can_be_assigned_per_destination_and_are_snapshotted_for_both_methods(): void
    {
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 29]])]);
        $destination = $this->setupBot();
        $admin = $this->admin();
        $this->actingAs($admin)->post('/settings/telegram/templates', [
            'name' => 'Production compact',
            'template' => '*{{client}}* · {{edited_row}} · {{user}}',
            'direction' => 'rtl',
        ])->assertSessionHasNoErrors();
        $template = \App\Models\TelegramSavedTemplate::firstOrFail();
        $this->put('/settings/telegram/destinations/'.$destination->id, [
            'name' => $destination->name, 'type' => $destination->type, 'chat_id' => $destination->chat_id,
            'thread_id' => null, 'enabled' => true, 'telegram_saved_template_id' => $template->id,
        ])->assertSessionHasNoErrors();

        $event = TelegramEvent::create(['kind' => 'production_team', 'payload' => [
            'client' => 'Example client', 'actor' => 'Admin', 'statuses' => ['editing' => true],
            'status_times' => ['editing_at' => '2026-10-19 10:15:00'],
        ]]);
        $delivery = app(TelegramNotifications::class)->enqueue($event, $destination->fresh()->load('savedTemplate'));
        $this->assertSame($template->template, $delivery->message_template);
        $this->assertSame('rtl', $delivery->message_direction);

        $template->update(['template' => 'Changed after enqueue']);
        $this->artisan('telegram:deliver')->assertSuccessful();
        Http::assertSent(fn ($request) => str_contains($request['text'], '<b>Example client</b>')
            && !str_contains($request['text'], 'Baghdad')
            && $request['parse_mode'] === 'HTML');
    }

    public function test_admin_can_bulk_add_and_individually_save_user_telegram_mentions(): void
    {
        $admin = $this->admin();
        $first = User::factory()->create(['telegram_usernames' => ['@first_name']]);
        $second = User::factory()->create();

        $this->actingAs($admin)->post('/settings/telegram/users/bulk-usernames', [
            'user_ids' => [$first->id, $second->id],
            'telegram_usernames' => ['@shared_name'],
        ])->assertSessionHasNoErrors();

        $this->assertSame(['@first_name', '@shared_name'], $first->fresh()->telegram_usernames);
        $this->assertSame(['@shared_name'], $second->fresh()->telegram_usernames);

        $this->put('/settings/telegram/users/'.$second->id.'/usernames', [
            'telegram_usernames' => ['@second_name', '@another_name'],
        ])->assertSessionHasNoErrors();
        $this->assertSame(['@second_name', '@another_name'], $second->fresh()->telegram_usernames);

        $this->put('/settings/telegram/users/'.$second->id.'/usernames', [
            'telegram_usernames' => ['not_a_username'],
        ])->assertSessionHasErrors('telegram_usernames.0');
    }

    public function test_xam_timestamp_is_preserved_on_status_only_changes_and_has_no_timezone_label(): void
    {
        $this->setupBot();
        TelegramConfig::find(1)->update(['notification_method' => 'production_team', 'production_destination_ids' => TelegramDestination::pluck('id')->all(), 'delay_seconds' => 60]);
        $client = Client::create(['name' => 'Timestamp client', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->travelTo(\Illuminate\Support\Carbon::parse('2026-10-19 13:00:00', 'Asia/Baghdad'));
        $this->saveRow($client, ['recording_name' => 'Shoot', 'editing' => true])->assertSessionHasNoErrors();
        $first = TelegramEvent::latest('id')->firstOrFail()->payload['xam_changed_at'];
        $this->travel(10)->minutes();
        $this->saveRow($client, ['recording_name' => 'Shoot', 'editing' => true, 'posted' => true, 'version' => 1])->assertSessionHasNoErrors();
        $payload = TelegramEvent::latest('id')->firstOrFail()->payload;
        $this->assertEquals($first, $payload['xam_changed_at']);
        $values = app(\App\Services\TelegramMessageTemplate::class)->values($payload);
        $this->assertStringContainsString('01:00 PM', $values['xam_icon']);
        $this->assertSame('Shoot', $values['xam_note']);
        $this->assertStringNotContainsString('Baghdad', $values['posted_row']);
        $this->travelBack();
    }

    public function test_new_mentions_notifications_preserve_status_timestamps_without_history_appendix(): void
    {
        $destination = $this->setupBot();
        TelegramConfig::find(1)->update(['notification_method' => 'production_team', 'production_destination_ids' => [$destination->id], 'delay_seconds' => 60]);
        $client = Client::create(['name' => 'History client', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['editing' => true])->assertSessionHasNoErrors();
        $original = TelegramEvent::first()->payload;
        $this->travel(5)->minutes();
        $this->saveRow($client, ['editing' => true, 'posted' => true, 'version' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('production_entry_changes', 2);
        $this->assertDatabaseCount('telegram_events', 2);
        $event = TelegramEvent::latest('id')->firstOrFail();
        $this->assertCount(2, $event->payload['audit_history']);
        $message = app(TelegramNotifications::class)->message(array_merge($event->payload, ['_event_kind' => 'production_team']));
        $this->assertStringNotContainsString('Recent change history', $message['text']);
        $this->assertSame(\Carbon\Carbon::parse($original['status_times']['editing_at'])->timestamp, \Carbon\Carbon::parse($event->payload['status_times']['editing_at'])->timestamp);
        $this->assertSame(\Carbon\Carbon::parse($original['xam_changed_at'])->timestamp, \Carbon\Carbon::parse($event->payload['xam_changed_at'])->timestamp);
        $this->assertTrue(TelegramEvent::first()->payload['statuses']['editing']);
        $this->assertFalse(TelegramEvent::first()->payload['statuses']['posted']);
        $this->saveRow($client, ['editing' => true, 'posted' => true, 'version' => 2])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('production_entry_changes', 2);
        $this->travelBack();
    }

    public function test_text_logo_sends_text_first_and_retries_only_banner(): void
    {
        $destination = $this->setupBot();
        $template = \App\Models\TelegramSavedTemplate::create(['name' => 'Text + Logo', 'type' => 'text_logo', 'direction' => 'ltr', 'template' => \App\Services\TelegramGraphicTemplate::DEFAULT]);
        $destination->update(['telegram_saved_template_id' => $template->id]);
        $payload = app(\App\Services\TelegramMessageTemplate::class)->sample();
        $banner = app(\App\Services\TelegramGraphicTemplate::class)->banner($payload);
        $size = getimagesizefromstring($banner);
        $this->assertSame([795, 147], [$size[0], $size[1]]);
        $event = TelegramEvent::create(['kind' => 'production_team', 'payload' => $payload]);
        $delivery = app(TelegramNotifications::class)->enqueue($event, $destination->fresh());
        Http::fake([
            'api.telegram.org/*/sendMessage' => Http::response(['ok' => true, 'result' => ['message_id' => 1]]),
            'api.telegram.org/*/sendPhoto' => Http::sequence()->push(['ok' => false], 503)->push(['ok' => true, 'result' => ['message_id' => 2]]),
        ]);
        $this->artisan('telegram:deliver')->assertSuccessful();
        $this->assertNotNull($delivery->fresh()->text_sent_at);
        $this->assertSame('pending', $delivery->fresh()->status);
        $this->travel(3)->minutes();
        $this->artisan('telegram:deliver')->assertSuccessful();
        $this->assertSame('sent', $delivery->fresh()->status);
        Http::assertSentCount(3);
        $requests = Http::recorded();
        $this->assertStringEndsWith('/sendMessage', $requests[0][0]->url());
        $this->assertStringEndsWith('/sendPhoto', $requests[1][0]->url());
        $this->assertStringEndsWith('/sendPhoto', $requests[2][0]->url());
        $this->travelBack();
    }

    public function test_graphic_template_renders_png_and_delivery_snapshots_type(): void
    {
        $destination = $this->setupBot();
        $template = \App\Models\TelegramSavedTemplate::create(['name' => 'Graphic Template', 'type' => 'graphic', 'direction' => 'ltr', 'template' => \App\Services\TelegramGraphicTemplate::DEFAULT]);
        $destination->update(['telegram_saved_template_id' => $template->id]);
        $payload = app(\App\Services\TelegramMessageTemplate::class)->sample();
        $png = app(\App\Services\TelegramGraphicTemplate::class)->render($payload);
        $info = getimagesizefromstring($png);
        $this->assertSame('image/png', $info['mime']);
        $this->assertSame(1000, $info[0]);
        $this->assertGreaterThanOrEqual(1010, $info[1]);
        $event = TelegramEvent::create(['kind' => 'production_team', 'payload' => $payload]);
        $delivery = app(TelegramNotifications::class)->enqueue($event, $destination->fresh());
        $this->assertSame('graphic', $delivery->template_type);
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 88]])]);
        $this->artisan('telegram:deliver')->assertSuccessful();
        $this->assertSame('sent', $delivery->fresh()->status);
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/sendPhoto'));
    }

    public function test_admin_can_clear_only_telegram_assignments_with_confirmation(): void
    {
        $admin = $this->admin();
        $user = User::factory()->create(['telegram_usernames' => ['@user_one', '@user_two']]);
        $count = User::count();
        $this->actingAs($admin)->post('/settings/telegram/users/clear-assignments', [])->assertSessionHasErrors('confirmed');
        $this->assertCount(2, $user->fresh()->telegram_usernames);
        $this->post('/settings/telegram/users/clear-assignments', ['confirmed' => true])->assertSessionHasNoErrors();
        $this->assertSame([], $user->fresh()->telegram_usernames);
        $this->assertSame($count, User::count());
        $this->actingAs($user)->post('/settings/telegram/users/clear-assignments', ['confirmed' => true])->assertForbidden();
    }

    public function test_mentions_method_respects_rules_date_condition_and_combines_xam_changes(): void
    {
        $destination = $this->setupBot();
        TelegramConfig::find(1)->update([
            'notification_method' => 'production_team', 'production_destination_ids' => [$destination->id],
            'delay_seconds' => 60, 'date_condition' => 'set', 'combine_changes' => true,
            'notify_xam' => true, 'rules' => ['editing' => 'off', 'posted' => 'checked', 'cancelled' => 'off'],
        ]);
        $client = Client::create(['name' => 'Mention rules', 'monthly_reels' => 1, 'is_active' => true]);
        $this->actingAs($this->admin());
        $this->saveRow($client, ['recorded_at' => null, 'editing' => true])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 0);
        $this->saveRow($client, ['editing' => true, 'version' => 1])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 0);
        $this->saveRow($client, ['editing' => true, 'recording_name' => 'Updated XAM', 'version' => 2])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
        $this->saveRow($client, ['editing' => true, 'recording_name' => 'Updated XAM', 'posted' => true, 'version' => 3])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('telegram_events', 1);
        $this->assertSame('production_team', TelegramEvent::first()->kind);
        $this->saveRow($client, ['recorded_at' => null, 'editing' => true, 'posted' => true, 'version' => 4])->assertSessionHasNoErrors();
        $this->assertSame('cancelled', TelegramDelivery::first()->status);
    }
}

<?php

namespace App\Services;

class TelegramMessageTemplate
{
    public const DEFAULT = "🎬 *Production status updated*\n\n*Client:* {{client}}\n*Plan:* {{month}} · *Row:* {{row}}\n*Recording:* {{recording}}\n*Recording date:* {{date}}\n*Changed by:* {{user}}\n*Changed at:* {{time}} ({{timezone}})\n\n{{changes}}\n\n{{url}}";
    public const SUMMARY = "Client: {{client}}\nDate: {{date_display}}\nXAM: {{xam_icon}}\nEdited: {{edited_icon}}\nPosted: {{posted_icon}}\nCanceled: {{canceled_icon}}";
    public const PRODUCTION_DEFAULT = "🎬 *Production Team update*\n\n*Client:* {{client}}\n*User:* {{user}}\n*Telegram user:* {{telegram_users}}\n*Date:* {{date_display}}\n*XAM:* {{xam_icon}}\n*XAM Note:* {{xam_note}}\n\n*Edited:* {{edited_row}}\n*Posted:* {{posted_row}}\n*Canceled:* {{canceled_row}}\n\n{{url}}";

    public static function templates(?string $english = null): array
    {
        return [
            'en' => ['text' => $english ?: self::DEFAULT, 'direction' => 'ltr'],
            'ku' => ['text' => "🎬 *دۆخی بەرهەمهێنان نوێ کرایەوە*\n\n*کڕیار:* {{client}}\n*پلان:* {{month}} · *ڕیز:* {{row}}\n*تۆمارکردن:* {{recording}}\n*بەرواری تۆمارکردن:* {{date}}\n*گۆڕدراوە لەلایەن:* {{user}}\n*کاتی گۆڕانکاری:* {{time}} ({{timezone}})\n\n{{changes}}\n\n{{url}}", 'direction' => 'rtl'],
            'ar' => ['text' => "🎬 *تم تحديث حالة الإنتاج*\n\n*العميل:* {{client}}\n*الخطة:* {{month}} · *الصف:* {{row}}\n*التسجيل:* {{recording}}\n*تاريخ التسجيل:* {{date}}\n*تم التغيير بواسطة:* {{user}}\n*وقت التغيير:* {{time}} ({{timezone}})\n\n{{changes}}\n\n{{url}}", 'direction' => 'rtl'],
        ];
    }

    public function values(array $payload): array
    {
        $labels = ['editing' => 'Edited', 'posted' => 'Posted', 'cancelled' => 'Canceled'];
        $language = $payload['language'] ?? 'en';
        if ($language === 'ku') $labels = ['editing' => 'دەستکاریکراو', 'posted' => 'بڵاوکراوە', 'cancelled' => 'هەڵوەشاوە'];
        if ($language === 'ar') $labels = ['editing' => 'تم التعديل', 'posted' => 'تم النشر', 'cancelled' => 'تم الإلغاء'];
        $checked = ['en' => '✅ Checked', 'ku' => '✅ دیاریکراو', 'ar' => '✅ محدد'][$language] ?? '✅ Checked';
        $unchecked = ['en' => '⬜ Unchecked', 'ku' => '⬜ دیارینەکراو', 'ar' => '⬜ غير محدد'][$language] ?? '⬜ Unchecked';
        $changes = [];
        $date = $payload['recorded_at'] ?? '';
        $displayDate = preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $parts) ? $parts[3].' - '.$parts[2].' - '.$parts[1] : '——';
        foreach ($payload['changes'] ?? [] as $field => $change) {
            $changes[] = $labels[$field].': '.($change['before'] ? $checked : $unchecked).' → '.($change['after'] ? $checked : $unchecked);
        }
        $rowLabels = ['en' => ['recorded_at' => 'Recording date', 'recording_name' => 'XAM'], 'ku' => ['recorded_at' => 'بەرواری تۆمارکردن', 'recording_name' => 'XAM'], 'ar' => ['recorded_at' => 'تاريخ التسجيل', 'recording_name' => 'XAM']][$language] ?? ['recorded_at' => 'Recording date', 'recording_name' => 'XAM'];
        foreach ($payload['row_changes'] ?? [] as $field => $change) {
            $changes[] = $rowLabels[$field].': '.($change['before'] ?: '——').' → '.($change['after'] ?: '——');
        }
        $statusTime = function (string $field) use ($payload): string {
            if (!($payload['statuses'][$field] ?? false)) return '';
            $time = $payload['status_times'][$field.'_at'] ?? null;
            return $time ? \Illuminate\Support\Carbon::parse($time, 'Asia/Baghdad')->timezone('Asia/Baghdad')->format('d/m/y g:ia') : '';
        };
        $statusRow = fn (string $field) => ($payload['statuses'][$field] ?? false)
            ? '✅'.($statusTime($field) !== '' ? ' '.$statusTime($field) : '') : '⬜';
        $telegramUsers = collect($payload['telegram_usernames'] ?? [])->filter()->implode(', ');
        $xamTime = !empty($payload['recording_name']) && !empty($payload['xam_changed_at'])
            ? \Illuminate\Support\Carbon::parse($payload['xam_changed_at'], 'Asia/Baghdad')->timezone('Asia/Baghdad')->format('d - m - Y  h:i A') : '';
        $xamCompact = !empty($payload['recording_name']) && !empty($payload['xam_changed_at'])
            ? \Illuminate\Support\Carbon::parse($payload['xam_changed_at'], 'Asia/Baghdad')->timezone('Asia/Baghdad')->format('d/m/y g:ia') : '';
        $date = $payload['recorded_at'] ?? '';
        $dateDisplay = preg_match('/^(\d{4})-(\d{2})-(\d{2})/', (string) $date, $parts)
            ? $parts[3].' - '.$parts[2].' - '.$parts[1] : '——';
        return [
            'client' => $payload['client'] ?? 'Example client', 'month' => $payload['month'] ?? '2026-10',
            'row' => $payload['position'] ?? 1, 'recording' => ($payload['recording_name'] ?? '') ?: (['en' => 'Not filled', 'ku' => 'پڕ نەکراوەتەوە', 'ar' => 'غير مُعبّأ'][$language] ?? 'Not filled'),
            'date' => ($payload['recorded_at'] ?? '') ?: (['en' => 'Not selected', 'ku' => 'دیاری نەکراوە', 'ar' => 'غير محدد'][$language] ?? 'Not selected'), 'user' => $payload['actor'] ?? 'Team member',
            'time' => $payload['changed_at'] ?? now()->timezone('Asia/Baghdad')->format('Y-m-d H:i:s'),
            'timezone' => 'Asia/Baghdad', 'changes' => implode("\n", $changes),
            'history' => $this->history($payload),
            'url' => rtrim(config('app.url'), '/').'/production-team/'.($payload['client_id'] ?? 1).'?month='.($payload['month'] ?? '2026-10'),
            'edited' => ($payload['statuses']['editing'] ?? false) ? $checked : $unchecked,
            'posted' => ($payload['statuses']['posted'] ?? false) ? $checked : $unchecked,
            'canceled' => ($payload['statuses']['cancelled'] ?? false) ? $checked : $unchecked,
            'date_display' => $dateDisplay ?: $displayDate, 'xam' => ($payload['recording_name'] ?? '') ?: '——',
            'xam_note' => ($payload['recording_name'] ?? '') ?: '——',
            'xam_time' => $xamTime,
            'xam_date_row' => !empty($payload['recording_name']) ? '✅'.($xamCompact ? ' '.$xamCompact : '') : '',
            'edited_checked_row' => ($payload['statuses']['editing'] ?? false) ? $statusRow('editing') : '',
            'posted_checked_row' => ($payload['statuses']['posted'] ?? false) ? $statusRow('posted') : '',
            'canceled_checked_row' => ($payload['statuses']['cancelled'] ?? false) ? '❌'.($statusTime('cancelled') ? ' '.$statusTime('cancelled') : '') : '',
            'telegram_users' => $telegramUsers ?: 'Not set',
            'edited_time' => $statusTime('editing'), 'posted_time' => $statusTime('posted'), 'canceled_time' => $statusTime('cancelled'),
            'edited_row' => $statusRow('editing'), 'posted_row' => $statusRow('posted'), 'canceled_row' => $statusRow('cancelled'),
            'xam_icon' => trim((string) ($payload['recording_name'] ?? '')) !== '' ? '✅'.($xamTime ? ' '.$xamTime : '') : '⬜',
            'edited_icon' => ($payload['statuses']['editing'] ?? false) ? '✅' : '⬜',
            'posted_icon' => ($payload['statuses']['posted'] ?? false) ? '✅' : '⬜',
            'canceled_icon' => ($payload['statuses']['cancelled'] ?? false) ? '✅' : '⬜',
        ];
    }

    // Compile the documented Markdown subset into safe Telegram HTML. Dynamic
    // values are inserted AFTER formatting, so a client's name cannot add markup.
    public function render(string $template, array $payload): string
    {
        $values = $this->values($payload);
        $escape = fn ($value) => htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $parts = preg_split('/(```[\s\S]*?```)/u', $template, -1, PREG_SPLIT_DELIM_CAPTURE);
        $result = '';
        foreach ($parts as $part) {
            $code = str_starts_with($part, '```') && str_ends_with($part, '```');
            $source = $code ? trim(substr($part, 3, -3), "\n") : $part;
            $tokens = [];
            $source = preg_replace_callback('/\{\{([a-z_]+)\}\}/', function ($match) use ($values, &$tokens) {
                $key = 'TPLPLACEHOLDER'.count($tokens).'END';
                $tokens[$key] = (string) ($values[$match[1]] ?? $match[0]);
                return $key;
            }, $source);
            $html = $escape($source);
            if (!$code) {
                $inline = [];
                $html = preg_replace_callback('/`([^`\n]+)`/u', function ($match) use (&$inline) {
                    $key = 'TPLINLINE'.count($inline).'END';
                    $inline[$key] = '<code>'.$match[1].'</code>';
                    return $key;
                }, $html);
                foreach (['/\*\*([^*\n]+)\*\*/u' => 'b', '/\*([^*\n]+)\*/u' => 'b', '/__([^_\n]+)__/u' => 'u', '/_([^_\n]+)_/u' => 'i', '/~~([^~\n]+)~~/u' => 's', '/\|\|([^|\n]+)\|\|/u' => 'tg-spoiler'] as $pattern => $tag) {
                    $html = preg_replace($pattern, '<'.$tag.'>$1</'.$tag.'>', $html);
                }
                $html = strtr($html, $inline);
            }
            $html = strtr($html, array_map($escape, $tokens));
            $result .= $code ? '<pre>'.$html.'</pre>' : $html;
        }
        // Telegram does not support HTML dir attributes. Unicode direction marks
        // establish RTL paragraphs while keeping its supported HTML intact.
        return ($payload['direction'] ?? 'ltr') === 'rtl' ? "\u{200F}".str_replace("\n", "\n\u{200F}", $result) : $result;
    }

    public function sample(): array
    {
        return ['client' => 'Example client', 'client_id' => 1, 'month' => '2026-10', 'position' => 1,
            'recording_name' => 'Product shoot', 'recorded_at' => '2026-10-13', 'actor' => 'Team member',
            'changed_at' => now()->timezone('Asia/Baghdad')->format('Y-m-d H:i:s'),
            'statuses' => ['editing' => true, 'posted' => false, 'cancelled' => false],
            'status_times' => ['editing_at' => now('Asia/Baghdad')->format('Y-m-d H:i:s')],
            'telegram_usernames' => ['@ahmed_1'],
            'xam_changed_at' => now('Asia/Baghdad')->format('Y-m-d H:i:s'),
            'changes' => ['editing' => ['before' => false, 'after' => true]]];
    }

    private function history(array $payload, int $budget = 1600): string
    {
        $items = $payload['audit_history'] ?? [];
        if (count($items) < 2 || $budget < 100) return '';
        $labels = ['recorded_at' => 'XAM date', 'recording_name' => 'XAM note', 'editing' => 'Edited', 'posted' => 'Posted', 'cancelled' => 'Canceled'];
        $blocks = [];
        foreach (array_reverse($items) as $item) {
            $at = \Illuminate\Support\Carbon::parse($item['at'])->timezone('Asia/Baghdad')->format('d/m/y g:ia');
            $lines = [$at.' · '.\Illuminate\Support\Str::limit($item['actor'], 60, '…')];
            foreach ($item['changes'] as $field => $change) {
                if (!isset($labels[$field])) continue;
                $value = fn ($v) => is_bool($v) ? ($v ? 'Checked' : 'Unchecked') : (\Illuminate\Support\Str::limit(str_replace(["\r", "\n"], ' ', (string) $v), 70, '…') ?: 'Empty');
                $lines[] = $labels[$field].': '.$value($change['before']).' → '.$value($change['after']);
            }
            $block = implode("\n", $lines);
            if (mb_strlen(implode("\n", $blocks).$block) + 65 > $budget) break;
            $blocks[] = $block;
        }
        return $blocks ? "Recent change history (latest recorded saves)\n".implode("\n", array_reverse($blocks)) : '';
    }
}

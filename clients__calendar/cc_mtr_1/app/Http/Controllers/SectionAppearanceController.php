<?php
namespace App\Http\Controllers;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
class SectionAppearanceController extends Controller
{
    public const SECTIONS = ['workspace','profile','ai','dashboard','calendar','tasks','production','reports','clients','users','roles','telegram','activity','logo-brief','social-brief','reviews','branding','monthly-report','bio-link','font-studio','assets','inspiration'];
    public function index() {
        $saved = json_decode(Setting::get('workspace_section_appearance', '{}'), true) ?: [];
        return response()->json(['sections' => (object) $saved]);
    }
    public function update(Request $request) {
        abort_unless($request->user()?->is_active && $request->user()->isSuperAdmin(), 403);
        $rules = ['section' => ['required', Rule::in(self::SECTIONS)], 'reset' => 'sometimes|boolean', 'values' => 'required_unless:reset,true|array:background,surface,text,muted,border,accent,accent_text,opacity,title,description,tokens,use_palette,copy'];
        foreach (['background','surface','text','muted','border','accent','accent_text'] as $key) $rules['values.'.$key] = ['required_unless:reset,true','regex:/^#[0-9a-fA-F]{6}$/'];
        $rules['values.opacity'] = 'required_unless:reset,true|integer|between:0,100';
        $rules['values.title'] = 'nullable|string|max:120';
        $rules['values.description'] = 'nullable|string|max:500';
        $rules['values.use_palette'] = 'sometimes|boolean';
        $rules['values.tokens'] = 'sometimes|array|max:1500';
        $rules['values.tokens.*'] = ['required', 'string', 'max:100', function ($attribute, $value, $fail) {
            $hex = preg_match('/^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i', $value);
            $functional = preg_match('/^(?:rgb|rgba|hsl|hsla|oklch|oklab)\((?:[0-9.,%+\-\s\/]|none)+\)$/i', $value);
            if (!$hex && !$functional && !in_array(strtolower($value), ['transparent', 'currentcolor'])) $fail('Use a valid hex or numeric CSS color.');
        }];
        $rules['values.copy'] = 'sometimes|array|max:2000';
        $rules['values.copy.*'] = 'nullable|string|max:500';
        $data = $request->validate($rules);
        foreach (array_keys($data['values']['copy'] ?? []) as $key) abort_unless(preg_match('/^(copy|label)-[a-f0-9]{12}$/', $key), 422, 'Invalid interface copy key.');
        foreach (array_keys($data['values']['tokens'] ?? []) as $token) abort_unless(preg_match('/^(--ui-color-[a-f0-9]{10}|--color-[a-z]+(?:-[0-9]{2,3})?)$/', $token), 422, 'Invalid color token.');
        // Serialize read/modify/write so saving one section cannot erase another admin's changes.
        \Illuminate\Support\Facades\DB::transaction(function () use ($data) {
            $row = Setting::firstOrCreate(['key' => 'workspace_section_appearance'], ['value' => '{}', 'type' => 'json']);
            $row = Setting::whereKey($row->id)->lockForUpdate()->firstOrFail();
            $saved = json_decode($row->value, true) ?: [];
            if ($data['reset'] ?? false) unset($saved[$data['section']]);
            else $saved[$data['section']] = $data['values'];
            $row->update(['value' => json_encode($saved, JSON_THROW_ON_ERROR)]);
        });
        Setting::clearCache();
        return $this->index();
    }
}

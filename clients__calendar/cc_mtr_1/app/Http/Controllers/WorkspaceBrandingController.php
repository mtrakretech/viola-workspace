<?php
namespace App\Http\Controllers;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
class WorkspaceBrandingController extends Controller
{
    public const DEFAULTS = ['dashboard_title' => '{greeting}, {name}!', 'dashboard_subtitle' => "Here's your work overview.", 'dashboard_title_color' => '#f4e8be', 'dashboard_subtitle_color' => '#94a3b8', 'dashboard_use_primary' => '1', 'header_logo_size' => '40', 'header_text_size' => '13', 'header_gap' => '12', 'header_show_name' => '1', 'app_name' => 'Viola Workspace', 'app_tagline' => 'Marketing and Technology Agency', 'footer_text' => '', 'primary_color' => '#f4e8be', 'secondary_color' => '#a78bfa', 'background_color' => '#0c0b10', 'surface_color' => '#15141b', 'text_color' => '#f1f5f9', 'border_color' => '#34313c'];
    public function show() {
        $values = Setting::getAllSettings();
        return response()->json(array_merge(self::DEFAULTS, array_filter(array_combine(array_keys(self::DEFAULTS), array_map(fn ($key) => $values['workspace_'.$key] ?? null, array_keys(self::DEFAULTS))), fn ($value) => $value !== null), ['logo' => ($values['workspace_logo'] ?? null) ? \App\Support\DisplayLogo::url($values['workspace_logo']) : null]));
    }
    public function update(Request $request) {
        abort_unless($request->user()?->is_active && $request->user()->isSuperAdmin(), 403);
        $data = $request->validate(['app_name' => 'required|string|max:255', 'app_tagline' => 'nullable|string|max:255', 'footer_text' => 'nullable|string|max:500', 'primary_color' => ['required','regex:/^#[0-9a-fA-F]{6}$/'], 'secondary_color' => ['required','regex:/^#[0-9a-fA-F]{6}$/']]);
        foreach (['background_color', 'surface_color', 'text_color', 'border_color'] as $key) { $data += $request->validate([$key => ['sometimes', 'required', 'regex:/^#[0-9a-fA-F]{6}$/']]); }
        $data += $request->validate(['header_logo_size' => 'sometimes|required|integer|between:20,52', 'header_text_size' => 'sometimes|required|integer|between:10,22', 'header_gap' => 'sometimes|required|integer|between:0,24', 'header_show_name' => 'sometimes|required|in:0,1']);
        $data += $request->validate(['dashboard_title' => 'sometimes|nullable|string|max:255', 'dashboard_subtitle' => 'sometimes|nullable|string|max:255', 'dashboard_use_primary' => 'sometimes|required|in:0,1', 'dashboard_title_color' => ['sometimes','required','regex:/^#[0-9a-fA-F]{6}$/'], 'dashboard_subtitle_color' => ['sometimes','required','regex:/^#[0-9a-fA-F]{6}$/']]);
        DB::transaction(function () use ($data) { foreach ($data as $key => $value) Setting::set('workspace_'.$key, $value ?? '', str_ends_with($key, '_color') ? 'color' : 'text'); });
        Setting::clearCache();
        return $this->show();
    }
    public function logo(Request $request) {
        abort_unless($request->user()?->is_active && $request->user()->isSuperAdmin(), 403);
        $request->validate(['logo' => 'required|image|mimes:png,jpg,jpeg,webp|max:2048']);
        $path = $request->file('logo')->store('settings', 'public');
        \App\Support\DisplayLogo::generate($path);
        abort_unless($path, 500, 'Logo could not be saved.');
        Setting::set('workspace_logo', $path, 'image');
        Setting::clearCache();
        return $this->show();
    }

}

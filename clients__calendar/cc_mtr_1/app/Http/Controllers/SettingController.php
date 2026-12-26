<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Support\FormerOwners;
use App\Support\CalendarSettings;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Illuminate\Support\Facades\Storage;

class SettingController extends Controller
{
    public function index()
    {
        $settings = Setting::where('key', 'not like', FormerOwners::KEY.'%')->get()->keyBy('key');

        return Inertia::render('Settings/Index', [
            'settings' => $settings,
            'calendarSettingsSchema' => CalendarSettings::schema(),
        ]);
    }

    public function update(Request $request)
    {
        $validated = $request->validate(array_merge([
            'app_name' => 'nullable|string|max:255',
            'app_tagline' => 'nullable|string|max:255',
            'footer_text' => 'nullable|string|max:500',
            'primary_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'secondary_color' => ['nullable', 'string', 'size:7', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ], CalendarSettings::validationRules()));

        foreach ($validated as $key => $value) {
            if ($value !== null) {
                Setting::set($key, $value, str_contains($key, 'color') ? 'color' : 'text');
            }
        }

        Setting::clearCache();

        return back()->with('success', 'Settings updated successfully.');
    }

    public function uploadLogo(Request $request)
    {
        $request->validate([
            'logo' => 'required|image|mimes:jpeg,png,jpg,gif,svg,webp|max:2048',
        ]);

        // Delete old logo
        $oldLogo = Setting::get('logo');
        if ($oldLogo) {
            Storage::disk('public')->delete($oldLogo);
        }

        $path = $request->file('logo')->store('settings', 'public');
        \App\Support\DisplayLogo::generate($path);
        Setting::set('logo', $path, 'image');
        Setting::clearCache();

        return back()->with('success', 'Logo uploaded successfully.');
    }
}

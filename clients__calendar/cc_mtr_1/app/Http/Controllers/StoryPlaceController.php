<?php

namespace App\Http\Controllers;

use App\Support\StoryAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Finds a place for the location sticker, or the name of a point on the map (OpenStreetMap Nominatim).
 * Its rules: only when somebody presses Search, never while typing, at most one request a second for the
 * whole workspace, and answers are kept. https://operations.osmfoundation.org/policies/nominatim/
 */
class StoryPlaceController extends Controller
{
    public function __invoke(Request $request)
    {
        abort_unless(StoryAccess::for($request->user())['post'], 403, 'You cannot post stories.');
        $data = $request->validate(['q' => 'required_without:lat|nullable|string|min:2|max:120', 'lat' => 'required_with:lng|numeric|between:-90,90', 'lng' => 'required_with:lat|numeric|between:-180,180']);
        $point = isset($data['lat']);
        // Four decimals are about ten metres: enough for a name, and near points share one answer. Zoom 14 names the neighbourhood, not a house number.
        $query = $point ? ['lat' => round($data['lat'], 4), 'lon' => round($data['lng'], 4), 'zoom' => 14] : ['q' => mb_strtolower(trim(preg_replace('/\s+/u', ' ', $data['q']))), 'limit' => 8];
        $key = 'story-place:'.md5(json_encode($query));
        $places = Cache::get($key);
        if ($places === null) {
            for ($try = 0; !Cache::add('story-place-turn', 1, 1); $try++) {
                abort_if($try > 12, 429, 'Many people are searching. Please try again in a moment.');
                usleep(250_000);
            }
            try {
                $answer = Http::withUserAgent(config('services.places.agent'))->timeout(8)
                    ->get(config('services.places.url').($point ? '/reverse' : '/search'), $query + ['format' => 'jsonv2', 'accept-language' => 'en'])->throw()->json();
            } catch (\Exception) {
                abort(502, 'Place search is not available now. You can still move the map and type the name.');
            }
            $places = collect($point ? [$answer] : $answer)->filter(fn ($place) => is_array($place) && isset($place['lat'], $place['lon'], $place['display_name']))->map(fn ($place) => [
                'name' => mb_substr(trim($place['name'] ?? '') ?: explode(',', $place['display_name'])[0], 0, 60), 'about' => mb_substr($place['display_name'], 0, 200),
                'lat' => round((float) $place['lat'], 5), 'lng' => round((float) $place['lon'], 5),
            ])->values()->all();
            Cache::put($key, $places, now()->addDays(30));
        }
        return response()->json(['places' => $places])->header('Cache-Control', 'no-store, private');
    }
}

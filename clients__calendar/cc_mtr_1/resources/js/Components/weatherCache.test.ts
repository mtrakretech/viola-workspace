import { strict as assert } from 'node:assert';
import { readWeatherCache, weatherCacheKey, WEATHER_CACHE_KEY, WEATHER_TTL } from './weatherCache';

const now = Date.parse('2026-11-16T12:00:00Z');
const data = { current: {}, daily: { time: ['2026-11-16'] } };
const storage = (value: unknown) => ({ getItem: (key: string) => key === WEATHER_CACHE_KEY ? JSON.stringify(value) : null });
assert.deepEqual(readWeatherCache(storage({ savedAt: now, data }), now)?.data, data);
assert.equal(readWeatherCache(storage({ savedAt: now - WEATHER_TTL, data }), now), null);
assert.equal(readWeatherCache(storage({ savedAt: now + 1, data }), now), null);
assert.equal(readWeatherCache(storage({ savedAt: now, data: { current: {}, daily: { time: ['2026-11-15'] } } }), now), null);
assert.equal(readWeatherCache({ getItem: () => '{' }, now), null);
assert.equal(weatherCacheKey('Erbil'), WEATHER_CACHE_KEY);
assert.notEqual(weatherCacheKey('Duhok'), weatherCacheKey('Akre'));
assert.equal(readWeatherCache(storage({ savedAt: now, data }), now, weatherCacheKey('Duhok')), null);

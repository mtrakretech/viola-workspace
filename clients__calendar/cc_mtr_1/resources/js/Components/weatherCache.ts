// Public Erbil forecast only; never store workspace or user data here.
export const WEATHER_CACHE_KEY = 'viola-erbil-weather-v1';
export const WEATHER_TTL = 15 * 60 * 1000;

export function readWeatherCache(storage: Pick<Storage, 'getItem'>, now = Date.now()) {
    try {
        const cached = JSON.parse(storage.getItem(WEATHER_CACHE_KEY) || 'null');
        if (!cached || !Number.isFinite(cached.savedAt) || cached.savedAt > now || now - cached.savedAt >= WEATHER_TTL || !cached.data?.current || !Array.isArray(cached.data?.daily?.time)) return null;
        const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(now));
        if (!cached.data.daily.time.includes(date)) return null;
        return cached;
    } catch { return null; }
}

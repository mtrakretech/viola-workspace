import { Listbox } from '@headlessui/react';
import { useEffect, useId, useState } from 'react';
import { CalendarDays, ChevronDown, MapPin, Check, CloudOff, Wind } from 'lucide-react';
import { readWeatherCache, weatherCacheKey, WEATHER_TTL } from './weatherCache';

type Weather = {
    attribution?: { logo: string; legal: string };
    current: { temperature_2m: number; weather_code: number; is_day: number };
    daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: number[] };
};

const cities = {
    Erbil: { latitude: 36.1911, longitude: 44.0092 },
    Duhok: { latitude: 36.86608, longitude: 42.9879 },
    Akre: { latitude: 36.76038, longitude: 43.89428 },
} as const;
type City = keyof typeof cities;

const additionalAppleConditions: Record<string, { code: number; icon: string; label: string }> = {
    Haze: { code: 100, icon: '🌫️', label: 'Hazy' },
    Smoky: { code: 101, icon: '🌫️', label: 'Smoky' },
    BlowingDust: { code: 102, icon: '🌫️', label: 'Blowing dust' },
    Breezy: { code: 103, icon: 'wind', label: 'Breezy' },
    Windy: { code: 104, icon: 'wind', label: 'Windy' },
    Frigid: { code: 105, icon: '🌨️', label: 'Frigid' },
    Hot: { code: 106, icon: '☀️', label: 'Hot' },
    TropicalStorm: { code: 107, icon: '⛈️', label: 'Tropical storm' },
    Hurricane: { code: 108, icon: '⛈️', label: 'Hurricane' },
};

const additionalWeatherInfo = new Map(
    Object.values(additionalAppleConditions).map(({ code, icon, label }) => [code, { icon, label }] as const),
);

const weatherInfo = (code: number, day = true) => {
    if (code === 0) return { icon: day ? '☀️' : '🌙', label: 'Clear sky' };
    if (code === 1 || code === 2) return { icon: day ? '🌤️' : '☁️', label: 'Partly cloudy' };
    if (code === 3) return { icon: '☁️', label: 'Cloudy' };
    if (code === 45 || code === 48) return { icon: '🌫️', label: 'Foggy' };
    const additional = additionalWeatherInfo.get(code);
    if (additional) return additional;
    if (code === 99) return { icon: '⛈️', label: 'Thunderstorm with heavy hail' };
    if (code === 96) return { icon: '⛈️', label: 'Thunderstorm with hail' };
    if (code === 95) return { icon: '⛈️', label: 'Thunderstorms' };
    if (code >= 71 && code <= 77 || code >= 85 && code <= 86) return { icon: '🌨️', label: 'Snow' };
    if ([51, 53, 55].includes(code)) return { icon: '🌧️', label: 'Drizzle' };
    if ([56, 57, 66, 67].includes(code)) return { icon: '🌧️', label: 'Freezing rain' };
    if (code === 61) return { icon: '🌧️', label: 'Light rain' };
    if (code === 63) return { icon: '🌧️', label: 'Rain' };
    if (code === 65) return { icon: '🌧️', label: 'Heavy rain' };
    if ([80, 81, 82].includes(code)) return { icon: '🌧️', label: 'Rain showers' };
    return { icon: 'unavailable', label: 'Weather condition unavailable' };
};

type AppleDay = {
    forecastStart: string;
    conditionCode: string;
    temperatureMax: number;
    temperatureMin: number;
    precipitationChance: number;
};

const appleConditionCodes: Record<string, number> = {
    Clear: 0, MostlyClear: 1, PartlyCloudy: 2, MostlyCloudy: 3, Cloudy: 3,
    Foggy: 45, Drizzle: 51, FreezingDrizzle: 56, Rain: 63, HeavyRain: 65,
    FreezingRain: 66, Flurries: 71, Snow: 73, HeavySnow: 75, Blizzard: 75,
    BlowingSnow: 71, Sleet: 66, WintryMix: 71, SunShowers: 80, ScatteredShowers: 80, Showers: 80,
    Thunderstorms: 95, IsolatedThunderstorms: 95, ScatteredThunderstorms: 95,
    StrongStorms: 95, SunThunderstorms: 95, Hail: 96,
};

function appleWeatherCode(condition: string) {
    return additionalAppleConditions[condition]?.code ?? appleConditionCodes[condition] ?? -1;
}

function fromAppleWeather(data: {
    current: { temperature: number; conditionCode: string; daylight: boolean };
    days: AppleDay[];
    attribution: NonNullable<Weather['attribution']>;
}): Weather {
    const localDate = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit',
    });
    const days = data.days;
    return {
        attribution: data.attribution,
        current: {
            temperature_2m: data.current.temperature,
            weather_code: appleWeatherCode(data.current.conditionCode),
            is_day: Number(data.current.daylight),
        },
        daily: {
            time: days.map(day => localDate.format(new Date(day.forecastStart))),
            weather_code: days.map(day => appleWeatherCode(day.conditionCode)),
            temperature_2m_max: days.map(day => day.temperatureMax),
            temperature_2m_min: days.map(day => day.temperatureMin),
            precipitation_probability_max: days.map(day => Math.round(day.precipitationChance * 100)),
        },
    };
}

const dateFormat = (date: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Baghdad', ...options }).format(date);

function WeatherIcon({ icon, rain = false }: { icon: string; rain?: boolean }) {
    const id = useId().replace(/:/g, '');
    if (icon === 'wind') return <Wind className="weather-rain-icon weather-wind-icon" aria-hidden="true" />;
    if (icon === 'unavailable') return <CloudOff className="weather-rain-icon" aria-hidden="true" />;
    const storm = icon === '⛈️' || icon === '⚡' || icon === '🌩️';
    if (['☀️', '🌙', '☁️', '🌫️', '🌨️'].includes(icon)) return <svg className="weather-rain-icon" viewBox="0 0 150 150" aria-hidden="true">
        <defs><linearGradient id={`${id}-weather-soft-cloud`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#dee9f0" /><stop offset="1" stopColor="#8298ab" /></linearGradient><radialGradient id={`${id}-weather-sun-glow`}><stop stopColor="#ffe89b" /><stop offset="1" stopColor="#ffb63f" /></radialGradient></defs>
        {icon === '☀️' && <g className="weather-sun weather-sun-full"><circle cx="75" cy="75" r="28" fill={`url(#${id}-weather-sun-glow)`} /><g stroke="#ffc65b" strokeWidth="5" strokeLinecap="round"><path d="M75 20v12M75 118v12M20 75h12M118 75h12M36 36l9 9M105 105l9 9M114 36l-9 9M45 105l-9 9" /></g></g>}
        {icon === '🌙' && <path fill="#e5edf7" d="M75 27a48 48 0 1 0 48 72A42 42 0 0 1 75 27Z" />}
        {['☁️', '🌫️', '🌨️'].includes(icon) && <path className="weather-cloud" fill={`url(#${id}-weather-soft-cloud)`} d="M36 89C16 89 6 76 6 61c0-17 14-30 31-30 3 0 6 0 9 1C52 16 65 8 80 8c18 0 32 12 36 29 14 2 24 13 24 27 0 14-11 25-25 25Z" />}
        {icon === '🌫️' && <g className="weather-mist" stroke="#b8cbd6" strokeWidth="4" strokeLinecap="round"><path d="M25 105h85M40 119h85M25 133h65" /></g>}
        {icon === '🌨️' && <g className="weather-snowflakes" stroke="#d8f0ff" strokeWidth="2.5" strokeLinecap="round">{[[28, 103], [52, 115], [76, 103], [100, 115], [123, 103]].map(([x, y], index) => <path key={x} className={`weather-snow weather-snow-${index}`} d={`M${x} ${y - 5}v10m-5-5h10m-8.5-3.5 7 7m0-7-7 7`} />)}</g>}
    </svg>;
    if (icon === '🌤️') return <svg className="weather-rain-icon" viewBox="0 0 150 150" aria-hidden="true">
        <defs><linearGradient id={`${id}-partly-cloud-gradient`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#eef6fa" /><stop offset="1" stopColor="#a5b6c5" /></linearGradient></defs>
        <g className="weather-sun"><circle cx="53" cy="51" r="20" fill="#ffc350" stroke="#e9a82b" strokeWidth="3" /><g stroke="#ffc350" strokeWidth="5" strokeLinecap="round"><path d="M53 12v9M53 81v9M14 51h9M83 51h9M25 23l7 7M74 72l7 7M81 23l-7 7M32 72l-7 7" /></g></g>
        <path className="weather-cloud" fill={`url(#${id}-partly-cloud-gradient)`} d="M48 115c-17 0-28-11-28-25s11-25 25-25c3 0 6 0 9 1 5-14 17-22 31-22 16 0 29 11 32 26 13 2 22 11 22 23 0 13-10 22-23 22Z" />
    </svg>;
    if (!rain && !storm) return <span className="weather-animated-icon">{icon}</span>;
    return <svg className="weather-rain-icon" viewBox="0 0 150 150" aria-hidden="true">
        <defs><linearGradient id={`${id}-rain-cloud-gradient`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#94a4b5" /><stop offset="1" stopColor="#526174" /></linearGradient><linearGradient id={`${id}-rain-drop-gradient`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#91d5ff" /><stop offset="1" stopColor="#2588e9" /></linearGradient></defs>
        {storm && <path className="weather-lightning" d="M82 78 69 105h11l-7 29 25-40H85l8-16Z" fill="#ffd978" />}
        <path className="weather-cloud" fill={`url(#${id}-rain-cloud-gradient)`} d="M36 89C16 89 6 76 6 61c0-17 14-30 31-30 3 0 6 0 9 1C52 16 65 8 80 8c18 0 32 12 36 29 14 2 24 13 24 27 0 14-11 25-25 25Z" />
        {icon !== '⚡' && <>
            <path className="weather-drop weather-drop-one" fill={`url(#${id}-rain-drop-gradient)`} d="M36 104C33 109 28 115 28 120a8 8 0 0 0 16 0c0-5-5-11-8-16Z" />
            <path className="weather-drop weather-drop-two" fill={`url(#${id}-rain-drop-gradient)`} d="M62 104c-3 5-8 11-8 16a8 8 0 0 0 16 0c0-5-5-11-8-16Z" />
            <path className="weather-drop weather-drop-three" fill={`url(#${id}-rain-drop-gradient)`} d="M112 104c-3 5-8 11-8 16a8 8 0 0 0 16 0c0-5-5-11-8-16Z" />
        </>}
        {icon === '🌩️' && <g className="weather-hail" fill="#e1f2ff"><circle cx="46" cy="104" r="4" /><circle cx="105" cy="113" r="4" /></g>}
    </svg>;
}

export default function DashboardWeather() {
    const [city, setCity] = useState<City>('Erbil');
    const [cached] = useState(() => { try { return readWeatherCache(sessionStorage); } catch { return null; } });
    const [weather, setWeather] = useState<Weather | null>(cached?.data ?? null);
    const [error, setError] = useState(false);
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const controller = new AbortController();
        let loading = false;
        let timer: ReturnType<typeof setTimeout>;
        const load = () => {
        if (loading || controller.signal.aborted) return;
        clearTimeout(timer);
        const key = weatherCacheKey(city);
        const saved = (() => { try { return readWeatherCache(sessionStorage, Date.now(), key); } catch { return null; } })();
        if (saved) {
            setWeather(saved.data);
            setError(false);
            timer = setTimeout(load, Math.max(1000, saved.savedAt + WEATHER_TTL - Date.now()));
            return;
        }
        setError(false);
        loading = true;
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
        fetch(new URL(`./weather/${city}`, window.location.href), { signal, cache: 'no-store', headers: { Accept: 'application/json' } })
            .then(async response => {
                if (response.status === 204) {
                    const fallback = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${cities[city].latitude}&longitude=${cities[city].longitude}&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FBaghdad&past_days=6&forecast_days=7`, { signal, cache: 'no-store' });
                    if (!fallback.ok) throw new Error('Weather unavailable');
                    return fallback.json();
                }
                if (!response.ok) throw new Error('Weather unavailable');
                return fromAppleWeather(await response.json());
            })
            .then(data => { if (controller.signal.aborted) return; if (!data.current || !data.daily?.time?.length) throw new Error('Weather unavailable'); setWeather(data); try { sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data })); } catch {} timer = setTimeout(load, WEATHER_TTL); })
            .catch(() => { if (!controller.signal.aborted) { setError(true); setWeather(null); timer = setTimeout(load, 60000); } })
            .finally(() => { loading = false; });
        };
        const resume = () => { if (document.visibilityState === 'visible') load(); };
        load();
        window.addEventListener('focus', resume);
        window.addEventListener('online', resume);
        document.addEventListener('visibilitychange', resume);
        return () => {
            controller.abort(); clearTimeout(timer);
            window.removeEventListener('focus', resume);
            window.removeEventListener('online', resume);
            document.removeEventListener('visibilitychange', resume);
        };
    }, [city]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 60000);
        return () => window.clearInterval(timer);
    }, []);


    const current = weather && weatherInfo(weather.current.weather_code, !!weather.current.is_day);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    const todayIndex = weather?.daily.time.indexOf(today) ?? -1;
    const startOfWeek = new Date(`${today}T12:00:00Z`);
    startOfWeek.setUTCDate(startOfWeek.getUTCDate() - (startOfWeek.getUTCDay() + 1) % 7);
    const weekDates = Array.from({ length: 7 }, (_, offset) => {
        const date = new Date(startOfWeek);
        date.setUTCDate(date.getUTCDate() + offset);
        return date.toISOString().slice(0, 10);
    });

    return <section className="dashboard-weather" aria-label={`${city} weather`}>
        <div className="weather-current">
            {current ? <>
                <div className="weather-hero-icon" aria-hidden="true"><WeatherIcon icon={current.icon} rain={current.icon === '🌧️'} /></div>
                <div className="weather-temperature">{weather ? Math.round(weather.current.temperature_2m) : '—'}<sup>°C</sup></div>
                <div className="weather-condition"><span aria-hidden="true"><WeatherIcon icon={current.icon} rain={current.icon === '🌧️'} /></span> {current.label}{todayIndex >= 0 && weather?.daily.precipitation_probability_max[todayIndex] != null && ` · ${weather.daily.precipitation_probability_max[todayIndex]}% chance of ${weather.attribution ? 'precipitation' : 'rain'} today`}</div>
            </> : <div className="weather-placeholder" role="status">{error ? 'Weather unavailable. Retrying automatically.' : 'Loading weather…'}</div>}
            <div className="weather-details"><div><MapPin size={20} /><Listbox value={city} onChange={(next: City) => {
                try { setWeather(readWeatherCache(sessionStorage, Date.now(), weatherCacheKey(next))?.data ?? null); } catch { setWeather(null); }
                setError(false);
                setCity(next);
            }}><div className="weather-city-glass"><Listbox.Button className="weather-city-trigger" aria-label="Weather city"><span>{city}</span><ChevronDown size={14} aria-hidden="true" /></Listbox.Button><Listbox.Options anchor={{ to: 'bottom start', gap: 8, padding: 12 }} modal={false} transition className="weather-city-options glass-surface composer-glass">{(Object.keys(cities) as City[]).map(name => <Listbox.Option key={name} value={name} className={({ active, selected }) => 'weather-city-option' + (active ? ' is-focused' : '') + (selected ? ' is-selected' : '')}>{({ selected }) => <><MapPin size={16}/><span>{name}</span>{selected && <Check size={16}/>}</>}</Listbox.Option>)}</Listbox.Options></div></Listbox></div><div><CalendarDays size={20} /> {dateFormat(now, { day: 'numeric', month: 'short', year: 'numeric' })} <strong>{dateFormat(now, { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()}</strong></div></div>
        </div>
        <div className="weather-forecast">
            <div className="weather-forecast-heading">
                <h2>{city} Weekly Weather</h2>
                {weather?.attribution && <a className="shrink-0 text-xs underline underline-offset-2" href={weather.attribution.legal} target="_blank" rel="noreferrer" aria-label="Apple Weather data sources">

                </a>}
            </div>
            {weather ? <>
                <div className="weather-days">{weekDates.map(date => {
                    const index = weather.daily.time.indexOf(date);
                    const day = new Date(`${date}T12:00:00+03:00`);
                    const dayLabel = date === today ? 'Today' : dateFormat(day, { weekday: 'short' });
                    if (index === -1) return <div className="weather-day" key={date} title={`${date}: Weather unavailable`}>
                        <span className="weather-day-name">{dayLabel}</span>
                        <span className="weather-day-icon" aria-label="Weather unavailable" role="img">—</span>
                        <span className="weather-day-temp">—</span>
                    </div>;
                    const info = date === today && current ? current : weatherInfo(weather.daily.weather_code[index]);
                    return <div className="weather-day" key={date} title={`${date}: ${info.label}; ${weather.daily.precipitation_probability_max[index]}% chance of precipitation; high ${Math.round(weather.daily.temperature_2m_max[index])}°C, low ${Math.round(weather.daily.temperature_2m_min[index])}°C`}><span className={`weather-day-name${date === today ? ' is-today' : ''}`}>{dayLabel}</span><span className="weather-day-icon" aria-label={info.label} role="img"><WeatherIcon icon={info.icon} rain={info.icon === '🌧️'} /></span><span className="weather-day-temp">{Math.round(weather.daily.temperature_2m_max[index])}° <small>{Math.round(weather.daily.temperature_2m_min[index])}°</small></span></div>;
                })}</div>
            </> : <p className="weather-forecast-empty">{error ? 'Forecast unavailable.' : 'Loading forecast…'}</p>}
        </div>
    </section>;
}

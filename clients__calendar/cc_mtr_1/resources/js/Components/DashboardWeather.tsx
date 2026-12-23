import { Listbox } from '@headlessui/react';
import { useEffect, useId, useRef, useState } from 'react';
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

const CLOUD = 'M14 37a9 9 0 0 1-1.2-17.9A12 12 0 0 1 36 17.5 9.8 9.8 0 0 1 35 37Z';
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315];

/** Drawn on a 48-unit grid. The CSS sizes are whole pixels, so edges stay sharp in the small week row too. */
function WeatherIcon({ icon }: { icon: string }) {
    const id = useId().replace(/:/g, '');
    if (icon === 'wind') return <Wind className="weather-icon weather-wind-icon" aria-hidden="true" />;
    if (icon === 'unavailable') return <CloudOff className="weather-icon" aria-hidden="true" />;
    const storm = icon === '⛈️';
    const dark = storm || icon === '🌧️';
    const falling = dark || icon === '🌨️' || icon === '🌫️';
    const sun = (x: number, y: number, radius: number) => <g transform={`translate(${x} ${y})`}>
        <g className="weather-sun" stroke="#ffc53d" strokeWidth="2.6" strokeLinecap="round">{RAYS.map(turn => <path key={turn} d={`M0 ${-radius - 4}v-3.6`} transform={`rotate(${turn})`} />)}</g>
        <circle r={radius} fill={`url(#${id}-sun)`} />
    </g>;
    return <svg className="weather-icon" viewBox="0 0 48 48" shapeRendering="geometricPrecision" aria-hidden="true">
        <defs>
            <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffdf70" /><stop offset="1" stopColor="#ffad1f" /></linearGradient>
            <linearGradient id={`${id}-cloud`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={dark ? '#b3c0ce' : '#f5f9fc'} /><stop offset="1" stopColor={dark ? '#65778b' : '#a9bbca'} /></linearGradient>
        </defs>
        {icon === '☀️' && sun(24, 24, 10)}
        {icon === '🌙' && <path className="weather-moon" fill="#e5edf7" d="M22 8a16.5 16.5 0 1 0 18 22A14 14 0 0 1 22 8Z" />}
        {icon === '🌤️' && <>{sun(18, 17, 7.5)}<g className="weather-cloud"><path transform="translate(8.5 10) scale(.86)" fill={`url(#${id}-cloud)`} d={CLOUD} /></g></>}
        {icon === '☁️' && <g className="weather-cloud"><path fill={`url(#${id}-cloud)`} d={CLOUD} /></g>}
        {falling && <>
            {dark && <g stroke="#58b4ff" strokeWidth="2.6" strokeLinecap="round">{(storm ? [14, 35] : [15, 24.5, 34]).map((x, index) => <path key={x} className={`weather-drop weather-fall-${index}`} d={`M${x} 34l-1.5 5`} />)}</g>}
            {icon === '🌨️' && <g stroke="#d8f0ff" strokeWidth="1.7" strokeLinecap="round">{[15, 24.5, 34].map((x, index) => <path key={x} className={`weather-snow weather-fall-${index}`} d={`M${x} 34v5.2m-2.25-3.9l4.5 2.6m0-2.6l-4.5 2.6`} />)}</g>}
            {icon === '🌫️' && <g className="weather-mist" stroke="#b8cbd6" strokeWidth="2.4" strokeLinecap="round"><path d="M10 37h24M16 42.5h22" /></g>}
            <path transform="translate(0 -5)" fill={`url(#${id}-cloud)`} d={CLOUD} />
            {storm && <path className="weather-lightning" fill="#ffd34d" d="m26 25-7 10.5h5L21.5 45l9-12.5H25l3.5-7.5Z" />}
        </>}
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


    // Nothing moves while the card is out of sight.
    const card = useRef<HTMLElement>(null);
    useEffect(() => {
        const watcher = new IntersectionObserver(([entry]) => card.current?.classList.toggle('is-away', !entry.isIntersecting));
        watcher.observe(card.current!);
        return () => watcher.disconnect();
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

    return <section ref={card} className="dashboard-weather" aria-label={`${city} weather`}>
        <div className="weather-current">
            {current ? <>
                <div className="weather-hero-icon" aria-hidden="true"><WeatherIcon icon={current.icon} /></div>
                <div className="weather-temperature">{weather ? Math.round(weather.current.temperature_2m) : '—'}<sup>°C</sup></div>
                <div className="weather-condition"><span aria-hidden="true"><WeatherIcon icon={current.icon} /></span> {current.label}{todayIndex >= 0 && weather?.daily.precipitation_probability_max[todayIndex] != null && ` · ${weather.daily.precipitation_probability_max[todayIndex]}% chance of ${weather.attribution ? 'precipitation' : 'rain'} today`}</div>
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
                    return <div className="weather-day" key={date} title={`${date}: ${info.label}; ${weather.daily.precipitation_probability_max[index]}% chance of precipitation; high ${Math.round(weather.daily.temperature_2m_max[index])}°C, low ${Math.round(weather.daily.temperature_2m_min[index])}°C`}><span className={`weather-day-name${date === today ? ' is-today' : ''}`}>{dayLabel}</span><span className="weather-day-icon" aria-label={info.label} role="img"><WeatherIcon icon={info.icon} /></span><span className="weather-day-temp">{Math.round(weather.daily.temperature_2m_max[index])}° <small>{Math.round(weather.daily.temperature_2m_min[index])}°</small></span></div>;
                })}</div>
            </> : <p className="weather-forecast-empty">{error ? 'Forecast unavailable.' : 'Loading forecast…'}</p>}
        </div>
    </section>;
}

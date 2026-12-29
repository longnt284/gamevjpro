// Time of day and weather follow from the world clock alone, so every player sees the same sky.
import { hash, clamp, sstep, lerp } from './terrain.js';
export const DAY = 720; // seconds in one game day
export const WEATHER = {
  clear: { name: 'Nắng đẹp', cloud: .25, rain: 0, fog: .0, wind: .3, ash: 0 }, cloudy: { name: 'Nhiều mây', cloud: .7, rain: 0, fog: .08, wind: .5, ash: 0 },
  rain: { name: 'Mưa rừng', cloud: .9, rain: .6, fog: .25, wind: .65, ash: 0 }, storm: { name: 'Giông bão', cloud: 1, rain: 1, fog: .35, wind: 1, ash: 0, bolt: 1 },
  fog: { name: 'Sương mù', cloud: .5, rain: 0, fog: 1, wind: .1, ash: 0 }, ash: { name: 'Tro núi lửa', cloud: .8, rain: 0, fog: .55, wind: .4, ash: 1 },
};
const SLOT = 110, FADE = 22, pick = (i) => { if (i <= 0) return 'clear'; const h = hash(i, 77, 3); return h < .34 ? 'clear' : h < .52 ? 'cloudy' : h < .7 ? 'rain' : h < .81 ? 'storm' : h < .92 ? 'fog' : 'ash'; };
export function weatherAt(t) {
  const i = Math.floor(t / SLOT), a = WEATHER[pick(i - 1)], key = pick(i), b = WEATHER[key], k = sstep(0, FADE, t - i * SLOT), o = { key, name: b.name };
  for (const f of ['cloud', 'rain', 'fog', 'wind', 'ash', 'bolt']) o[f] = lerp(a[f] || 0, b[f] || 0, k); return o;
}
/** 0 = midnight, .25 = sunrise, .5 = noon */
export const dayTime = (t) => { const u = (t / DAY + .17) % 1; return u < .72 ? .22 + (u / .72) * .58 : (.8 + ((u - .72) / .28) * .42) % 1; }; // nights are short
export const daylight = (d) => clamp(Math.sin((d - .25) * 2 * Math.PI) * 2.6 + .28);
export const clockText = (d) => { const m = Math.floor(d * 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

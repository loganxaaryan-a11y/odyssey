// One reversible path. The reading on the ruler is logarithmic in kilometres.
// Render distances are compressed so the viewer can still follow small objects.
import { COSMIC_LANDMARKS as stops } from './data.js?v=continuous';

const gaps = [32, 180, 12, 8, 13, 1.81, 8, 7, 5, 4, 6, 6, 5, 6, 8, 6, 7, 5, 10];
const seconds = [8, 12, 8, 8, 8, 6, 7, 7, 6, 6, 7, 7, 6, 6, 8, 7, 7, 6, 9];
const sum = values => values.reduce((a,v) => [...a, a.at(-1)+v], [0]);
const space = sum(gaps.map(Math.log));
const times = sum(seconds);
export const duration = times.at(-1);
export const last = stops.length - 1;

export function position(exp) {
  const high = stops.findIndex(s => s.exp >= exp);
  if (high < 0) return last;
  if (!high) return 0;
  const low = stops[high-1].exp;
  return high-1 + (exp-low)/(stops[high].exp-low);
}

export function exponent(p) {
  const i = Math.max(0,Math.min(last-1, Math.floor(p)));
  return stops[i].exp + (stops[i+1].exp-stops[i].exp)*(p-i);
}

// A cubic ease with nonzero endpoint speed. Match the rate of apparent
// magnification across chapter boundaries, even on the short Moon–Sun leg.
export function pathAt(time) {
  let i = 0;
  while (i < last && times[i+1] <= time) i++;
  if (i === last) return last;
  const t = Math.max(0,(time-times[i])/seconds[i]);
  const slope = .054 * seconds[i] / Math.log(gaps[i]);
  return i + t * slope + t*t*(3-2*t)*(1-slope);
}

export function timeAt(p) {
  if (p <= 0) return 0;
  if (p >= last) return duration;
  let lo = 0, hi = duration;
  for (let n=0;n<40;n++) {
    const mid = (lo+hi)*.5;
    if (pathAt(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo+hi)*.5;
}

export function magnification(i, p) {
  const j = Math.min(last-1, Math.floor(p));
  return Math.exp(space[i]-space[j] - (p-j)*Math.log(gaps[j]));
}

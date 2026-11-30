// ============================================================================
// ODYSSEY v2 — ASTRONOMICAL DATA, EPHEMERIS, 17 WORLDS & 16 COSMIC LANDMARKS
// ============================================================================

export const KM_PER_AU = 149597870.7;
export const LY_KM = 9.4607e12;
export const MOON_KM = 384400;
export const VOYAGER_KMS = 17.0; // ~38,000 mph

export const TELESCOPE_LIVE_URL = 'https://telescope-live.vercel.app/telescope/index.html';

// J2000 Keplerian Solar System Bodies
export const SOLAR_BODIES = [
  { id: 'sun',     name: 'Sun',     destId: 'sun',     aAU: 0,      e: 0,      inc: 0,    periodDays: 1,       L0: 0,     r: 13.0, col: 0xffd166, velKmS: 0,     distText: 'Solar System Core', lightText: '0 sec' },
  { id: 'mercury', name: 'Mercury', destId: 'mercury', aAU: 0.387,  e: 0.2056, inc: 7.00, periodDays: 87.97,   L0: 252.2, r: 2.0,  col: 0xb0a99f, velKmS: 47.4,  distText: '0.39 AU · 58M km',  lightText: '3.2 light-min' },
  { id: 'venus',   name: 'Venus',   destId: 'venus',   aAU: 0.723,  e: 0.0068, inc: 3.39, periodDays: 224.70,  L0: 181.9, r: 2.9,  col: 0xe8c78b, velKmS: 35.0,  distText: '0.72 AU · 108M km', lightText: '6.0 light-min' },
  { id: 'earth',   name: 'Earth',   destId: 'earth',   aAU: 1.000,  e: 0.0167, inc: 0.00, periodDays: 365.256, L0: 100.5, r: 3.2,  col: 0x4ea8de, velKmS: 29.8,  distText: '1.00 AU · 150M km', lightText: '8.3 light-min' },
  { id: 'mars',    name: 'Mars',    destId: 'mars',    aAU: 1.524,  e: 0.0934, inc: 1.85, periodDays: 686.98,  L0: 355.4, r: 2.4,  col: 0xd96b43, velKmS: 24.1,  distText: '1.52 AU · 228M km', lightText: '12.7 light-min' },
  { id: 'jupiter', name: 'Jupiter', destId: 'jupiter', aAU: 5.204,  e: 0.0489, inc: 1.31, periodDays: 4332.59, L0: 34.4,  r: 6.4,  col: 0xd4a373, velKmS: 13.1,  distText: '5.20 AU · 778M km', lightText: '43.3 light-min' },
  { id: 'saturn',  name: 'Saturn',  destId: 'saturn',  aAU: 9.582,  e: 0.0565, inc: 2.49, periodDays: 10759.2, L0: 50.1,  r: 5.4,  col: 0xe9d8a6, velKmS: 9.7,   distText: '9.58 AU · 1.43B km',lightText: '1.3 light-hrs', hasRings: true },
  { id: 'uranus',  name: 'Uranus',  destId: 'uranus',  aAU: 19.20,  e: 0.0457, inc: 0.77, periodDays: 30688.5, L0: 314.1, r: 4.0,  col: 0x90e0ef, velKmS: 6.8,   distText: '19.2 AU · 2.87B km',lightText: '2.7 light-hrs' },
  { id: 'neptune', name: 'Neptune', destId: 'neptune', aAU: 30.05,  e: 0.0113, inc: 1.77, periodDays: 60182.0, L0: 304.3, r: 3.9,  col: 0x4361ee, velKmS: 5.4,   distText: '30.1 AU · 4.50B km',lightText: '4.2 light-hrs' },
  { id: 'pluto',   name: 'Pluto',   destId: 'pluto',   aAU: 39.48,  e: 0.2488, inc: 17.16,periodDays: 90560.0, L0: 238.9, r: 1.8,  col: 0xcab8a8, velKmS: 4.7,   distText: '39.5 AU · 5.91B km',lightText: '5.5 light-hrs' }
];

export function getLiveDaysSinceJ2000(date = new Date()) {
  const j2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
  return (date.getTime() - j2000) / 86400000;
}

export function solveKeplerAU(b, daysSinceJ2000) {
  if (!b || b.aAU === 0) return { x: 0, y: 0, z: 0 };
  const n = (2 * Math.PI) / b.periodDays;
  const M = ((b.L0 * Math.PI) / 180) + n * daysSinceJ2000;
  let E = M;
  for (let i = 0; i < 4; i++) {
    E = E - (E - b.e * Math.sin(E) - M) / (1 - b.e * Math.cos(E));
  }
  const cosE = Math.cos(E), sinE = Math.sin(E);
  const xv = b.aAU * (cosE - b.e);
  const zv = b.aAU * Math.sqrt(1 - b.e * b.e) * sinE;
  const incRad = (b.inc * Math.PI) / 180;
  return {
    x: xv,
    y: zv * Math.sin(incRad),
    z: zv * Math.cos(incRad)
  };
}

export function getDynamicRouteKm(fromId, toId, days = getLiveDaysSinceJ2000()) {
  if (fromId === toId) return MOON_KM;
  const dest = DEST_MAP[toId];
  if (!dest) return MOON_KM;
  if (dest.tier === 'universe') return dest.distKm;
  if ((fromId === 'earth' && toId === 'moon') || (fromId === 'moon' && toId === 'earth')) return MOON_KM;
  const b1 = SOLAR_BODIES.find((b) => b.id === (fromId === 'moon' ? 'earth' : fromId));
  const b2 = SOLAR_BODIES.find((b) => b.id === (toId === 'moon' ? 'earth' : toId));
  if (b1 && b2) {
    const p1 = solveKeplerAU(b1, days);
    const p2 = solveKeplerAU(b2, days);
    const distAU = Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z);
    if (distAU > 0.001) return distAU * KM_PER_AU;
  }
  return dest.distKm;
}

export function formatCompactDist(km) {
  if (km >= LY_KM * 1e9) return (km / (LY_KM * 1e9)).toFixed(1) + 'B ly';
  if (km >= LY_KM * 1e6) return (km / (LY_KM * 1e6)).toFixed(1) + 'M ly';
  if (km >= LY_KM * 1e3) return (km / (LY_KM * 1e3)).toFixed(1) + 'K ly';
  if (km >= LY_KM * 0.1) return (km / LY_KM).toFixed(2) + ' ly';
  if (km >= 1e9) return (km / 1e9).toFixed(2) + 'B km';
  if (km >= 1e6) return (km / 1e6).toFixed(1) + 'M km';
  if (km >= 1e3) return Math.round(km).toLocaleString() + ' km';
  return km.toFixed(0) + ' km';
}

export function formatLightTimeFromKm(km) {
  const sec = km / 299792.458;
  if (sec < 60) return `${sec.toFixed(2)} light-sec`;
  if (sec < 3600) return `${(sec / 60).toFixed(1)} light-min`;
  if (sec < 86400) return `${(sec / 3600).toFixed(1)} light-hrs`;
  if (sec < 86400 * 365.25) return `${(sec / 86400).toFixed(1)} light-days`;
  const yrs = sec / (86400 * 365.25);
  if (yrs >= 1e9) return `${(yrs / 1e9).toFixed(1)}B light-yrs`;
  if (yrs >= 1e6) return `${(yrs / 1e6).toFixed(1)}M light-yrs`;
  if (yrs >= 1e3) return `${(yrs / 1e3).toFixed(1)}K light-yrs`;
  return `${yrs.toFixed(2)} light-yrs`;
}

export function formatVoyagerYears(km) {
  const sec = km / VOYAGER_KMS;
  const hrs = sec / 3600;
  if (hrs < 48) return `~${hrs.toFixed(1)} hrs`;
  const days = hrs / 24;
  if (days < 450) return `~${Math.round(days)} days`;
  const yrs = days / 365.25;
  if (yrs >= 1e9) return `~${(yrs / 1e9).toFixed(1)}B yrs`;
  if (yrs >= 1e6) return `~${(yrs / 1e6).toFixed(1)}M yrs`;
  if (yrs >= 1e3) return `~${(yrs / 1e3).toFixed(0)}K yrs`;
  return `~${yrs.toFixed(1)} yrs`;
}

export function formatMoonRoundTrips(km) {
  const rt = km / (MOON_KM * 2);
  if (rt < 10) return `${rt.toFixed(1)}× Moon round trip`;
  if (rt < 1e4) return `${Math.round(rt).toLocaleString()}× Moon RT`;
  if (rt < 1e6) return `${(rt / 1e3).toFixed(1)}K× Moon RT`;
  if (rt < 1e9) return `${(rt / 1e6).toFixed(1)}M× Moon RT`;
  if (rt < 1e12) return `${(rt / 1e9).toFixed(1)}B× Moon RT`;
  return `${(rt / 1e12).toFixed(1)}T× Moon RT`;
}

// Compute live "Tonight's Sky" real-time almanac data
export function getTonightsSkyData(date = new Date()) {
  const days = getLiveDaysSinceJ2000(date);
  // Synodic lunar cycle (reference new moon: Jan 6 2000 18:14 UTC -> J2000 + 5.26 days)
  const synodic = 29.53058867;
  const phaseFrac = (((days - 5.26) % synodic) + synodic) % synodic / synodic;
  const illum = Math.round(((1 - Math.cos(phaseFrac * Math.PI * 2)) / 2) * 100);
  let phaseName = 'New Moon';
  if (phaseFrac < 0.03 || phaseFrac > 0.97) phaseName = 'New Moon';
  else if (phaseFrac < 0.22) phaseName = 'Waxing Crescent';
  else if (phaseFrac < 0.28) phaseName = 'First Quarter';
  else if (phaseFrac < 0.47) phaseName = 'Waxing Gibbous';
  else if (phaseFrac < 0.53) phaseName = 'Full Moon';
  else if (phaseFrac < 0.72) phaseName = 'Waning Gibbous';
  else if (phaseFrac < 0.78) phaseName = 'Last Quarter';
  else phaseName = 'Waning Crescent';

  // Saturn ring tilt approximation (29.46 yr cycle; ring plane crossing occurred March 2025 -> ~0°, opening southwards in 2026!)
  const saturnCycle = ((days - 9213) / 10759.22) * Math.PI * 2;
  const ringTiltDeg = (Math.sin(saturnCycle) * 26.7).toFixed(1);

  // Live distances & solar elongation for bright naked-eye planets
  const ePos = solveKeplerAU(SOLAR_BODIES.find((b) => b.id === 'earth'), days);
  const toSun = { x: -ePos.x, z: -ePos.z };
  const sunLen = Math.hypot(toSun.x, toSun.z);

  const visiblePlanets = ['venus', 'mars', 'jupiter', 'saturn'].map((pid) => {
    const b = SOLAR_BODIES.find((x) => x.id === pid);
    const p = solveKeplerAU(b, days);
    const dx = p.x - ePos.x, dy = p.y - ePos.y, dz = p.z - ePos.z;
    const distAU = Math.hypot(dx, dy, dz);
    const dot = (dx * toSun.x + dz * toSun.z) / (Math.hypot(dx, dz) * sunLen);
    const elongDeg = Math.round(Math.acos(Math.max(-1, Math.min(1, dot))) * 180 / Math.PI);
    const visibility = elongDeg > 135 ? 'Prime Opposition Sky' : elongDeg > 55 ? 'Bright Evening / Pre-Dawn' : elongDeg > 20 ? 'Low Twilight Horizon' : 'Near Solar Glare';
    return {
      id: pid,
      name: b.name,
      distAU: distAU.toFixed(2),
      lightTime: formatLightTimeFromKm(distAU * KM_PER_AU),
      elongDeg,
      visibility
    };
  });

  // Live Galilean moon offsets (Io, Europa, Ganymede, Callisto)
  const galMoons = [
    { name: 'Io',       period: 1.7691, r: 5.9,  phase0: 0.4 },
    { name: 'Europa',   period: 3.5512, r: 9.4,  phase0: 1.9 },
    { name: 'Ganymede', period: 7.1546, r: 15.0, phase0: 3.2 },
    { name: 'Callisto', period: 16.689, r: 26.3, phase0: 5.1 }
  ].map((m) => {
    const ang = m.phase0 + (days / m.period) * Math.PI * 2;
    return { name: m.name, x: Math.sin(ang) * m.r };
  }).sort((a, b) => a.x - b.x);

  return {
    dateStr: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    phaseName,
    phaseFrac,
    illum,
    lunarAgeDays: (phaseFrac * synodic).toFixed(1),
    ringTiltDeg,
    visiblePlanets,
    galileanOrder: galMoons.map((m) => m.name).join(' · ')
  };
}

// ============================================================================
// 17 FLIGHT & SPACE-WARP DESTINATIONS (with Synchronized Story Chapters)
// ============================================================================
export const DESTINATIONS = [
  {
    id: 'moon', tier: 'solar', quick: true, featured: true,
    name: 'The Moon (1:1)', short: 'Moon 1:1',
    sub: '384,400 km · Exact 1:1 Apollo 8 Earthrise',
    badge: 'TRUE 1:1', distKm: MOON_KM, lightText: '1.28 light-sec',
    realSec: 259200, scaleSec: 95, radius: 6.545, orbColor: '#d9d8d2',
    desc: 'Exact 1:1 Earth–Moon separation (384,400 km) and 3.67:1 diameter ratio. Drift across cislunar vacuum and watch true 1.90° Earthrise over the lunar limb.',
    chapters: [
      { p: 0.00, kicker: 'LOW EARTH ORBIT · 400 KM', text: 'Glowing cities trace the night hemisphere beneath a thin sapphire Rayleigh limb.' },
      { p: 0.22, kicker: 'TRANS-LUNAR INJECTION', text: 'Leaving Earth’s gravity well — 30 full Earth diameters stretch between you and the Moon.' },
      { p: 0.52, kicker: 'CISLUNAR VACUUM · 192,000 KM', text: 'Halfway across true 1:1 space. Look back to see Earth shrink to a delicate sapphire marble.' },
      { p: 0.90, kicker: 'APOLLO 8 EARTHRISE · 1.90°', text: 'Skimming ancient lunar highlands as Earth rises at its true 1.90° angular diameter.' }
    ]
  },
  {
    id: 'earth', tier: 'solar', quick: false,
    name: 'Earth (Home)', short: 'Earth',
    sub: '400-km ISS Horizon · Night Cities & Clouds',
    badge: 'Home Base', distKm: MOON_KM, lightText: '1.28 light-sec',
    realSec: 259200, scaleSec: 90, radius: 24.0, orbColor: '#4ea8de',
    desc: 'Return to our 2K NASA Blue Marble — sweep across golden ocean sunglint, drifting cyclone cloud decks, amber twilight, and glowing coastlines.',
    chapters: [
      { p: 0.00, kicker: 'HOMEWARD BOUND', text: 'Turning back toward the Pale Blue Dot across cislunar space.' },
      { p: 0.85, kicker: 'ORBITAL SUNRISE', text: 'Sunlight slices through Earth’s troposphere, igniting an amber-cobalt horizon arc.' }
    ]
  },
  {
    id: 'sun', tier: 'solar', quick: true,
    name: 'The Sun (Sol)', short: 'The Sun',
    sub: '150M km · Boiling GLSL Plasma & Corona',
    badge: '195× Moon RT', distKm: 149.6e6, lightText: '8.3 light-min',
    realSec: 9.6e6, scaleSec: 130, radius: 52.0, orbColor: '#ffb703',
    specialBtn: 'Toggle 1:109 Earth Marble',
    desc: '109× wider than Earth (fits 1.3 million Earths inside). Polarized solar shielding reveals boiling photosphere convection cells and magnetic prominence loops.',
    chapters: [
      { p: 0.00, kicker: 'SOLAR APPROACH · PARKER CORRIDOR', text: 'Polarized canopy shields automatically darken as solar irradiance surges.' },
      { p: 0.86, kicker: 'PHOTOSPHERE · 5,778 K', text: 'Convective plasma granules the size of Texas boil across the solar surface. Toggle the 1:109 Earth marble to feel the scale.' }
    ]
  },
  {
    id: 'mercury', tier: 'solar', quick: false,
    name: 'Mercury', short: 'Mercury',
    sub: '58M km from Sun · Blazing 2.8× Solar Glare',
    badge: '120× Moon RT', distKm: 91.7e6, lightText: '5.1 light-min',
    realSec: 5.9e6, scaleSec: 115, radius: 13.0, orbColor: '#a89f96',
    desc: 'Smallest planet (4,880 km wide), locked in a 3:2 spin-orbit resonance beneath a scorching 3×-larger Sun and ancient Caloris impact basins.',
    chapters: [
      { p: 0.00, kicker: 'INNER SOLAR SYSTEM DESCENT', text: 'Diving deep into the Sun’s gravity well toward the innermost rocky world.' },
      { p: 0.86, kicker: 'CALORIS BASIN OVERLOOK', text: '430°C sunlit cliffs sit beside permanently shadowed polar craters holding water ice.' }
    ]
  },
  {
    id: 'venus', tier: 'solar', quick: false,
    name: 'Venus', short: 'Venus',
    sub: '108M km · Golden Sulfuric Cloud Decks',
    badge: '55× Moon RT', distKm: 41.4e6, lightText: '2.3 light-min',
    realSec: 2.7e6, scaleSec: 110, radius: 21.0, orbColor: '#e8c78b',
    desc: 'Earth’s runaway greenhouse twin — wrapped in super-rotating golden sulfuric-acid clouds racing around the globe every four days.',
    chapters: [
      { p: 0.00, kicker: 'VENUSIAN TRANSFER', text: 'Heading sunward to the brightest planet in Earth’s evening and morning sky.' },
      { p: 0.86, kicker: 'SUPER-ROTATING CLOUD DECKS', text: '60 km above a 465°C basalt surface, golden cloud bands whip past at 360 km/h.' }
    ]
  },
  {
    id: 'mars', tier: 'solar', quick: true,
    name: 'Mars', short: 'Mars',
    sub: '228M km · Valles Marineris & Salmon Haze',
    badge: '293× Moon RT', distKm: 225e6, lightText: '12.5 light-min',
    realSec: 1.4e7, scaleSec: 125, radius: 16.5, orbColor: '#d96b43',
    desc: 'The Red Planet — scarred by the 4,000-km Valles Marineris canyon, towering Olympus Mons, dusty salmon atmosphere, and tiny moons Phobos & Deimos.',
    chapters: [
      { p: 0.00, kicker: 'HOHMANN TRANSFER TO MARS', text: 'Crossing interplanetary space toward the fourth rock from the Sun.' },
      { p: 0.86, kicker: 'VALLES MARINERIS & PHOBOS', text: 'A canyon wide enough to span the United States beneath a thin butterscotch-salmon limb.' }
    ]
  },
  {
    id: 'jupiter', tier: 'solar', quick: true,
    name: 'Jupiter & 4 Moons', short: 'Jupiter',
    sub: '778M km · Great Red Spot & Galilean Moons',
    badge: '817× Moon RT', distKm: 628.7e6, lightText: '35 light-min',
    realSec: 4.0e7, scaleSec: 150, radius: 34.0, orbColor: '#d4a373',
    flyby: 'mars',
    desc: 'King of the planets — 11× Earth’s diameter, swirling ammonia jet streams, the Great Red Spot, and live orbiting Io, Europa, Ganymede, and Callisto.',
    chapters: [
      { p: 0.00, kicker: 'OUTER SYSTEM CRUISE', text: 'Passing the Asteroid Belt toward a gas giant more massive than all other planets combined.' },
      { p: 0.50, kicker: 'MARS GRAVITY ASSIST', text: 'Sweeping past Mars on the long climb out to 5.2 AU.' },
      { p: 0.86, kicker: 'GALILEAN SYSTEM ARRIVAL', text: 'Io, Europa, Ganymede, and Callisto trace clockwork orbits above swirling zonal bands.' }
    ]
  },
  {
    id: 'saturn', tier: 'solar', quick: true, featured: true,
    name: 'Saturn & Ring Skim', short: 'Saturn Rings',
    sub: '1.43B km · Planet-Shadowed Rings & 3D Ice Boulders',
    badge: '1,626× Moon RT', distKm: 1.275e9, lightText: '71 light-min',
    realSec: 8.2e7, scaleSec: 160, radius: 30.0, orbColor: '#e9d8a6',
    flyby: 'jupiter',
    desc: '282,000-km crystalline ring system casting crisp shadows onto Saturn’s golden bands — skim directly through sunlit tumbling 3D ice boulders beside the Cassini Division.',
    chapters: [
      { p: 0.00, kicker: 'CASSINI TRAJECTORY · 9.5 AU', text: 'Cruising nearly a billion miles out where sunlight is 90× fainter than on Earth.' },
      { p: 0.50, kicker: 'JUPITER SLINGSHOT', text: 'Using Jupiter’s colossal gravity well to accelerate toward the ringed giant.' },
      { p: 0.86, kicker: 'CASSINI DIVISION RING SKIM', text: 'Skimming paper-thin sheets of pure water-ice boulders as Saturn’s night shadow slices across the rings.' }
    ]
  },
  {
    id: 'uranus', tier: 'solar', quick: false,
    name: 'Uranus', short: 'Uranus',
    sub: '2.87B km · 97.8° Sideways Tilt & Vertical Rings',
    badge: '3,577× Moon RT', distKm: 2.72e9, lightText: '2.5 light-hrs',
    realSec: 1.7e8, scaleSec: 170, radius: 22.0, orbColor: '#90e0ef',
    flyby: 'saturn',
    desc: 'An aquamarine methane ice giant knocked completely onto its side (97.8° axial tilt), rolling around the Sun encircled by 13 delicate vertical rings.',
    chapters: [
      { p: 0.00, kicker: 'ICE GIANT EXPEDITION · 19 AU', text: 'Leaving the golden gas giants behind for the frigid pale-cyan outer frontier.' },
      { p: 0.86, kicker: 'SIDEWAYS WORLD', text: 'Uranus rolls along its orbit with dark vertical rings and 42-year polar seasons.' }
    ]
  },
  {
    id: 'neptune', tier: 'solar', quick: false,
    name: 'Neptune & Triton', short: 'Neptune',
    sub: '4.50B km · Supersonic Winds & Captured Moon',
    badge: '5,658× Moon RT', distKm: 4.35e9, lightText: '4.0 light-hrs',
    realSec: 2.8e8, scaleSec: 180, radius: 21.5, orbColor: '#4361ee',
    desc: 'Deep azure ice giant swept by 2,100 km/h supersonic methane winds — orbited backward by geologically active ice-volcano moon Triton.',
    chapters: [
      { p: 0.00, kicker: '30 AU · EDGE OF THE PLANETS', text: 'Sunlight takes four full hours to reach this deep-azure ice giant.' },
      { p: 0.86, kicker: 'NEPTUNE & RETROGRADE TRITON', text: 'The fiercest supersonic winds in the Solar System beneath bright high-altitude methane clouds.' }
    ]
  },
  {
    id: 'pluto', tier: 'solar', quick: false,
    name: 'Pluto & Charon', short: 'Pluto',
    sub: '5.91B km · New Horizons Tombaugh Heart',
    badge: '7,479× Moon RT', distKm: 5.75e9, lightText: '5.3 light-hrs',
    realSec: 3.7e8, scaleSec: 190, radius: 13.0, orbColor: '#cab8a8',
    desc: 'Mapped by NASA New Horizons: a 1,600-km nitrogen-ice heart (Sputnik Planitia), reddish tholin mountains, thin blue haze, and binary partner Charon.',
    chapters: [
      { p: 0.00, kicker: 'KUIPER BELT FLYBY · 39.5 AU', text: 'Tracing NASA New Horizons’ 9.5-year sprint into the icy third zone of our Solar System.' },
      { p: 0.86, kicker: 'TOMBAUGH REGIO & CHARON', text: 'Glaciers of frozen nitrogen shine beneath a delicate blue atmospheric haze.' }
    ]
  },
  {
    id: 'proxima', tier: 'universe', quick: false,
    name: 'Proxima Centauri b', short: 'Proxima b',
    sub: '4.24 ly · Nearest Exoplanet & Twin Alpha Cen',
    badge: '52.2M× Moon RT', distKm: 4.24 * LY_KM, lightText: '4.24 light-yrs',
    realSec: 4.24 * 365.25 * 86400, scaleSec: 205, radius: 20.0, orbColor: '#f07167',
    desc: 'Earth’s closest exoplanet neighbor — a tidally locked rocky world orbiting a flaring crimson red dwarf, with binary suns Alpha Centauri A & B gleaming in its sky.',
    chapters: [
      { p: 0.00, kicker: 'INTERSTELLAR WARP ENGAGED', text: 'Crossing 40 trillion kilometers of interstellar void to our nearest stellar neighbor.' },
      { p: 0.86, kicker: 'ETERNAL TWILIGHT RING', text: 'Tidally locked beneath a crimson red dwarf — permanent day on one side, endless starlit ice on the other.' }
    ]
  },
  {
    id: 'orion', tier: 'universe', quick: true,
    name: 'Great Orion Nebula (M42)', short: 'Orion Nebula',
    sub: '1,344 ly · Volumetric Stellar Nursery Fly-In',
    badge: '16.5B× Moon RT', distKm: 1344 * LY_KM, lightText: '1,344 light-yrs',
    realSec: 1344 * 365.25 * 86400, scaleSec: 215, radius: 34.0, orbColor: '#e07a5f',
    specialBtn: 'Toggle Infrared View',
    desc: 'Drift inside a 24-light-year-wide volumetric cavern of glowing ionized hydrogen and oxygen sculpted by ultraviolet winds from the newborn Trapezium cluster.',
    chapters: [
      { p: 0.00, kicker: 'ORION ARM WARP · 1,344 LY', text: 'Warping into the sword of Orion — the nearest massive star-forming nursery to Earth.' },
      { p: 0.86, kicker: 'TRAPEZIUM STELLAR CAVERN', text: 'Toggle Infrared View to pierce the glowing dust veils and reveal newborn protoplanetary disks.' }
    ]
  },
  {
    id: 'pillars', tier: 'universe', quick: true,
    name: 'Pillars of Creation (M16)', short: 'Pillars M16',
    sub: '6,500 ly · Hubble Optical ↔ JWST Infrared',
    badge: '80B× Moon RT', distKm: 6500 * LY_KM, lightText: '6,500 light-yrs',
    realSec: 6500 * 365.25 * 86400, scaleSec: 225, radius: 36.0, orbColor: '#72a1c4',
    specialBtn: 'Toggle JWST Infrared',
    desc: 'Three towering 5-light-year columns of interstellar gas and dust in the Eagle Nebula — seamlessly morph between Hubble visible light and James Webb infrared.',
    chapters: [
      { p: 0.00, kicker: 'EAGLE NEBULA · SERPENS', text: 'Light leaving these towers today started traveling before the Egyptian pyramids were built.' },
      { p: 0.86, kicker: 'HUBBLE ↔ JAMES WEBB VIEW', text: 'Toggle JWST Infrared to turn opaque golden dust translucent and reveal ruby baby stars inside.' }
    ]
  },
  {
    id: 'sgra', tier: 'universe', quick: true, featured: true,
    name: 'Sagittarius A* Black Hole', short: 'Sagittarius A*',
    sub: '26,670 ly · Raymarched Lensing & Photon Ring',
    badge: '328B× Moon RT', distKm: 26670 * LY_KM, lightText: '26,670 light-yrs',
    realSec: 26670 * 365.25 * 86400, scaleSec: 235, radius: 42.0, orbColor: '#ff9f1c',
    specialBtn: 'Toggle Horizon Dilation',
    desc: '4.3 million solar masses at the Milky Way’s heart — real-time GLSL raymarched gravitational lensing bending light into an Einstein photon ring and Doppler-beamed accretion disk.',
    chapters: [
      { p: 0.00, kicker: 'GALACTIC CORE · 26,670 LY', text: 'Plunging inward toward the supermassive gravitational anchor of our entire galaxy.' },
      { p: 0.86, kicker: 'EVENT HORIZON & PHOTON SPHERE', text: 'Spacetime itself bends the far side of the accretion disk over and beneath the shadow. Toggle Horizon Dilation to feel relativistic time slow.' }
    ]
  },
  {
    id: 'andromeda', tier: 'universe', quick: true,
    name: 'Andromeda Galaxy (M31)', short: 'Andromeda',
    sub: '2.54M ly · One Trillion Stars on Collision Course',
    badge: '31T× Moon RT', distKm: 2.537e6 * LY_KM, lightText: '2.54M light-yrs',
    realSec: 2.537e6 * 365.25 * 86400, scaleSec: 245, radius: 54.0, orbColor: '#98c1d9',
    desc: 'Our colossal sister spiral — 220,000 light-years wide and home to one trillion stars, racing toward the Milky Way at 110 km/s for a cosmic merger in 4.5 billion years.',
    chapters: [
      { p: 0.00, kicker: 'INTERGALACTIC VOID · 2.54M LY', text: 'Leaving the Milky Way behind — every speck in view is an entire galaxy.' },
      { p: 0.86, kicker: 'ONE TRILLION SUNS', text: 'The farthest object visible to the unaided human eye from a dark backyard sky.' }
    ]
  },
  {
    id: 'cosmicweb', tier: 'universe', quick: false,
    name: 'Laniakea & 93B-ly Web', short: 'Cosmic Web',
    sub: '93 Billion ly · Superclusters & Filament Rivers',
    badge: '1.1Q× Moon RT', distKm: 4.65e10 * LY_KM, lightText: '46.5B ly radius',
    realSec: 4.65e10 * 365.25 * 86400, scaleSec: 255, radius: 64.0, orbColor: '#64dfdf',
    specialBtn: 'Toggle Dark-Matter Filaments',
    desc: 'Step outside all galaxies to witness the grand neural architecture of the Observable Universe — glowing supercluster filaments weaving around vast cosmic voids.',
    chapters: [
      { p: 0.00, kicker: 'COSMIC HORIZON WARP', text: 'Zooming beyond every local galaxy into the largest known architecture in nature.' },
      { p: 0.86, kicker: '93 BILLION LIGHT-YEARS ACROSS', text: 'Two trillion galaxies strung like luminous beads along dark-matter filaments.' }
    ]
  }
];

export const DEST_MAP = Object.fromEntries(DESTINATIONS.map((d) => [d.id, d]));

// ============================================================================
// 20 MICRO-TO-MACRO POWERS-OF-10 COSMIC LANDMARKS (30 cm -> 93B Light-Years!)
// ============================================================================
export const COSMIC_LANDMARKS = [
  {
    id: 'ground', short: 'Ants & Grass', name: 'Living Ground (30 cm)',
    exp: -3.50, pitch: 0.92, col: '#84cc16',
    spanLabel: '30 centimeters',
    note: 'A single quiet patch of Earth — ants tracing sunlit moss and grass blades. Every human story begins on a surface like this.'
  },
  {
    id: 'stargazer', short: 'Stargazer', name: 'Backyard Observatory (15 m)',
    exp: -1.82, pitch: 0.62, col: '#e3b567',
    spanLabel: '15 meters',
    note: 'One person beside a brass tripod telescope on a hilltop, looking up into the night sky.'
  },
  {
    id: 'city', short: 'City Lights', name: 'City & Coastline (15 km)',
    exp: 1.18, pitch: 0.56, col: '#f6bd60',
    spanLabel: '15 kilometers',
    note: 'Neighborhoods dissolve into golden constellations of streetlamps, bridges, and coastal roads.'
  },
  {
    id: 'clouds', short: 'Stratosphere', name: 'Clouds & Ozone Edge (400 km)',
    exp: 2.60, pitch: 0.44, col: '#7ec4ff',
    spanLabel: '400 kilometers · ISS Altitude',
    note: 'Rising through cyclone cloud decks into Low Earth Orbit — the entire blue sky thins to a paper-thin sapphire ribbon.'
  },
  {
    id: 'earth', short: 'Earth', name: 'Planet Earth',
    exp: 4.106, pitch: 0.34, col: '#60b6ff',
    spanLabel: '12,756 km',
    note: 'Our entire world spinning quietly in velvet dark — every ocean, mountain, and eight billion lives suspended on one fragile sphere.'
  },
  {
    id: 'moon-orbit', short: 'Moon Orbit', name: 'Earth & Moon Orbit',
    exp: 5.886, pitch: 0.44, col: '#9fd6ff',
    spanLabel: '768,800 km across',
    note: 'You could line up every single planet in the Solar System side-by-side inside the gap between Earth and the Moon.'
  },
  {
    id: 'sun-scale', short: 'The Sun', name: 'The Sun (Swallowing Moon Orbit)',
    exp: 6.144, pitch: 0.36, col: '#ffd166',
    spanLabel: '1.39 Million km',
    note: 'Our star is nearly twice as wide as the entire Earth–Moon orbit — fitting 1.3 million Earths inside.'
  },
  {
    id: 'inner-solar', short: 'Inner Planets', name: 'Sun, Mercury, Venus, Earth & Mars',
    exp: 8.48, pitch: 0.52, col: '#e3b567',
    spanLabel: '300M km · 2 AU',
    note: 'Mercury, Venus, Earth, and Mars sweep around the Sun — sunlight takes 8.3 minutes to cross to Earth.'
  },
  {
    id: 'outer-solar', short: 'Outer Giants', name: 'Jupiter, Saturn, Uranus & Neptune',
    exp: 9.954, pitch: 0.56, col: '#f4a261',
    spanLabel: '9.0 Billion km · 60 AU',
    note: 'The giant worlds span 11,700× the Moon’s orbit. Earth is now smaller than a single pixel at the center.'
  },
  {
    id: 'voyager', short: 'Voyager 1', name: 'Kuiper Belt & Pale Blue Dot',
    exp: 10.69, pitch: 0.50, col: '#8ecae6',
    spanLabel: '49 Billion km · 330 AU',
    note: 'At 165 AU, Voyager 1 looks back at Earth as a single mote of dust suspended in a sunbeam.'
  },
  {
    id: 'heliosphere', short: 'Heliosphere', name: 'Solar Heliosphere Bubble',
    exp: 11.60, pitch: 0.42, col: '#64dfdf',
    spanLabel: '400 Billion km',
    note: 'The protective magnetic teardrop inflated by the solar wind pushing back against interstellar space.'
  },
  {
    id: 'oort', short: 'Oort Cloud', name: 'The Oort Cloud',
    exp: 13.05, pitch: 0.46, col: '#a8dadc',
    spanLabel: '1.2 Light-Years',
    note: 'A vast spherical shell of a trillion icy comets marking the farthest gravitational reach of our Sun.'
  },
  {
    id: 'nearby-stars', short: 'Nearest Stars', name: 'Local Stellar Neighborhood',
    exp: 14.25, pitch: 0.38, col: '#ff9f68',
    spanLabel: '19 Light-Years',
    note: 'Alpha & Proxima Centauri (4.24 ly), Barnard’s Star, Sirius (8.6 ly), and Tau Ceti suspended in 3D space.'
  },
  {
    id: 'orion-cloud', short: 'Local Bubble', name: 'Local Bubble & Orion Clouds',
    exp: 15.65, pitch: 0.44, col: '#e07a5f',
    spanLabel: '470 Light-Years',
    note: 'A 300-light-year supernova cavity cradling our Sun, ringed by glowing star-forming nebulae.'
  },
  {
    id: 'orion-arm', short: 'Orion Arm', name: 'Orion–Cygnus Spiral Arm',
    exp: 16.95, pitch: 0.52, col: '#7db7ff',
    spanLabel: '9,400 Light-Years',
    note: 'A sweeping stellar river of young blue O-type stars winding around the galactic core.'
  },
  {
    id: 'milky-way', short: 'Milky Way', name: 'The Milky Way Galaxy',
    exp: 17.98, pitch: 0.62, col: '#9ec5fe',
    spanLabel: '100,000 Light-Years',
    note: '300 billion suns spiraling around Sagittarius A*. Every human who ever lived is inside that tiny cyan ring.'
  },
  {
    id: 'local-group', short: 'Local Group', name: 'The Local Group of Galaxies',
    exp: 19.68, pitch: 0.48, col: '#c7b8ea',
    spanLabel: '5 Million Light-Years',
    note: 'Milky Way, Andromeda (M31), Triangulum (M33), and the Magellanic Clouds dancing through intergalactic space.'
  },
  {
    id: 'virgo', short: 'Virgo Cluster', name: 'Virgo Supercluster',
    exp: 20.95, pitch: 0.44, col: '#93c5fd',
    spanLabel: '100 Million Light-Years',
    note: 'Over 100 galaxy groups and 47,000 galaxies surrounding the massive Virgo core.'
  },
  {
    id: 'laniakea', short: 'Laniakea', name: 'Laniakea Supercluster',
    exp: 21.72, pitch: 0.50, col: '#f6bd60',
    spanLabel: '520 Million Light-Years',
    note: '“Immeasurable Heaven” — 100,000 galaxies flowing like luminous river basins toward the Great Attractor.'
  },
  {
    id: 'universe', short: 'Observable Universe', name: 'Observable Universe & CMB',
    exp: 23.944, pitch: 0.42, col: '#64dfdf',
    spanLabel: '93 Billion Light-Years',
    note: 'Two trillion galaxies woven along cosmic filaments — and somehow, a tiny speck inside it learned to look up and wonder.'
  }
];

export function describeCosmicScale(exp) {
  const km = Math.pow(10, exp);
  let spanText = '';
  let lightText = '';
  let earthFeel = '';

  if (km < 0.001) {
    spanText = `${Math.round(km * 1e5)} cm`;
    lightText = `${(km / 299792.458 * 1e9).toFixed(1)} nanosec`;
    earthFeel = 'Standing right on Earth’s surface';
  } else if (km < 1.0) {
    spanText = `${Math.round(km * 1000)} m`;
    lightText = `${(km / 299792.458 * 1e6).toFixed(2)} microsec`;
    earthFeel = 'Backyard horizon scale';
  } else {
    spanText = formatCompactDist(km);
    lightText = formatLightTimeFromKm(km);
    const earths = km / 12756;
    if (exp < 3.6) earthFeel = 'Rising above Earth’s surface';
    else if (exp < 4.6) earthFeel = `${earths.toFixed(1)}× Earth’s diameter`;
    else if (exp < 7.5) earthFeel = `${Math.round(earths).toLocaleString()} Earths wide`;
    else if (exp < 11.2) earthFeel = `${(km / KM_PER_AU).toFixed(1)} AU · Earth is a sub-pixel speck`;
    else if (exp < 16.5) earthFeel = `${(km / LY_KM).toFixed(exp < 13.5 ? 2 : 0)} ly · Solar System vanishes`;
    else if (exp < 19.2) earthFeel = `${((km / LY_KM) / 1000).toFixed(1)}K ly · 1 of 300B stars`;
    else if (exp < 22.2) earthFeel = `${((km / LY_KM) / 1e6).toFixed(1)}M ly · 1 of 100K galaxies`;
    else earthFeel = `${((km / LY_KM) / 1e9).toFixed(1)}B ly · 2 trillion galaxies`;
  }

  return { spanText, lightText, analogy: earthFeel };
}

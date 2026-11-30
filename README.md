# Odyssey — 1:1 Earth–Moon, Solar System Observatory & Cosmic Scale

An interactive Three.js WebGL space observatory featuring true 1:1 Earth–Moon orbital transit, real 2K planetary textures, a live J2000 Solar System orrery with Tonight’s Real Sky almanac, a real-time GLSL raymarched Sagittarius A\* black hole, and a continuous 16-tier Powers-of-10 voyage across the Observable Universe — paired with [Telescope Live](https://telescope-live-logan-d475.vercel.app/).

**Live Site:** https://loganxaaryan-a11y.github.io/odyssey/

## Highlights

- **Effortless Planet Journeys & Signature Voyages:** Launch straight from the smoked-titanium canopy shutters or hop across 17 destinations in one tap via the Quick Journey Rail (`[` / `]` shortcuts), with synchronized cinematic story captions.
- **Self-Hosted 2K WebP Planetary Textures (`assets/textures/`):** NASA & Solar System Scope 2K maps for Earth (day, night cities, specular ocean, clouds), Moon, Mercury, Venus, Mars, Jupiter, Saturn + rings, Uranus, Neptune, Pluto (New Horizons Tombaugh Regio), Sun, and the Milky Way.
- **Physical GLSL Shaders & HDR ACES Filmic Bloom (`js/shaders.js`):**
  - Real-time **raymarched Sagittarius A\* black hole** with curved null geodesics, Einstein photon ring, Doppler-beamed accretion disk, and Horizon Dilation mode.
  - **Planet-shadowed Saturn rings** + analytic ring shadows cast onto Saturn’s clouds + 650 tumbling 3D ice boulders.
  - Volumetric GLSL **Orion Nebula & Pillars of Creation** with smooth **Hubble Optical ↔ JWST Infrared** morphing.
  - **HDR Half-Float + ACES Filmic tone mapping** + selective optical bloom.
- **16-Tier Continuous Powers-of-10 Cosmic Scale (`js/cosmic.js`):** Smooth volumetric cross-fades across 16 nested 3D landmarks from **Earth (`10^4.1 km`)** → **The Sun swallowing the Moon orbit** → **Voyager 1 (165 AU)** → **Oort Cloud** → **Real 3D Nearest Stars** → **Milky Way** → **Local Group** → **Laniakea** → **93B-ly Observable Universe**, with magnetic landmark auto-voyage pacing.
- **Live J2000 Solar System Observatory & Tonight’s Real Sky (`js/orrery.js`):** Real-time Keplerian orbits, clickable moon zoom, live Moon illumination %, Saturn’s current ring tilt, Jupiter’s Galilean moon order tonight, and direct comparison in Telescope Live.
- **Adaptive Procedural Web Audio (`js/audio.js`) & Red-Light Night Mode (`R`):** Destination-reactive harmonic space drones + dark-adapted astronomical red-light HUD.

## Structure

- `index.html` & `styles.css` — Zero-CDN dark observatory shell and design system
- `js/main.js` — Master renderer, gestures, HUD, and playback orchestrator
- `js/shaders.js` — Earth, planet, ring shadow, boiling Sun, raymarched black hole, volumetric nebula, and ACES HDR bloom shaders
- `js/worlds.js` — Local 2K WebP texture bank & all 17 Flight & Space Warp worlds
- `js/cosmic.js` — 16-landmark continuous Powers-of-10 cosmic scale engine
- `js/orrery.js` — J2000 Solar System orrery with orbiting moons
- `js/data.js` — Astronomical ephemeris, Tonight’s Sky almanac, story chapters, and cosmic scale metadata
- `js/audio.js` — Procedural spatial Web Audio soundscape

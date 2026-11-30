# Odyssey — 1:1 Earth–Moon, Solar System Observatory & Observable Universe

An interactive Three.js WebGL space observatory featuring true 1:1 Earth–Moon orbital transit, a live J2000 Keplerian Solar System orrery, Powers-of-10 Cosmic Zoom, and deep-space warp destinations across 17 worlds — integrated with [Telescope Live](https://telescope-live-logan-d475.vercel.app/).

## Highlights

- **Flight & Warp (17 Destinations):** 11 Solar System worlds (Earth, Moon, Sun, Mercury, Venus, Mars, Jupiter, Saturn with 3D ice ring boulders, Uranus, Neptune, Pluto) and 6 Observable Universe wonders (Orion Nebula, Pillars of Creation with JWST toggle, Milky Way, Sagittarius A*, Andromeda, Cosmic Web).
- **Physical GLSL Shaders:** High-resolution Earth day/night/cloud/specular shader with cloud shadows, ocean glint, golden terminator, night city lights, and Rayleigh atmospheric limb; Lommel–Seeliger lunar regolith; calibrated selective optical bloom.
- **Solar System Observatory:** Real-time J2000 Keplerian ephemeris with True AU and Orrery scale toggles, live Earth distances, light-time readouts, and instant jump-to-fly.
- **Cosmic Zoom (Powers of 10):** Continuous logarithmic scale voyage from `10^4.2 km` (Earth–Moon) out to `10^24 km` (the Observable Universe).
- **Observatory Controls:** Camera Director / Forward / Look Back modes, live relative Sky Map, Cupola frame, Web Audio ambient engine, Red-Light Night Vision mode (`R`), and Pure View (`H`).

## Running Locally

Open `index.html` over any static HTTP server (for example `python3 -m http.server 8080`).

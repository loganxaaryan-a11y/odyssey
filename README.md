# Odyssey

[Open the observatory](https://loganxaaryan-a11y.github.io/odyssey/) · [Telescope Live](https://telescope-live.vercel.app/telescope/index.html)

Odyssey is a browser-based Three.js observatory. Start with Cosmic Zoom, enter Earth orbit for a free flight, or choose a journey from the opening screen.

## Exploring

- **Cosmic Zoom** has 20 stops between a patch of grass and the observable universe. [Start the continuous journey](https://loganxaaryan-a11y.github.io/odyssey/#cosmic-zoom). A full trip takes 139 seconds at normal speed. Tap Out or In to reverse, or Pure view to hide the panels. Play at half, normal or double speed. Step with the arrows, drag to rotate, or pinch and scroll to change scale. Each stop links to a related view. Select Cosmic Zoom again to return.
- **Flight** offers 17 destinations. The bracket keys change worlds. Scrub the flight timeline or select a new pace. The Moon, Mars, Jupiter and Saturn also offer landings on the Moon, Mars, Europa and Titan respectively. On the ground, use Horizon or Find to reorient the camera.
- **Solar System** starts with compact orbits. Switch to AU spacing to see relative distances. Select a date to pause at noon UTC, accelerate time, or use Today to return to the current date. Select a planet to focus or launch a flight.
- **Controls** includes optional procedural audio, a cupola overlay, camera angles and night mode. H hides or restores the controls, R switches night mode and Escape closes panels.

## Scale and accuracy

The Earth–Moon journey uses proportional radii and separation, with a compressed travel time. Other flights, surface panoramas and Cosmic Zoom scenes are visual interpretations. The zoom ruler uses logarithmic distances. The camera moves through nested scenes. Rendered distances are compressed and some objects are enlarged for visibility. The Sun appears as a size comparison after the lunar orbit. The largest spans describe present-day distances.

The orrery uses a simplified Keplerian model and enlarged planets. The almanac is approximate and does not model a local horizon. Use a dedicated ephemeris for observation planning.

## Running locally

Serve this directory over HTTP, for example with `python3 -m http.server 8000`, then open [localhost](http://localhost:8000). No build step is needed. WebGL is required. Three.js is pinned in the import map and the fonts load from Google Fonts. Planet maps are in `assets/textures/`.

## Checks before publishing

1. Run `node tests/voyage.mjs` with Node 24. Play Cosmic Zoom through the last stop, reverse, then scrub across the Moon and Sun. Verify each stop shows its own scene and caption.
2. Open Sagittarius A* from the Milky Way. Return to Cosmic Zoom and check the chapter and comparison.
3. Try the four landings, both camera shortcuts and liftoff. Check controls in portrait and landscape.
4. Pick a date, focus a planet, change the time rate and reset to Today. Open the sky almanac and try Visit.
5. Switch worlds repeatedly and check for WebGL shader errors or sustained growth in renderer geometry counts.

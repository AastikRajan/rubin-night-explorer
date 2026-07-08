# Rubin Night Explorer

**🔭 [Explore → aastikrajan.github.io/rubin-night-explorer](https://aastikrajan.github.io/rubin-night-explorer/)**

What changed in the sky, tonight. A rotating celestial sphere of **189 real transient
alerts** from the Zwicky Transient Facility (ZTF), classified in real time by the
[ALeRCE](https://alerce.online) broker — an official Rubin Observatory / LSST community
alert broker. Click a point for its real lightcurve and metadata, then try triaging one
yourself against the broker's own call.

## Features

- **Real sky, real alerts** — every point is a real ZTF object with a real ALeRCE
  classification, RA/Dec, and lightcurve; nothing here is synthesized
- **Celestial sphere** — an RA/Dec graticule, a marked celestial equator, a starfield, and a
  fresnel rim-glow, orbitable with drag/scroll (three.js)
- **Click for the real lightcurve** — magnitude vs. time, correctly inverted (brighter is
  up), colored by photometric band (ZTF convention: g = green, r = red)
- **Triage mode** — see a real lightcurve with no label, guess Supernova / Variable star /
  Active galaxy / Other, then see the broker's real classification and confidence; score
  tracked as you go
- **Category legend doubles as a filter** — click a category to isolate it on the sphere

## Data

Fetched once at build time from ALeRCE's public, token-free REST API and committed as a
static snapshot (`public/data/alerts.json`) — a GitHub Pages site can't hold secrets or
depend on live CORS/rate limits, so this is an honest "recent alerts, last refreshed
`<date>`" snapshot rather than a live feed. Re-run the fetch any time:

```bash
python scripts/fetch-snapshot.py
```

See the "About this data" disclosure in the app for the exact endpoints, query, and count.
Fink (`fink-portal.org`), the brief's first-choice broker, was unreachable at build time
(connection timeouts on every attempt); ALeRCE was the documented, verified fallback.

## Development

```bash
npm install
npm run dev      # local dev server
npm test         # vitest unit tests (coords, taxonomy, chart scales, snapshot data)
npm run build    # typecheck + production bundle
```

Built with Vite + TypeScript + three.js (vanilla, no framework). Deployed to GitHub Pages
via GitHub Actions on every push to `main`.

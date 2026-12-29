# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working agreement

- The owner writes Czech. Answer in Czech, informally and briefly.
- Deploy finished and tested changes straight away by pushing to `main`, unless the owner says otherwise. Ask first only when something is irreversible or unclear.
- A push to `main` deploys moremaps.org. Put the code and the new `?v=` versions (`index.html`, `lazy.js`) in one push: the workflow uploads `index.html` last.
- After deploying, check the live site in a real browser.
- When measuring speed, a few typical layers are enough.

## Project Overview

Rawmaps is a static frontend web application for interactive map visualization of world and space data. It uses Leaflet.js as its mapping engine with no build system or bundler.

## Technology Stack

- **Mapping**: Leaflet 1.9.4 with various plugins (fullscreen, zoom-home, locate, measure, coordinates, easy-buttons)
- **Language**: Vanilla JavaScript (ES5/ES6), HTML5, CSS3
- **Server**: Static files served via Docker (PHP 5.6 Apache container)
- **No build step**: Files are served directly without transpilation or bundling

## Running Locally

```bash
# From parent directory containing docker-compose.yml
docker-compose up
```

The application is served as static files. Open `index.html` directly in a browser for development.

## Architecture

### Core Files

- `index.html` - Entry point, loads all scripts and defines SVG gradient fills
- `rm.js` - Main application logic: layer groups, map events, URL hash management, lightbox
- `vrstvy.js` - Layer definitions, GeoJSON styling functions, popup content handlers
- `info.js` - UI initialization and popup rendering (RMUI namespace)

### URL Hash Navigation

Format: `#zoom/lat/lng/layer[;coat|;flag]`

Example: `#3/26.00/0.00/countries`

Layer keys: `countries`, `eez`, `flags`, `coats`, `cities`, `mars`, `solar`, `moon`, `stars`, `milkyway`, etc.

The `;coat` and `;flag` suffixes trigger lightbox opening on page load.

### Naming Conventions

| Pattern | Purpose | Example |
|---------|---------|---------|
| `layer_[entity]_[n]` | Leaflet layer variable | `layer_staty_0` |
| `style_[entity]_[n]` | GeoJSON style function | `style_statyeez_0_0` |
| `pop_[entity]_[n]` | Popup/interaction handler | `pop_staty_11` |
| `json_[entity]_[n]` | GeoJSON data object | `json_staty_0` |

### Map Layers Structure

Layers are grouped using `L.layerGroup()` and registered in the `baseMaps` object. Each layer group may contain:
- Base tile/image layer
- GeoJSON vector overlay
- Marker layers

### Body Class States

- `z0`, `z1`, `z2`... - Current zoom level (for CSS visibility rules)
- `black` - Dark theme for space maps
- `nt` - Hides certain label tooltips

### Color System

GeoJSON features use `s_color` property (1-7) mapped to CSS gradient classes:
`.prvni`, `.druhy`, `.treti`, `.ctvrty`, `.paty`, `.sesty`, `.sedmy`

### Key Directories

- `data/` - GeoJSON files exported as JS variables
- `coats/`, `coatspng/` - Country coat of arms (SVG/PNG)
- `flags/` - Country flags
- `space/` - Astronomical imagery including Mars rover photos
- `js/` - Third-party Leaflet plugins
- `css/` - Plugin stylesheets

### Global Objects

- `map` - Leaflet map instance (defined in `info.js`)
- `RMUI` - UI rendering namespace with `renderPopupContent` and `renderSidebar`
- `RMCoatHash`, `RMFlagHash` - Hash state managers for lightbox deep-linking

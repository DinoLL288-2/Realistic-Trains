# Architecture

## Overview

The site is a static GitHub Pages project with no build step, no framework and no backend.
Pages are HTML shells; ES modules provide the data, calculations and rendering.

```text
Browser
  ├── HTML shell (index.html, handbook.html, ...)
  ├── css/*.css
  └── js/pages/*.js  ──> js/ui/*      (DOM helpers, chrome, tabs, quiz, toasts)
                     ──> js/data/*    (lessons, diagrams, references, glossary, mods)
                     └─> js/core/*    (pure calculations + localStorage state)
```

The key rule is the split between **core** and **pages**:

- `js/core/` contains pure functions and state helpers. It has no DOM access and is tested
  with Node (`node --test tests/*.test.mjs`).
- `js/data/` contains authored content and verified facts. It is imported by pages and by the
  reference/handbook renderers.
- `js/ui/` contains small shared DOM utilities. No framework.
- `js/pages/` contains one entry point per HTML page. Each page mounts the shared chrome and
  renders into a single root element.

## Modules

### Core

| Module | Responsibility |
| --- | --- |
| `units.js` | Formatting and unit conversions (km/h↔m/s, lbf↔kN, long tons, etc.) |
| `geometry.js` | Curve/cant, gradient, transition/vertical curves, curve resistance, braking distance, headway |
| `bend.js` | Fits one circular arc to a start heading and end coordinate; Create and route-class checks plus legal nearby angles |
| `locomotives.js` | Verified locomotive presets and tractive-effort / adhesion / power helpers |
| `minecraft.js` | Block-scale conversions and Create track/assembly checks (turn size, slope, S-curve, speed) |
| `evaluate.js` | Design evaluator: takes route/train inputs, returns findings with severity, why, basis and action |
| `planner-model.js` | Route sketch model: element list → segments/features/vertices → stats, SVG-ready geometry, issues, Markdown export |
| `line-profile.js` | Whole-line survey: reuses planner geometry, adds curve, falling-grade braking and line-ceiling limits, a tractive-effort check, summaries, JourneyMap location/CSV/Markdown exports and the bridge-mod overlay JSON, validated against the mod's rules before download |
| `storage.js` | Versioned `localStorage` persistence and import/export/reset |

### Data

| Module | Responsibility |
| --- | --- |
| `lessons.js` | 5 modules, 15 lessons. Each lesson has objectives, six required sections, key numbers, quiz and source IDs |
| `diagrams.js` | Inline SVG diagrams used by lessons and the home specimen |
| `references.js` | Source catalogue with stable IDs, URLs, access dates and notes; grouped for the reference page |
| `glossary.js` | Glossary terms, formula sheet entries and standard values |
| `mods.js` | Verified version snapshot, Create facts, Loconautics facts, workflow and limitations |

### UI

| Module | Responsibility |
| --- | --- |
| `dom.js` | Escaping, tiny inline formatter, block renderer, readout/source helpers, download |
| `chrome.js` | Header/footer, active nav state, mobile nav toggle, progress pill |
| `toast.js` | Small non-blocking status messages |
| `tabs.js` | Accessible tab groups (calculators page) |
| `bend-figure.js` | Plan-view SVG for the Bend studio: arc, chord, tangents, grid, scale bar and labels |
| `quiz.js` | Lesson knowledge checks with saved answers and explanations |

## Pages

Each HTML page loads `/css/tokens.css`, `/css/base.css`, `/css/components.css`, a page CSS file
when needed, and one module script:

- `home.js` renders the landing page from lesson/module data and current progress.
- `handbook.js` renders lesson navigation and the selected lesson from `?lesson=<id>`.
- `calculators.js` renders six calculator panels; inputs persist per tool.
- `evaluator.js` binds a design form to `evaluateDesign()`, renders findings, and saves designs.
- `planner.js` owns a route draft, computes the plan model, renders list/map/profile/issues, and
  exports Markdown.
- `line.js` owns a whole-line survey, reuses the planner model for alignment, renders the
  speed-coloured map, combined elevation/speed chart, per-section limit table and saved lines.
- `mods.js` renders verified mod facts.
- `reference.js` renders glossary/formulas/values/locomotives/sources and manages local data.

## Storage schema

All persisted data is stored as one JSON object:

```json
{
  "version": 2,
  "settings": { "scaleMPerBlock": 2, "units": "metric", "showAdvanced": false },
  "progress": {
    "<lessonId>": {
      "completed": true,
      "visited": true,
      "quiz": { "answers": {}, "score": 0, "total": 0 },
      "updatedAt": "2026-..."
    }
  },
  "designs": [{ "id": "...", "name": "...", "values": {}, "savedAt": "..." }],
  "plannerDrafts": [{ "id": "...", "name": "...", "notes": "...", "options": {}, "elements": [], "savedAt": "..." }],
  "lineSurveys": [{ "id": "...", "name": "...", "notes": "...", "options": {}, "sections": [], "savedAt": "..." }],
  "calculatorInputs": { "<toolId>": {} },
  "updatedAt": "..."
}
```

Rules:

- Reads are defensive. Missing/corrupt/unknown-version data falls back to defaults.
- Writes merge into defaults and stamp `updatedAt`.
- Import replaces the current state after confirmation and schema normalisation.
- Export downloads the full state as JSON.

## Calculations and limits

- **Geometry** uses standard planning formulas (equilibrium cant, transition estimate, arc/chord,
  degree-of-curve resistance, vertical curve comfort estimate).
- **Braking** is a planning model (`s = V·t + V²/2a`) with an effective retardation derived from
  brake ratio, friction and grade. It is not a brake-performance certificate.
- **Motive power** uses the 85% starting tractive-effort approximation and an adhesion cap. It is a
  starting/low-speed check, not a drawbar curve.
- **Minecraft** checks use Create source-derived constraints: turn minimums, slope run rules,
  S-curve spacing, assembly length and speed conversion by block scale. The radius from `turnSize`
  is an explicit planning proxy (`R ≈ turnSize / tan(θ/2)`), not a claim about Create internals.
- **Bend studio** treats the start heading and end coordinate as one circular arc. It derives the
  turn angle, radius, chord and tangent length, then checks Create's single-connection minimums,
  the default placement span and the route-class radius bands. Above 180° the turn-size proxy is
  not used to claim a legal radius. Suggested angles keep the fitted radius; suggested radius
  changes rescale the chord, so both remain geometry the user can draw rather than invented Create
  settings. The placement span compares the fitted chord with the default 32-block
  `maxTrackPlacementLength`; a longer bend is reported as needing several connections rather than
  being called illegal.
- **Planner** geometry is sketch-grade (chained headings and sampled arcs). It is for layout
  decisions, not CAD or surveying.
- **Line survey** reuses the planner geometry and adds three per-section limits: curvature
  (`V = √((cant + deficiency) · R / 11.82)`), falling-grade braking (the highest speed from which
  the train can stop in the stated distance) and the user's line ceiling. The lowest finite value
  is the ruling limit and the governing factor is named. A separate starting check compares
  grade + curve + rolling resistance with the locomotive's adhesion-limited tractive effort; if
  the train cannot start, the section is marked unclimbable instead of being given a speed. The
  model deliberately uses the falling direction on every section, so a bidirectional line is
  treated conservatively. It does not model transitions, cant deficiency against a specific
  vehicle, steam power curves, signal overlaps or timetables, and its numbers are not Create
  speed settings.
- **JourneyMap handoff** uses only verified formats: the chat location
  `[name:text, x:#, y:#, z:#]` and a CSV for manual waypoint entry. The webmap is a client-side
  addon served locally (default `http://localhost:8080/`); it has no documented public
  push/overlay HTTP API for a static GitHub Pages site, so the survey does not claim a live sync.
- **JourneyMap overlay export** is a versioned JSON file for the optional bridge mod in
  `journeymap-bridge/`. It is not a web API. The ribbon is built by offsetting the sampled
  centreline to a configurable width, mitring each vertex and orienting the ring
  counter-clockwise (JourneyMap treats counter-clockwise as a hull and clockwise as a hole).
  Station and junction markers are small labelled squares. Every polygon is flat in XZ at the
  chosen datum Y, because JourneyMap polygons have no elevation surface. The export carries the
  line name, dimension, origin, scale and colours; the mod validates format/version, point count,
  coordinate range, colours, opacities and ring area before drawing. The site runs the same
  checks first (`validatePermanentWayDocument` in `line-profile.js` mirrors
  `LineDocument.validate()` in the mod) and downloads the file as `line.json`, so it can be
  placed straight into `config/permanent-way/`; an invalid alignment lists its problems
  instead of downloading. Per-point elevations have no field in the mod's schema, so they stay
  in the CSV export rather than being invented as fields the mod would ignore.
- **Bridge mod boundary.** The mod is client-only and compiled against the JourneyMap API as a
  `compileOnly` dependency. Only `dev.permanentway.bridge.overlay` imports JourneyMap types, so a
  player without JourneyMap can still load the mod and use `/pwline`. The registered overlays are
  global to the client and dimension, not scoped to a save; tight loops can make a ribbon
  self-intersect. The mod reads a local file and never contacts the site.

## Extending the site

To add a lesson:

1. Add a lesson object to `js/data/lessons.js` with the same section shape.
2. Add its id to the appropriate module's `lessonIds`.
3. Add any new source IDs to `js/data/references.js`.
4. Run `npm test` and smoke-test `handbook.html`.

To add a calculator:

1. Put pure maths in `js/core/`.
2. Add a tab/panel in `js/pages/calculators.js`.
3. Persist inputs with a new tool id via `getCalculatorInputs` / `setCalculatorInputs`.
4. Add a test when the calculation is non-trivial.

To add an evaluator rule:

1. Add the rule in `js/core/evaluate.js` as a finding with `id`, `severity`, `category`, `title`,
   `detail`, `why`, `basis`, `action` and `refs`.
2. Add/adjust tests in `tests/core.test.mjs`.
3. Confirm the UI renders the basis/action/source clearly.

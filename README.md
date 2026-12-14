# The Permanent Way

A static, interactive handbook for building believable steam railways in Minecraft — real
engineering first, block scale second, and no invented specifications.

The site targets **Minecraft 1.21.1 / NeoForge** with **Create 6**, **Sable**, **Create:
Aeronautics** and **Create: Loconautics 0.1.4BETA**. It is a learning and planning aid, not a game
client. A separate, optional client mod in `journeymap-bridge/` draws an exported line survey on
JourneyMap; the site itself still has no backend and no live game integration.

---

## What is here

| Page | Purpose |
| --- | --- |
| `index.html` | Overview, learning path, tool links and progress |
| `handbook.html` | 15 lessons in 5 modules, with diagrams, worked numbers, quizzes and progress |
| `calculators.html` | Six calculators: curves and cant, bend studio, gradient and power, braking and signals, scale and Create limits, locomotive comparison |
| `evaluator.html` | Route-and-train design check with explainable findings and saved designs |
| `planner.html` | Route sketch with stations, loops, junctions, sidings, signals, turntables, gradient profile and issue list |
| `line.html` | Whole-line survey: map, elevation profile, theoretical speed limits from curvature and gradient, saved lines, JourneyMap waypoint/CSV handoff and bridge-mod overlay export |
| `mods.html` | Verified Create and Loconautics capabilities, version snapshot, build order, bridge mod notes and limitations |
| `reference.html` | Glossary search, formula sheet, standard values, locomotive data, full source list and local data control |
| `404.html` | Static fallback page |

All tools work without a backend. Lesson progress, calculator inputs, saved designs, planner drafts,
line surveys and settings live in `localStorage` under a versioned key.

---

## The engineering approach

- **Real formulas, stated assumptions.** Calculations show their working on screen. The
  tractive-effort approximation, equilibrium cant, curve resistance and stopping model are
  documented with their limits.
- **Three readings of every limit.** The evaluator separates what was *historically typical*, what
  is *technically possible*, and what is *recommended* for the selected class of line.
- **Verified mod claims only.** Create behaviour comes from the Create source tree for 1.21.1.
  Loconautics behaviour comes from its source and documentation for `0.1.4BETA`. Anything not
  stated there is omitted rather than guessed.
- **Estimates are labelled.** Adhesive weights that the cited source does not state are marked
  `est.`; the Create curve radius proxy is labelled an approximation.
- **Not a simulator.** Minecraft track has no cant, transition physics or flange-force model.
  Loconautics is not a thermodynamic simulation. The site says so where it matters.

The full source list, with notes on what each source supports, is on the
[reference page](reference.html#sources) and in `js/data/references.js`.

---

## Running locally

The site is plain HTML, CSS and ES modules. There is no build step.

```bash
# from the repository root
npm run serve        # python3 -m http.server 8080
# then open http://localhost:8080/
```

Because the pages use ES modules and `fetch`-free local data, opening `index.html` through
`file://` will not work. Serve over HTTP.

### Tests

The calculation core has Node tests:

```bash
npm test
```

The suite covers unit conversions, cant and curve geometry, bend fitting, grade and braking
formulas, tractive effort against published figures, Create constraints, the evaluator, the
planner model and the line survey (profile limits, gradient braking, tractive-effort checks,
exports, saved-survey persistence and the JourneyMap overlay geometry). It does not test the DOM;
the pages are smoke-tested in a browser.

The bridge mod has its own parser tests:

```bash
cd journeymap-bridge
./gradlew test
```

---

## JourneyMap bridge mod (optional)

`journeymap-bridge/` is a client-only NeoForge 1.21.1 mod. It reads the JSON file exported by
the whole-line survey and registers the line ribbon and station/junction markers as JourneyMap
`PolygonOverlay`s. JourneyMap is a soft dependency: without it, the mod only registers the
`/pwline` command.

The handoff is a file, not a live connection:

1. In `line.html`, set the world origin, datum Y, dimension and overlay width, then press
   **Download line.json**. The page checks the file against the mod's own validation rules
   first and refuses to download one the mod would reject, listing what to fix.
2. Put the file at `.minecraft/config/permanent-way/line.json`.
3. In game, run `/pwline reload`. `/pwline status` reports the loaded line and `/pwline clear`
   removes it.

Build with Java 21:

```bash
cd journeymap-bridge
./gradlew build
# jar: journeymap-bridge/build/libs/permanentway_bridge-0.1.0.jar
```

The overlay is flat in XZ at the chosen datum Y; it does not draw the elevation profile. It is also
not scoped to a save: a loaded overlay appears in every world of the same dimension until cleared.
See `mods.html#journeymap-bridge` and [docs/architecture.md](docs/architecture.md) for the schema
and limits.

---

## Deploying to GitHub Pages

The repository root is the site. To publish:

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Choose **Deploy from a branch**, select the branch and the `/ (root)` folder.
4. Keep `.nojekyll` in place. It stops GitHub Pages from running Jekyll over the asset folders.

All links and asset paths are relative, so the site works at a project URL such as
`https://<user>.github.io/Realistic-Trains/` as well as at a custom domain. There is no server-side
routing; the handbook uses query strings (`handbook.html?lesson=...`) for deep links.

See [docs/deployment.md](docs/deployment.md) for a pre-publish checklist.

---

## Repository layout

```text
.
├── index.html, handbook.html, calculators.html, evaluator.html,
│   planner.html, line.html, mods.html, reference.html, 404.html
├── css/
│   ├── tokens.css        design tokens
│   ├── base.css          reset, shell, navigation, typography
│   ├── components.css    panels, forms, tables, callouts, findings, tabs
│   ├── home.css          home page
│   ├── handbook.css      lesson pages
│   ├── tools.css         calculators, evaluator, mods, reference
│   ├── planner.css       route planner
│   └── line.css          whole-line survey
├── js/
│   ├── core/             calculations and state (no DOM)
│   │   ├── units.js
│   │   ├── geometry.js
│   │   ├── locomotives.js
│   │   ├── minecraft.js
│   │   ├── evaluate.js
│   │   ├── planner-model.js
│   │   ├── line-profile.js
│   │   └── storage.js
│   ├── data/             authored content and verified facts
│   │   ├── lessons.js
│   │   ├── diagrams.js
│   │   ├── references.js
│   │   ├── glossary.js
│   │   └── mods.js
│   ├── ui/               shared, framework-free UI helpers
│   │   ├── dom.js
│   │   ├── chrome.js
│   │   ├── toast.js
│   │   ├── tabs.js
│   │   └── quiz.js
│   └── pages/            one entry point per page
├── journeymap-bridge/    client-only NeoForge 1.21.1 JourneyMap bridge
│   ├── src/              mod sources and parser tests
│   └── build.gradle
├── tests/
│   └── core.test.mjs
└── docs/
    ├── architecture.md
    ├── content-policy.md
    └── deployment.md
```

The important split is `js/core/` (pure calculations, testable in Node) versus `js/pages/` (DOM
rendering and events). Content is data, not hand-written HTML.

---

## Local data and privacy

Nothing is sent to a server. The site stores one JSON object in `localStorage`:

```text
key:     permanent-way.v1
version: 2
shape:   { settings, progress, designs, plannerDrafts, lineSurveys, calculatorInputs, updatedAt }
```

- Unknown or older schemas are normalised instead of throwing. The v1 schema is migrated in place
  and gains an empty `lineSurveys` list.
- The **Reference → Your data** section can export everything to JSON, import a backup, or reset
  the browser.
- Clearing site data removes progress and saved work. Export first if it matters.

See [docs/architecture.md](docs/architecture.md) for the full schema and extension notes.

---

## Content maintenance

The mod ecosystem moves. Before changing a claim:

1. Check the current Create source or the Loconautics documentation for the exact version.
2. Update `js/data/mods.js` and, if a new source is needed, `js/data/references.js`.
3. Re-run `npm test` and smoke-test the mods, calculator, planner and line-survey pages.
4. Record the new version and date in the reference page.

The project deliberately leaves unverified mechanics out. Adding a plausible-sounding but
uncited detail is a regression, not an improvement. The full policy is in
[docs/content-policy.md](docs/content-policy.md).

---

## Licence and attribution

The handbook text, diagrams and code in this repository are original work unless a source is
quoted or linked. Historical and engineering facts are attributed on the reference page. Minecraft,
Create, Sable, Create: Aeronautics and Create: Loconautics are the property of their respective
authors; this site is independent and not endorsed by them.

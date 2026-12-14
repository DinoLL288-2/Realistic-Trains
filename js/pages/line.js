import { mountChrome } from "../ui/chrome.js";
import { escapeHtml, qs, qsa, emptyState, download, debounce } from "../ui/dom.js";
import { toast } from "../ui/toast.js";
import {
  getCalculatorInputs,
  setCalculatorInputs,
  getLineSurveys,
  saveLineSurvey,
  deleteLineSurvey,
  getSettings,
} from "../core/storage.js";
import {
  computeLineSurvey,
  createDemoLine,
  normaliseLine,
  LINE_OPTIONS,
  LINE_TYPES,
  lineToMarkdown,
  lineToJourneyMapLocations,
  lineToJourneyMapOverlay,
  validatePermanentWayDocument,
  lineToCsv,
} from "../core/line-profile.js";
import {
  ELEMENT_TYPES,
  moveElement,
  duplicateElement,
  newElement,
} from "../core/planner-model.js";
import { LOCOMOTIVES } from "../core/locomotives.js";
import { ROUTE_CLASSES } from "../core/evaluate.js";
import { REFERENCES_BY_ID } from "../data/references.js";
import { fmt, fmtSigned } from "../core/units.js";

mountChrome("line");

const app = qs("#lineApp");
const settings = getSettings();
const WORKING_KEY = "line-working";

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

const savedWorking = getCalculatorInputs(WORKING_KEY);
let line = normaliseLine(
  savedWorking && (Array.isArray(savedWorking.sections) || Array.isArray(savedWorking.elements))
    ? savedWorking
    : {
        ...createDemoLine(),
        options: {
          ...LINE_OPTIONS,
          scaleMPerBlock: settings.scaleMPerBlock || LINE_OPTIONS.scaleMPerBlock,
        },
      }
);
let editingId = null;
let model = computeLineSurvey(line);

const persistWorking = debounce(() => {
  try {
    setCalculatorInputs(WORKING_KEY, line);
  } catch {
    /* storage can be unavailable */
  }
}, 260);

const TYPE_ABBREV = {
  straight: "ST",
  curve: "CV",
  station: "STN",
  loop: "LP",
  junction: "JN",
  siding: "SD",
  signal: "SIG",
  turntable: "TT",
};

const SEVERITY_LABEL = { critical: "Critical", caution: "Caution", info: "Note", ok: "OK" };

/* ------------------------------------------------------------------ */
/* Form helpers                                                        */
/* ------------------------------------------------------------------ */

function optionField(key, label, value, opts = {}) {
  const { unit = "", step = "any", min = "", max = "", hint = "", options = null, type = "number" } = opts;
  if (options) {
    return `<div class="field">
      <label for="opt-${key}">${escapeHtml(label)}</label>
      <select class="select" id="opt-${key}" data-option="${key}">
        ${options
          .map(
            (option) =>
              `<option value="${escapeHtml(option.value)}"${
                String(option.value) === String(value) ? " selected" : ""
              }>${escapeHtml(option.label)}</option>`
          )
          .join("")}
      </select>
      ${hint ? `<span class="hint">${escapeHtml(hint)}</span>` : ""}
    </div>`;
  }
  if (type === "text") {
    return `<div class="field">
      <label for="opt-${key}">${escapeHtml(label)}</label>
      <input class="input" id="opt-${key}" data-option="${key}" type="text" value="${escapeHtml(value)}" spellcheck="false" autocomplete="off">
      ${hint ? `<span class="hint">${escapeHtml(hint)}</span>` : ""}
    </div>`;
  }
  return `<div class="field">
    <label for="opt-${key}">${escapeHtml(label)}</label>
    <div class="input-group">
      <input class="input" id="opt-${key}" data-option="${key}" type="number" step="${step}" ${
    min !== "" ? `min="${min}"` : ""
  } ${max !== "" ? `max="${max}"` : ""} value="${escapeHtml(value)}">
      ${unit ? `<span class="unit">${escapeHtml(unit)}</span>` : ""}
    </div>
    ${hint ? `<span class="hint">${escapeHtml(hint)}</span>` : ""}
  </div>`;
}

function editorInput(section, field, label, opts = {}) {
  const { unit = "", step = "any", type = "number", min = "", options = null } = opts;
  const value = section[field] ?? "";
  if (options) {
    return `<label class="field">
      <span class="label">${escapeHtml(label)}</span>
      <select class="select" data-field="${field}">
        ${options
          .map(
            (option) =>
              `<option value="${escapeHtml(option.value)}"${
                String(option.value) === String(value) ? " selected" : ""
              }>${escapeHtml(option.label)}</option>`
          )
          .join("")}
      </select>
    </label>`;
  }
  return `<label class="field">
    <span class="label">${escapeHtml(label)}</span>
    <span class="input-group">
      <input class="input" type="${type}" step="${step}" ${
    min !== "" ? `min="${min}"` : ""
  } data-field="${field}" value="${escapeHtml(value)}">
      ${unit ? `<span class="unit">${escapeHtml(unit)}</span>` : ""}
    </span>
  </label>`;
}

function sectionFields(section) {
  const name = editorInput(section, "name", "Name", { type: "text" });
  switch (section.type) {
    case "straight":
      return `${name}
        ${editorInput(section, "lengthM", "Length", { unit: "m", min: 0, step: 1 })}
        ${editorInput(section, "gradePct", "Gradient", { unit: "%", step: 0.1 })}`;
    case "curve":
      return `${name}
        ${editorInput(section, "radiusM", "Radius", { unit: "m", min: 0.1, step: 1 })}
        ${editorInput(section, "angleDeg", "Turn angle", { unit: "°", min: 0.1, step: 1 })}
        ${editorInput(section, "direction", "Direction", {
          options: [
            { value: "right", label: "Right" },
            { value: "left", label: "Left" },
          ],
        })}
        ${editorInput(section, "gradePct", "Gradient", { unit: "%", step: 0.1 })}`;
    case "station":
      return `${name}
        ${editorInput(section, "platformM", "Platform", { unit: "m", min: 0, step: 1 })}
        ${editorInput(section, "coachCount", "Coaches", { min: 0, step: 1 })}`;
    case "loop":
      return `${name}
        ${editorInput(section, "lengthM", "Loop length", { unit: "m", min: 0, step: 1 })}`;
    case "junction":
      return `${name}
        ${editorInput(section, "branchAngleDeg", "Branch angle", { unit: "°", min: 1, step: 1 })}`;
    case "siding":
      return `${name}
        ${editorInput(section, "lengthM", "Siding length", { unit: "m", min: 0, step: 1 })}
        ${editorInput(section, "branchAngleDeg", "Branch angle", { unit: "°", min: 1, step: 1 })}`;
    case "signal":
      return name;
    case "turntable":
      return `${name}
        ${editorInput(section, "diameterM", "Table diameter", { unit: "m", min: 0, step: 1 })}`;
    default:
      return name;
  }
}

function sectionMeta(section) {
  if (section.type === "straight") {
    return `${fmt(Number(section.lengthM) || 0, 0)} m · ${fmtSigned(Number(section.gradePct) || 0, 2, "%")}`;
  }
  if (section.type === "curve") {
    return `R ${fmt(Number(section.radiusM) || 0, 0)} m · ${fmt(
      Number(section.angleDeg) || 0,
      0
    )}° ${section.direction || "right"} · ${fmtSigned(Number(section.gradePct) || 0, 2, "%")}`;
  }
  if (section.type === "station") {
    return `platform ${fmt(Number(section.platformM) || 0, 0)} m · ${fmt(
      Number(section.coachCount) || 0,
      0
    )} coaches`;
  }
  if (section.type === "loop") return `${fmt(Number(section.lengthM) || 0, 0)} m passing loop`;
  if (section.type === "siding") return `${fmt(Number(section.lengthM) || 0, 0)} m siding · ${fmt(Number(section.branchAngleDeg) || 0, 0)}°`;
  if (section.type === "junction") return `${fmt(Number(section.branchAngleDeg) || 0, 0)}° branch`;
  if (section.type === "turntable") return `${fmt(Number(section.diameterM) || 0, 0)} m table`;
  return ELEMENT_TYPES[section.type]?.summary || "";
}

function lineOptionsHTML() {
  const o = line.options;
  return `<div class="form-grid line-options-grid">
    ${optionField("scaleMPerBlock", "Block scale", o.scaleMPerBlock, { unit: "m/block", min: 0.5, step: 0.1 })}
    ${optionField("routeClass", "Route class", o.routeClass, {
      options: Object.entries(ROUTE_CLASSES).map(([value, meta]) => ({
        value,
        label: meta.label,
      })),
    })}
    ${optionField("speedKmh", "Line ceiling", o.speedKmh, { unit: "km/h", min: 0, step: 1 })}
    ${optionField("cantMm", "Cant assumed", o.cantMm, { unit: "mm", min: 0, max: 250, step: 5 })}
    ${optionField("cantDeficiencyMm", "Permitted deficiency", o.cantDeficiencyMm, { unit: "mm", min: 0, step: 5 })}
    ${optionField("brakingDistanceM", "Distance to stop", o.brakingDistanceM, { unit: "m", min: 50, step: 10 })}
    ${optionField("brakeRatioPct", "Brake ratio", o.brakeRatioPct, { unit: "%", min: 0, max: 150, step: 1 })}
    ${optionField("brakeFriction", "Brake μ", o.brakeFriction, { min: 0.05, max: 0.3, step: 0.01 })}
    ${optionField("reactionS", "Reaction time", o.reactionS, { unit: "s", min: 0, step: 0.5 })}
    ${optionField("locoId", "Locomotive", o.locoId, {
      options: LOCOMOTIVES.map((loco) => ({ value: loco.id, label: loco.name })),
    })}
    ${optionField("trainMassT", "Train mass", o.trainMassT, { unit: "t", min: 0, step: 10 })}
    ${optionField("rollingResistanceNPerTonne", "Rolling resistance", o.rollingResistanceNPerTonne, {
      unit: "N/t",
      min: 0,
      step: 1,
    })}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Page shell                                                          */
/* ------------------------------------------------------------------ */

app.innerHTML = `
  <section class="tool-hero">
    <div class="page">
      <p class="eyebrow">Line survey</p>
      <h1>Read the whole line, not just the next bend</h1>
      <p class="lede">
        Build a line section by section. The survey maps the alignment, plots elevation against
        chainage, and derives a theoretical speed limit from curvature, falling-grade braking and
        your chosen line ceiling. The line is saved in this browser and grows as you add sections.
      </p>
      <div class="tool-meta">
        <span>Whole-line elevation profile</span>
        <span>Curve and gradient speed limits</span>
        <span>JourneyMap handoff and overlay export</span>
      </div>
    </div>
  </section>

  <div class="page line-shell">
    <div class="line-top">
      <div class="plan-title-card">
        <label class="field">
          <span class="label">Line name</span>
          <input class="input" id="lineName" type="text" value="${escapeHtml(line.name)}">
        </label>
        <label class="field">
          <span class="label">Notes</span>
          <textarea class="textarea" id="lineNotes" placeholder="Purpose, traffic, operating assumptions, compromises…">${escapeHtml(
            line.notes
          )}</textarea>
        </label>
        <div class="plan-actions">
          <button class="btn btn--primary btn--sm" type="button" id="saveLine">Save line</button>
          <button class="btn btn--sm" type="button" id="exportMd">Export Markdown</button>
          <button class="btn btn--sm" type="button" id="loadDemo">Load example</button>
          <button class="btn btn--sm" type="button" id="newLine">New line</button>
          <button class="btn btn--ghost btn--sm" type="button" id="clearLine">Clear</button>
        </div>
      </div>

      <aside class="plan-panel line-glance-panel">
        <div class="plan-panel__head">
          <h2>Survey at a glance</h2>
          <span class="tag tag--info" id="lineBadge">—</span>
        </div>
        <div class="plan-panel__body" id="lineGlance"></div>
      </aside>
    </div>

    <div class="line-layout">
      <aside class="line-side">
        <section class="plan-panel">
          <div class="plan-panel__head"><h2>Survey assumptions</h2></div>
          <div class="plan-panel__body line-options">
            ${lineOptionsHTML()}
          </div>
        </section>

        <section class="plan-panel">
          <div class="plan-panel__head">
            <h2>Line sections</h2>
            <span class="tag tag--sm" id="sectionCount">0</span>
          </div>
          <div class="element-add line-add">
            <select class="select" id="sectionType" aria-label="Section type">
              ${LINE_TYPES.map(
                (type) =>
                  `<option value="${type}">${escapeHtml(ELEMENT_TYPES[type].label)}</option>`
              ).join("")}
            </select>
            <button class="btn btn--primary btn--sm" type="button" id="addSection">Add to end</button>
          </div>
          <ul class="element-list line-section-list" id="sectionList"></ul>
        </section>
      </aside>

      <div class="line-main">
        <div class="plan-stats" id="lineStats"></div>

        <section class="plan-panel">
          <div class="plan-panel__head">
            <h2>Line map</h2>
            <span class="tag tag--info" id="mapBadge">—</span>
          </div>
          <div class="plan-map line-map" id="lineMap"></div>
          <div class="map-legend line-legend">
            <span><i class="speed-key speed-key--ok"></i>near the line ceiling</span>
            <span><i class="speed-key speed-key--caution"></i>below the ceiling</span>
            <span><i class="speed-key speed-key--critical"></i>low limit or not climbable</span>
            <span><i class="feature-key"></i>station / junction</span>
          </div>
        </section>

        <section class="plan-panel">
          <div class="plan-panel__head">
            <h2>Elevation and speed profile</h2>
            <span class="tag tag--info" id="profileBadge">—</span>
          </div>
          <div class="line-chart" id="lineChart"></div>
          <div class="map-legend line-legend">
            <span><i class="chart-key chart-key--elevation"></i>elevation</span>
            <span><i class="chart-key chart-key--speed"></i>theoretical maximum</span>
            <span><i class="chart-key chart-key--ceiling"></i>line ceiling</span>
            <span><i class="chart-key chart-key--feature"></i>station / junction</span>
          </div>
        </section>

        <section class="plan-panel">
          <div class="plan-panel__head">
            <h2>Speed limits by section</h2>
            <span class="tag tag--info" id="tableBadge">—</span>
          </div>
          <div class="line-table-wrap" id="lineTable"></div>
        </section>

        <section class="plan-panel">
          <div class="plan-panel__head">
            <h2>Reading the line</h2>
          </div>
          <div class="plan-panel__body" id="lineReading"></div>
        </section>

        <section class="plan-panel" id="journeyPanel">
          <div class="plan-panel__head">
            <h2>JourneyMap handoff</h2>
            <span class="tag tag--info" id="journeyCount">—</span>
          </div>
          <div class="plan-panel__body line-journey">
            <p>
              JourneyMap's webmap is a separate client-side addon, normally at
              <code>http://localhost:8080/</code>. It has no public push API that a static
              GitHub Pages site can call, so this survey does not pretend to sync live. This page
              offers two handoffs: the verified chat-location format and CSV for manual entry, or a
              JSON overlay for the companion bridge mod.
            </p>
            <div class="callout callout--note">
              <div class="callout__label">What is verified</div>
              <p>
                JourneyMap accepts a location in chat as <code>[name:text, x:#, z:#, y:#]</code>.
                The webmap addon is local to the client and its documented API is for Java mods and
                reading map data, not for a remote page to push overlays. See the sources below.
              </p>
            </div>
            <div class="form-grid line-journey-grid">
              ${optionField("originXBlocks", "World origin X", line.options.originXBlocks, {
                unit: "blocks",
                step: 1,
              })}
              ${optionField("datumYBlocks", "World datum Y", line.options.datumYBlocks, {
                unit: "blocks",
                step: 1,
              })}
              ${optionField("originZBlocks", "World origin Z", line.options.originZBlocks, {
                unit: "blocks",
                step: 1,
              })}
              ${optionField("dimensionId", "Dimension", line.options.dimensionId, {
                type: "text",
                hint: "Namespaced id, e.g. minecraft:overworld or a modded dimension.",
              })}
              ${optionField("overlayWidthBlocks", "Overlay width", line.options.overlayWidthBlocks, {
                unit: "blocks",
                min: 2,
                max: 32,
                step: 1,
              })}
            </div>
            <div class="plan-actions">
              <button class="btn btn--primary btn--sm" type="button" id="copyLocations">Copy location text</button>
              <button class="btn btn--sm" type="button" id="downloadCsv">Download CSV</button>
              <a class="btn btn--sm" href="http://localhost:8080/" target="_blank" rel="noopener">Open local webmap</a>
            </div>
            <div class="line-location-preview" id="journeyPreview"></div>
            <p class="line-source-note">
              Coordinates are survey-relative. Set the world origin and datum to match the place
              where the first section starts. The survey does not modify a JourneyMap save file.
            </p>

            <div class="line-overlay-block">
              <h3>Export for Permanent Way Bridge</h3>
              <p>
                Download <code>line.json</code> and place it at
                <code>config/permanent-way/line.json</code> in the instance, then run
                <code>/pwline reload</code>. The bridge mod registers the line as a JourneyMap
                polygon, so it appears in the fullscreen map, minimap and local webmap. Reload it
                whenever the survey changes. The file is checked against the mod's own rules
                before it can be downloaded, so a broken export cannot slip through.
              </p>
              <p>
                JourneyMap polygons are flat in XZ at one datum Y, so the ribbon carries the
                alignment's X and Z and the datum Y, and each station or junction keeps its name
                as a labelled marker. Per-point elevations stay in the CSV export.
              </p>
              <div class="plan-actions">
                <button class="btn btn--primary btn--sm" type="button" id="downloadBridge">Download line.json</button>
                <a class="btn btn--sm" href="mods.html#journeymap-bridge">Bridge mod notes</a>
              </div>
              <div id="bridgeInfo"></div>
            </div>

            <div class="line-sources">${sourcesHTML([
              "ref-journeymap-webmap",
              "ref-journeymap-waypoints",
              "ref-journeymap-api",
            ])}</div>
          </div>
        </section>

        <section class="plan-panel">
          <div class="plan-panel__head">
            <h2>Saved lines</h2>
            <span class="tag tag--sm" id="savedCount">0</span>
          </div>
          <div class="plan-panel__body">
            <p class="line-source-note">
              Saved lines stay in this browser. The working copy is updated as you edit, so an
              interrupted session resumes where it stopped.
            </p>
            <div id="savedLines"></div>
          </div>
        </section>

        <section class="plan-panel">
          <div class="plan-panel__head"><h2>How the limit is calculated</h2></div>
          <div class="plan-panel__body line-method">
            <div class="line-formula">
              <span>Curvature</span>
              <code>V = √((cant + deficiency) × R / 11.82)</code>
              <p>Equilibrium cant with 1.5 m track centres, as in the curve calculator. The result is a planning speed, not a vehicle approval.</p>
            </div>
            <div class="line-formula">
              <span>Falling-grade braking</span>
              <code>s = v·t + v² / (2a), a = g(μ·brake ratio − |grade|)</code>
              <p>The highest speed from which the train can stop inside the chosen distance on the falling direction of the section. It is conservative for a bidirectional line.</p>
            </div>
            <div class="line-formula">
              <span>Tractive effort</span>
              <code>required = mass × (grade + curve + rolling) / 1000</code>
              <p>If the required force exceeds the locomotive's adhesion-limited tractive effort, the section is marked unclimbable instead of being given a speed.</p>
            </div>
            <div class="line-formula">
              <span>Ruling limit</span>
              <code>min(curve, grade, line ceiling)</code>
              <p>The governing factor is named in the table. The survey does not model transition curves, cant deficiency against a specific vehicle, steam power curves, signals or timetables.</p>
            </div>
            <div class="callout callout--warning">
              <div class="callout__label">Not a Create speed setting</div>
              <p>
                These are engineering planning limits. Create's train speed is a config value in
                blocks per second; at a chosen block scale it may be higher or lower than the
                profile. Check the scale calculator before treating any number as a build target.
              </p>
            </div>
            <div class="line-sources">${sourcesHTML([
              "ref-cant",
              "ref-curve-radius",
              "ref-air-brake",
              "ref-tractive-effort",
              "ref-adhesion",
            ])}</div>
          </div>
        </section>
      </div>
    </div>
  </div>
`;

/* ------------------------------------------------------------------ */
/* Render: options, list, glance                                       */
/* ------------------------------------------------------------------ */

function syncIdentityFields() {
  const name = qs("#lineName");
  const notes = qs("#lineNotes");
  if (name) name.value = line.name;
  if (notes) notes.value = line.notes;
}

function syncOptionInputs() {
  qsa("[data-option]").forEach((input) => {
    const key = input.dataset.option;
    if (!(key in line.options)) return;
    if (input.type === "checkbox") input.checked = Boolean(line.options[key]);
    else input.value = line.options[key];
  });
}

function renderSectionList() {
  const host = qs("#sectionList");
  qs("#sectionCount").textContent = String(line.sections.length);
  if (!line.sections.length) {
    host.innerHTML = `<li class="planner-empty">No sections yet. Add a straight, curve or station to start the survey.</li>`;
    return;
  }
  host.innerHTML = line.sections
    .map((section, index) => {
      const meta = ELEMENT_TYPES[section.type];
      if (!meta) return "";
      const editing = section.id === editingId;
      return `<li class="element-row is-${section.type}${editing ? " is-editing" : ""}" data-section-id="${escapeHtml(
        section.id
      )}">
        <div class="element-row__inner">
          <span class="element-row__type">${escapeHtml(TYPE_ABBREV[section.type] || section.type.slice(0, 3).toUpperCase())}</span>
          <div class="element-row__main">
            <span class="element-row__name">${escapeHtml(section.name || meta.label)}</span>
            <span class="element-row__meta">${escapeHtml(sectionMeta(section))}</span>
          </div>
          <div class="element-row__actions">
            <button class="icon-btn" type="button" data-action="up" data-id="${escapeHtml(
              section.id
            )}" title="Move up" ${index === 0 ? "disabled" : ""}>↑</button>
            <button class="icon-btn" type="button" data-action="down" data-id="${escapeHtml(
              section.id
            )}" title="Move down" ${index === line.sections.length - 1 ? "disabled" : ""}>↓</button>
            <button class="icon-btn" type="button" data-action="edit" data-id="${escapeHtml(
              section.id
            )}" title="${editing ? "Close editor" : "Edit section"}">${editing ? "×" : "✎"}</button>
            <button class="icon-btn" type="button" data-action="duplicate" data-id="${escapeHtml(
              section.id
            )}" title="Duplicate">⧉</button>
            <button class="icon-btn icon-btn--danger" type="button" data-action="delete" data-id="${escapeHtml(
              section.id
            )}" title="Delete">✕</button>
          </div>
        </div>
        ${
          editing
            ? `<div class="element-editor">
                <div class="form-grid">${sectionFields(section)}</div>
                <div class="element-editor__foot">
                  <button class="btn btn--primary btn--sm" type="button" data-action="done" data-id="${escapeHtml(
                    section.id
                  )}">Done</button>
                  <span class="hint">Changes update the survey immediately.</span>
                </div>
              </div>`
            : ""
        }
      </li>`;
    })
    .join("");
}

function renderGlance() {
  const s = model.summary;
  const rows = [
    ["Length", `${fmt(model.stats.totalLengthM, 0)} m`],
    ["Ruling limit", s.minLimitKmh != null ? `${fmt(s.minLimitKmh, 0)} km/h` : "—"],
    ["Governing", s.minSegment ? s.minSegment.governingLabel : "—"],
    ["Line ceiling", s.lineCeilingKmh ? `${fmt(s.lineCeilingKmh, 0)} km/h` : "—"],
    ["Climb / descent", `${fmt(model.stats.climbM, 1)} / ${fmt(model.stats.descentM, 1)} m`],
    ["Minimum radius", model.stats.minRadiusM ? `${fmt(model.stats.minRadiusM, 0)} m` : "—"],
    ["Unclimbable", `${s.unclimbable} section${s.unclimbable === 1 ? "" : "s"}`],
  ];
  qs("#lineGlance").innerHTML = `<dl class="line-glance">${rows
    .map(
      ([label, value]) =>
        `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`
    )
    .join("")}</dl>`;
  qs("#lineBadge").textContent = `${model.profile.length} track section${
    model.profile.length === 1 ? "" : "s"
  }`;
}

/* ------------------------------------------------------------------ */
/* Render: map                                                         */
/* ------------------------------------------------------------------ */

function speedClass(item) {
  if (!item) return "ok";
  return item.severity === "info" ? "ok" : item.severity;
}

function renderMap() {
  const host = qs("#lineMap");
  const badge = qs("#mapBadge");
  if (!model.segments.length) {
    host.innerHTML = emptyState("Nothing to map", "Add a straight or curve to start the line.");
    badge.textContent = "—";
    return;
  }
  const { bounds } = model;
  const span = Math.max(bounds.width, bounds.height, 1);
  const pad = span * 0.08 + 14;
  const W = bounds.width + pad * 2;
  const H = bounds.height + pad * 2;
  const tx = (x) => x - bounds.minX + pad;
  const ty = (y) => bounds.maxY - y + pad;

  const track = model.segments
    .map((segment, index) => {
      const profile = model.profile[index];
      const points = segment.points
        .map((point) => `${tx(point.x).toFixed(2)} ${ty(point.y).toFixed(2)}`)
        .join(" L ");
      const title = `${segment.name}: ${fmt(profile.limitKmh, 0)} km/h, ${profile.governingLabel.toLowerCase()}`;
      return `<path class="track line-track line-track--${speedClass(profile)}" d="M ${points}"><title>${escapeHtml(
        title
      )}</title></path>`;
    })
    .join("");

  const features = model.features
    .map((feature) => {
      const x = tx(feature.x);
      const y = ty(feature.y);
      const title = `${feature.name} at ${fmt(feature.distance, 0)} m`;
      if (feature.type === "station") {
        return `<rect class="feature-dot" x="${(x - 4).toFixed(2)}" y="${(y - 4).toFixed(
          2
        )}" width="8" height="8" rx="1"><title>${escapeHtml(title)}</title></rect>
          <text class="map-label map-label--station" x="${(x + 7).toFixed(2)}" y="${(
          y - 5
        ).toFixed(2)}">${escapeHtml(feature.name)}</text>`;
      }
      if (feature.type === "junction") {
        return `<polygon class="feature-dot feature-junction" points="${(x).toFixed(2)},${(
          y - 5
        ).toFixed(2)} ${(x + 5).toFixed(2)},${(y + 4).toFixed(2)} ${(x - 5).toFixed(2)},${(
          y + 4
        ).toFixed(2)}"><title>${escapeHtml(title)}</title></polygon>
          <text class="map-label" x="${(x + 7).toFixed(2)}" y="${(y - 5).toFixed(2)}">${escapeHtml(
          feature.name
        )}</text>`;
      }
      if (feature.type === "signal") {
        return `<circle class="feature-signal" cx="${x.toFixed(2)}" cy="${y.toFixed(
          2
        )}" r="3.2"><title>${escapeHtml(title)}</title></circle>`;
      }
      if (feature.type === "turntable") {
        return `<circle class="feature-turntable" cx="${x.toFixed(2)}" cy="${y.toFixed(
          2
        )}" r="5"><title>${escapeHtml(title)}</title></circle>`;
      }
      return `<circle class="feature-dot" cx="${x.toFixed(2)}" cy="${y.toFixed(
        2
      )}" r="3"><title>${escapeHtml(title)}</title></circle>`;
    })
    .join("");

  const start = `<circle class="start-mark" cx="${tx(0).toFixed(2)}" cy="${ty(0).toFixed(
    2
  )}" r="3.5"><title>Line start</title></circle>`;
  const last = model.segments[model.segments.length - 1];
  const end = `<circle class="end-mark" cx="${tx(last.end.x).toFixed(2)}" cy="${ty(
    last.end.y
  ).toFixed(2)}" r="3.5"><title>Line end</title></circle>`;

  host.innerHTML = `<svg viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(
    1
  )}" role="img" aria-label="Line map coloured by theoretical speed limit">${track}${features}${start}${end}</svg>`;
  badge.textContent = `${model.segments.length} track · ${model.features.length} features`;
}

/* ------------------------------------------------------------------ */
/* Render: elevation + speed chart                                     */
/* ------------------------------------------------------------------ */

function renderChart() {
  const host = qs("#lineChart");
  const badge = qs("#profileBadge");
  if (!model.profile.length || model.stats.totalLengthM <= 0) {
    host.innerHTML = emptyState("No profile yet", "The elevation and speed chart appears when track is added.");
    badge.textContent = "—";
    return;
  }

  const total = model.stats.totalLengthM;
  const options = model.options;
  const elevations = model.vertices.map((vertex) => vertex.elevation);
  let maxEl = Math.max(...elevations, 0);
  let minEl = Math.min(...elevations, 0);
  if (maxEl - minEl < 1) {
    maxEl += 0.5;
    minEl -= 0.5;
  }
  const highestLimit = Math.max(
    Number(options.speedKmh) || 0,
    ...model.profile.map((item) => (Number.isFinite(item.limitKmh) ? item.limitKmh : 0)),
    40
  );
  const speedMax = Math.ceil(highestLimit / 20) * 20;

  const W = 1000;
  const H = 360;
  const left = 58;
  const right = 76;
  const top = 20;
  const bottom = 48;
  const plotW = W - left - right;
  const plotH = H - top - bottom;
  const x = (distance) => left + (distance / total) * plotW;
  const yEl = (elevation) => top + ((maxEl - elevation) / (maxEl - minEl)) * plotH;
  const ySpeed = (speed) => top + ((speedMax - speed) / speedMax) * plotH;

  const grid = [0, 0.25, 0.5, 0.75, 1]
    .map((fraction) => {
      const yPos = top + fraction * plotH;
      const elevation = maxEl - fraction * (maxEl - minEl);
      const speed = speedMax - fraction * speedMax;
      return `<line class="line-grid" x1="${left}" y1="${yPos.toFixed(2)}" x2="${W - right}" y2="${yPos.toFixed(
        2
      )}"></line>
        <text class="line-axis-label" x="${left - 8}" y="${(yPos + 3).toFixed(2)}" text-anchor="end">${fmt(
        elevation,
        1
      )} m</text>
        <text class="line-axis-label" x="${W - right + 8}" y="${(yPos + 3).toFixed(
          2
        )}" text-anchor="start">${fmt(speed, 0)} km/h</text>`;
    })
    .join("");

  const linePoints = model.vertices
    .map((vertex) => `${x(vertex.distance).toFixed(2)} ${yEl(vertex.elevation).toFixed(2)}`)
    .join(" L ");
  const baseline = yEl(minEl).toFixed(2);
  const area = `M ${x(0).toFixed(2)} ${baseline} L ${linePoints} L ${x(total).toFixed(
    2
  )} ${baseline} Z`;

  const speedSteps = model.profile
    .map((item) => {
      if (!Number.isFinite(item.limitKmh)) return "";
      const y = ySpeed(item.limitKmh).toFixed(2);
      const x1 = x(item.startDistance).toFixed(2);
      const x2 = x(item.endDistance).toFixed(2);
      return `<line class="speed-step speed-step--${speedClass(
        item
      )}" x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"><title>${escapeHtml(
        `${item.name}: ${fmt(item.limitKmh, 0)} km/h (${item.governingLabel})`
      )}</title></line>`;
    })
    .join("");

  const ceiling = Number(options.speedKmh);
  const ceilingLine = Number.isFinite(ceiling)
    ? `<line class="speed-ceiling" x1="${left}" y1="${ySpeed(ceiling).toFixed(2)}" x2="${
        W - right
      }" y2="${ySpeed(ceiling).toFixed(2)}"><title>Line ceiling ${fmt(
        ceiling,
        0
      )} km/h</title></line>`
    : "";

  const features = model.features
    .map((feature) => {
      const xPos = x(feature.distance);
      const yPos = yEl(feature.elevation);
      const label = feature.type === "station" || feature.type === "junction"
        ? `<text class="line-feature-label" x="${(xPos + 5).toFixed(2)}" y="${(yPos - 6).toFixed(
            2
          )}">${escapeHtml(feature.name)}</text>`
        : "";
      return `<circle class="line-feature" cx="${xPos.toFixed(2)}" cy="${yPos.toFixed(
        2
      )}" r="3"><title>${escapeHtml(feature.name)}</title></circle>${label}`;
    })
    .join("");

  const xLabels = [0, 0.5, 1]
    .map((fraction) => {
      const distance = total * fraction;
      return `<text class="line-axis-label" x="${x(distance).toFixed(2)}" y="${
        H - 12
      }" text-anchor="middle">${fmt(distance, 0)} m</text>`;
    })
    .join("");

  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Elevation and theoretical speed profile">
    ${grid}
    <path class="line-elevation-fill" d="${area}"></path>
    <path class="line-elevation" d="M ${linePoints}"></path>
    ${ceilingLine}
    ${speedSteps}
    ${features}
    ${xLabels}
    <text class="line-axis-title" x="${left}" y="14">Elevation</text>
    <text class="line-axis-title" x="${W - right}" y="14" text-anchor="end">Theoretical limit</text>
    <text class="line-axis-title" x="${(left + W - right) / 2}" y="${H - 4}" text-anchor="middle">Chainage</text>
  </svg>`;
  badge.textContent = `↑ ${fmt(model.stats.climbM, 1)} m · ↓ ${fmt(model.stats.descentM, 1)} m · ruling ${fmt(
    model.summary.minLimitKmh,
    0
  )} km/h`;
}

/* ------------------------------------------------------------------ */
/* Render: stats, table, notes                                         */
/* ------------------------------------------------------------------ */

function renderStats() {
  const s = model.stats;
  const summary = model.summary;
  if (!model.segments.length) {
    qs("#lineStats").innerHTML = "";
    return;
  }
  const stats = [
    { label: "Line length", value: `${fmt(s.totalLengthM, 0)} m` },
    { label: "In blocks", value: `${fmt(s.totalLengthBlocks, 0)}` },
    { label: "Climb", value: `${fmt(s.climbM, 1)} m` },
    { label: "Descent", value: `${fmt(s.descentM, 1)} m` },
    { label: "Max grade", value: `${fmt(s.maxGradePct, 2)}%` },
    { label: "Min radius", value: s.minRadiusM ? `${fmt(s.minRadiusM, 0)} m` : "—" },
    { label: "Curve total", value: `${fmt(s.curveDegrees, 0)}°` },
    { label: "Ruling limit", value: summary.minLimitKmh != null ? `${fmt(summary.minLimitKmh, 0)} km/h` : "—" },
  ];
  qs("#lineStats").innerHTML = stats
    .map(
      (stat) =>
        `<div class="plan-stat"><div class="plan-stat__value">${escapeHtml(
          stat.value
        )}</div><div class="plan-stat__label">${escapeHtml(stat.label)}</div></div>`
    )
    .join("");
}

function limitCell(value) {
  return Number.isFinite(value) ? `${fmt(value, 0)} <small>km/h</small>` : "—";
}

function renderTable() {
  const host = qs("#lineTable");
  const badge = qs("#tableBadge");
  if (!model.profile.length) {
    host.innerHTML = emptyState("No sections yet", "Add track to calculate a speed profile.");
    badge.textContent = "—";
    return;
  }
  const rows = model.profile
    .map((item) => {
      const curve =
        item.type === "curve"
          ? `R ${fmt(item.radiusM, 0)} m · ${fmt(item.angleDeg, 0)}°`
          : "—";
      const limit = Number.isFinite(item.limitKmh)
        ? `${fmt(item.limitKmh, 0)} <small>km/h</small>`
        : "—";
      return `<tr class="line-row line-row--${item.severity}">
        <td class="mono">${fmt(item.startDistance, 0)}–${fmt(item.endDistance, 0)}</td>
        <td>
          <strong>${escapeHtml(item.name)}</strong>
          <span class="line-table__sub">${escapeHtml(ELEMENT_TYPES[item.type]?.label || item.type)}</span>
        </td>
        <td class="mono">${fmt(item.lengthM, 0)}</td>
        <td class="mono">${fmtSigned(item.gradePct, 2, "%")}</td>
        <td class="mono">${curve}</td>
        <td class="mono">${limitCell(item.curveLimitKmh)}</td>
        <td class="mono">${limitCell(item.brakeLimitKmh)}</td>
        <td class="mono">${limitCell(item.lineCeilingKmh)}</td>
        <td><span class="tag tag--${item.governing === "power" ? "critical" : item.severity}">${
          item.governing === "power" ? "Cannot climb" : limit
        }</span></td>
        <td>${escapeHtml(item.governingLabel)}</td>
        <td><span class="tag tag--${item.create.severity}" title="${escapeHtml(
          item.create.reasons.join(" ")
        )}">${escapeHtml(item.create.label)}</span></td>
      </tr>`;
    })
    .join("");

  host.innerHTML = `<table class="data line-table">
    <caption>Theoretical limits. The ruling limit is the lowest of curvature, falling-grade braking and the line ceiling.</caption>
    <thead>
      <tr>
        <th>Chainage</th>
        <th>Section</th>
        <th>Length</th>
        <th>Grade</th>
        <th>Curve</th>
        <th>Curve limit</th>
        <th>Brake limit</th>
        <th>Ceiling</th>
        <th>Ruling</th>
        <th>Governing</th>
        <th>Create</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`;
  badge.textContent = `${model.profile.length} sections · ${fmt(
    model.summary.weightedLimitKmh,
    0
  )} km/h length-weighted`;
}

function renderNotes() {
  const host = qs("#lineReading");
  if (!model.profile.length) {
    host.innerHTML = emptyState("No survey notes", "The notes appear when the line has track.");
    return;
  }
  const s = model.summary;
  const worst = s.minSegment;
  const intro = worst
    ? `<p><strong>Ruling limit:</strong> ${fmt(s.minLimitKmh, 0)} km/h on <strong>${escapeHtml(
        worst.name
      )}</strong> at ${fmt(worst.startDistance, 0)} m, governed by ${escapeHtml(
        worst.governingLabel.toLowerCase()
      )}. The line ceiling is ${fmt(s.lineCeilingKmh, 0)} km/h.</p>
       <p>${s.curveLimited} section${s.curveLimited === 1 ? "" : "s"} are curve-limited, ${
        s.gradeLimited
      } by falling-grade braking and ${s.lineLimited} by the ceiling. The length-weighted average is ${fmt(
        s.weightedLimitKmh,
        0
      )} km/h.${s.unclimbable ? ` ${s.unclimbable} section${
        s.unclimbable === 1 ? "" : "s"
      } cannot be started by this locomotive and train.` : ""}</p>`
    : "<p>No finite speed limit was calculated. Check the survey assumptions.</p>";

  const issues = model.issues.slice(0, 8);
  const issueHTML = issues.length
    ? `<div class="issue-list">${issues
        .map(
          (item) => `<article class="issue issue--${item.severity}">
            <div class="issue__head">
              <span class="issue__title">${escapeHtml(item.title)}</span>
              <span class="tag tag--${item.severity}">${escapeHtml(
                SEVERITY_LABEL[item.severity] || item.severity
              )}</span>
            </div>
            <p class="issue__detail">${escapeHtml(item.detail)}</p>
            ${item.where ? `<div class="issue__where">${escapeHtml(item.where)}</div>` : ""}
            ${
              (item.refs || []).length
                ? `<div class="issue__where">Sources: ${(item.refs || [])
                    .map((id) => REFERENCES_BY_ID[id])
                    .filter(Boolean)
                    .map(
                      (ref) =>
                        `<a href="reference.html#${escapeHtml(ref.id)}">${escapeHtml(
                          ref.title
                        )}</a>`
                    )
                    .join(" · ")}</div>`
                : ""
            }
          </article>`
        )
        .join("")}</div>`
    : `<div class="issue-empty">No problems found by the survey checks.</div>`;

  host.innerHTML = `${intro}
    <div class="line-note-actions">
      <span class="hint">Showing ${issues.length} of ${model.issues.length} survey notes.</span>
    </div>
    ${issueHTML}
    <div class="callout callout--note">
      <div class="callout__label">What this profile is not</div>
      <p>
        It is not a timetable, a signal overlap, a vehicle approval or a simulation of Create's
        train physics. It is a transparent planning estimate built from the same published
        relationships as the calculators, with the assumptions shown above.
      </p>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Render: JourneyMap and saved lines                                  */
/* ------------------------------------------------------------------ */

function renderJourney() {
  const locations = lineToJourneyMapLocations(line, model);
  qs("#journeyCount").textContent = `${locations.length} waypoint${locations.length === 1 ? "" : "s"}`;
  const preview = locations.slice(0, 4);
  qs("#journeyPreview").innerHTML = preview.length
    ? `<div class="line-location-list">${preview
        .map((location) => `<code>${escapeHtml(location)}</code>`)
        .join("")}${
        locations.length > preview.length
          ? `<span class="hint">… ${locations.length - preview.length} more</span>`
          : ""
      }</div>`
    : `<p class="hint">Add a station or junction marker to export named locations.</p>`;

  const overlay = lineToJourneyMapOverlay(line, model);
  const errors = validatePermanentWayDocument(overlay);
  const ribbon = overlay.overlays.find((item) => item.kind === "line");
  const markers = overlay.overlays.length - (ribbon ? 1 : 0);
  qs("#downloadBridge").disabled = errors.length > 0;
  const info = qs("#bridgeInfo");
  if (!overlay.overlays.length) {
    info.innerHTML = `<p class="hint">Add a straight or curve before exporting an overlay.</p>`;
  } else if (errors.length) {
    info.innerHTML = `<p class="hint">This line cannot be exported yet — the bridge mod would reject it:</p>
      <ul class="line-bridge-errors">${errors
        .map((message) => `<li>${escapeHtml(message)}</li>`)
        .join("")}</ul>`;
  } else {
    info.innerHTML = `<p class="hint">${escapeHtml(overlay.dimension)} · ${
      ribbon ? `${ribbon.points.length} ribbon points` : "markers only"
    } · ${markers} marker${markers === 1 ? "" : "s"} · datum Y ${overlay.datumY} · ${
      overlay.scaleMPerBlock
    } m/block — ready for the bridge mod.</p>`;
  }
}

function renderSaved() {
  const saved = getLineSurveys();
  qs("#savedCount").textContent = String(saved.length);
  const host = qs("#savedLines");
  if (!saved.length) {
    host.innerHTML = emptyState(
      "No saved lines",
      "Press Save line to keep this survey. Duplicate a saved line to branch it."
    );
    return;
  }
  host.innerHTML = `<div class="saved-drafts">${saved
    .map((item) => {
      let meta = `${(item.sections || []).length} sections`;
      try {
        const preview = computeLineSurvey(item);
        meta = `${preview.profile.length} track · ${fmt(preview.stats.totalLengthM, 0)} m · ruling ${
          preview.summary.minLimitKmh != null
            ? `${fmt(preview.summary.minLimitKmh, 0)} km/h`
            : "—"
        }`;
      } catch {
        /* keep the simple metadata */
      }
      return `<div class="saved-draft">
        <div>
          <span class="saved-draft__name">${escapeHtml(item.name || "Untitled line")}</span>
          <span class="saved-draft__meta">${escapeHtml(meta)}</span>
        </div>
        <div class="saved-item__actions">
          <button class="btn btn--sm" type="button" data-saved="load" data-id="${escapeHtml(
            item.id
          )}">Load</button>
          <button class="btn btn--sm" type="button" data-saved="duplicate" data-id="${escapeHtml(
            item.id
          )}">Branch</button>
          <button class="btn btn--sm btn--danger" type="button" data-saved="delete" data-id="${escapeHtml(
            item.id
          )}">Delete</button>
        </div>
      </div>`;
    })
    .join("")}</div>`;
}

/* ------------------------------------------------------------------ */
/* Render pipeline                                                     */
/* ------------------------------------------------------------------ */

function renderPreviews() {
  model = computeLineSurvey(line);
  renderGlance();
  renderStats();
  renderMap();
  renderChart();
  renderTable();
  renderNotes();
  renderJourney();
}

function renderAll() {
  syncIdentityFields();
  syncOptionInputs();
  renderSectionList();
  renderPreviews();
  renderSaved();
}

/* ------------------------------------------------------------------ */
/* Events: identity and assumptions                                    */
/* ------------------------------------------------------------------ */

qs("#lineName").addEventListener("input", (event) => {
  line.name = event.target.value;
  persistWorking();
});

qs("#lineNotes").addEventListener("input", (event) => {
  line.notes = event.target.value;
  persistWorking();
});

qsa("[data-option]").forEach((input) => {
  const update = () => {
    const key = input.dataset.option;
    if (input.tagName === "SELECT" || input.type === "text") line.options[key] = input.value;
    else if (input.type === "checkbox") line.options[key] = input.checked;
    else line.options[key] = input.value === "" ? 0 : Number(input.value);
    renderPreviews();
    persistWorking();
  };
  input.addEventListener("input", update);
  input.addEventListener("change", update);
});

/* ------------------------------------------------------------------ */
/* Events: section list                                                */
/* ------------------------------------------------------------------ */

qs("#addSection").addEventListener("click", () => {
  const type = qs("#sectionType").value;
  const section = newElement(type);
  line.sections.push(section);
  editingId = section.id;
  renderAll();
  persistWorking();
  toast(`${ELEMENT_TYPES[type].label} added.`);
  const row = qs(`[data-section-id="${section.id}"]`);
  if (row) row.scrollIntoView({ block: "nearest" });
});

qs("#sectionList").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = button.dataset.id;
  const section = line.sections.find((item) => item.id === id);
  if (!section) return;
  const action = button.dataset.action;

  if (action === "edit") {
    editingId = editingId === id ? null : id;
    renderSectionList();
    return;
  }
  if (action === "done") {
    editingId = null;
    renderSectionList();
    renderPreviews();
    return;
  }
  if (action === "up" || action === "down") {
    line.sections = moveElement(line.sections, id, action === "up" ? -1 : 1);
    renderAll();
    persistWorking();
    return;
  }
  if (action === "duplicate") {
    const before = line.sections.length;
    const result = duplicateElement(line.sections, id);
    if (!result || result === line.sections) return;
    line.sections = result.elements;
    if (line.sections.length > before) editingId = result.id;
    renderAll();
    persistWorking();
    return;
  }
  if (action === "delete") {
    if (!window.confirm(`Delete “${section.name || ELEMENT_TYPES[section.type].label}”?`)) return;
    line.sections = line.sections.filter((item) => item.id !== id);
    if (editingId === id) editingId = null;
    renderAll();
    persistWorking();
  }
});

qs("#sectionList").addEventListener("input", (event) => {
  const input = event.target.closest("[data-field]");
  if (!input) return;
  const row = input.closest("[data-section-id]");
  if (!row) return;
  const section = line.sections.find((item) => item.id === row.dataset.sectionId);
  if (!section) return;
  const field = input.dataset.field;
  if (input.type === "checkbox") section[field] = input.checked;
  else if (input.tagName === "SELECT") section[field] = input.value;
  else if (input.type === "number") section[field] = input.value === "" ? 0 : Number(input.value);
  else section[field] = input.value;

  if (field === "name") {
    const nameNode = row.querySelector(".element-row__name");
    if (nameNode) nameNode.textContent = input.value || ELEMENT_TYPES[section.type].label;
  }
  const metaNode = row.querySelector(".element-row__meta");
  if (metaNode) metaNode.textContent = sectionMeta(section);
  renderPreviews();
  persistWorking();
});

qs("#sectionList").addEventListener("change", (event) => {
  const input = event.target.closest("[data-field]");
  if (!input) return;
  if (input.tagName === "SELECT" || input.type === "checkbox") {
    const row = input.closest("[data-section-id]");
    if (row) {
      const section = line.sections.find((item) => item.id === row.dataset.sectionId);
      const metaNode = row.querySelector(".element-row__meta");
      if (section && metaNode) metaNode.textContent = sectionMeta(section);
    }
  }
});

/* ------------------------------------------------------------------ */
/* Events: actions, exports and saved lines                            */
/* ------------------------------------------------------------------ */

qs("#saveLine").addEventListener("click", () => {
  line.name = qs("#lineName").value.trim() || "Untitled line";
  line.notes = qs("#lineNotes").value;
  const entry = saveLineSurvey({
    ...(line.id ? { id: line.id } : {}),
    name: line.name,
    notes: line.notes,
    options: line.options,
    sections: line.sections,
  });
  line.id = entry.id;
  renderSaved();
  toast(`Saved “${line.name}”.`);
});

qs("#exportMd").addEventListener("click", () => {
  line.name = qs("#lineName").value.trim() || "Untitled line";
  line.notes = qs("#lineNotes").value;
  const markdown = lineToMarkdown(line);
  const slug = slugify(line.name) || "line-survey";
  download(`${slug}.md`, markdown, "text/markdown");
  toast("Line survey exported.");
});

qs("#loadDemo").addEventListener("click", () => {
  if (!window.confirm("Replace the current line with the worked example?")) return;
  line = normaliseLine(createDemoLine());
  editingId = null;
  renderAll();
  persistWorking();
  toast("Example line loaded.");
});

qs("#newLine").addEventListener("click", () => {
  if (!window.confirm("Start a new empty line? The current working copy will be replaced.")) return;
  line = normaliseLine({
    name: "Untitled line",
    notes: "",
    options: { ...LINE_OPTIONS, scaleMPerBlock: line.options.scaleMPerBlock },
    sections: [],
  });
  editingId = null;
  renderAll();
  persistWorking();
  toast("New line started.");
});

qs("#clearLine").addEventListener("click", () => {
  if (!window.confirm("Remove every section from the line?")) return;
  line.sections = [];
  line.id = null;
  editingId = null;
  renderAll();
  persistWorking();
  toast("Line cleared.");
});

qs("#savedLines").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-saved]");
  if (!button) return;
  const id = button.dataset.id;
  const saved = getLineSurveys().find((item) => item.id === id);
  if (!saved) return;
  const action = button.dataset.saved;
  if (action === "delete") {
    if (!window.confirm("Delete this saved line?")) return;
    deleteLineSurvey(id);
    if (line.id === id) line.id = null;
    renderSaved();
    toast("Saved line deleted.");
    return;
  }
  if (action === "duplicate") {
    const copy = {
      ...saved,
      id: null,
      name: `${saved.name || "Untitled line"} (branch)`,
    };
    const entry = saveLineSurvey(copy);
    renderSaved();
    toast(`Branch saved as “${entry.name}”.`);
    return;
  }
  if (action === "load") {
    line = normaliseLine(saved);
    line.id = saved.id;
    editingId = null;
    renderAll();
    persistWorking();
    toast(`Loaded “${line.name}”.`);
  }
});

qs("#copyLocations").addEventListener("click", async () => {
  const locations = lineToJourneyMapLocations(line, model);
  if (!locations.length) {
    toast("No locations to copy yet.", "error");
    return;
  }
  const text = locations.join("\n");
  try {
    await navigator.clipboard.writeText(text);
    toast(`${locations.length} JourneyMap location${locations.length === 1 ? "" : "s"} copied.`);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    toast(ok ? "Location text copied." : "Could not copy automatically.", ok ? "" : "error");
  }
});

qs("#downloadCsv").addEventListener("click", () => {
  const csv = lineToCsv(line, model);
  const slug = slugify(line.name) || "line-survey";
  download(`${slug}-journeymap.csv`, csv, "text/csv");
  toast("JourneyMap CSV downloaded.");
});

qs("#downloadBridge").addEventListener("click", () => {
  const overlay = lineToJourneyMapOverlay(line, model);
  const errors = validatePermanentWayDocument(overlay);
  if (errors.length) {
    toast(`Cannot export for the bridge mod: ${errors[0]}`, "error");
    return;
  }
  download("line.json", JSON.stringify(overlay, null, 2), "application/json");
  toast("line.json downloaded — place it at config/permanent-way/line.json.");
});

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function sourcesHTML(ids) {
  const refs = ids.map((id) => REFERENCES_BY_ID[id]).filter(Boolean);
  if (!refs.length) return "";
  return `<ul class="source-list source-list--compact">${refs
    .map(
      (ref) =>
        `<li><a href="reference.html#${escapeHtml(ref.id)}">${escapeHtml(ref.title)}</a><span class="source-meta">${escapeHtml(
          ref.publisher
        )}</span></li>`
    )
    .join("")}</ul>`;
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

renderAll();

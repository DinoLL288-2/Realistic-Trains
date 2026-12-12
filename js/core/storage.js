/**
 * storage.js — versioned localStorage persistence.
 *
 * The site is static, so all progress lives in the browser. Keys are
 * namespaced and every read is defensive: corrupt or older data falls back
 * to defaults rather than breaking a page.
 */

const KEY = "permanent-way.v1";
const VERSION = 2;

const DEFAULTS = {
  version: VERSION,
  settings: {
    scaleMPerBlock: 2,
    units: "metric",
    showAdvanced: false,
  },
  progress: {}, // lessonId -> { completed, visited, quiz: { answers, score, total }, updatedAt }
  designs: [], // saved design evaluations
  plannerDrafts: [], // saved planner routes
  lineSurveys: [], // saved whole-line surveys
  calculatorInputs: {}, // toolId -> values
  updatedAt: null,
};

function clone(value) {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      /* fall through to JSON */
    }
  }
  return JSON.parse(JSON.stringify(value));
}

function storageAvailable() {
  try {
    const probe = "__pw_probe__";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

const memory = { data: clone(DEFAULTS) };
const persistent = typeof window !== "undefined" && storageAvailable();

function mergeDefaults(saved) {
  const base = clone(DEFAULTS);
  if (!saved || typeof saved !== "object") return base;
  const version = Number(saved.version) || 0;
  // v1 is the original schema. v2 adds saved line surveys. Anything newer
  // than this build falls back to defaults rather than being rewritten blindly.
  if (version > VERSION || (version !== 1 && version !== VERSION)) return base;
  return {
    ...base,
    ...saved,
    version: VERSION,
    settings: { ...base.settings, ...(saved.settings || {}) },
    progress: { ...(saved.progress || {}) },
    designs: Array.isArray(saved.designs) ? saved.designs : [],
    plannerDrafts: Array.isArray(saved.plannerDrafts) ? saved.plannerDrafts : [],
    lineSurveys: Array.isArray(saved.lineSurveys) ? saved.lineSurveys : [],
    calculatorInputs: { ...(saved.calculatorInputs || {}) },
  };
}

export function load() {
  if (!persistent) return clone(memory.data);
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return clone(DEFAULTS);
    return mergeDefaults(JSON.parse(raw));
  } catch {
    return clone(DEFAULTS);
  }
}

export function save(state) {
  const next = {
    ...state,
    version: VERSION,
    updatedAt: new Date().toISOString(),
  };
  memory.data = clone(next);
  if (!persistent) return next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Quota or privacy mode: the in-memory copy still works for this page.
  }
  return next;
}

/** Read-modify-write helper. */
export function update(mutator) {
  const state = load();
  const result = mutator(state);
  return save(result || state);
}

export function resetAll() {
  memory.data = clone(DEFAULTS);
  if (persistent) {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
  return clone(DEFAULTS);
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export function getSettings() {
  const state = load();
  return { ...DEFAULTS.settings, ...state.settings };
}

export function setSettings(patch) {
  return update((state) => {
    state.settings = { ...state.settings, ...patch };
    return state;
  });
}

/* ------------------------------------------------------------------ */
/* Lesson progress                                                     */
/* ------------------------------------------------------------------ */

export function getLessonProgress(lessonId) {
  const state = load();
  return state.progress[lessonId] || null;
}

export function setLessonProgress(lessonId, patch) {
  return update((state) => {
    const current = state.progress[lessonId] || {};
    state.progress[lessonId] = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    return state;
  });
}

export function allProgress() {
  return load().progress;
}

export function completedCount() {
  return Object.values(allProgress()).filter((entry) => entry && entry.completed).length;
}

/* ------------------------------------------------------------------ */
/* Saved designs and plans                                             */
/* ------------------------------------------------------------------ */

function makeId(prefix = "item") {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function saveDesign(design) {
  const id = design.id || makeId("design");
  const entry = {
    ...design,
    id,
    savedAt: new Date().toISOString(),
  };
  update((state) => {
    const index = state.designs.findIndex((item) => item.id === id);
    if (index >= 0) state.designs[index] = entry;
    else state.designs.unshift(entry);
    return state;
  });
  return entry;
}

export function getDesigns() {
  return load().designs;
}

export function deleteDesign(id) {
  return update((state) => {
    state.designs = state.designs.filter((item) => item.id !== id);
    return state;
  });
}

export function savePlannerDraft(draft) {
  const id = draft.id || makeId("plan");
  const entry = { ...draft, id, savedAt: new Date().toISOString() };
  update((state) => {
    const index = state.plannerDrafts.findIndex((item) => item.id === id);
    if (index >= 0) state.plannerDrafts[index] = entry;
    else state.plannerDrafts.unshift(entry);
    return state;
  });
  return entry;
}

export function getPlannerDrafts() {
  return load().plannerDrafts;
}

export function deletePlannerDraft(id) {
  return update((state) => {
    state.plannerDrafts = state.plannerDrafts.filter((item) => item.id !== id);
    return state;
  });
}

/* ------------------------------------------------------------------ */
/* Saved line surveys                                                  */
/* ------------------------------------------------------------------ */

export function saveLineSurvey(survey) {
  const id = survey.id || makeId("line");
  const entry = { ...survey, id, savedAt: new Date().toISOString() };
  update((state) => {
    const index = state.lineSurveys.findIndex((item) => item.id === id);
    if (index >= 0) state.lineSurveys[index] = entry;
    else state.lineSurveys.unshift(entry);
    return state;
  });
  return entry;
}

export function getLineSurveys() {
  return load().lineSurveys;
}

export function deleteLineSurvey(id) {
  return update((state) => {
    state.lineSurveys = state.lineSurveys.filter((item) => item.id !== id);
    return state;
  });
}

/* ------------------------------------------------------------------ */
/* Calculator inputs                                                   */
/* ------------------------------------------------------------------ */

export function getCalculatorInputs(toolId) {
  const state = load();
  return state.calculatorInputs[toolId] || null;
}

export function setCalculatorInputs(toolId, values) {
  return update((state) => {
    state.calculatorInputs[toolId] = values;
    return state;
  });
}

/* ------------------------------------------------------------------ */
/* Import / export                                                     */
/* ------------------------------------------------------------------ */

export function exportAll() {
  return JSON.stringify(load(), null, 2);
}

export function importAll(json) {
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed !== "object") throw new Error("Not a valid progress file");
  return save(mergeDefaults(parsed));
}

export { KEY, VERSION, DEFAULTS, makeId };

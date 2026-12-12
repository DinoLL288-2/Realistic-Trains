/**
 * line-profile.js — whole-line survey calculations.
 *
 * A survey is a planner route plus a set of assumptions about how the line
 * will be worked: the intended line speed, the cant provided, the braking
 * distance available, the locomotive and the train mass. The geometry still
 * comes from planner-model.js; this module only adds the speed picture.
 *
 * Three limits are calculated for every track section:
 *
 *  1. Curvature — V = √((cant + cant deficiency) · R / 11.82)
 *  2. Falling-grade braking — the highest speed from which the train can
 *     stop within the available braking distance on the section's gradient
 *  3. Line ceiling — the survey's intended maximum speed
 *
 * The ruling limit is the lowest of the three. A separate power check compares
 * the force needed on the grade with the locomotive's usable tractive effort;
 * if the train cannot be started, the section is marked unclimbable rather
 * than given a misleadingly high speed.
 *
 * This is a planning model, not a signal-design package. It uses the falling
 * direction for the braking limit, does not model transitions or cant
 * deficiency against a real vehicle, and has no verified steam power curve.
 * Those limits are stated in the UI and in docs/architecture.md.
 */

import {
  curveResistanceNPerTonne,
  gradeResistanceNPerTonne,
  permissibleSpeedKmh,
  stoppingDistanceM,
} from "./geometry.js";
import {
  adhesionLimitedTeLbf,
  getLoco,
  tractiveEffortLbf,
} from "./locomotives.js";
import {
  createCurveCheck,
  createSlopeCheck,
  metresToBlocks,
} from "./minecraft.js";
import {
  DEFAULT_PLAN_OPTIONS,
  ELEMENT_TYPES,
  computePlan,
  createDemoPlan,
  newElement,
} from "./planner-model.js";
import { ROUTE_CLASSES } from "./evaluate.js";
import { fmt, lbfToKN } from "./units.js";

export const LINE_OPTIONS = Object.freeze({
  ...DEFAULT_PLAN_OPTIONS,
  cantMm: 60,
  cantDeficiencyMm: 75,
  brakingDistanceM: 800,
  trainMassT: 300,
  locoId: "black-five",
  rollingResistanceNPerTonne: 25,
  datumYBlocks: 64,
  originXBlocks: 0,
  originZBlocks: 0,
});

export const LINE_TYPES = Object.keys(ELEMENT_TYPES);

export const GOVERNING_LABELS = {
  curve: "Curvature",
  grade: "Falling-grade braking",
  line: "Line ceiling",
  power: "Tractive effort",
};

/**
 * Highest speed from which a train can stop inside `distanceM`.
 * The calculation is monotonic in speed, so a short bisection is enough and
 * avoids hiding the relationship behind a closed-form approximation.
 */
export function maxSpeedForBrakingDistance(
  distanceM,
  brakeRatioPct,
  gradePct = 0,
  friction = 0.15,
  reactionS = 3
) {
  const distance = Number(distanceM);
  const ratio = Number(brakeRatioPct);
  if (!(distance > 0) || !(ratio > 0)) return NaN;
  const stopAt = (speed) => stoppingDistanceM(speed, ratio, gradePct, friction, reactionS);
  let low = 0;
  let high = 1;
  while (stopAt(high) < distance && high < 1000) high *= 2;
  for (let i = 0; i < 70; i += 1) {
    const mid = (low + high) / 2;
    if (stopAt(mid) <= distance) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

function cloneSafe(value) {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      /* fall through */
    }
  }
  return JSON.parse(JSON.stringify(value));
}

/** Normalise a saved or imported survey without trusting localStorage. */
export function normaliseLine(raw) {
  const source = raw && typeof raw === "object" ? raw : {};
  const fallback = createDemoLine();
  const hasSections = Array.isArray(source.sections) || Array.isArray(source.elements);
  const rawSections = hasSections
    ? source.sections || source.elements
    : fallback.sections;
  const sections = (Array.isArray(rawSections) ? rawSections : [])
    .filter((section) => section && ELEMENT_TYPES[section.type])
    .map((section) => ({
      ...newElement(section.type, {
        ...cloneSafe(ELEMENT_TYPES[section.type].defaults),
        ...section,
      }),
    }));

  return {
    id: source.id || null,
    name: source.name || "Untitled line",
    notes: source.notes || "",
    options: { ...LINE_OPTIONS, ...(source.options || {}) },
    sections,
  };
}

export function createDemoLine() {
  const demo = createDemoPlan();
  return {
    name: "Ashfield & Moorland survey",
    notes:
      "A worked example: a terminus, a meadow bend, a passing loop, a riverside junction and a short climb to a moorland halt. The speed profile is a planning aid, not a timetable.",
    options: { ...LINE_OPTIONS },
    sections: demo.elements.map((element) => cloneSafe(element)),
  };
}

/** Build the speed picture for one computed planner segment. */
export function speedLimitForSegment(segment, rawOptions = {}) {
  const options = { ...LINE_OPTIONS, ...rawOptions };
  const scale = Number(options.scaleMPerBlock) || 1;
  const cant = Number(options.cantMm) || 0;
  const deficiency = Number(options.cantDeficiencyMm) || 0;
  const lineCeiling = Number(options.speedKmh) > 0 ? Number(options.speedKmh) : Infinity;

  const curveLimit = segment.type === "curve"
    ? permissibleSpeedKmh(segment.radiusM, cant, deficiency)
    : Infinity;
  const fallingGrade = -Math.abs(Number(segment.gradePct) || 0);
  const brakeLimit = maxSpeedForBrakingDistance(
    options.brakingDistanceM,
    options.brakeRatioPct,
    fallingGrade,
    options.brakeFriction,
    options.reactionS
  );

  const loco = getLoco(options.locoId);
  const mass = Number(options.trainMassT) || 0;
  const rolling = Number(options.rollingResistanceNPerTonne) || 0;
  const gradeResistance = gradeResistanceNPerTonne(Math.abs(fallingGrade));
  const curveResistance = segment.type === "curve"
    ? curveResistanceNPerTonne(segment.radiusM)
    : 0;
  const totalResistance = gradeResistance + curveResistance + rolling;
  const requiredKN = (mass * totalResistance) / 1000;
  const usableLbf = Math.min(
    tractiveEffortLbf(loco),
    adhesionLimitedTeLbf(loco.adhesiveWeightLT, 0.25)
  );
  const availableKN = lbfToKN(usableLbf);
  const powerOk = !(mass > 0) || !(availableKN > 0) || requiredKN <= availableKN;
  const powerMarginPct = requiredKN > 0 && availableKN > 0
    ? ((availableKN - requiredKN) / requiredKN) * 100
    : Infinity;

  const candidates = [
    { key: "curve", value: curveLimit },
    { key: "grade", value: brakeLimit },
    { key: "line", value: lineCeiling },
  ].filter((candidate) => Number.isFinite(candidate.value));

  let governing = candidates.reduce(
    (worst, candidate) => (candidate.value < worst.value ? candidate : worst),
    { key: "line", value: Infinity }
  );
  let limit = governing.value;
  if (!powerOk) {
    governing = { key: "power", value: 0 };
    limit = 0;
  }

  return {
    ...segment,
    curveLimitKmh: curveLimit,
    brakeLimitKmh: brakeLimit,
    lineCeilingKmh: lineCeiling,
    limitKmh: Number.isFinite(limit) ? limit : NaN,
    governing: governing.key,
    governingLabel: GOVERNING_LABELS[governing.key] || governing.key,
    powerOk,
    powerMarginPct,
    requiredKN,
    availableKN,
    totalResistanceNPerTonne: totalResistance,
    create: segmentCreateCheck(segment, scale),
    severity: severityFor(limit, lineCeiling, powerOk),
  };
}

function severityFor(limit, lineCeiling, powerOk) {
  if (!powerOk) return "critical";
  if (!Number.isFinite(limit)) return "info";
  if (Number.isFinite(lineCeiling) && limit < lineCeiling * 0.6) return "critical";
  if (Number.isFinite(lineCeiling) && limit < lineCeiling * 0.85) return "caution";
  return "ok";
}

function segmentCreateCheck(segment, scale) {
  if (segment.type === "curve") {
    const check = createCurveCheck(metresToBlocks(segment.radiusM, scale), segment.angleDeg);
    const combined = Math.abs(Number(segment.gradePct) || 0) > 0.001;
    const reasons = [...check.reasons];
    if (combined) {
      reasons.push("Create cannot place a single track piece that both turns and slopes.");
    }
    return {
      ok: check.ok && !combined,
      severity: check.ok ? (combined ? "caution" : "ok") : "critical",
      label: check.ok ? (combined ? "Curve + grade" : "Fits") : "No",
      reasons,
    };
  }
  if (Math.abs(Number(segment.gradePct) || 0) < 0.001) {
    return { ok: true, severity: "ok", label: "Fits", reasons: [] };
  }
  const rise = metresToBlocks((segment.lengthM * segment.gradePct) / 100, scale);
  const run = metresToBlocks(segment.lengthM, scale);
  const check = createSlopeCheck(rise, run);
  return {
    ok: check.ok,
    severity: check.ok ? "ok" : "critical",
    label: check.ok ? "Fits" : "No",
    reasons: check.reasons,
  };
}

/**
 * Compute a complete line survey. Accepts either a normalised survey object or
 * a raw planner-style object with `sections`/`elements` and `options`.
 */
export function computeLineSurvey(raw) {
  const line = normaliseLine(raw);
  const plan = computePlan(line.sections, line.options);
  const profile = plan.segments.map((segment) => speedLimitForSegment(segment, line.options));
  const summary = summarise(profile, plan, line.options);
  const speedFindings = buildSpeedFindings(profile, summary, line.options);

  return {
    ...plan,
    line,
    options: { ...line.options },
    profile,
    summary,
    speedFindings,
    issues: [...plan.issues, ...speedFindings],
  };
}

function summarise(profile, plan, options) {
  const finite = profile.filter((item) => Number.isFinite(item.limitKmh));
  let minimum = null;
  finite.forEach((item) => {
    if (!minimum || item.limitKmh < minimum.limitKmh) minimum = item;
  });
  const length = plan.stats.totalLengthM || 0;
  const weighted = length > 0
    ? profile.reduce((sum, item) => sum + item.limitKmh * item.lengthM, 0) / length
    : NaN;
  return {
    minLimitKmh: minimum ? minimum.limitKmh : null,
    minSegment: minimum,
    weightedLimitKmh: weighted,
    curveLimited: profile.filter((item) => item.governing === "curve").length,
    gradeLimited: profile.filter((item) => item.governing === "grade").length,
    lineLimited: profile.filter((item) => item.governing === "line").length,
    powerLimited: profile.filter((item) => item.governing === "power").length,
    unclimbable: profile.filter((item) => !item.powerOk).length,
    createProblems: profile.filter((item) => item.create.severity === "critical").length,
    createCautions: profile.filter((item) => item.create.severity === "caution").length,
    lineCeilingKmh: Number(options.speedKmh) || null,
    routeClassLabel: (ROUTE_CLASSES[options.routeClass] || {}).label || options.routeClass,
  };
}

function buildSpeedFindings(profile, summary, options) {
  const findings = [];
  const where = (segment) => `${fmt(segment.startDistance, 0)} m`;
  const unclimbable = profile.filter((item) => !item.powerOk);
  if (unclimbable.length) {
    const first = unclimbable[0];
    findings.push({
      id: "line-speed-power",
      severity: "critical",
      title: `The train cannot start on ${unclimbable.length} section${unclimbable.length === 1 ? "" : "s"}`,
      detail: `${first.name} needs about ${fmt(first.requiredKN, 0)} kN; ${getLoco(options.locoId).name} can put down about ${fmt(first.availableKN, 0)} kN. Reduce the train, ease the grade, or plan a banker.`,
      where: where(first),
      elementId: first.elementId,
      refs: ["ref-tractive-effort", "ref-adhesion", "ref-lickey"],
    });
  }

  if (summary.minLimitKmh != null) {
    const worst = summary.minSegment;
    findings.push({
      id: "line-speed-ruling",
      severity: worst.severity === "ok" ? "info" : worst.severity,
      title: `Ruling limit ${fmt(summary.minLimitKmh, 0)} km/h at ${worst.name}`,
      detail: `The lowest theoretical limit is governed by ${worst.governingLabel.toLowerCase()} on the ${fmt(
        worst.lengthM,
        0
      )} m section from ${fmt(worst.startDistance, 0)} m to ${fmt(worst.endDistance, 0)} m.`,
      where: where(worst),
      elementId: worst.elementId,
      refs: ["ref-cant", "ref-curve-radius", "ref-air-brake"],
    });
  }

  if (summary.curveLimited > 0) {
    const sharpest = profile
      .filter((item) => item.governing === "curve")
      .reduce((a, b) => (a.limitKmh < b.limitKmh ? a : b));
    findings.push({
      id: "line-speed-curve",
      severity: "info",
      title: `Curvature sets the limit on ${summary.curveLimited} section${summary.curveLimited === 1 ? "" : "s"}`,
      detail: `The sharpest is ${sharpest.name} at ${fmt(sharpest.radiusM, 0)} m radius, giving about ${fmt(
        sharpest.curveLimitKmh,
        0
      )} km/h with ${fmt(options.cantMm, 0)} mm of cant and ${fmt(
        options.cantDeficiencyMm,
        0
      )} mm of permitted deficiency.`,
      where: where(sharpest),
      elementId: sharpest.elementId,
      refs: ["ref-cant", "ref-curve-radius"],
    });
  }

  if (summary.gradeLimited > 0) {
    findings.push({
      id: "line-speed-grade",
      severity: "info",
      title: `Falling-grade braking sets the limit on ${summary.gradeLimited} section${summary.gradeLimited === 1 ? "" : "s"}`,
      detail: `The model assumes ${fmt(options.brakeRatioPct, 0)}% braked weight, μ = ${fmt(
        options.brakeFriction,
        2
      )}, a ${fmt(options.reactionS, 0)} s reaction time and ${fmt(
        options.brakingDistanceM,
        0
      )} m available to stop. It uses the falling direction of each section.`,
      refs: ["ref-air-brake"],
    });
  }

  if (summary.createProblems > 0) {
    findings.push({
      id: "line-create-speed",
      severity: "caution",
      title: `${summary.createProblems} section${summary.createProblems === 1 ? "" : "s"} need a Create placement change`,
      detail: "The speed survey does not change Create's geometry rules. Curves below the minimum turn size, slopes that are too steep, or a curve and gradient in one piece still need redesigning before they can be laid.",
      refs: ["ref-create-track"],
    });
  }

  if (!findings.length) {
    findings.push({
      id: "line-speed-empty",
      severity: "info",
      title: "No speed profile yet",
      detail: "Add a straight or curve to start the survey.",
    });
  }
  return findings;
}

/* ------------------------------------------------------------------ */
/* Exports                                                            */
/* ------------------------------------------------------------------ */

function cleanName(value, fallback = "Waypoint") {
  const text = String(value || fallback).replace(/[,[\]\n\r]/g, " ").replace(/\s+/g, " ").trim();
  return text || fallback;
}

function tableCell(value) {
  return String(value == null ? "" : value).replace(/\|/g, "\\|");
}

/** Verified JourneyMap chat-location format, one waypoint per line. */
export function lineToJourneyMapLocations(raw, precomputed = null) {
  const line = precomputed?.line || normaliseLine(raw);
  const result = precomputed || computeLineSurvey(line);
  const options = result.options;
  const scale = Number(options.scaleMPerBlock) || 1;
  const originX = Number(options.originXBlocks) || 0;
  const originY = Number(options.datumYBlocks) || 64;
  const originZ = Number(options.originZBlocks) || 0;
  const location = (name, x, elevation, z) =>
    `[name:${cleanName(name)}, x:${Math.round(originX + x / scale)}, y:${Math.round(
      originY + elevation / scale
    )}, z:${Math.round(originZ + z / scale)}]`;

  const points = [];
  if (result.segments.length) {
    points.push({ name: "Line start", x: 0, z: 0, elevation: 0 });
    const last = result.segments[result.segments.length - 1];
    points.push({ name: "Line end", x: last.end.x, z: last.end.y, elevation: last.endElevation });
  }
  result.features.forEach((feature) => {
    points.push({ name: feature.name, x: feature.x, z: feature.y, elevation: feature.elevation });
  });
  return points.map((point) => location(point.name, point.x, point.elevation, point.z));
}

/** CSV for spreadsheets or a manual JourneyMap waypoint entry pass. */
export function lineToCsv(raw, precomputed = null) {
  const line = precomputed?.line || normaliseLine(raw);
  const result = precomputed || computeLineSurvey(line);
  const options = result.options;
  const scale = Number(options.scaleMPerBlock) || 1;
  const originX = Number(options.originXBlocks) || 0;
  const originY = Number(options.datumYBlocks) || 64;
  const originZ = Number(options.originZBlocks) || 0;
  const csvEscape = (value) => `"${String(value == null ? "" : value).replace(/"/g, '""')}"`;
  const rows = [
    ["name", "type", "chainage_m", "x_block", "y_block", "z_block", "ruling_limit_kmh"],
  ];
  const add = (name, type, chainage, x, z, elevation, limit) => {
    rows.push([
      name,
      type,
      Math.round(chainage),
      Math.round(originX + x / scale),
      Math.round(originY + elevation / scale),
      Math.round(originZ + z / scale),
      Number.isFinite(limit) ? Math.round(limit) : "",
    ]);
  };
  if (result.segments.length) {
    add("Line start", "start", 0, 0, 0, 0, result.profile[0]?.limitKmh);
    const last = result.segments[result.segments.length - 1];
    add(
      "Line end",
      "end",
      result.stats.totalLengthM,
      last.end.x,
      last.end.y,
      result.stats.netElevationM,
      result.profile[result.profile.length - 1]?.limitKmh
    );
  }
  result.features.forEach((feature) => {
    const segment = result.profile[feature.segmentIndex];
    add(
      feature.name,
      feature.type,
      feature.distance,
      feature.x,
      feature.y,
      feature.elevation,
      segment?.limitKmh
    );
  });
  return rows.map((row) => row.map(csvEscape).join(",")).join("\n");
}

export function lineToMarkdown(raw, precomputed = null) {
  const line = precomputed?.line || normaliseLine(raw);
  const result = precomputed || computeLineSurvey(line);
  const s = result.stats;
  const summary = result.summary;
  const lines = [];
  lines.push(`# ${line.name || "Line survey"}`);
  lines.push("");
  if (line.notes) {
    lines.push(line.notes);
    lines.push("");
  }
  lines.push(
    `Scale: ${fmt(result.options.scaleMPerBlock, 1)} m per block · Route class: ${
      summary.routeClassLabel
    } · Line ceiling: ${fmt(result.options.speedKmh, 0)} km/h`
  );
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push("| Measure | Value |");
  lines.push("| --- | --- |");
  lines.push(`| Line length | ${fmt(s.totalLengthM, 0)} m (${fmt(s.totalLengthBlocks, 0)} blocks) |`);
  lines.push(`| Climb / descent | ${fmt(s.climbM, 1)} m / ${fmt(s.descentM, 1)} m |`);
  lines.push(`| Maximum grade | ${fmt(s.maxGradePct, 2)} % |`);
  lines.push(`| Minimum radius | ${s.minRadiusM ? `${fmt(s.minRadiusM, 0)} m` : "—"} |`);
  lines.push(
    `| Ruling limit | ${
      summary.minLimitKmh != null ? `${fmt(summary.minLimitKmh, 0)} km/h` : "—"
    }${summary.minSegment ? ` at ${summary.minSegment.name}` : ""} |`
  );
  lines.push(`| Curve / grade / ceiling limited | ${summary.curveLimited} / ${summary.gradeLimited} / ${summary.lineLimited} |`);
  lines.push(`| Unclimbable sections | ${summary.unclimbable} |`);
  lines.push("");
  lines.push("## Sections");
  lines.push("");
  lines.push(
    "| Chainage | Section | Type | Length | Grade | Radius | Curve limit | Brake limit | Ceiling | Ruling | Governing | Create |"
  );
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  result.profile.forEach((item) => {
    lines.push(
      `| ${fmt(item.startDistance, 0)}–${fmt(item.endDistance, 0)} m | ${tableCell(
        item.name
      )} | ${item.type} | ${fmt(item.lengthM, 0)} m | ${fmt(item.gradePct, 2)} % | ${
        item.type === "curve" ? `${fmt(item.radiusM, 0)} m / ${fmt(item.angleDeg, 0)}°` : "—"
      } | ${Number.isFinite(item.curveLimitKmh) ? `${fmt(item.curveLimitKmh, 0)} km/h` : "—"} | ${
        Number.isFinite(item.brakeLimitKmh) ? `${fmt(item.brakeLimitKmh, 0)} km/h` : "—"
      } | ${Number.isFinite(item.lineCeilingKmh) ? `${fmt(item.lineCeilingKmh, 0)} km/h` : "—"} | ${
        Number.isFinite(item.limitKmh) ? `${fmt(item.limitKmh, 0)} km/h` : "—"
      } | ${item.governingLabel} | ${item.create.label} |`
    );
  });
  lines.push("");
  lines.push("## Stations and features");
  lines.push("");
  if (result.features.length) {
    lines.push("| Chainage | Feature | Type | Elevation |");
    lines.push("| --- | --- | --- | --- |");
    result.features.forEach((feature) => {
      lines.push(
        `| ${fmt(feature.distance, 0)} m | ${tableCell(feature.name)} | ${feature.type} | ${fmt(
          feature.elevation,
          1
        )} m |`
      );
    });
  } else {
    lines.push("No stations or point features.");
  }
  lines.push("");
  lines.push("## Checks");
  lines.push("");
  if (!result.issues.length) {
    lines.push("No problems found by the survey checks.");
  } else {
    result.issues.forEach((item) => {
      lines.push(
        `- **${String(item.severity).toUpperCase()}** — ${item.title}${
          item.where ? ` (${item.where})` : ""
        }. ${item.detail}`
      );
    });
  }
  lines.push("");
  lines.push("## JourneyMap handoff");
  lines.push("");
  lines.push(
    "These lines use JourneyMap's verified chat-location format. They are not a live map overlay; paste them into chat or enter them as waypoints. Coordinates are relative to the survey origin and datum."
  );
  lines.push("");
  const locations = lineToJourneyMapLocations(line, result);
  if (locations.length) lines.push(...locations.map((location) => `- \`${location}\``));
  else lines.push("No point features to export.");
  lines.push("");
  lines.push("---");
  lines.push(
    "Generated by The Permanent Way. The speed profile is a planning estimate, not a signalling or timetable design."
  );
  return lines.join("\n");
}


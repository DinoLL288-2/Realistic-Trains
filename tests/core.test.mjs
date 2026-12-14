import test from "node:test";
import assert from "node:assert/strict";

import {
  fmt,
  num,
  kmhToMs,
  mphToKmh,
  lbfToKN,
  longTonToKg,
  mToFeet,
  hpFromTeAndSpeed,
} from "../js/core/units.js";

import {
  equilibriumCantMm,
  cantDeficiencyMm,
  permissibleSpeedKmh,
  minRadiusForSpeedM,
  gradeResistanceNPerTonne,
  degreeOfCurve,
  radiusFromDegreeOfCurve,
  curveResistancePctFromRadius,
  verticalCurve,
  transitionLengthM,
  radiusFromChordOffsetM,
  stoppingDistanceM,
  requiredBrakeRatioPct,
  headwayTrainsPerHour,
  gradeRatio,
} from "../js/core/geometry.js";

import {
  LOCOMOTIVES,
  tractiveEffortLbf,
  factorOfAdhesion,
  adhesionLimitedTeLbf,
  requiredAdhesiveWeightLT,
  teComparison,
} from "../js/core/locomotives.js";

import {
  CREATE,
  metresToBlocks,
  blocksToMetres,
  kmhToBlocksPerSecond,
  blocksPerSecondToKmh,
  createMinRadiusBlocks,
  createCurveCheck,
  createSlopeCheck,
  createSCurveCheck,
  createTopSpeedKmh,
  scaleReport,
} from "../js/core/minecraft.js";

import { evaluateDesign, DEFAULT_DESIGN, countFindings } from "../js/core/evaluate.js";

import {
  LINE_OPTIONS,
  computeLineSurvey,
  createDemoLine,
  normaliseLine,
  speedLimitForSegment,
  maxSpeedForBrakingDistance,
  lineToJourneyMapLocations,
  lineToJourneyMapOverlay,
  validatePermanentWayDocument,
  lineToCsv,
  lineToMarkdown,
} from "../js/core/line-profile.js";

import {
  saveLineSurvey,
  getLineSurveys,
  deleteLineSurvey,
} from "../js/core/storage.js";

import {
  normalizeDeg,
  normalizeSignedDeg,
  bearingDeg,
  fitBend,
  createBendCheck,
  bendRealism,
  suggestBendAngles,
  endpointForBend,
  endpointForRadius,
} from "../js/core/bend.js";

import {
  createDemoPlan,
  computePlan,
  newElement,
  elementLengthM,
  planToMarkdown,
  moveElement,
} from "../js/core/planner-model.js";

test("units: conversions round-trip", () => {
  assert.equal(Math.round(kmhToMs(36) * 10) / 10, 10);
  assert.ok(Math.abs(mphToKmh(100) - 160.9344) < 1e-9);
  assert.ok(Math.abs(lbfToKN(1000) - 4.4482216153) < 1e-9);
  assert.ok(Math.abs(longTonToKg - 1016.0469088) < 1e-9);
  assert.ok(Math.abs(mToFeet(1) - 3.280839895) < 1e-9);
  assert.equal(num("1,250"), 1250);
  assert.equal(num("abc", 7), 7);
  assert.equal(fmt(1234.5, 1), "1,234.5");
  assert.equal(hpFromTeAndSpeed(30000, 60), 4800);
});

test("geometry: equilibrium cant matches the 11.82 rule", () => {
  const h = equilibriumCantMm(100, 1000);
  assert.ok(Math.abs(h - 118.2) < 0.25, `got ${h}`);
  const v = permissibleSpeedKmh(1000, 118, 0);
  assert.ok(Math.abs(v - 100) < 0.2, `got ${v}`);
  const r = minRadiusForSpeedM(100, 118, 0);
  assert.ok(Math.abs(r - 1000) < 5, `got ${r}`);
  assert.ok(Math.abs(cantDeficiencyMm(100, 1000, 100) - 18.2) < 0.3);
});

test("geometry: degree of curve and curve resistance", () => {
  const d = degreeOfCurve(1000);
  assert.ok(Math.abs(d - 1.746) < 0.01, `got ${d}`);
  assert.ok(Math.abs(radiusFromDegreeOfCurve(d) - 1000) < 0.5);
  const pct = curveResistancePctFromRadius(1000);
  assert.ok(Math.abs(pct - 0.0698) < 0.002, `got ${pct}`);
});

test("geometry: grade resistance and ratios", () => {
  assert.ok(Math.abs(gradeResistanceNPerTonne(1) - 98.0665) < 1e-6);
  assert.ok(Math.abs(gradeRatio(2.5) - 40) < 1e-9);
  assert.ok(Number.isFinite(gradeResistanceNPerTonne(0)));
});

test("geometry: vertical curves and transitions", () => {
  const vc = verticalCurve(100, 0, 1, 0.4);
  assert.ok(vc.lengthM > 0);
  assert.ok(vc.radiusM > 0);
  const t = transitionLengthM(100, 120, 60);
  assert.ok(t > 0);
  const r = radiusFromChordOffsetM(20, 0.5);
  assert.ok(r > 100, `got ${r}`);
});

test("geometry: braking and headway are monotonic", () => {
  const stop70 = stoppingDistanceM(70, 75, 0, 0.15, 3);
  const stop100 = stoppingDistanceM(100, 75, 0, 0.15, 3);
  assert.ok(stop100 > stop70);
  const downhill = stoppingDistanceM(70, 75, -2, 0.15, 3);
  assert.ok(downhill > stop70);
  const ratio = requiredBrakeRatioPct(70, stop70, 0, 0.15, 3);
  assert.ok(Math.abs(ratio - 75) < 1, `got ${ratio}`);
  assert.ok(headwayTrainsPerHour(70, 1000) > 50);
});

test("locomotives: computed tractive effort matches published values", () => {
  for (const loco of LOCOMOTIVES) {
    const c = teComparison(loco);
    assert.ok(
      Math.abs(c.deltaPct) < 0.1,
      `${loco.name}: computed ${c.computed}, published ${c.published} (${c.deltaPct.toFixed(2)}%)`
    );
  }
});

test("locomotives: adhesion relationships", () => {
  const loco = LOCOMOTIVES.find((item) => item.id === "a3");
  const te = tractiveEffortLbf(loco);
  const fo = factorOfAdhesion(te, 60);
  assert.ok(fo > 4 && fo < 4.2, `got ${fo}`);
  const limited = adhesionLimitedTeLbf(60, 0.25);
  assert.ok(limited > te);
  assert.ok(Math.abs(requiredAdhesiveWeightLT(te, 0.25) - 58.77) < 0.5);
});

test("minecraft: scale and Create constraints", () => {
  assert.equal(metresToBlocks(120, 2), 60);
  assert.equal(blocksToMetres(60, 2), 120);
  assert.equal(kmhToBlocksPerSecond(72, 2), 10);
  assert.equal(blocksPerSecondToKmh(10, 2), 72);
  assert.ok(Math.abs(createTopSpeedKmh(2) - 201.6) < 1e-9);

  assert.ok(Math.abs(createMinRadiusBlocks(90) - 7) < 1e-9);
  assert.ok(createMinRadiusBlocks(45) > 7);

  const ok = createCurveCheck(60, 90);
  assert.equal(ok.ok, true);
  const bad = createCurveCheck(5, 90);
  assert.equal(bad.ok, false);

  const slopeOk = createSlopeCheck(2, 10);
  assert.equal(slopeOk.ok, true);
  const slopeBad = createSlopeCheck(4, 6);
  assert.equal(slopeBad.ok, false);

  const s = createSCurveCheck(1, 3);
  assert.equal(s.ok, true);
  const sBad = createSCurveCheck(3, 4);
  assert.equal(sBad.ok, false);

  const report = scaleReport({
    metresPerBlock: 2,
    radiusM: 120,
    speedKmh: 70,
    gradientPct: 1.5,
    straightM: 400,
  });
  assert.equal(report.radiusBlocks, 60);
  assert.equal(report.curve.ok, true);
  assert.equal(report.slope.ok, true);
  assert.ok(report.pieces >= 6);
});

test("evaluate: default design returns a coherent report", () => {
  const report = evaluateDesign({});
  assert.ok(report.findings.length >= 6);
  assert.ok(["sound", "compromises", "blocked"].includes(report.status));
  assert.ok(report.metrics.requiredTeKN > 0);
  const counts = countFindings(report.findings);
  assert.equal(counts.critical + counts.caution + counts.ok + counts.info, report.findings.length);
});

test("evaluate: impossible curve is flagged critical", () => {
  const report = evaluateDesign({ ...DEFAULT_DESIGN, minRadiusM: 12, speedKmh: 120, cantMm: 150 });
  const critical = report.findings.filter((f) => f.severity === "critical");
  assert.ok(critical.some((f) => f.id === "curve-speed"));
  assert.ok(critical.some((f) => f.id === "mc-radius"));
});

test("evaluate: overloaded train is flagged", () => {
  const report = evaluateDesign({
    ...DEFAULT_DESIGN,
    trainMassT: 3000,
    maxGradePct: 2.5,
    locoId: "q1",
  });
  assert.ok(report.findings.some((f) => f.id === "grade-power" && f.severity === "critical"));
});

test("planner: demo plan computes geometry and issues", () => {
  const plan = createDemoPlan();
  const result = computePlan(plan.elements, { scaleMPerBlock: 2, trainLengthM: 150 });
  assert.ok(result.stats.totalLengthM > 1000);
  assert.ok(result.stats.minRadiusM > 0);
  assert.ok(result.stats.stations === 2);
  assert.ok(result.stats.loops === 1);
  assert.ok(result.stats.junctions === 1);
  assert.ok(result.vertices.length >= 3);
  assert.ok(result.issues.length > 0);
  assert.ok(
    result.issues.some((i) =>
      ["plan-create-angle", "plan-create-combined", "plan-signal-spacing", "plan-loop"].includes(i.id)
    )
  );
});

test("planner: element length and ordering", () => {
  const straight = newElement("straight", { lengthM: 100 });
  assert.equal(elementLengthM(straight), 100);
  const curve = newElement("curve", { radiusM: 200, angleDeg: 90 });
  assert.ok(Math.abs(elementLengthM(curve) - Math.PI * 100) < 1e-6);

  const a = newElement("straight", { name: "A" });
  const b = newElement("straight", { name: "B" });
  const moved = moveElement([a, b], a.id, 1);
  assert.equal(moved[0].name, "B");
});

test("planner: markdown export contains the summary", () => {
  const plan = createDemoPlan();
  const md = planToMarkdown({ ...plan, options: { scaleMPerBlock: 2 } });
  assert.match(md, /# Ashfield/);
  assert.match(md, /Route length/);
  assert.match(md, /## Checks/);
});

test("bend: compass angles normalise without changing direction", () => {
  assert.equal(normalizeDeg(360), 0);
  assert.equal(normalizeDeg(-90), 270);
  assert.equal(normalizeSignedDeg(270), -90);
  assert.equal(normalizeSignedDeg(-180), 180);
  assert.ok(Math.abs(bearingDeg(0, -1) - 0) < 1e-9); // north
  assert.ok(Math.abs(bearingDeg(1, 0) - 90) < 1e-9); // east
  assert.ok(Math.abs(bearingDeg(0, 1) - 180) < 1e-9); // south
  assert.ok(Math.abs(bearingDeg(-1, 0) - 270) < 1e-9); // west
});

test("bend: a right-hand quarter circle fits its coordinate", () => {
  // Heading east, 90° right at R = 40 gives a chord of 56.57 on bearing 135°.
  const fit = fitBend({ startX: 0, startZ: 0, endX: 40, endZ: 40, headingDeg: 90 });
  assert.equal(fit.ok, true);
  assert.equal(fit.straight, false);
  assert.equal(fit.hand, "right");
  assert.ok(Math.abs(fit.angleDeg - 90) < 1e-9, `angle ${fit.angleDeg}`);
  assert.ok(Math.abs(fit.radiusBlocks - 40) < 1e-9, `radius ${fit.radiusBlocks}`);
  assert.ok(Math.abs(fit.chordBlocks - Math.hypot(40, 40)) < 1e-9);
  assert.ok(Math.abs(fit.arcBlocks - Math.PI * 20) < 1e-9);
  assert.ok(Math.abs(fit.exitHeadingDeg - 180) < 1e-9);
});

test("bend: a left-hand bend and the inverse endpoint agree", () => {
  const start = { startX: 0, startZ: 0, headingDeg: 0 };
  const endpoint = endpointForBend({ ...start, hand: "left", radiusBlocks: 40, angleDeg: 90 });
  assert.ok(Math.abs(endpoint.x - -40) < 1e-9);
  assert.ok(Math.abs(endpoint.z - -40) < 1e-9);

  const fit = fitBend({ ...start, endX: endpoint.x, endZ: endpoint.z });
  assert.equal(fit.hand, "left");
  assert.ok(Math.abs(fit.angleDeg - 90) < 1e-9);
  assert.ok(Math.abs(fit.radiusBlocks - 40) < 1e-9);
});

test("bend: collinear points are a straight run, split by placement length", () => {
  const fit = fitBend({ startX: 5, startZ: 7, endX: 105, endZ: 7, headingDeg: 90 });
  assert.equal(fit.ok, true);
  assert.equal(fit.straight, true);
  assert.equal(fit.radiusBlocks, Infinity);
  assert.ok(Math.abs(fit.chordBlocks - 100) < 1e-9);
  const create = createBendCheck(fit);
  assert.equal(create.straight, true);
  assert.equal(create.placementOk, false);
  assert.equal(create.placementsNeeded, 4);
  assert.equal(create.severity, "caution");
  assert.equal(create.label, "Straight run in sections");
});

test("bend: degenerate coordinates are rejected", () => {
  const same = fitBend({ startX: 1, startZ: 1, endX: 1, endZ: 1, headingDeg: 90 });
  assert.equal(same.ok, false);
  assert.match(same.reason, /same point/i);
  const behind = fitBend({ startX: 0, startZ: 0, endX: -100, endZ: 0, headingDeg: 90 });
  assert.equal(behind.ok, false);
  assert.match(behind.reason, /behind/i);
});

test("bend: Create accepts a legal quarter circle and rejects a tight one", () => {
  // R = 20 blocks: turn size 20 (minimum 7) and a 28.3-block span, inside the 32-block placement.
  const legal = fitBend({ startX: 0, startZ: 0, endX: 20, endZ: 20, headingDeg: 90 });
  const legalCheck = createBendCheck(legal);
  assert.equal(legalCheck.angleOk, true);
  assert.equal(legalCheck.radiusOk, true);
  assert.equal(legalCheck.placementOk, true);
  assert.equal(legalCheck.placementsNeeded, 1);
  assert.equal(legalCheck.severity, "ok");
  assert.ok(Math.abs(legalCheck.requiredTurnBlocks - 20) < 1e-9);

  // R = 3 blocks would need a 3-block turn at 90°, below Create's 7-block rule.
  const tightEndpoint = endpointForBend({
    startX: 0,
    startZ: 0,
    headingDeg: 0,
    hand: "right",
    radiusBlocks: 3,
    angleDeg: 90,
  });
  const tight = fitBend({
    startX: 0,
    startZ: 0,
    endX: tightEndpoint.x,
    endZ: tightEndpoint.z,
    headingDeg: 0,
  });
  const tightCheck = createBendCheck(tight);
  assert.equal(tightCheck.angleOk, true);
  assert.equal(tightCheck.radiusOk, false);
  assert.equal(tightCheck.severity, "critical");
  assert.ok(tightCheck.minRadiusBlocks > 3);
});

test("bend: a legal turn size can still exceed one placement", () => {
  // R = 40 blocks: turn size 40 (legal) but the 90° chord is 56.6 blocks.
  const fit = fitBend({ startX: 0, startZ: 0, endX: 40, endZ: 40, headingDeg: 90 });
  const check = createBendCheck(fit);
  assert.equal(check.angleOk, true);
  assert.equal(check.radiusOk, true);
  assert.equal(check.placementOk, false);
  assert.equal(check.placementsNeeded, 2);
  assert.equal(check.severity, "caution");
  assert.equal(check.label, "Build in sections");
  assert.match(check.reasons.join(" "), /default single placement length is 32/i);
});

test("bend: short bends and over-180° bends are flagged as cautions", () => {
  const short = fitBend({ startX: 0, startZ: 0, endX: 10, endZ: -29, headingDeg: 0 });
  const shortCheck = createBendCheck(short);
  assert.ok(short.angleDeg < 60);
  assert.equal(shortCheck.angleOk, false);
  assert.equal(shortCheck.severity, "caution");

  const over = fitBend({ startX: 0, startZ: 0, endX: -40, endZ: 40, headingDeg: 90 });
  const overCheck = createBendCheck(over);
  assert.ok(Math.abs(over.angleDeg - 270) < 1e-9);
  assert.equal(overCheck.angleOk, true);
  assert.equal(overCheck.proxyReliable, false);
  assert.equal(overCheck.placementOk, false);
  assert.equal(overCheck.severity, "caution");
});

test("bend: realism follows the route-class radius bands", () => {
  assert.equal(bendRealism({ radiusM: Infinity, routeClass: "branch" }).severity, "info");
  assert.equal(bendRealism({ radiusM: 200, routeClass: "branch" }).severity, "ok");
  assert.equal(bendRealism({ radiusM: 100, routeClass: "branch" }).severity, "caution");
  assert.equal(bendRealism({ radiusM: 50, routeClass: "branch" }).severity, "critical");
  assert.equal(bendRealism({ radiusM: 50, routeClass: "nonsense" }).severity, "info");
});

test("bend: suggestions keep the radius and offer legal nearby angles", () => {
  const suggestions = suggestBendAngles({ radiusBlocks: 10, targetAngleDeg: 90 });
  assert.ok(suggestions.length > 0);
  assert.equal(suggestions[0].angleDeg, 90);
  suggestions.forEach((candidate) => {
    assert.ok(candidate.angleDeg >= CREATE.minBendAngleDeg);
    assert.ok(candidate.angleDeg < 180);
    assert.equal(candidate.ok, true);
  });

  // A 4-block radius fails at 90° (needs 7) but works at gentler angles.
  const tight = suggestBendAngles({ radiusBlocks: 4, targetAngleDeg: 90 });
  assert.ok(tight.length > 0);
  assert.ok(tight.every((candidate) => candidate.angleDeg !== 90));
  assert.ok(tight.every((candidate) => candidate.requiredTurnBlocks >= candidate.minTurnBlocks));
});

test("bend: rescaling the chord rescales the radius", () => {
  const next = endpointForRadius({
    startX: 0,
    startZ: 0,
    endX: 40,
    endZ: 40,
    currentRadiusBlocks: 40,
    targetRadiusBlocks: 80,
  });
  assert.equal(next.factor, 2);
  assert.equal(next.x, 80);
  assert.equal(next.z, 80);
  const fit = fitBend({ startX: 0, startZ: 0, endX: next.x, endZ: next.z, headingDeg: 90 });
  assert.ok(Math.abs(fit.radiusBlocks - 80) < 1e-9);
  assert.ok(Math.abs(fit.angleDeg - 90) < 1e-9);
});

/* ------------------------------------------------------------------ */
/* Line survey                                                         */
/* ------------------------------------------------------------------ */

test("line: normalisation rejects bad sections and fills defaults", () => {
  const raw = {
    name: "Test line",
    sections: [
      { type: "not-a-type", lengthM: 10 },
      { type: "straight", lengthM: 125, gradePct: 1.5 },
      { type: "curve", radiusM: 180, angleDeg: 40, direction: "left" },
    ],
    options: { scaleMPerBlock: 3, cantMm: 80 },
  };
  const line = normaliseLine(raw);
  assert.equal(line.name, "Test line");
  assert.equal(line.sections.length, 2);
  assert.equal(line.options.scaleMPerBlock, 3);
  assert.equal(line.options.cantMm, 80);
  assert.equal(line.options.cantDeficiencyMm, LINE_OPTIONS.cantDeficiencyMm);
  assert.equal(line.sections[0].lengthM, 125);
  assert.equal(line.sections[1].direction, "left");

  const empty = normaliseLine(null);
  assert.ok(empty.sections.length > 0);
  assert.equal(empty.options.cantMm, LINE_OPTIONS.cantMm);
});

test("line: the demo survey has one speed row per track section", () => {
  const survey = computeLineSurvey(createDemoLine());
  assert.ok(survey.segments.length > 0);
  assert.equal(survey.profile.length, survey.segments.length);
  assert.ok(survey.stats.totalLengthM > 0);
  assert.ok(survey.summary.minLimitKmh > 0);

  survey.profile.forEach((item) => {
    const candidates = [item.curveLimitKmh, item.brakeLimitKmh, item.lineCeilingKmh].filter((value) =>
      Number.isFinite(value)
    );
    const expected = item.powerOk && candidates.length ? Math.min(...candidates) : 0;
    assert.ok(Math.abs(item.limitKmh - expected) < 1e-9);
    assert.ok(item.governingLabel);
  });
});

test("line: a curve's speed limit follows the cant formula", () => {
  const survey = computeLineSurvey({
    name: "Curve only",
    sections: [
      { type: "curve", name: "Test curve", radiusM: 300, angleDeg: 30, direction: "left", gradePct: 0 },
    ],
    options: {
      ...LINE_OPTIONS,
      cantMm: 60,
      cantDeficiencyMm: 75,
      speedKmh: 200,
      brakingDistanceM: 5000,
      trainMassT: 100,
    },
  });
  const row = survey.profile[0];
  const expected = permissibleSpeedKmh(300, 60, 75);
  assert.ok(Math.abs(row.curveLimitKmh - expected) < 1e-6);
  assert.equal(row.governing, "curve");
  assert.ok(Math.abs(row.limitKmh - expected) < 1e-6);
});

test("line: gradients reduce the braking limit conservatively", () => {
  const build = (gradePct) =>
    computeLineSurvey({
      name: "Gradient",
      sections: [{ type: "straight", name: "Test straight", lengthM: 2000, gradePct }],
      options: {
        ...LINE_OPTIONS,
        speedKmh: 200,
        brakingDistanceM: 400,
        trainMassT: 100,
        cantMm: 0,
      },
    }).profile[0];
  const falling = build(-2);
  const rising = build(2);
  const level = build(0);
  // The survey deliberately takes the falling direction for every section,
  // so an ascending grade is treated as if it could be run downhill.
  assert.ok(Math.abs(falling.brakeLimitKmh - rising.brakeLimitKmh) < 1e-9);
  assert.ok(falling.brakeLimitKmh < level.brakeLimitKmh);
  assert.equal(falling.governing, "grade");
});

test("line: a train too heavy for the grade is marked unclimbable", () => {
  const survey = computeLineSurvey({
    name: "Heavy",
    sections: [{ type: "straight", name: "Steep bank", lengthM: 500, gradePct: 2.5 }],
    options: {
      ...LINE_OPTIONS,
      trainMassT: 8000,
      speedKmh: 100,
      brakingDistanceM: 2000,
    },
  });
  const row = survey.profile[0];
  assert.equal(row.powerOk, false);
  assert.equal(row.limitKmh, 0);
  assert.equal(row.governing, "power");
  assert.equal(survey.summary.unclimbable, 1);
  assert.ok(survey.issues.some((issue) => issue.id === "line-speed-power"));
});

test("line: JourneyMap, CSV and Markdown exports use the verified shape", () => {
  const survey = computeLineSurvey({
    name: "Export line",
    sections: [
      { type: "station", name: "Start, Halt", platformM: 80, coachCount: 2 },
      { type: "straight", name: "Straight", lengthM: 500, gradePct: 0.5 },
      { type: "junction", name: "Branch junction", branchAngleDeg: 25 },
      { type: "curve", name: "Bend", radiusM: 250, angleDeg: 30, direction: "right" },
    ],
    options: { ...LINE_OPTIONS, originXBlocks: 100, datumYBlocks: 70, originZBlocks: -40 },
  });

  const locations = lineToJourneyMapLocations(null, survey);
  assert.ok(locations.length > 0);
  locations.forEach((location) => {
    assert.match(location, /^\[name:[^,\]]+, x:-?\d+, y:-?\d+, z:-?\d+\]$/);
  });
  // Commas in names are removed so the location stays parseable.
  assert.ok(locations.some((location) => location.includes("Start Halt")));

  const csv = lineToCsv(null, survey);
  assert.equal(csv.split("\n")[0], '"name","type","chainage_m","x_block","y_block","z_block","ruling_limit_kmh"');

  const markdown = lineToMarkdown(null, survey);
  assert.match(markdown, /^# Export line/m);
  assert.match(markdown, /## JourneyMap handoff/);
  assert.match(markdown, /## Sections/);
});

test("line: JourneyMap overlay export is a counter-clockwise ribbon with markers", () => {
  const survey = computeLineSurvey({
    name: "Overlay line",
    sections: [
      { type: "station", name: "Moor End", platformM: 80, coachCount: 2 },
      { type: "straight", name: "Approach", lengthM: 400, gradePct: 0 },
      { type: "junction", name: "West Fork", branchAngleDeg: 25 },
      { type: "curve", name: "Bend", radiusM: 250, angleDeg: 45, direction: "right", gradePct: 0.5 },
    ],
    options: {
      ...LINE_OPTIONS,
      originXBlocks: 100,
      datumYBlocks: 70,
      originZBlocks: -40,
      overlayWidthBlocks: 8,
    },
  });

  const doc = lineToJourneyMapOverlay(null, survey);
  assert.equal(doc.format, "permanent-way-line");
  assert.equal(doc.version, 1);
  assert.equal(doc.dimension, "minecraft:overworld");
  assert.equal(doc.datumY, 70);
  assert.equal(doc.origin.x, 100);
  assert.equal(doc.origin.z, -40);
  assert.equal(doc.scaleMPerBlock, LINE_OPTIONS.scaleMPerBlock);

  const ribbon = doc.overlays.find((overlay) => overlay.kind === "line");
  assert.ok(ribbon);
  assert.ok(ribbon.points.length >= 4);
  ribbon.points.forEach(([x, z]) => {
    assert.ok(Number.isInteger(x));
    assert.ok(Number.isInteger(z));
  });

  // JourneyMap treats counter-clockwise rings as hulls.
  let area = 0;
  for (let index = 0; index < ribbon.points.length; index += 1) {
    const [x1, z1] = ribbon.points[index];
    const [x2, z2] = ribbon.points[(index + 1) % ribbon.points.length];
    area += (x2 - x1) * (z2 + z1);
  }
  assert.ok(area > 0, "ribbon must be counter-clockwise");

  // The documented lower-left (south-west) starting point.
  const [firstX, firstZ] = ribbon.points[0];
  ribbon.points.forEach(([x, z]) => {
    assert.ok(x - z >= firstX - firstZ, "ring must start at its south-west point");
  });

  // Measure across the first straight, before the curve turns away.
  const nearStart = ribbon.points.filter(([x]) => x >= 100 && x <= 140);
  const zs = nearStart.map(([, z]) => z);
  assert.ok(Math.max(...zs) - Math.min(...zs) >= 7, "ribbon should be about 8 blocks wide");

  const markers = doc.overlays.filter((overlay) => overlay.kind !== "line");
  const station = markers.find((marker) => marker.label === "Moor End");
  const junction = markers.find((marker) => marker.label === "West Fork");
  assert.equal(station?.kind, "station");
  assert.equal(junction?.kind, "junction");
  markers.forEach((marker) => assert.equal(marker.points.length, 4));

  const centre = (marker) => [
    marker.points.reduce((sum, point) => sum + point[0], 0) / marker.points.length,
    marker.points.reduce((sum, point) => sum + point[1], 0) / marker.points.length,
  ];
  const [stationX, stationZ] = centre(station);
  assert.ok(Math.abs(stationX - 100) <= 1);
  assert.ok(Math.abs(stationZ + 40) <= 1);

  const empty = lineToJourneyMapOverlay({
    name: "Empty",
    sections: [],
    options: { ...LINE_OPTIONS },
  });
  assert.equal(empty.overlays.length, 0);
  assert.equal(empty.name, "Empty");

  const trimmed = lineToJourneyMapOverlay({
    name: "Trimmed",
    sections: [],
    options: { ...LINE_OPTIONS, dimensionId: "  minecraft:the_nether  " },
  });
  assert.equal(trimmed.dimension, "minecraft:the_nether");

  const fallback = lineToJourneyMapOverlay({
    name: "Fallback",
    sections: [],
    options: { ...LINE_OPTIONS, dimensionId: "   " },
  });
  assert.equal(fallback.dimension, "minecraft:overworld");
});

test("line: Permanent Way export validates against the bridge mod's rules", () => {
  // The demo line, exactly as downloaded (serialised and parsed back, the
  // way the mod reads it), must pass the mod's own validation.
  const demo = lineToJourneyMapOverlay(createDemoLine());
  assert.deepEqual(validatePermanentWayDocument(JSON.parse(JSON.stringify(demo))), []);

  const straight = (overrides = {}, name = "Probe") => ({
    name,
    sections: [{ type: "straight", name: "Main", lengthM: 400, gradePct: 0 }],
    options: { ...LINE_OPTIONS, ...overrides },
  });
  const errorsFor = (line) => validatePermanentWayDocument(lineToJourneyMapOverlay(line));
  const has = (errors, fragment) =>
    errors.some((message) => message.toLowerCase().includes(fragment.toLowerCase()));

  // Each of these used to download a file the mod would reject in game.
  assert.ok(has(errorsFor(straight({ datumYBlocks: 5000 })), "datum Y"));
  assert.ok(has(errorsFor(straight({ datumYBlocks: -3000 })), "datum Y"));
  assert.ok(has(errorsFor(straight({ scaleMPerBlock: 2000 })), "scaleMPerBlock"));
  assert.ok(has(errorsFor(straight({ originXBlocks: 40000000 })), "world border"));
  assert.ok(has(errorsFor(straight({}, "x".repeat(200))), "longer than 160"));
  assert.ok(has(errorsFor(straight({ dimensionId: "overworld" })), "dimension"));
  assert.ok(has(errorsFor({ name: "Empty", sections: [], options: { ...LINE_OPTIONS } }), "no overlays"));
  assert.ok(
    has(
      errorsFor({
        name: "Many",
        sections: [
          { type: "straight", name: "Main", lengthM: 400, gradePct: 0 },
          ...Array.from({ length: 300 }, (_, index) => ({
            type: "station",
            name: `Station ${index}`,
            platformM: 80,
            coachCount: 2,
          })),
        ],
        options: { ...LINE_OPTIONS },
      }),
      "more than 256 overlays"
    )
  );
  assert.ok(
    has(
      errorsFor({
        name: "Long label",
        sections: [
          { type: "straight", name: "Main", lengthM: 400, gradePct: 0 },
          { type: "station", name: "y".repeat(200), platformM: 80, coachCount: 2 },
        ],
        options: { ...LINE_OPTIONS },
      }),
      "label longer than 160"
    )
  );

  // The validator itself mirrors LineDocument.validate(): same fragments
  // the Java tests assert on.
  const base = {
    format: "permanent-way-line",
    version: 1,
    dimension: "minecraft:overworld",
    overlays: [
      {
        label: "Line",
        kind: "line",
        points: [[0, 4], [20, 4], [20, 0], [0, 0]],
        strokeColor: "#9fb383",
        fillColor: "#9fb383",
        labelColor: "#e9e5d8",
        strokeOpacity: 0.9,
        fillOpacity: 0.18,
        strokeWidth: 2,
      },
    ],
  };
  assert.deepEqual(validatePermanentWayDocument(base), []);
  assert.ok(has(validatePermanentWayDocument({ ...base, format: "something-else" }), "format"));
  assert.ok(has(validatePermanentWayDocument({ ...base, version: 2 }), "version"));
  assert.ok(
    has(
      validatePermanentWayDocument({
        ...base,
        overlays: [{ ...base.overlays[0], points: [[0, 4], [20, 4]] }],
      }),
      "at least three points"
    )
  );
  assert.ok(
    has(
      validatePermanentWayDocument({
        ...base,
        overlays: [{ ...base.overlays[0], points: [[0, 0], [10, 0], [20, 0], [30, 0]] }],
      }),
      "no area"
    )
  );
  assert.ok(
    has(
      validatePermanentWayDocument({
        ...base,
        overlays: [{ ...base.overlays[0], strokeColor: "green" }],
      }),
      "strokeColor"
    )
  );
  assert.ok(
    has(validatePermanentWayDocument({ ...base, dimension: "overworld" }), "dimension")
  );
});

test("line: saved surveys persist and can be removed", () => {
  const name = `Test survey ${Date.now()}`;
  const entry = saveLineSurvey({
    name,
    notes: "",
    options: { ...LINE_OPTIONS },
    sections: [{ type: "straight", name: "One", lengthM: 100, gradePct: 0 }],
  });
  assert.ok(entry.id);
  assert.ok(getLineSurveys().some((item) => item.id === entry.id));

  deleteLineSurvey(entry.id);
  assert.equal(getLineSurveys().some((item) => item.id === entry.id), false);
});

test("line: braking search is monotonic in available distance", () => {
  const short = maxSpeedForBrakingDistance(200, 75, 0);
  const long = maxSpeedForBrakingDistance(1200, 75, 0);
  assert.ok(short < long);
  assert.ok(short > 0 && Number.isFinite(short));
});

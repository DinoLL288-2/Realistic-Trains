/**
 * references.js — the source list used across the site.
 *
 * Every factual claim in the handbook, mod guide and evaluator should be
 * traceable to one of these entries. Wikipedia is used for historical and
 * engineering background because it is accessible and cites primary
 * literature; the Create and Loconautics claims are taken from their actual
 * source repositories, not from memory.
 *
 * Accessed: 10 December 2026. URLs are stable page titles where possible.
 */

export const REFERENCES = [
  {
    id: "ref-curve-radius",
    title: "Minimum railway curve radius",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Minimum_railway_curve_radius",
    accessed: "2026-12-10",
    note:
      "Used for the 88 m interchange limit, 125 m normal minimum and 175 m long-freight preference; also the Garratt examples of 30 m and 84 m.",
    tags: ["geometry", "history"],
  },
  {
    id: "ref-cant",
    title: "Cant (road/rail)",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Cant_(road/rail)",
    accessed: "2026-12-10",
    note:
      "Used for the equilibrium-cant relationship, transition curves, the 180 mm European maximum and US 7 in / 8 in limits, and cant-deficiency practice.",
    tags: ["geometry"],
  },
  {
    id: "ref-tractive-effort",
    title: "Tractive effort",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Tractive_effort",
    accessed: "2026-12-10",
    note:
      "Used for TE = 0.85·d²·s·p/w, the cylinder-count multiplier, and the European 0.6 constant mentioned alongside the formula.",
    tags: ["motive-power"],
  },
  {
    id: "ref-adhesion",
    title: "Factor of adhesion",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Factor_of_adhesion",
    accessed: "2026-12-10",
    note:
      "Used for the conventional 4:1 design factor, real friction values of roughly 0.35–0.5, and the worst-case 0.05 figure.",
    tags: ["motive-power"],
  },
  {
    id: "ref-lickey",
    title: "Lickey Incline",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Lickey_Incline",
    accessed: "2026-12-10",
    note:
      "Used for the 1 in 37.7 (2.65%) grade over two miles, banking engines, and the 27 mph downhill limit.",
    tags: ["gradients", "history"],
  },
  {
    id: "ref-water-stop",
    title: "Water stop",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Water_stop",
    accessed: "2026-12-10",
    note:
      "Used for early water stops every 7–10 miles and tender ranges of roughly 100–150 miles.",
    tags: ["servicing", "operations"],
  },
  {
    id: "ref-coaling",
    title: "Coaling tower",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Coaling_tower",
    accessed: "2026-12-10",
    note: "Background for locomotive depots and coaling facilities.",
    tags: ["servicing"],
  },
  {
    id: "ref-platform",
    title: "Railway platform",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Railway_platform",
    accessed: "2026-12-10",
    note: "Used for platform length, height and station-layout background.",
    tags: ["stations"],
  },
  {
    id: "ref-signal",
    title: "Railway signal",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Railway_signal",
    accessed: "2026-12-10",
    note: "Used for signal types, block working and the purpose of overlaps.",
    tags: ["signalling"],
  },
  {
    id: "ref-semaphore",
    title: "Semaphore signal",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Semaphore_signal",
    accessed: "2026-12-10",
    note:
      "Used for the 1840s Stevens patent, Charles Hutton Gregory's 1842 installation at New Cross, and semaphore indications.",
    tags: ["signalling", "history"],
  },
  {
    id: "ref-interlocking",
    title: "Interlocking",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Interlocking",
    accessed: "2026-12-10",
    note:
      "Used for the definition of interlocking and the principle that a signal cannot be cleared unless the route is proved safe.",
    tags: ["signalling"],
  },
  {
    id: "ref-block-system",
    title: "Block system",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Block_system",
    accessed: "2026-12-10",
    note: "Background on dividing a line into blocks and admitting one train at a time.",
    tags: ["signalling"],
  },
  {
    id: "ref-air-brake",
    title: "Railway air brake",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Railway_air_brake",
    accessed: "2026-12-10",
    note:
      "Used for Westinghouse's 1869 patent, the fail-safe principle (loss of air applies the brakes), and continuous-brake background.",
    tags: ["braking", "history"],
  },
  {
    id: "ref-turntable",
    title: "Railway turntable",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Railway_turntable",
    accessed: "2026-12-10",
    note:
      "Used for the historical range of turntable bridge lengths (6–120 ft) and the role of turnplates and turntables.",
    tags: ["servicing", "infrastructure"],
  },
  {
    id: "ref-engine-shed",
    title: "Engine shed",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Engine_shed",
    accessed: "2026-12-10",
    note: "Background for locomotive depots, servicing and stabling.",
    tags: ["servicing"],
  },
  {
    id: "ref-standard-gauge",
    title: "Standard-gauge railway",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Standard-gauge_railway",
    accessed: "2026-12-10",
    note:
      "Used for the 1,435 mm gauge definition, the US/Canadian 4 ft 8½ in equivalent, and the share of world route using standard gauge.",
    tags: ["track", "history"],
  },
  {
    id: "ref-steam-locomotive",
    title: "Steam locomotive",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/Steam_locomotive",
    accessed: "2026-12-10",
    note:
      "Used for the general arrangement of boiler, firebox, cylinders and tender, and the 1804 Pen-y-darren locomotive.",
    tags: ["motive-power", "history"],
  },
  {
    id: "ref-a3",
    title: "LNER Gresley Classes A1 and A3",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/LNER_Gresley_Classes_A1_and_A3",
    accessed: "2026-12-10",
    note:
      "A3 data: 220 psi, 19 × 26 in cylinders, 80 in drivers, 32,910 lbf TE, 96.25 LT locomotive weight, 8 LT coal, 5,000 imp gal water. The Flying Scotsman article supplies the 1928 non-stop run and the corridor tender.",
    tags: ["locomotive-data"],
  },
  {
    id: "ref-a4",
    title: "LNER Class A4 4468 Mallard",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/LNER_Class_A4_4468_Mallard",
    accessed: "2026-12-10",
    note:
      "A4 data: 250 psi, 18.5 × 26 in cylinders, 80 in drivers, 35,455 lbf TE, 102.95 LT locomotive weight.",
    tags: ["locomotive-data"],
  },
  {
    id: "ref-9f",
    title: "BR Standard Class 9F",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/BR_Standard_Class_9F",
    accessed: "2026-12-10",
    note:
      "9F data: 250 psi, 20 × 28 in cylinders, 60 in drivers, 39,667 lbf TE, 86.7–90.2 LT locomotive weight, 15.5 LT axle load.",
    tags: ["locomotive-data"],
  },
  {
    id: "ref-black-five",
    title: "LMS Stanier Class 5 4-6-0",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/LMS_Stanier_Class_5_4-6-0",
    accessed: "2026-12-10",
    note:
      "Black Five data: 225 psi, 18.5 × 28 in cylinders, 72 in drivers, 25,455 lbf TE, 72.1–75 LT locomotive weight, 9 LT coal, 4,000 imp gal water.",
    tags: ["locomotive-data"],
  },
  {
    id: "ref-castle",
    title: "GWR 4073 Class",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/GWR_4073_Class",
    accessed: "2026-12-10",
    note:
      "Castle data: 225 psi, 16 × 26 in cylinders, 80.5 in drivers, 31,625 lbf TE, 79.85 LT locomotive weight, 58.85 LT weight on drivers.",
    tags: ["locomotive-data"],
  },
  {
    id: "ref-q1",
    title: "SR Q1 class",
    publisher: "Wikipedia",
    url: "https://en.wikipedia.org/wiki/SR_Q1_class",
    accessed: "2026-12-10",
    note:
      "Q1 data: 230 psi, 19 × 26 in cylinders, 61 in drivers, 30,080 lbf TE, 51.25 LT locomotive weight, 5 LT coal, 3,700 imp gal water.",
    tags: ["locomotive-data"],
  },
  {
    id: "ref-create-track",
    title: "Create — TrackPlacement.java (mc1.21.1/dev)",
    publisher: "Creators of Create, GitHub",
    url: "https://github.com/Creators-of-Create/Create/blob/mc1.21.1/dev/src/main/java/com/simibubi/create/content/trains/track/TrackPlacement.java",
    accessed: "2026-12-10",
    note:
      "Verified source for the 7-block 90° minimum turn size, 3.25-block other-bend minimum, 60° minimum single-bend angle, slope run rules, and the prohibition on combining slope and curve in one placement.",
    tags: ["minecraft", "primary-source"],
  },
  {
    id: "ref-create-config",
    title: "Create — CTrains.java (mc1.21.1/dev)",
    publisher: "Creators of Create, GitHub",
    url: "https://github.com/Creators-of-Create/Create/blob/mc1.21.1/dev/src/main/java/com/simibubi/create/infrastructure/config/CTrains.java",
    accessed: "2026-12-10",
    note:
      "Verified defaults: maxTrackPlacementLength 32 (16–128), maxAssemblyLength 128 (5–512), trainTopSpeed 28 blocks/s, powered 40, acceleration 3, manual modifier 0.75, turning speeds 14/20.",
    tags: ["minecraft", "primary-source"],
  },
  {
    id: "ref-create-signals",
    title: "Create — SignalBlockEntity.java (mc1.21.1/dev)",
    publisher: "Creators of Create, GitHub",
    url: "https://github.com/Creators-of-Create/Create/blob/mc1.21.1/dev/src/main/java/com/simibubi/create/content/trains/signal/SignalBlockEntity.java",
    accessed: "2026-12-10",
    note:
      "Source for Create's signal behaviour: red/green aspects, edge groups, and the second wrench mode that holds a train which could not immediately leave a section.",
    tags: ["minecraft", "primary-source"],
  },
  {
    id: "ref-create-stations",
    title: "Create — StationBlockEntity.java (mc1.21.1/dev)",
    publisher: "Creators of Create, GitHub",
    url: "https://github.com/Creators-of-Create/Create/blob/mc1.21.1/dev/src/main/java/com/simibubi/create/content/trains/station/StationBlockEntity.java",
    accessed: "2026-12-10",
    note:
      "Source for station assembly, direction and schedule behaviour. Station UI and docking details were also checked against the mod's language file.",
    tags: ["minecraft", "primary-source"],
  },
  {
    id: "ref-create-repo",
    title: "Create source repository (mc1.21.1/dev)",
    publisher: "Creators of Create, GitHub",
    url: "https://github.com/Creators-of-Create/Create/tree/mc1.21.1/dev",
    accessed: "2026-12-10",
    note: "Repository used to verify train, track, signal and station behaviour.",
    tags: ["minecraft", "primary-source"],
  },
  {
    id: "ref-create-modrinth",
    title: "Create",
    publisher: "Modrinth",
    url: "https://modrinth.com/mod/create",
    accessed: "2026-12-10",
    note: "Project page. Create 6.0.10 for Minecraft 1.21.1 NeoForge.",
    tags: ["minecraft"],
  },
  {
    id: "ref-sable",
    title: "Sable",
    publisher: "Modrinth",
    url: "https://modrinth.com/mod/sable",
    accessed: "2026-12-10",
    note: "Library for interactive moving block structures (sub-levels). Sable 2.0.6 for 1.21.1 NeoForge.",
    tags: ["minecraft"],
  },
  {
    id: "ref-create-aeronautics",
    title: "Create Aeronautics",
    publisher: "Modrinth",
    url: "https://modrinth.com/mod/create-aeronautics",
    accessed: "2026-12-10",
    note: "Create Aeronautics 1.3.3 for 1.21.1 NeoForge; a required dependency of Loconautics 0.1.4BETA.",
    tags: ["minecraft"],
  },
  {
    id: "ref-loconautics",
    title: "Create: Loconautics — source (indev)",
    publisher: "Lyccoriis, GitHub",
    url: "https://github.com/Lyccoriis/Create-Loconautics/tree/indev",
    accessed: "2026-12-10",
    note:
      "Verified boiler, bogey, coupler, turntable, schedule and derailment behaviour. The project is labelled beta; check the current release before building a world around it.",
    tags: ["minecraft", "primary-source"],
  },
  {
    id: "ref-loconautics-modrinth",
    title: "Create: Loconautics",
    publisher: "Modrinth",
    url: "https://modrinth.com/mod/loconautics",
    accessed: "2026-12-10",
    note:
      "Version 0.1.4BETA for 1.21.1 NeoForge, published 26 November 2026; requires Create Aeronautics 1.3.3, Create 6.0.10 and Sable 2.0.6.",
    tags: ["minecraft"],
  },
  {
    id: "ref-journeymap-webmap",
    title: "JourneyMap Webmap — basic usage",
    publisher: "TeamJM",
    url: "https://teamjm.github.io/journeymap-docs/latest/webmap/basic-usage/",
    accessed: "2026-12-11",
    note:
      "Verified that the webmap is a separate addon, client-side only, served locally at http://localhost:8080/ by default, with a configurable port and fallback when the port is busy. Used to scope the handoff honestly: a static page cannot treat it as a public overlay endpoint.",
    tags: ["minecraft", "mapping"],
  },
  {
    id: "ref-journeymap-waypoints",
    title: "JourneyMap — Waypoints",
    publisher: "TeamJM",
    url: "https://teamjm.github.io/journeymap-docs/latest/client/waypoints/",
    accessed: "2026-12-11",
    note:
      "Verified the Waypoint Manager import/export behaviour, the drop-in .dat merge, and the clickable chat location format [name:text, x:#, z:#, y:#]. The line survey exports that format and a CSV; it does not claim to write JourneyMap's .dat files.",
    tags: ["minecraft", "mapping"],
  },
  {
    id: "ref-journeymap-api",
    title: "JourneyMap API and webmap source",
    publisher: "TeamJM, GitHub",
    url: "https://github.com/TeamJM/journeymap-api",
    accessed: "2026-12-11",
    note:
      "Verified that JourneyMap's documented extension points are a Java mod API (waypoints and overlays) and that the webmap addon exposes local read routes for its own client. No public remote HTTP overlay-push API for a static website was found; the webmap is not an integration promise.",
    tags: ["minecraft", "mapping", "primary-source"],
  },
];

export const REFERENCES_BY_ID = Object.fromEntries(REFERENCES.map((ref) => [ref.id, ref]));

export function getReference(id) {
  return REFERENCES_BY_ID[id] || null;
}

export function referencesFor(ids = []) {
  return ids.map(getReference).filter(Boolean);
}

export const REFERENCE_GROUPS = [
  {
    title: "Track and alignment",
    ids: ["ref-standard-gauge", "ref-curve-radius", "ref-cant", "ref-lickey"],
  },
  {
    title: "Steam motive power",
    ids: ["ref-tractive-effort", "ref-adhesion", "ref-steam-locomotive", "ref-a3", "ref-a4", "ref-9f", "ref-black-five", "ref-castle", "ref-q1"],
  },
  {
    title: "Stations, signalling and braking",
    ids: ["ref-platform", "ref-signal", "ref-semaphore", "ref-interlocking", "ref-block-system", "ref-air-brake"],
  },
  {
    title: "Servicing and infrastructure",
    ids: ["ref-water-stop", "ref-coaling", "ref-turntable", "ref-engine-shed"],
  },
  {
    title: "Minecraft: Create and Loconautics",
    ids: [
      "ref-create-track",
      "ref-create-config",
      "ref-create-signals",
      "ref-create-stations",
      "ref-create-repo",
      "ref-create-modrinth",
      "ref-sable",
      "ref-create-aeronautics",
      "ref-loconautics",
      "ref-loconautics-modrinth",
    ],
  },
  {
    title: "Mapping and JourneyMap",
    ids: [
      "ref-journeymap-webmap",
      "ref-journeymap-waypoints",
      "ref-journeymap-api",
    ],
  },
];

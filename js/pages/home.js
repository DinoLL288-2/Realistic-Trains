import { mountChrome } from "../ui/chrome.js";
import { allProgress, completedCount } from "../core/storage.js";
import { LESSONS, MODULES, TOTAL_LESSONS, getLesson } from "../data/lessons.js";
import { DIAGRAMS } from "../data/diagrams.js";
import { escapeHtml, qs } from "../ui/dom.js";

mountChrome("home");

const app = qs("#homeApp");
const progress = allProgress();
const done = completedCount();
const pct = Math.round((done / TOTAL_LESSONS) * 100);
const nextLesson =
  LESSONS.find((lesson) => !progress[lesson.id]?.completed) || LESSONS[LESSONS.length - 1];

function moduleProgress(module) {
  const total = module.lessonIds.length;
  const complete = module.lessonIds.filter((id) => progress[id]?.completed).length;
  return { total, complete };
}

function moduleCards() {
  return MODULES.map((module) => {
    const { total, complete } = moduleProgress(module);
    const lessons = module.lessonIds
      .map((id) => getLesson(id))
      .filter(Boolean)
      .map(
        (lesson) => `<li class="${progress[lesson.id]?.completed ? "is-done" : ""}">
          <a href="handbook.html?lesson=${lesson.id}">
            <span class="module-card__num">${String(lesson.number).padStart(2, "0")}</span>
            <span>${escapeHtml(lesson.title)}</span>
            <span class="module-card__check" aria-hidden="true">${progress[lesson.id]?.completed ? "✓" : ""}</span>
          </a>
        </li>`
      )
      .join("");
    return `<article class="module-card">
      <header class="module-card__head">
        <span class="module-card__roman">${module.number}</span>
        <div>
          <h3>${escapeHtml(module.title)}</h3>
          <p>${escapeHtml(module.subtitle)}</p>
        </div>
        <span class="module-card__count">${complete}/${total}</span>
      </header>
      <p class="module-card__desc">${escapeHtml(module.description)}</p>
      <ul class="module-card__list">${lessons}</ul>
    </article>`;
  }).join("");
}

app.innerHTML = `
  <section class="hero">
    <div class="page hero__grid">
      <div class="hero__copy">
        <p class="eyebrow">A field handbook for block-builders</p>
        <h1>Build a railway that <em>behaves</em> like one.</h1>
        <p class="lede">
          Real curves, real gradients, real water stops. This is a working handbook of steam-era
          railway engineering — and a set of honest tools for translating it into Minecraft with
          Create and Loconautics.
        </p>
        <div class="btn-row hero__actions">
          <a class="btn btn--brass btn--lg" href="handbook.html?lesson=${nextLesson.id}">
            ${done ? `Continue at lesson ${nextLesson.number}` : "Start the handbook"}
          </a>
          <a class="btn btn--lg" href="evaluator.html">Check a design</a>
          <a class="btn btn--ghost btn--lg" href="planner.html">Open the planner</a>
        </div>
        <div class="hero__progress">
          <div class="progress__label"><span>Handbook progress</span><span>${done} / ${TOTAL_LESSONS}</span></div>
          <div class="progress"><div class="progress__fill" style="width:${pct}%"></div></div>
        </div>
      </div>
      <aside class="hero__specimen" aria-label="Specimen figures">
        <div class="specimen__head">
          <span>Specimen sheet</span>
          <span class="mono">No. 001</span>
        </div>
        <figure class="diagram specimen__diagram">
          ${DIAGRAMS.grade}
          <figcaption>The force on a gradient is small per tonne and enormous per train.</figcaption>
        </figure>
        <dl class="specimen__rows">
          <div><dt>Scale</dt><dd>2 m / block</dd></div>
          <div><dt>Equilibrium cant</dt><dd>11.82 · V² / R</dd></div>
          <div><dt>Create 90° bend</dt><dd>7 blocks</dd></div>
          <div><dt>Design factor of adhesion</dt><dd>4 : 1</dd></div>
        </dl>
        <p class="specimen__foot">Every number is traceable. Every approximation is labelled.</p>
      </aside>
    </div>
  </section>

  <section class="section">
    <div class="page">
      <div class="section-head">
        <div>
          <p class="eyebrow">The handbook</p>
          <h2>Five modules, fifteen lessons</h2>
        </div>
        <p class="section-head__note">
          Start at the permanent way and work forward, or jump to the problem in front of you.
          Progress is stored in this browser.
        </p>
      </div>
      <div class="module-grid">${moduleCards()}</div>
    </div>
  </section>

  <section class="section">
    <div class="page">
      <div class="section-head">
        <div>
          <p class="eyebrow">The workshop</p>
          <h2>Tools that show their working</h2>
        </div>
        <p class="section-head__note">
          Calculations are separated from the interface, and every formula is visible. Inputs and
          saved designs stay in your browser.
        </p>
      </div>
      <div class="tool-grid">
        <a class="card tool-card" href="calculators.html">
          <span class="card__kicker">Six calculators</span>
          <h3>Curves, grades, brakes and blocks</h3>
          <p>Cant and permissible speed, bends fitted through real coordinates, resistance budgets, stopping distance, scale conversion and Create's placement limits — with the formulas on screen.</p>
          <span class="card__meta">No account · Instant</span>
        </a>
        <a class="card tool-card" href="evaluator.html">
          <span class="card__kicker">Design check</span>
          <h3>What will bite you, and why</h3>
          <p>Enter a route and train. Get graded findings with the engineering reason and three readings of each limit: typical, possible and recommended.</p>
          <span class="card__meta">Savable designs</span>
        </a>
        <a class="card tool-card" href="planner.html">
          <span class="card__kicker">Route sketch</span>
          <h3>Plan the line before the scenery</h3>
          <p>Chain straights and curves, place stations, loops, junctions and signals, then read the gradient profile and the problem list.</p>
          <span class="card__meta">SVG plan · Markdown export</span>
        </a>
        <a class="card tool-card" href="line.html">
          <span class="card__kicker">Line survey</span>
          <h3>Map the whole line, then read its limits</h3>
          <p>Plot the entire alignment with elevation and derive a theoretical speed limit from curvature, falling-grade braking and a chosen line ceiling. The survey grows with the branch.</p>
          <span class="card__meta">Elevation profile · speed profile · JourneyMap handoff and overlay</span>
        </a>
        <a class="card tool-card" href="reference.html">
          <span class="card__kicker">Reference</span>
          <h3>Glossary, formulas and sources</h3>
          <p>Standard values, verified locomotive data, the full source list, and controls for the data this site stores locally.</p>
          <span class="card__meta">Traceable sources</span>
        </a>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="page">
      <div class="two-col">
        <div class="panel panel--accent">
          <div class="panel__head"><h3>What this is</h3></div>
          <div class="panel__body">
            <ul class="checklist">
              <li>An engineering-first handbook: principle, real practice, history, steam, Minecraft, mistakes.</li>
              <li>Calculators with visible formulas and stated limitations.</li>
              <li>A design evaluator that distinguishes <strong>historically typical</strong>, <strong>technically possible</strong> and <strong>recommended</strong>.</li>
              <li>A planner for alignment, stations, loops, junctions, gradients and signal spacing.</li>
              <li>Verified mod facts, linked to the Create source and Modrinth project pages.</li>
            </ul>
          </div>
        </div>
        <div class="panel">
          <div class="panel__head"><h3>What it is not</h3></div>
          <div class="panel__body">
            <ul class="checklist checklist--muted">
              <li>Not a locomotive simulator. Steam calculations are planning approximations.</li>
              <li>Not a claim that Create or Loconautics simulate full steam thermodynamics.</li>
              <li>Not a CAD package. The planner's geometry is a sketch, and its Create radius is a labelled proxy.</li>
              <li>Not a substitute for testing in game. Build a short section before committing the route.</li>
              <li>Not affiliated with Mojang, Create, Sable, Create Aeronautics or Loconautics.</li>
            </ul>
            <p class="mt-1"><a class="link-arrow" href="mods.html">Read the verified mod notes</a></p>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="page">
      <div class="start-strip">
        <div>
          <p class="eyebrow">Ten minutes</p>
          <h2>Three things to do first</h2>
        </div>
        <ol class="start-steps">
          <li><span>01</span><div><strong>Pick a scale.</strong> Two metres per block is a good default. Write it down.</div></li>
          <li><span>02</span><div><strong>Check your worst curve and grade.</strong> The evaluator tells you what is typical and what is possible.</div></li>
          <li><span>03</span><div><strong>Sketch the route.</strong> Alignment, stations, servicing, signals — in that order.</div></li>
        </ol>
        <a class="btn btn--primary" href="handbook.html?lesson=scale-planning">Read the planning lesson</a>
      </div>
    </div>
  </section>
`;

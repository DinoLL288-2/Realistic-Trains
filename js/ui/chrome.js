/**
 * chrome.js — shared header, footer and mobile navigation.
 * Each page provides <div id="site-header"></div> and <div id="site-footer"></div>.
 */

import { completedCount } from "../core/storage.js";
import { TOTAL_LESSONS } from "../data/lessons.js";
import { qs } from "./dom.js";

const NAV = [
  { key: "home", label: "Home", href: "index.html" },
  { key: "handbook", label: "Handbook", href: "handbook.html" },
  { key: "calculators", label: "Calculators", href: "calculators.html" },
  { key: "evaluator", label: "Design check", href: "evaluator.html" },
  { key: "planner", label: "Planner", href: "planner.html" },
  { key: "line", label: "Line survey", href: "line.html" },
  { key: "mods", label: "Mods", href: "mods.html" },
  { key: "reference", label: "Reference", href: "reference.html" },
];

const MARK = `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true" fill="none">
  <path d="M6 27 L11 5 M26 27 L21 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M8.2 22 L23.8 22 M9.4 16.5 L22.6 16.5 M10.6 11 L21.4 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>
  <circle cx="16" cy="8" r="2.4" fill="currentColor"/>
</svg>`;

const GEAR = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
  <circle cx="12" cy="12" r="3.2"/>
  <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>
</svg>`;

function headerHTML(active) {
  const done = Math.min(completedCount(), TOTAL_LESSONS);
  const pct = TOTAL_LESSONS ? Math.round((done / TOTAL_LESSONS) * 100) : 0;
  return `
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="topbar">
    <a class="brand" href="index.html" aria-label="The Permanent Way — home">
      ${MARK}
      <span class="brand-text">
        <span class="brand-name">The Permanent Way</span>
        <span class="brand-sub">Steam railway handbook</span>
      </span>
    </a>
    <nav class="topnav" id="topnav" aria-label="Primary">
      ${NAV.map(
        (item) =>
          `<a href="${item.href}"${item.key === active ? ' aria-current="page"' : ""}>${item.label}</a>`
      ).join("")}
    </nav>
    <div class="topbar-actions">
      <a class="progress-pill" href="handbook.html" title="Handbook progress — ${done} of ${TOTAL_LESSONS} lessons complete">
        <span class="progress-pill__dot" style="--p:${pct}%"></span>
        <span>${done}/${TOTAL_LESSONS}</span>
      </a>
      <button class="btn btn--ghost btn--sm nav-toggle" id="navToggle" aria-expanded="false" aria-controls="topnav" aria-label="Open navigation">
        ${GEAR}
      </button>
    </div>
  </header>`;
}

function footerHTML() {
  return `
  <footer class="site-footer">
    <div class="page">
      <div class="footer-grid">
        <div>
          <div class="brand" style="margin-bottom:.8rem">
            ${MARK}
            <span class="brand-text">
              <span class="brand-name">The Permanent Way</span>
              <span class="brand-sub">Steam railway handbook</span>
            </span>
          </div>
          <p class="footer-blurb">
            An independent handbook for building believable steam railways in Minecraft.
            Real engineering first, block-scale second, no invented specifications.
          </p>
        </div>
        <div>
          <h4>Handbook</h4>
          <ul>
            <li><a href="handbook.html">All lessons</a></li>
            <li><a href="handbook.html?lesson=gauge">The permanent way</a></li>
            <li><a href="handbook.html?lesson=adhesion">Tractive effort</a></li>
            <li><a href="handbook.html?lesson=create-track">Create geometry</a></li>
          </ul>
        </div>
        <div>
          <h4>Tools</h4>
          <ul>
            <li><a href="calculators.html">Calculators</a></li>
            <li><a href="evaluator.html">Design check</a></li>
            <li><a href="planner.html">Route planner</a></li>
            <li><a href="line.html">Line survey</a></li>
            <li><a href="reference.html">Reference &amp; sources</a></li>
          </ul>
        </div>
        <div>
          <h4>Build</h4>
          <ul>
            <li><a href="mods.html">Create &amp; Loconautics</a></li>
            <li><a href="mods.html#versions">Version requirements</a></li>
            <li><a href="reference.html#formulas">Formula sheet</a></li>
            <li><a href="reference.html#data">Your saved data</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-note">
        <p>Unofficial and independent. Not affiliated with Mojang, Create, Sable, Create Aeronautics or Loconautics.</p>
        <p>Minecraft 1.21.1 · NeoForge · Create 6 · Loconautics 0.1.4BETA · Accessed 10 December 2026</p>
      </div>
    </div>
  </footer>`;
}

export function mountChrome(active = "") {
  const header = qs("#site-header");
  const footer = qs("#site-footer");
  if (header) header.innerHTML = headerHTML(active);
  if (footer) footer.innerHTML = footerHTML();

  const toggle = qs("#navToggle");
  const nav = qs("#topnav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", (event) => {
      if (event.target.closest("a")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }
}

export { NAV };

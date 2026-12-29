// =====================================================
// RonDesignLab-Inspired GSAP Motion Choreography
// Non-destructive layer loaded AFTER app.js -> pages.js -> flows.js
// Weighted deceleration, rolling counters, cursor spotlight depth,
// sliding nav indicator, interactive donut slice focus & spatial transitions.
// Keep keyboard access independent of optional animation.
// =====================================================
(function () {
  function focusQuickSearch() {
    const search = document.querySelector("#page-campaigns.active #camp-search-input") || document.getElementById("search-input");
    if (!search?.getClientRects().length || document.querySelector(".modal-backdrop:not(.hidden)")) return false;
    search.focus();
    search.select();
    return true;
  }
  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==="k" && focusQuickSearch()) e.preventDefault();
  });
  const canAnimate = typeof window.gsap !== "undefined" &&
    !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (!canAnimate) return;
  window.__ronMotionActive = true;

  const EASE_OUT = "expo.out";
  const EASE_SOFT = "power3.out";
  const EASE_SNAP = "back.out(1.6)";

  // -------------------- 1. ROLLING NUMERIC COUNTERS --------------------
  function parseNumberFromText(txt) {
    const cleaned = String(txt || "").replace(/[^\d.]/g, "");
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? num : 0;
  }

  function rollElement(el, formatFn, { duration = 0.78, delay = 0, fromRatio = 0.25 } = {}) {
    if (!el) return;
    const raw = el.textContent.trim();
    const target = parseNumberFromText(raw);
    if (target <= 0) return;
    const start = target * fromRatio;
    const obj = { v: start };
    gsap.killTweensOf(obj);
    gsap.to(obj, {
      v: target,
      duration,
      delay,
      ease: EASE_SOFT,
      onUpdate: () => { el.textContent = formatFn(obj.v); },
      onComplete: () => { el.textContent = raw; },
    });
  }

  function runDashboardCounters(delayBase = 0.08) {
    const revEl = document.getElementById("dash-kpi-rev");
    const actEl = document.getElementById("dash-kpi-active");
    const convEl = document.getElementById("dash-kpi-conv");
    const pendEl = document.getElementById("dash-kpi-pending");
    const donutVal = document.getElementById("donut-total-val");
    const fmtINR = (v) => `₹${Math.round(v).toLocaleString("en-IN")}`;
    const fmtInt = (v) => String(Math.round(v));
    const fmtPct = (v) => `${v.toFixed(1)}%`;

    rollElement(revEl, fmtINR, { duration: 0.72, delay: delayBase });
    rollElement(actEl, fmtInt, { duration: 0.48, delay: delayBase + 0.05, fromRatio: 0 });
    rollElement(convEl, fmtPct, { duration: 0.62, delay: delayBase + 0.1, fromRatio: 0.1 });
    rollElement(pendEl, fmtINR, { duration: 0.72, delay: delayBase + 0.14 });
    rollElement(donutVal, fmtINR, { duration: 0.8, delay: delayBase + 0.18 });
  }

  // -------------------- 2. INTERACTIVE DONUT SLICE FOCUS --------------------
  function bindDonutSliceInteractions() {
    const host = document.getElementById("donut-svg-host");
    const legend = document.getElementById("donut-legend-list");
    if (!host || !legend) return;

    const paths = [...host.querySelectorAll(".donut-svg path")];
    const items = [...legend.querySelectorAll(".legend-item")];

    // Map each visible SVG path back to its active legend item index (by fill color)
    const hexNorm = (c) => String(c || "").trim().toLowerCase();
    const pathLegendIdx = paths.map((p) => {
      const fill = hexNorm(p.getAttribute("fill"));
      return items.findIndex((it) => {
        const dot = it.querySelector(".legend-dot");
        return dot && hexNorm(getComputedStyle(dot).backgroundColor) === hexNorm(rgbString(fill));
      });
    });

    function rgbString(hex) {
      if (!hex || !hex.startsWith("#") || hex.length !== 7) return hex;
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgb(${r}, ${g}, ${b})`;
    }

    function setFocus(legendIdx) {
      if (legendIdx < 0) {
        host.classList.remove("has-focus");
        legend.classList.remove("has-focus");
        paths.forEach((p) => p.classList.remove("is-slice-active"));
        items.forEach((it) => it.classList.remove("is-slice-active"));
        return;
      }
      const hasMatchingPath = pathLegendIdx.includes(legendIdx);
      if (!hasMatchingPath) return;
      host.classList.add("has-focus");
      legend.classList.add("has-focus");
      paths.forEach((p, i) => p.classList.toggle("is-slice-active", pathLegendIdx[i] === legendIdx));
      items.forEach((it, i) => it.classList.toggle("is-slice-active", i === legendIdx));
    }

    paths.forEach((p, i) => {
      p.addEventListener("mouseenter", () => setFocus(pathLegendIdx[i]));
      p.addEventListener("mouseleave", () => setFocus(-1));
    });
    items.forEach((it, i) => {
      it.addEventListener("mouseenter", () => setFocus(i));
      it.addEventListener("mouseleave", () => setFocus(-1));
    });
  }

  function animateDonutPaths() {
    const paths = document.querySelectorAll("#donut-svg-host .donut-svg path");
    if (!paths.length) return;
    gsap.fromTo(
      paths,
      { scale: 0.9, rotation: -10, transformOrigin: "133px 133px" },
      { scale: 1, rotation: 0, duration: 0.65, stagger: 0.06, ease: EASE_OUT, clearProps: "transform" }
    );
    bindDonutSliceInteractions();
  }

  // Re-bind donut slice hover whenever donut SVG is re-rendered
  const donutHost = document.getElementById("donut-svg-host");
  if (donutHost && typeof MutationObserver !== "undefined") {
    const obs = new MutationObserver(() => bindDonutSliceInteractions());
    obs.observe(donutHost, { childList: true });
  }

  // -------------------- 3. CURSOR SPOTLIGHT ON CARDS --------------------
  const SPOTLIGHT_SEL = ".overview-totals .kpi-card, .template-card, .ckpi-card, .dkpi-card, .retarget-kpi, .white-card.gold-tier-card";
  function attachSpotlights(root = document) {
    root.querySelectorAll(SPOTLIGHT_SEL).forEach((el) => {
      if (el.dataset.ronSpot) return;
      el.dataset.ronSpot = "1";
      el.classList.add("ron-spotlight");
      el.addEventListener("pointermove", (e) => {
        const rect = el.getBoundingClientRect();
        el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
        el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
        el.style.setProperty("--spot-opacity", "1");
      });
      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--spot-opacity", "0");
      });
    });
  }

  // -------------------- 4. SLIDING NAV INDICATOR (VERTICAL ON DESKTOP RAIL, HORIZONTAL ON MOBILE) --------------------
  let glideEl = null;
  function updateNavGlide(instant = false) {
    const nav = document.querySelector(".navbar-items");
    const active = nav && nav.querySelector(".nav-item.active");
    if (!nav || !active) return;
    if (!glideEl) {
      glideEl = document.createElement("span");
      glideEl.className = "ron-nav-glide";
      glideEl.setAttribute("aria-hidden", "true");
      nav.appendChild(glideEl);
    }
    const navRect = nav.getBoundingClientRect();
    const actRect = active.getBoundingClientRect();
    const isRail = window.matchMedia("(min-width: 1101px)").matches;
    const props = isRail
      ? {
          top: actRect.top - navRect.top + (actRect.height - 26) / 2,
          height: 26,
          left: -8,
          width: 3,
          opacity: 1,
        }
      : {
          top: "auto",
          height: 2,
          left: actRect.left - navRect.left,
          width: actRect.width,
          opacity: 1,
        };
    if (instant) gsap.set(glideEl, props);
    else gsap.to(glideEl, { ...props, duration: 0.38, ease: EASE_OUT, overwrite: "auto" });
  }
  window.addEventListener("resize", () => updateNavGlide(true));

  // -------------------- 5. PROGRESS TRACK & LIST CASCADE --------------------
  function animateProgressBars(container) {
    const tracks = (container || document).querySelectorAll(".fm-track span, .source-track span, .ckpi-bar span");
    if (!tracks.length) return;
    gsap.fromTo(
      tracks,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.62, stagger: 0.04, ease: EASE_OUT, clearProps: "transform" }
    );
  }

  function animateListCascade(selector, { y = 10, stagger = 0.035 } = {}) {
    const els = document.querySelectorAll(selector);
    if (!els.length) return;
    gsap.fromTo(
      els,
      { y, opacity: 0.45 },
      { y: 0, opacity: 1, duration: 0.42, stagger, ease: EASE_SOFT, clearProps: "transform,opacity" }
    );
  }

  // -------------------- 6. RON DESIGN LAB DASHBOARD CHOREOGRAPHY --------------------
  function playRonDashboardEntrance() {
    const kpis = document.querySelectorAll(".overview-totals .kpi-card");
    if (kpis.length) {
      gsap.fromTo(
        kpis,
        { y: 12, opacity: 0.55 },
        { y: 0, opacity: 1, duration: 0.48, stagger: 0.055, ease: EASE_OUT, clearProps: "transform,opacity" }
      );
    }
    const charts = document.querySelectorAll(".overview-charts > .panel-card");
    if (charts.length) {
      gsap.fromTo(
        charts,
        { y: 14, opacity: 0.6 },
        { y: 0, opacity: 1, duration: 0.56, stagger: 0.07, ease: EASE_OUT, clearProps: "transform,opacity" }
      );
    }
    animateDonutPaths();
    animateListCascade("#donut-legend-list .legend-item", { y: 6, stagger: 0.04 });
    animateListCascade("#buyers-tbody tr", { y: 8, stagger: 0.045 });
    runDashboardCounters(0.06);
  }

  // Hook smoothly onto existing window.playEntrance without overwriting core funnel logic
  const origPlayEntrance = window.playEntrance;
  window.playEntrance = function () {
    if (typeof origPlayEntrance === "function") origPlayEntrance();
    playRonDashboardEntrance();
    updateNavGlide(false);
    attachSpotlights();
  };

  // Hook smoothly onto window.switchPage for spatial transitions per screen
  const origSwitchPage = window.switchPage;
  if (typeof origSwitchPage === "function") {
    window.switchPage = function (page, opts = {}) {
      origSwitchPage(page, opts);
      updateNavGlide(false);
      attachSpotlights();

      const view = document.getElementById(`page-${page}`);
      if (view && page !== "dashboard") {
        gsap.fromTo(
          view,
          { y: 12, opacity: 0.65 },
          { y: 0, opacity: 1, duration: 0.42, ease: EASE_OUT, clearProps: "transform,opacity" }
        );
      }
      if (page === "requests") {
        animateListCascade("#page-requests .leads-panel.active .desk-request, #page-requests .leads-panel.active .dropoff-card, #page-requests .leads-panel.active .new-lead-chip", { y: 8, stagger: 0.03 });
      } else if (page === "campaigns") {
        animateListCascade("#campaign-cards-list .camp-card", { y: 10, stagger: 0.04 });
        animateProgressBars(view);
      } else if (page === "reports") {
        animateListCascade("#page-reports .template-card", { y: 12, stagger: 0.05 });
        animateListCascade("#reports-table-body tr", { y: 8, stagger: 0.035 });
      } else if (page === "campaign-detail") {
        animateProgressBars(view);
        gsap.fromTo("#cd-trend-bars .tbar", { scaleY: 0, transformOrigin: "bottom center" }, { scaleY: 1, duration: 0.56, stagger: 0.045, ease: EASE_OUT, clearProps: "transform" });
      } else if (page === "campaign-preview") {
        animateListCascade("#phone-stage .phone-frame", { y: 16, stagger: 0.09 });
      } else if (page === "report-wizard") {
        gsap.fromTo("#wizard-body", { y: 10, opacity: 0.65 }, { y: 0, opacity: 1, duration: 0.36, ease: EASE_OUT, clearProps: "transform,opacity" });
      }
    };
  }

  // Smooth spring entrance for modals & notifications popover
  const modalIds = ["confirm-overlay", "reject-modal", "invoice-modal", "delete-modal", "logout-modal", "changes-modal", "billing-confirm-modal", "dirty-exit-modal"];
  if (typeof MutationObserver !== "undefined") {
    modalIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      let wasHidden = el.classList.contains("hidden");
      new MutationObserver(() => {
        const isHidden = el.classList.contains("hidden");
        if (wasHidden && !isHidden) {
          const card = el.querySelector(".modal-card, .confirm-card");
          if (card) {
            gsap.fromTo(card, { y: 14, scale: 0.96, opacity: 0.6 }, { y: 0, scale: 1, opacity: 1, duration: 0.32, ease: EASE_SNAP, clearProps: "transform,opacity" });
          }
        }
        wasHidden = isHidden;
      }).observe(el, { attributes: true, attributeFilter: ["class"] });
    });
  }

  // Donut range change: animate curved arcs + roll total smoothly
  const donutRange = document.getElementById("donut-range");
  if (donutRange) {
    donutRange.addEventListener("change", () => {
      setTimeout(() => {
        animateDonutPaths();
        rollElement(document.getElementById("donut-total-val"), (v) => `₹${Math.round(v).toLocaleString("en-IN")}`, { duration: 0.58, fromRatio: 0.55 });
      }, 20);
    });
  }

  // Subtab & filter clicks: smooth content settle
  document.addEventListener("click", (e) => {
    const sub = e.target.closest("[data-req-subtab]");
    if (sub) {
      setTimeout(() => {
        animateListCascade("#page-requests .leads-panel.active .desk-request, #page-requests .leads-panel.active .dropoff-card, #page-requests .leads-panel.active .new-lead-chip", { y: 7, stagger: 0.03 });
        attachSpotlights(document.getElementById("page-requests"));
      }, 15);
    }
    const cFilter = e.target.closest("[data-camp-tab]");
    if (cFilter) {
      setTimeout(() => {
        animateListCascade("#campaign-cards-list .camp-card", { y: 7, stagger: 0.03 });
        animateProgressBars(document.getElementById("page-campaigns"));
      }, 15);
    }
  });
  document.getElementById("camp-status-select")?.addEventListener("change", () => {
    setTimeout(() => animateListCascade("#campaign-cards-list .camp-card", { y: 7, stagger: 0.03 }), 15);
  });
  document.getElementById("review-filter")?.addEventListener("change", () => {
    setTimeout(() => animateListCascade("#requests-list .desk-request", { y: 7, stagger: 0.03 }), 15);
  });

  // Boot cleanly after existing DOMContentLoaded listeners settle
  window.addEventListener("load", () => {
    attachSpotlights();
    updateNavGlide(true);
    bindDonutSliceInteractions();
    if (document.getElementById("page-dashboard") && document.getElementById("page-dashboard").classList.contains("active")) {
      playRonDashboardEntrance();
    }
  });
})();

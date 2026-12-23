// =====================================================
// Dashboard Core: GSAP Choreography + 3D Funnel Bars
// Single boot, timeframe bar-height scaling, live legend shares & real downloads
// =====================================================

const FUNNEL_SETS = {
  "Last 5 months": {
    mult: [1.0, 1.0, 1.0, 1.0, 1.0],
    disabled: [],
    rows: [
      { month: "JAN", text: "4,210 App Views · 412 Clicks · 94 Buyer Inquiries", cx: 124.3, top: 57.5 },
      { month: "FEB", text: "3,420 App Views · 340 Clicks · 85 Buyer Inquiries", cx: 292.1, top: 109.2 },
      { month: "MAR", text: "2,840 App Views · 278 Clicks · 68 Buyer Inquiries", cx: 459.9, top: 145.0 },
      { month: "APR", text: "2,410 App Views · 224 Clicks · 56 Buyer Inquiries", cx: 627.8, top: 170.4 },
      { month: "MAY", text: "2,120 App Views · 192 Clicks · 48 Buyer Inquiries", cx: 797.0, top: 188.5 },
    ],
  },
  "Last 3 months": {
    mult: [1.0, 1.0, 1.0, 1.0, 1.0],
    disabled: [0, 1],
    rows: [
      { month: "JAN", text: "Outside selected 3-month window", cx: 124.3, top: 57.5 },
      { month: "FEB", text: "Outside selected 3-month window", cx: 292.1, top: 109.2 },
      { month: "MAR", text: "2,840 App Views · 278 Clicks · 68 Buyer Inquiries", cx: 459.9, top: 145.0 },
      { month: "APR", text: "2,410 App Views · 224 Clicks · 56 Buyer Inquiries", cx: 627.8, top: 170.4 },
      { month: "MAY", text: "2,120 App Views · 192 Clicks · 48 Buyer Inquiries", cx: 797.0, top: 188.5 },
    ],
  },
  "This Year": {
    mult: [1.12, 1.15, 1.22, 1.24, 1.28],
    disabled: [],
    rows: [
      { month: "JAN", text: "4,890 App Views · 490 Clicks · 108 Buyer Inquiries", cx: 124.3, top: 57.5 },
      { month: "FEB", text: "4,120 App Views · 410 Clicks · 94 Buyer Inquiries", cx: 292.1, top: 109.2 },
      { month: "MAR", text: "3,650 App Views · 358 Clicks · 82 Buyer Inquiries", cx: 459.9, top: 145.0 },
      { month: "APR", text: "3,120 App Views · 302 Clicks · 70 Buyer Inquiries", cx: 627.8, top: 170.4 },
      { month: "MAY", text: "2,780 App Views · 264 Clicks · 62 Buyer Inquiries", cx: 797.0, top: 188.5 },
    ],
  },
};

const DONUT_SCALES = {
  "Last 5 months": 1.0,
  "Last 3 months": 0.62,
  "This Year": 1.85,
};

let currentFunnelKey = "Last 5 months";
let FUNNEL_DATA = FUNNEL_SETS[currentFunnelKey].rows;
let FUNNEL_MULT = FUNNEL_SETS[currentFunnelKey].mult;
let FUNNEL_DISABLED = FUNNEL_SETS[currentFunnelKey].disabled || [];
const SVG_W = 893;
const SVG_H = 285;
let pinnedBarIndex = 1;
let activeBarIndex = 1;
let isFunnelHovered = false;

const hasGsap = typeof window.gsap !== "undefined";
const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const shouldAnimate = hasGsap && !prefersReducedMotion;
window.shouldAnimate = shouldAnimate;

// Shared file download helper (real Blob download)
window.downloadFile = function (filename, content, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function animateCount(el, target, { duration = 0.75, delay = 0, format = (v) => String(Math.round(v)) } = {}) {
  if (!el) return;
  if (!shouldAnimate) { el.textContent = format(target); return; }
  const obj = { val: 0 };
  gsap.to(obj, {
    val: target, duration, delay, ease: "power2.out",
    onUpdate: () => { el.textContent = format(obj.val); },
    onComplete: () => { el.textContent = format(target); },
  });
}
window.animateCount = animateCount;

function showToast(msg, opts = {}) {
  if (!opts.force && typeof adminProfile !== "undefined" && adminProfile && adminProfile.alertsOn === false) return;
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._timer);
  if (shouldAnimate) {
    gsap.killTweensOf(el);
    gsap.fromTo(el, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.28, ease: "power3.out" });
  }
  showToast._timer = setTimeout(() => {
    if (shouldAnimate) {
      gsap.to(el, { y: 14, opacity: 0, duration: 0.22, ease: "power2.in", onComplete: () => el.classList.add("hidden") });
    } else {
      el.classList.add("hidden");
    }
  }, 2400);
}
window.showToast = showToast;

window.getDonutScale = function () {
  const sel = document.getElementById("donut-range");
  return DONUT_SCALES[sel ? sel.value : "Last 5 months"] || 1.0;
};

window.getDonutRangeLabel = function () {
  const sel = document.getElementById("donut-range");
  const val = sel ? sel.value : "Last 5 months";
  if (val === "Last 3 months") return "Est. Revenue (0.62× demo)";
  if (val === "This Year") return "Est. Revenue (1.85× demo)";
  return "Total Revenue (Paid)";
};

function positionTooltip(index, instant = false, show = false) {
  const area = document.getElementById("funnel-chart-area");
  const svg = document.getElementById("funnel-svg");
  const tooltip = document.getElementById("funnel-tooltip");
  const textEl = document.getElementById("funnel-tooltip-text");
  if (!area || !svg || !tooltip || !textEl) return;

  const d = FUNNEL_DATA[index];
  const m = FUNNEL_MULT[index] || 1;
  textEl.textContent = d.text;

  const areaRect = area.getBoundingClientRect();
  const svgRect = svg.getBoundingClientRect();
  const scaleX = svgRect.width / SVG_W;
  const scaleY = svgRect.height / SVG_H;

  const baseline = 228.5;
  const adjustedTop = baseline - (baseline - d.top) * m;

  const rawLeft = svgRect.left - areaRect.left + d.cx * scaleX;
  const tipHalf = (tooltip.offsetWidth || 310) / 2;
  const clampedLeft = Math.max(tipHalf + 6, Math.min(areaRect.width - tipHalf - 6, rawLeft));
  const rawTop = Math.max(4, svgRect.top - areaRect.top + adjustedTop * scaleY - 12);

  if (!show) {
    if (!shouldAnimate || instant) {
      gsap.set(tooltip, { left: clampedLeft, top: rawTop, opacity: 0, visibility: "hidden" });
    } else {
      gsap.set(tooltip, { left: clampedLeft, top: rawTop });
    }
    return;
  }

  tooltip.style.visibility = "visible";
  if (!shouldAnimate || instant) {
    gsap.set(tooltip, { left: clampedLeft, top: rawTop, scale: 1, opacity: 1, visibility: "visible" });
  } else {
    gsap.to(tooltip, { left: clampedLeft, top: rawTop, opacity: 1, duration: 0.28, ease: "power3.out", overwrite: "auto" });
    gsap.fromTo(tooltip, { scale: 0.96 }, { scale: 1, duration: 0.22, ease: "back.out(1.8)", overwrite: false });
  }
}

function hideTooltip(instant = false) {
  const tooltip = document.getElementById("funnel-tooltip");
  if (!tooltip) return;
  if (!shouldAnimate || instant) {
    tooltip.style.opacity = "0";
    tooltip.style.visibility = "hidden";
    return;
  }
  gsap.to(tooltip, {
    opacity: 0,
    duration: 0.18,
    ease: "power2.in",
    overwrite: "auto",
    onComplete: () => {
      if (!isFunnelHovered) tooltip.style.visibility = "hidden";
    },
  });
}

function setActiveBar(index, { instant = false, showTooltip = false } = {}) {
  activeBarIndex = index;
  document.querySelectorAll(".funnel-bar").forEach((bar) => {
    const idx = Number(bar.dataset.index);
    const isDimmed = FUNNEL_DISABLED.includes(idx);
    const isAct = idx === index && !isDimmed;
    bar.classList.toggle("is-active", isAct);
    bar.classList.toggle("is-dimmed", isDimmed);
    bar.setAttribute("tabindex", isDimmed ? "-1" : "0");
    bar.setAttribute("aria-disabled", isDimmed ? "true" : "false");
    const baseMult = FUNNEL_MULT[idx] || 1;

    const body = bar.querySelector(".bar-body");
    const faceActive = bar.querySelector(".bar-face-active");
    const bevelActive = bar.querySelector(".bar-bevel-active");
    const topCap = bar.querySelector(".bar-top-cap");
    const label = bar.querySelector(".bar-label");

    const targetScaleY = isAct ? baseMult * 1.04 : baseMult * 0.985;
    const targetOpacity = isDimmed ? 0.16 : (isAct ? 1 : 0.88);
    if (!shouldAnimate || instant) {
      gsap.set(body, { scaleY: targetScaleY, opacity: targetOpacity, svgOrigin: `${FUNNEL_DATA[idx].cx} 228.5` });
      gsap.set(faceActive, { opacity: isAct ? 1 : 0 });
      gsap.set(bevelActive, { opacity: isAct ? 1 : 0 });
      gsap.set(topCap, { opacity: isAct ? 1 : 0 });
      if (label) {
        label.setAttribute("fill", isDimmed ? "#94a3b8" : (isAct ? "#081021" : "#19213D"));
        label.setAttribute("font-weight", isAct ? "600" : "400");
      }
      return;
    }

    gsap.to(body, { scaleY: targetScaleY, opacity: targetOpacity, duration: isAct ? 0.34 : 0.26, ease: "power3.out", svgOrigin: `${FUNNEL_DATA[idx].cx} 228.5`, overwrite: "auto" });
    gsap.to(faceActive, { opacity: isAct ? 1 : 0, duration: 0.28, ease: "power2.out", overwrite: "auto" });
    gsap.to(bevelActive, { opacity: isAct ? 1 : 0, duration: 0.28, ease: "power2.out", overwrite: "auto" });
    gsap.to(topCap, { opacity: isAct ? 1 : 0, duration: 0.22, ease: "power2.out", overwrite: "auto" });
    if (label) {
      gsap.to(label, { attr: { fill: isDimmed ? "#94a3b8" : (isAct ? "#081021" : "#64748B") }, duration: 0.2 });
      label.setAttribute("font-weight", isAct ? "600" : "400");
    }
  });
  if (showTooltip && !FUNNEL_DISABLED.includes(index)) {
    positionTooltip(index, instant, true);
  }
}

function initFunnelInteractions() {
  const funnelBars = document.querySelectorAll(".funnel-bar");
  const funnelArea = document.getElementById("funnel-chart-area");
  funnelBars.forEach((bar) => {
    const idx = Number(bar.dataset.index);
    bar.addEventListener("mouseenter", () => {
      if (FUNNEL_DISABLED.includes(idx)) return;
      isFunnelHovered = true;
      setActiveBar(idx, { showTooltip: true });
    });
    bar.addEventListener("focus", () => {
      if (FUNNEL_DISABLED.includes(idx)) return;
      isFunnelHovered = true;
      setActiveBar(idx, { showTooltip: true });
    });
    bar.addEventListener("blur", () => {
      if (!funnelArea || !funnelArea.matches(":hover")) {
        isFunnelHovered = false;
        setActiveBar(pinnedBarIndex, { showTooltip: false });
        hideTooltip();
      }
    });
    bar.addEventListener("click", () => {
      if (FUNNEL_DISABLED.includes(idx)) return;
      pinnedBarIndex = idx;
      setActiveBar(idx, { showTooltip: isFunnelHovered });
      showToast(`${FUNNEL_DATA[idx].month} stage pinned`);
    });
    bar.addEventListener("keydown", (e) => {
      if (FUNNEL_DISABLED.includes(idx)) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pinnedBarIndex = idx; isFunnelHovered = true; setActiveBar(idx, { showTooltip: true }); }
    });
  });
  if (funnelArea) {
    funnelArea.addEventListener("mouseleave", () => {
      isFunnelHovered = false;
      setActiveBar(pinnedBarIndex, { showTooltip: false });
      hideTooltip();
    });
  }
  window.addEventListener("resize", () => positionTooltip(activeBarIndex, true, isFunnelHovered));
}

let entranceTl = null;
function playEntrance() {
  if (!shouldAnimate) { setActiveBar(pinnedBarIndex, { instant: true, showTooltip: false }); hideTooltip(true); return; }
  if (entranceTl) entranceTl.kill();
  gsap.set("#funnel-tooltip", { opacity: 0, visibility: "hidden", y: 0 });
  document.querySelectorAll(".kpi-card, .funnel-card, .buyers-card, .donut-card, .brand, .navbar-items, .profile-section, .header-title, .search-container").forEach((el) => {
    el.style.opacity = "1";
  });

  entranceTl = gsap.timeline({ defaults: { ease: "power2.out", clearProps: "transform" } });
  entranceTl
    .from(".kpi-card", { y: 10, duration: 0.28, stagger: 0.04 })
    .from(".funnel-card", { y: 10, duration: 0.28 }, "<0.04")
    .fromTo(".funnel-bar .bar-body",
      { scaleY: (i) => (FUNNEL_MULT[i] || 1) * 0.85, svgOrigin: (i) => `${FUNNEL_DATA[i].cx} 228.5` },
      { scaleY: (i) => (i === pinnedBarIndex && !FUNNEL_DISABLED.includes(i) ? (FUNNEL_MULT[i] || 1) * 1.04 : (FUNNEL_MULT[i] || 1) * 0.985), duration: 0.42, stagger: 0.05, ease: "power3.out" },
      "<"
    )
    .add(() => positionTooltip(pinnedBarIndex, true, false), "-=0.05")
    .from(".buyers-card", { y: 10, duration: 0.28 }, "-=0.3")
    .from(".donut-card", { y: 10, duration: 0.28 }, "<")
    .from(".donut-svg", { rotation: -18, scale: 0.94, duration: 0.5, ease: "power3.out" }, "-=0.25");
}
window.playEntrance = playEntrance;

if (shouldAnimate) {
  document.querySelectorAll(".kpi-card").forEach((card) => {
    const icon = card.querySelector(".kpi-icon");
    card.addEventListener("mouseenter", () => {
      gsap.to(card, { y: -4, boxShadow: "0 12px 26px rgba(8, 16, 33, 0.07)", duration: 0.22 });
      if (icon) gsap.to(icon, { scale: 1.09, duration: 0.22, ease: "back.out(2)" });
    });
    card.addEventListener("mouseleave", () => {
      gsap.to(card, { y: 0, boxShadow: "0 2px 10px rgba(8, 16, 33, 0.02)", duration: 0.22 });
      if (icon) gsap.to(icon, { scale: 1, duration: 0.2 });
    });
  });

  const donutHost = document.getElementById("donut-svg-host");
  if (donutHost) {
    donutHost.addEventListener("mouseenter", () => gsap.to(donutHost, { scale: 1.03, rotation: 6, duration: 0.35, ease: "power2.out" }));
    donutHost.addEventListener("mouseleave", () => gsap.to(donutHost, { scale: 1, rotation: 0, duration: 0.35, ease: "power2.out" }));
  }
}

document.querySelector(".brand").addEventListener("click", (e) => {
  e.preventDefault();
  if (typeof window.switchPage === "function") window.switchPage("dashboard");
});

document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (shouldAnimate) gsap.fromTo(btn, { scale: 0.94 }, { scale: 1, duration: 0.26, ease: "back.out(2.2)" });
    if (typeof window.switchPage === "function") window.switchPage(btn.dataset.nav);
  });
});

document.getElementById("search-input").addEventListener("input", () => {
  if (typeof window.applyActivePageSearch === "function") window.applyActivePageSearch();
});

// Timeframe dropdowns dynamically scale bar heights & tooltip series
document.getElementById("funnel-range").addEventListener("change", (e) => {
  currentFunnelKey = e.target.value;
  const set = FUNNEL_SETS[currentFunnelKey] || FUNNEL_SETS["Last 5 months"];
  FUNNEL_DATA = set.rows;
  FUNNEL_MULT = set.mult;
  FUNNEL_DISABLED = set.disabled || [];
  if (FUNNEL_DISABLED.includes(pinnedBarIndex)) pinnedBarIndex = 2;
  const sub = document.getElementById("funnel-subtitle");
  if (sub) {
    if (currentFunnelKey === "Last 3 months") sub.textContent = "Sample monthly app views (MAR–MAY active; JAN–FEB outside window)";
    else if (currentFunnelKey === "This Year") sub.textContent = "Sample YTD monthly app views (projected JAN–MAY) · Hover for details";
    else sub.textContent = "Sample monthly app views (JAN–MAY) · Hover a bar for clicks & inquiries";
  }
  setActiveBar(pinnedBarIndex, { instant: !shouldAnimate, showTooltip: isFunnelHovered });
  if (isFunnelHovered) positionTooltip(pinnedBarIndex, false, true);
  showToast(`Monthly In-App Trend: ${e.target.value}`);
});

document.getElementById("donut-range").addEventListener("change", (e) => {
  if (typeof window.syncDynamicCounts === "function") window.syncDynamicCounts();
  if (shouldAnimate) {
    gsap.fromTo("#donut-svg-host", { rotation: -35, scale: 0.9, opacity: 0.6 }, { rotation: 0, scale: 1, opacity: 1, duration: 0.72, ease: "power3.out" });
  }
  showToast(`App Revenue Distribution: ${e.target.value}`);
});

document.getElementById("notif-btn").addEventListener("click", (e) => {
  const bellImg = e.currentTarget.querySelector("img");
  if (shouldAnimate && bellImg) {
    gsap.timeline()
      .to(bellImg, { rotation: 15, duration: 0.08 })
      .to(bellImg, { rotation: -12, duration: 0.09 })
      .to(bellImg, { rotation: 8, duration: 0.08 })
      .to(bellImg, { rotation: -4, duration: 0.07 })
      .to(bellImg, { rotation: 0, duration: 0.08 });
  }
});

// Single clean boot — restores initial URL hash route cleanly
window.addEventListener("DOMContentLoaded", () => {
  if (typeof window.loadPersistedState === "function") window.loadPersistedState();
  initFunnelInteractions();
  if (typeof window.syncDynamicCounts === "function") window.syncDynamicCounts();
  const initialHash = (window.location.hash || "").slice(1);
  const validRoutes = new Set(["requests", "campaigns", "reports"]);
  if (validRoutes.has(initialHash) && typeof window.switchPage === "function") {
    window.switchPage(initialHash, { fromHistory: true });
  } else {
    playEntrance();
  }
});

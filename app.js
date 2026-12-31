// The stored counters cover whole runs. Attribute each run once to its start month.
function getFilteredMonthlySeries(tfValue, appMode) {
  const months=tfValue==="h1"?6:Number(tfValue);
  const rows=[];
  const measured=new Set();
  const endpoint=new Date(TODAY_ISO.slice(0,7)+"-01T00:00:00Z");
  const values=new Map();
  for(let offset=months-1;offset>=0;offset--) {
    const date=new Date(endpoint);
    date.setUTCMonth(date.getUTCMonth()-offset);
    const row=[date.toLocaleString("en",{month:"short",timeZone:"UTC"}),0,0,0];
    rows.push(row);
    values.set(date.toISOString().slice(0,7),row);
  }
  for(const c of campaignHistory()) {
    if(c.status==="Draft" || (appMode!=="All Apps" && !c.apps.includes(appMode))) continue;
    for(const run of campaignRuns(c)) {
      const row=values.get(run.startDate?.slice(0,7));
      if(!row || !run.stats || run.startDate>TODAY_ISO) continue;
      measured.add(row[0]);
      ["viewsNum","tapsNum","inquiries"].forEach((key,i)=>row[i+1]+=appTraffic(c,run.stats[key],appMode));
    }
  }
  const bars5=months===12?[0,3,6,9].map(i=>[rows[i][0]+"–"+rows[i+2][0],...[1,2,3].map(k=>rows[i][k]+rows[i+1][k]+rows[i+2][k])]):rows;
  const tableRows=rows.map(row=>measured.has(row[0])?row:[row[0],"—","—","—"]);
  bars5.forEach((b,i)=>{
    const period=months===12?rows.slice(i*3,i*3+3):[b];
    b.noRuns=period.every(row=>!measured.has(row[0]));
  });
  return {bars5,tableRows,disabled:[]};
}

const SVG_W = 893;
const SVG_H = 285;
const BAR_BASELINE = 260;
let FUNNEL_DATA = [];
let FUNNEL_DISABLED = [];
let pinnedBarIndex = 4; // default highlight last bar (Dec)
let activeBarIndex = 4;
let isFunnelHovered = false;

const viewToggle = document.getElementById("view-toggle");
const range = document.getElementById("month-count");
const appFilter = document.getElementById("funnel-range");
let conversion = false;

const hasGsap = typeof window.gsap !== "undefined";
const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const shouldAnimate = hasGsap && !prefersReducedMotion;
window.shouldAnimate = shouldAnimate;

function positionTooltip(index, instant = false, show = false) {
  const area = document.getElementById("funnel-chart-area");
  const svg = document.getElementById("funnel-svg");
  const tooltip = document.getElementById("funnel-tooltip");
  const textEl = document.getElementById("funnel-tooltip-text");
  const d = FUNNEL_DATA[index];
  if (!area || !svg || !tooltip || !textEl || !d) return;

  textEl.textContent = d.text;
  const areaRect = area.getBoundingClientRect();
  const svgRect = svg.getBoundingClientRect();
  if (!svgRect.width || !svgRect.height) return;
  const scaleX = svgRect.width / SVG_W;
  const scaleY = svgRect.height / SVG_H;

  const rawLeft = svgRect.left - areaRect.left + d.cx * scaleX;
  const tipHalf = (tooltip.offsetWidth || 290) / 2;
  const clampedLeft = Math.max(tipHalf + 6, Math.min(areaRect.width - tipHalf - 6, rawLeft));
  const rawTop = Math.max(4, svgRect.top - areaRect.top + d.top * scaleY - 12);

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
  const d = FUNNEL_DATA[index];
  if (!d) return;
  activeBarIndex = index;
  const selection=document.getElementById("trend-selection");
  selection.textContent=d.text;
  selection.hidden=conversion;

  document.querySelectorAll("#funnel-svg .funnel-bar").forEach((bar) => {
    const idx = Number(bar.dataset.index);
    const isDimmed = FUNNEL_DISABLED.includes(idx);
    const isAct = idx === index && !isDimmed;
    bar.classList.toggle("is-active", isAct);
    bar.classList.toggle("is-dimmed", isDimmed);
    bar.setAttribute("aria-pressed", idx===pinnedBarIndex ? "true" : "false");
    bar.setAttribute("tabindex", isDimmed ? "-1" : "0");
    bar.setAttribute("aria-disabled", isDimmed ? "true" : "false");

    const body = bar.querySelector(".bar-body");
    const faceActive = bar.querySelector(".bar-face-active");
    const bevelActive = bar.querySelector(".bar-bevel-active");
    const topCap = bar.querySelector(".bar-top-cap");
    const label = bar.querySelector(".bar-label");

    const targetScaleY = 1;
    const targetOpacity = isDimmed ? 0.16 : (isAct ? 1 : 0.88);
    if (!shouldAnimate || instant) {
      if (hasGsap) {
        gsap.set(body, { scaleY: targetScaleY, opacity: targetOpacity, svgOrigin: `${FUNNEL_DATA[idx].cx} ${BAR_BASELINE}` });
        gsap.set(faceActive, { opacity: isAct ? 1 : 0 });
        gsap.set(bevelActive, { opacity: isAct ? 1 : 0 });
        gsap.set(topCap, { opacity: isAct ? 1 : 0 });
      } else {
        body.style.opacity = String(targetOpacity);
        faceActive.setAttribute("opacity", isAct ? "1" : "0");
        bevelActive.setAttribute("opacity", isAct ? "1" : "0");
        topCap.setAttribute("opacity", isAct ? "1" : "0");
      }
      if (label) {
        label.setAttribute("fill", isDimmed ? "#94a3b8" : (isAct ? "#081021" : "#465469"));
        label.setAttribute("font-weight", isAct ? "700" : "500");
      }
      return;
    }

    gsap.to(body, { scaleY: targetScaleY, opacity: targetOpacity, duration: isAct ? 0.34 : 0.26, ease: "power3.out", svgOrigin: `${FUNNEL_DATA[idx].cx} ${BAR_BASELINE}`, overwrite: "auto" });
    gsap.to(faceActive, { opacity: isAct ? 1 : 0, duration: 0.28, ease: "power2.out", overwrite: "auto" });
    gsap.to(bevelActive, { opacity: isAct ? 1 : 0, duration: 0.28, ease: "power2.out", overwrite: "auto" });
    gsap.to(topCap, { opacity: isAct ? 1 : 0, duration: 0.22, ease: "power2.out", overwrite: "auto" });
    if (label) {
      gsap.to(label, { attr: { fill: isDimmed ? "#94a3b8" : (isAct ? "#081021" : "#64748B") }, duration: 0.2 });
      label.setAttribute("font-weight", isAct ? "700" : "500");
    }
  });

  if (showTooltip && !FUNNEL_DISABLED.includes(index)) {
    positionTooltip(index, instant, true);
  }
}

function animateFunnelBarsRise() {
  if (!shouldAnimate) return;
  const bodies = document.querySelectorAll("#funnel-svg .funnel-bar .bar-body");
  if (!bodies.length) return;
  gsap.fromTo(
    bodies,
    { scaleY: 0.85, svgOrigin: (i) => `${FUNNEL_DATA[i]?.cx ?? 124.3} ${BAR_BASELINE}` },
    {
      scaleY: 1,
      opacity: (i) => (FUNNEL_DISABLED.includes(i) ? 0.16 : (i === Math.min(pinnedBarIndex, FUNNEL_DATA.length - 1) ? 1 : 0.88)),
      duration: 0.42,
      stagger: 0.05,
      ease: "power3.out",
      overwrite: "auto",
    }
  );
}

function buildMonthly3DSVG(bars5, disabledIndices) {
  FUNNEL_DISABLED = disabledIndices;
  const effectivePinned = Math.min(pinnedBarIndex, bars5.length - 1);
  const width=(SVG_W-51)/bars5.length;
  const slots=bars5.map((_,i)=>({x:51+i*width,w:width-21,bevelW:21,hitX:51+i*width,hitW:width}));

  // Use the same five intervals for small and large campaign totals.
  const maxVal = Math.max(5, ...bars5.map((r) => r[1]));
  const step=5*Math.pow(10,Math.floor(Math.log10(maxVal/5)));
  const yCeiling = Math.ceil(maxVal/step)*step;
  const ticks = [0, 1, 2, 3, 4, 5].map((step) => {
    const v = Math.round((yCeiling * (5 - step)) / 5);
    return v === 0 ? "0" : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v);
  });

  FUNNEL_DATA = bars5.map(([month, views, taps, inq], i) => {
    const slot = slots[i];
    const top = +(BAR_BASELINE - (views / yCeiling) * 250).toFixed(1);
    const h = +(BAR_BASELINE - top).toFixed(1);
    const nextViews = views ? bars5[i + 1]?.[1] ?? Math.max(0, Math.round(views * 0.92)) : 0;
    const nextTop = +(BAR_BASELINE - (nextViews / yCeiling) * 250).toFixed(1);
    return {
      month: month.toUpperCase(),
      rawMonth: month,
      views,
      taps,
      inq,
      cx: +(slot.x + slot.w / 2).toFixed(1),
      top,
      h,
      nextTop,
      noRuns:bars5[i].noRuns,
      text: bars5[i].noRuns?month+" · No measured runs started":`${month} · ${views.toLocaleString("en-IN")} views · ${taps} clicks · ${inq} leads`,
    };
  });

  const barsMarkup = FUNNEL_DATA.map((d, i) => {
    const slot = slots[i];
    const xEnd = +(slot.x + slot.w).toFixed(2);
    const bEnd = +(xEnd + slot.bevelW).toFixed(2);
    const bevelPath = `M${xEnd} ${d.top}L${bEnd} ${d.nextTop}V${BAR_BASELINE}H${xEnd}V${d.top}Z`;
    const isAct = i === effectivePinned && !FUNNEL_DISABLED.includes(i);
    const isDim = FUNNEL_DISABLED.includes(i);
    return `
      <g class="funnel-bar${isAct ? " is-active" : ""}${isDim ? " is-dimmed" : ""}" data-index="${i}" data-month="${d.month}" tabindex="${isDim ? "-1" : "0"}" role="button" aria-pressed="${isAct ? "true" : "false"}" aria-disabled="${isDim ? "true" : "false"}" aria-label="${d.text}">
        ${d.noRuns?`<text x="${d.cx}" y="240" text-anchor="middle" fill="#657061" font-size="16">—</text>`:""}
        <rect class="bar-hit" x="${slot.hitX}" y="10" width="${slot.hitW}" height="255" fill="transparent" />
        <g class="bar-body" opacity="${isDim ? "0.16" : (isAct ? "1" : "0.88")}">
          <rect class="bar-face-base" x="${slot.x}" y="${d.top}" width="${slot.w}" height="${d.h}" fill="url(#funnel-face-inactive)" />
          <rect class="bar-face-active" x="${slot.x}" y="${d.top}" width="${slot.w}" height="${d.h}" fill="url(#funnel-face-active)" opacity="${isAct ? "1" : "0"}" />
          <path class="bar-bevel-base" d="${bevelPath}" fill="url(#funnel-bevel)" />
          <path class="bar-bevel-active" d="${bevelPath}" fill="url(#funnel-bevel-active)" opacity="${isAct ? "1" : "0"}" />
          <rect class="bar-top-cap" x="${slot.x}" y="${d.top}" width="${slot.w}" height="2.5" fill="#7A951C" opacity="${isAct ? "1" : "0"}" />
        </g>
        <text class="bar-label" x="${d.cx}" y="279" text-anchor="middle" fill="${isDim ? "#94a3b8" : (isAct ? "#081021" : "#465469")}" font-size="${d.month.length > 5 ? "11" : "12.5"}" font-weight="${isAct ? "700" : "500"}">${d.month}</text>
      </g>`;
  }).join("");

  return `
    <div class="funnel-chart-area" id="funnel-chart-area">
      <div class="funnel-tooltip" id="funnel-tooltip" role="tooltip">
        <span id="funnel-tooltip-text">${FUNNEL_DATA[effectivePinned].text}</span>
      </div>
      <svg class="funnel-svg" id="funnel-svg" viewBox="0 0 ${SVG_W} ${SVG_H}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Recorded views by run start month">
        <defs>
          <linearGradient id="funnel-face-inactive" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#BDD327" stop-opacity="0.5" />
            <stop offset="50%" stop-color="#BDD327" stop-opacity="0.3" />
            <stop offset="100%" stop-color="#F3FBDD" stop-opacity="0.2" />
          </linearGradient>
          <linearGradient id="funnel-face-active" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#9BB424" />
            <stop offset="50%" stop-color="#9BB424" stop-opacity="0.6" />
            <stop offset="100%" stop-color="#F3FBDD" stop-opacity="0.2" />
          </linearGradient>
          <linearGradient id="funnel-bevel" x1="1" y1="0.5" x2="0" y2="0.5">
            <stop offset="0%" stop-color="#BDD327" />
            <stop offset="50%" stop-color="#BDD327" stop-opacity="0.45" />
            <stop offset="100%" stop-color="#BDD327" stop-opacity="0.2" />
          </linearGradient>
          <linearGradient id="funnel-bevel-active" x1="1" y1="0.5" x2="0" y2="0.5">
            <stop offset="0%" stop-color="#8FA919" />
            <stop offset="55%" stop-color="#A6C125" stop-opacity="0.7" />
            <stop offset="100%" stop-color="#BDD327" stop-opacity="0.35" />
          </linearGradient>
        </defs>
        <g class="funnel-grid" stroke="#E1E4ED" stroke-linecap="round">
          <line x1="36" y1="10" x2="890" y2="10" stroke-dasharray="4 7" />
          <line x1="36" y1="60" x2="890" y2="60" stroke-dasharray="4 7" />
          <line x1="36" y1="110" x2="890" y2="110" stroke-dasharray="4 7" />
          <line x1="36" y1="160" x2="890" y2="160" stroke-dasharray="4 7" />
          <line x1="36" y1="210" x2="890" y2="210" stroke-dasharray="4 7" />
          <line x1="36" y1="260" x2="890" y2="260" />
          <line x1="51" y1="10" x2="51" y2="260" />
          <line x1="296.3" y1="10" x2="296.3" y2="260" stroke-dasharray="4 7" />
          <line x1="576" y1="10" x2="576" y2="260" stroke-dasharray="4 7" />
          <line x1="855.7" y1="10" x2="855.7" y2="260" stroke-dasharray="4 7" />
        </g>
        <g class="funnel-y-labels" fill="#475467" font-size="12.5" font-weight="400" text-anchor="end">
          <text x="29" y="14">${ticks[0]}</text>
          <text x="29" y="64">${ticks[1]}</text>
          <text x="29" y="114">${ticks[2]}</text>
          <text x="29" y="164">${ticks[3]}</text>
          <text x="29" y="214">${ticks[4]}</text>
          <text x="29" y="264">${ticks[5]}</text>
        </g>
        <g class="funnel-bars" id="funnel-bars">${barsMarkup}</g>
      </svg>
      <div class="axis-y" aria-hidden="true">${ticks.map(t=>`<span>${t}</span>`).join("")}</div>
      <div class="axis-x" aria-hidden="true">${bars5.map(row=>`<span>${row[0]}</span>`).join("")}</div>
    </div>`;
}

function bindFunnelInteractions() {
  const funnelBars = document.querySelectorAll("#funnel-svg .funnel-bar");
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
      showToast(`${FUNNEL_DATA[idx].rawMonth} pinned`);
    });
    bar.addEventListener("keydown", (e) => {
      if (FUNNEL_DISABLED.includes(idx)) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pinnedBarIndex = idx;
        showToast(`${FUNNEL_DATA[idx].rawMonth} pinned`);
        isFunnelHovered = true;
        setActiveBar(idx, { showTooltip: true });
      }
    });
  });
  if (funnelArea) {
    funnelArea.addEventListener("mouseleave", () => {
      isFunnelHovered = false;
      setActiveBar(pinnedBarIndex, { showTooltip: false });
      hideTooltip();
    });
  }
}

window.addEventListener("resize", () => {
  if (!conversion) positionTooltip(activeBarIndex, true, isFunnelHovered);
});

window.refreshFunnelFromCampaigns = function () {
  const plot = document.getElementById("performance-plot");
  const note = document.getElementById("chart-note");
  range.hidden = conversion;
  document.getElementById("trend-context").hidden=conversion;
  document.getElementById("trend-data").hidden=conversion;
  document.getElementById("trend-selection").hidden=conversion;
  appFilter.hidden = false; // App filter stays available in BOTH Trend and Conversion views
  const compact=matchMedia("(max-width: 720px)").matches;
  document.getElementById("performance-title").textContent = conversion ? "Lifetime conversion" : compact ? "By run start month" : "Results by run start month";
  viewToggle.querySelector("span").textContent = compact ? (conversion?"Trend":"Conversion") : (conversion?"View monthly trend":"View conversion");
  viewToggle.setAttribute("aria-label",conversion?"View monthly trend":"View conversion");
  note.classList.toggle("compact-hint",!conversion && appFilter.value==="All Apps" && range.value!=="12");
  plot.className = conversion ? "step-list" : "funnel-svg-wrap";
  if (conversion) {
    const stats = window.computeBuyerFunnelStats(appFilter.value);
    note.textContent = "Lifetime · Includes paused campaigns. Dual-app traffic is estimated. Saves unavailable.";
    const steps = ["views", "taps", "inquiries", "visits"];
    const names=["Views","Clicks","Leads","Visits"];
    plot.innerHTML = steps.map((key, i) => {
      const count = stats[key], previous = stats[steps[i - 1]];
      const share = previous ? (count / previous) * 100 : 0;
      const detail = previous ? share.toFixed(1) + "% of " + names[i - 1].toLowerCase() : "—";
      return `<div><b>${names[i]}</b><strong>${count.toLocaleString("en-IN")}</strong><span>${i ? detail : "Total views"}</span></div>`;
    }).join("");
    return;
  }
  const appMode = appFilter.value || "All Apps";
  const { bars5, tableRows, disabled, label } = getFilteredMonthlySeries(range.value, appMode);
  const measured=tableRows.filter(row=>row[1]!=="—").length;
  plot.classList.remove("short-history");
  document.getElementById("trend-context").textContent=measured+" of "+tableRows.length+" months with measured runs · Through "+displayDate(TODAY_ISO)+(measured<2?". Too little history for a trend.":".")+(appMode==="All Apps"?"":" Dual-app split estimated.");
  note.textContent = appMode+" · "+(range.value==="12"?"Three-month totals":"Select a bar");
  document.querySelector("#trend-data tbody").innerHTML=tableRows.map(([month,...values])=>
    `<tr><th scope="row">${month}</th>${values.map(n=>`<td>${n.toLocaleString("en-IN")}</td>`).join("")}</tr>`).join("");

  const latestDataIdx = bars5.reduce((best, b, i) => (!b.noRuns ? i : best), bars5.length - 1);
  if (!bars5[pinnedBarIndex] || bars5[pinnedBarIndex].noRuns) pinnedBarIndex = latestDataIdx;
  plot.innerHTML = buildMonthly3DSVG(bars5, disabled);
  bindFunnelInteractions();
  setActiveBar(Math.min(pinnedBarIndex, bars5.length - 1), { instant: true, showTooltip: false });
  hideTooltip(true);
  animateFunnelBarsRise();
};

matchMedia("(max-width: 720px)").addEventListener("change",()=>window.refreshFunnelFromCampaigns());
viewToggle.onclick = () => { conversion = !conversion; window.refreshFunnelFromCampaigns(); };
range.onchange=()=>{pinnedBarIndex=99;window.refreshFunnelFromCampaigns();};
appFilter.onchange=window.refreshFunnelFromCampaigns;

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

window.getDonutMode = function () {
  const sel = document.getElementById("donut-range");
  return sel ? sel.value : "placement";
};

let entranceTl;
function playEntrance() {
  if (!shouldAnimate) {
    if (!conversion && document.getElementById("funnel-svg")) {
      setActiveBar(pinnedBarIndex, { instant: true, showTooltip: false });
      hideTooltip(true);
    }
    return;
  }
  if (entranceTl) entranceTl.kill();
  if (document.getElementById("funnel-tooltip")) gsap.set("#funnel-tooltip", { opacity: 0, visibility: "hidden", y: 0 });
  document.querySelectorAll(".kpi-card, .funnel-card, .buyers-card, .package-card, .brand, .navbar-items, .profile-section, .header-title, .search-container").forEach((el) => {
    el.style.opacity = "1";
  });

  entranceTl = gsap.timeline({ defaults: { ease: "power2.out", clearProps: "transform" } });
  if (!conversion && document.querySelectorAll("#funnel-svg .funnel-bar .bar-body").length) {
    entranceTl
      .fromTo("#funnel-svg .funnel-bar .bar-body",
        { scaleY: 0.85, svgOrigin: (i) => `${FUNNEL_DATA[i]?.cx ?? 124.3} ${BAR_BASELINE}` },
        { scaleY: 1, duration: 0.42, stagger: 0.05, ease: "power3.out" }
      )
      .add(() => positionTooltip(pinnedBarIndex, true, false), "-=0.05");
  }
  // When ron-motion.js is not loaded, animate KPI/chart cards here as fallback
  if (!window.__ronMotionActive) {
    entranceTl
      .from(".kpi-card", { y: 10, duration: 0.28, stagger: 0.04 }, 0)
      .from(".funnel-card, .package-card, .buyers-card", { y: 10, duration: 0.28, stagger: 0.04 }, 0.04);
  }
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

document.getElementById("donut-range").addEventListener("change", (e) => {
  if (typeof window.syncDynamicCounts === "function") window.syncDynamicCounts();
  if (shouldAnimate) {
    gsap.fromTo("#donut-svg-host", { rotation: -24, scale: 0.92, opacity: 0.7 }, { rotation: 0, scale: 1, opacity: 1, duration: 0.6, ease: "power3.out" });
  }
  const label = e.target.options[e.target.selectedIndex]?.text || e.target.value;
  showToast(`Net revenue mix: ${label}`);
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

  if (typeof window.syncDynamicCounts === "function") window.syncDynamicCounts();
  const [initialHash,subtab] = (window.location.hash || "").slice(1).split("/");
  const validRoutes = new Set(["requests", "campaigns", "packages", "reports","profile","report-wizard"]);
  if (initialHash==="report-wizard") return restoreWizard();
  if(initialHash==="campaign-editor" && history.state?.returnTo==="requests") {
    const reqId=history.state.requestId;
    history.replaceState({page:"requests",subtab:"review"},"","#requests/review");
    window.switchPage("requests",{fromHistory:true,subtab:"review",reqId});
    window.showToast(PROMO_REQUESTS.some(r=>r.id===reqId) ?
      "Request restored. Review or resume the saved draft." : "This request is no longer in review.",{force:true});
    return;
  }
  if (initialHash==="campaign-detail") {
    const campaign = historyCampaign(history.state?.campaignId);
    if (campaign) return window.switchPage("campaign-detail",{fromHistory:true,campaign});
  }
  if (initialHash.startsWith("campaign-")) {
    history.replaceState({page:"campaigns"},"","#campaigns");
    return window.switchPage("campaigns",{fromHistory:true});
  }
  if (validRoutes.has(initialHash) && typeof window.switchPage === "function") {
    window.switchPage(initialHash, { fromHistory: true,subtab });
    restoreMobileSelection();
  } else {
    playEntrance();
  }
});

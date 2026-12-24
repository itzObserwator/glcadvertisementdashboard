// =====================================================
// Standalone Screens, Modals + Focus Trap, Validation, Reset & Persistence
// =====================================================

const BLANK_DRAFT = () => ({
  name: "", landId: "", owner: "", type: "Landowner Paid",
  apps: ["User App", "Agent App"], slot: "Home Banner", zone: "Hyderabad +50km",
  baseFee: 18000, startDate: "2026-12-23", endDate: "2027-01-06",
  payStatus: "Pending Payment", invoice: `INV-2026-${Math.floor(420 + Math.random() * 500)}`,
  headline: "", creativeImg: "./assets/creative-sunset.png", isCustomImg: false,
});

const flowState = {
  editorMode: "create",
  editorReturnTo: "campaigns",
  editCampaign: null,
  sourceRequestId: null,
  detailCampaign: null,
  detailTrendMode: "daily",
  detailActiveBar: 6,
  previewMode: "both",
  draft: BLANK_DRAFT(),
  wizardStep: 1,
  wizardEditIdx: null,
  wizardLens: "custom",
  wizardYear: 2026,
  wizardMonthIdx: 11,
  wizardDay: 31,
  wizardStart: "2026-12-01",
  wizardEnd: "2026-12-31",
  wizardCalTarget: "end",
  editorDirty: false,
  isPublishing: false,
  committedRequestIds: new Set(),
  wizardMetrics: new Set(["Total Revenue (INR)", "User App Views"]),
  wizardFormat: "PDF",
  wizardEmail: "yashwant.singh@glc.in",
  editingEmail: false,
};

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// -------------------- MODAL FOCUS TRAP & RESTORATION --------------------
let lastFocusedEl = null;
function openModal(id) {
  lastFocusedEl = document.activeElement;
  const el = document.getElementById(id);
  el.classList.remove("hidden");
  const focusable = el.querySelector("button, input, select, [tabindex='0']");
  if (focusable) focusable.focus();
}
let activeConfirmOnDone = null;

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el || el.classList.contains("hidden")) return;
  el.classList.add("hidden");
  if (lastFocusedEl && typeof lastFocusedEl.focus === "function") lastFocusedEl.focus();
  lastFocusedEl = null;
  if (id === "confirm-overlay" && activeConfirmOnDone) {
    const cb = activeConfirmOnDone;
    activeConfirmOnDone = null;
    cb();
  }
}
function closeAllOverlays() {
  ["confirm-overlay", "reject-modal", "renew-modal", "invoice-modal", "delete-modal", "pw-modal", "logout-modal", "changes-modal", "billing-confirm-modal", "dirty-exit-modal", "notif-popover"].forEach(closeModal);
  if (pageState.openMenuId) {
    pageState.openMenuId = null;
    if (pageState.currentPage === "campaigns") renderCampaignsPage();
  }
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeAllOverlays(); return; }
  if (e.key === "Tab") {
    const open = ["confirm-overlay", "reject-modal", "renew-modal", "invoice-modal", "delete-modal", "pw-modal", "logout-modal", "changes-modal", "billing-confirm-modal", "dirty-exit-modal"]
      .map((id) => document.getElementById(id)).find((el) => el && !el.classList.contains("hidden"));
    if (!open) return;
    const focusables = [...open.querySelectorAll("button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex='0']")];
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

["confirm-overlay", "reject-modal", "renew-modal", "invoice-modal", "delete-modal", "pw-modal", "logout-modal", "changes-modal", "billing-confirm-modal", "dirty-exit-modal"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener("click", (e) => { if (e.target === el) closeModal(id); });
});

// Wire static data-goto buttons (replaces inline onclick!)
document.querySelectorAll("[data-goto]").forEach((btn) => {
  btn.addEventListener("click", () => window.switchPage(btn.dataset.goto));
});

function setChromeVisible(visible) {
  document.querySelector(".navbar").classList.toggle("hidden", !visible);
  document.getElementById("main-header-bar").classList.toggle("hidden", !visible);
}

const _baseSwitch = window.switchPage;
window.switchPage = function (page, opts = {}) {
  const search = document.getElementById("search-input");
  if (SEARCH_PLACEHOLDERS[page]) search.setAttribute("aria-label", SEARCH_PLACEHOLDERS[page]);
  const standalone = new Set(["profile", "campaign-detail", "campaign-editor", "campaign-preview"]);
  setChromeVisible(!standalone.has(page));
  document.getElementById("notif-popover").classList.add("hidden");

  if (standalone.has(page)) {
    document.querySelectorAll(".page-view").forEach((v) => v.classList.toggle("active", v.id === `page-${page}`));
    if (page === "campaign-detail") renderCampaignDetail(opts.campaign);
    if (page === "campaign-editor") renderCampaignEditor(opts.mode || "create", opts.campaign, opts.resetDraft, opts.returnTo, Boolean(opts.keepDraft));
    if (page === "campaign-preview") renderCampaignPreview();
    if (window.shouldAnimate) gsap.fromTo(`#page-${page}`, { y: 8 }, { y: 0, duration: 0.24, ease: "power2.out", clearProps: "transform" });
    const h = document.querySelector(`#page-${page} h1, #page-${page} h2`);
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  if (page === "report-wizard") {
    document.querySelectorAll(".page-view").forEach((v) => v.classList.toggle("active", v.id === "page-report-wizard"));
    document.querySelectorAll(".nav-item").forEach((btn) => btn.classList.toggle("active", btn.dataset.nav === "reports"));
    document.getElementById("main-header-bar").classList.add("hidden");
    renderReportWizard();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  _baseSwitch(page, opts);
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.prefillAndOpenEditor = function (req) {
  flowState.sourceRequestId = req.id;
  flowState.draft = {
    name: req.property, landId: req.landId, owner: req.owner, type: "Landowner Paid",
    apps: [...req.apps], slot: req.slot, zone: `${req.zone} Zone`, baseFee: req.baseFee,
    startDate: "2026-12-23", endDate: req.days === 7 ? "2026-12-30" : "2027-01-06",
    payStatus: req.payStatus, invoice: req.invoice, headline: req.headline,
    creativeImg: req.creativeImg || "./assets/creative-sunset.png", isCustomImg: false,
  };
  window.switchPage("campaign-editor", { mode: "create", resetDraft: false, returnTo: "requests" });
};

window.openReportWizardForEdit = function (idx, rep) {
  flowState.wizardEditIdx = idx;
  flowState.wizardStep = 1;
  flowState.editingEmail = false;
  if (rep) {
    flowState.wizardFormat = rep.format || "PDF";
    flowState.wizardEmail = rep.email || adminProfile.email;
    flowState.wizardMetrics = new Set(rep.metrics || ["Total Revenue (INR)"]);
    if (rep.startDate) flowState.wizardStart = rep.startDate;
    if (rep.endDate) flowState.wizardEnd = rep.endDate;
  } else {
    flowState.wizardFormat = "PDF";
    flowState.wizardEmail = adminProfile.email;
    flowState.wizardMetrics = new Set(["Total Revenue (INR)", "User App Views"]);
    flowState.wizardStart = "2026-12-01";
    flowState.wizardEnd = "2026-12-31";
  }
  const endParts = flowState.wizardEnd.split("-").map(Number);
  if (endParts.length === 3 && endParts[0]) {
    flowState.wizardYear = endParts[0];
    flowState.wizardMonthIdx = endParts[1] - 1;
    flowState.wizardDay = endParts[2];
  }
  window.switchPage("report-wizard");
};

window.toggleCampaignPause = function (c) {
  if (c.status === "Draft" || c.status === "Scheduled") {
    window.showToast(`Cannot pause/resume a ${c.status} campaign.`);
    return;
  }
  if (c.status === "Paused") {
    if (c.payStatus === "Pending Payment" || c.startDate > window.TODAY_ISO) {
      c.status = "Scheduled";
      c.daysLeft = c.payStatus === "Pending Payment" ? "Awaiting payment" : `Starts ${c.startDate}`;
    } else {
      c.status = "Live";
      c.daysLeft = `Active (ends ${c.endDate})`;
    }
  } else {
    c.status = "Paused";
    c.daysLeft = `Paused (ends ${c.endDate})`;
  }
  if (!window.persistState()) return;
  window.syncDynamicCounts();
  window.pushNotification({ title: `Campaign ${c.status}`, tag: c.landId, body: `"${c.name}" is now ${c.status}.`, nav: "campaigns", ref: c.id });
  window.showToast(`${c.name} is now ${c.status}`);
};

// -------------------- MODALS --------------------
window.openConfirmation = function ({ title, message, onDone }) {
  activeConfirmOnDone = onDone || null;
  document.getElementById("confirm-title").textContent = title;
  document.getElementById("confirm-msg").textContent = message;
  openModal("confirm-overlay");
  if (window.shouldAnimate) gsap.fromTo(".confirm-card", { scale: 0.94 }, { scale: 1, duration: 0.24, ease: "back.out(1.6)", clearProps: "transform" });
  document.getElementById("confirm-done-btn").onclick = () => closeModal("confirm-overlay");
};

let changesCb = null;
window.openChangesModal = function (req, onSubmit) {
  changesCb = onSubmit;
  document.getElementById("changes-subtitle").textContent = `Requesting revision on ${req.id} (${req.property} · ${req.owner})`;
  const noteEl = document.getElementById("changes-note");
  noteEl.value = req.lastRevisionNote ? req.lastRevisionNote.split(": ").slice(1).join(": ") : "";
  const preview = document.getElementById("changes-preview");
  const updatePrev = () => {
    const rsn = document.getElementById("changes-reason").value;
    preview.textContent = `Message preview to ${req.owner}: "${rsn}${noteEl.value.trim() ? ` — ${noteEl.value.trim()}` : ""}" (simulated in demo).`;
  };
  updatePrev();
  document.getElementById("changes-reason").onchange = updatePrev;
  noteEl.oninput = updatePrev;
  openModal("changes-modal");
};
document.getElementById("changes-cancel").onclick = () => closeModal("changes-modal");
document.getElementById("changes-form").onsubmit = (e) => {
  e.preventDefault();
  const reason = document.getElementById("changes-reason").value;
  const note = document.getElementById("changes-note").value.trim();
  if (!note) return;
  closeModal("changes-modal");
  if (changesCb) changesCb(reason, note);
};

let billingCb = null;
window.openBillingConfirmModal = function ({ title, summary, confirmLabel, onConfirm }) {
  billingCb = onConfirm;
  document.getElementById("billing-confirm-title").textContent = title;
  document.getElementById("billing-confirm-summary").textContent = summary;
  document.getElementById("billing-confirm-submit").textContent = confirmLabel || "Confirm";
  document.getElementById("billing-ref-input").value = "";
  document.getElementById("billing-by-input").value = `${adminProfile.first} ${adminProfile.last}`.trim() || "Admin";
  openModal("billing-confirm-modal");
};
document.getElementById("billing-confirm-cancel").onclick = () => closeModal("billing-confirm-modal");
document.getElementById("billing-confirm-form").onsubmit = (e) => {
  e.preventDefault();
  const ref = document.getElementById("billing-ref-input").value.trim();
  const by = document.getElementById("billing-by-input").value.trim() || "Admin";
  closeModal("billing-confirm-modal");
  if (billingCb) billingCb(ref, by);
};

let deleteCb = null;
window.openDeleteModal = function (name, onConfirm, opts = {}) {
  deleteCb = onConfirm;
  document.getElementById("delete-title").textContent = opts.title || `Delete "${name}"?`;
  document.getElementById("delete-msg").textContent = opts.message || "Removes this placement and any pending renewals. Historical paid revenue is preserved separately for accounting.";
  document.getElementById("delete-confirm").textContent = opts.confirmLabel || "Delete Permanently";
  openModal("delete-modal");
};
document.getElementById("delete-cancel").onclick = () => closeModal("delete-modal");
document.getElementById("delete-confirm").onclick = () => { closeModal("delete-modal"); if (deleteCb) deleteCb(); };

let rejectCb = null;
window.openRejectModal = function (req, onConfirm) {
  rejectCb = onConfirm;
  document.getElementById("reject-subtitle").textContent = `Rejecting ${req.id} (${req.property} by ${req.owner})`;
  document.getElementById("reject-refund-note").classList.toggle("hidden", req.payStatus !== "Paid");
  openModal("reject-modal");
};
document.getElementById("reject-cancel").onclick = () => closeModal("reject-modal");
document.getElementById("reject-form").onsubmit = (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  closeModal("reject-modal");
  if (rejectCb) rejectCb(String(fd.get("reason")), String(fd.get("note")).trim());
  e.target.reset();
  window.showToast("Request rejected & recorded in Rejected tab");
};

let renewTarget = null;
window.openRenewModal = function (camp) {
  if (PAYMENT_QUEUE.some((p) => p.campaignId === camp.id && p.renewDays)) {
    window.showToast(`Renewal quote already pending for "${camp.name}"`);
    window.switchPage("requests", { subtab: "payment" });
    return;
  }
  renewTarget = camp;
  document.getElementById("renew-subtitle").textContent = `Extend "${camp.name}" (${camp.landId}) on ${camp.apps.join(" & ")}`;
  openModal("renew-modal");
};
document.getElementById("renew-cancel").onclick = () => closeModal("renew-modal");
document.getElementById("renew-form").onsubmit = (e) => {
  e.preventDefault();
  const days = Number(document.getElementById("renew-days").value);
  const feeMap = { 7: 10000, 14: 18000, 30: 30000 };
  const base = feeMap[days] || 18000;
  const gst = Math.round(base * 0.18);
  const total = base + gst;
  const inv = `INV-2026-R${Math.floor(100 + Math.random() * 899)}`;
  if (renewTarget) {
    PAYMENT_QUEUE.unshift({
      id: `REN-${renewTarget.landId.slice(-4)}`,
      land: renewTarget.name,
      owner: renewTarget.owner,
      invoice: inv,
      apps: renewTarget.apps.length === 2 ? "Both Apps" : renewTarget.apps[0],
      slot: renewTarget.slot,
      base,
      gst,
      total,
      due: `Renewal (+${days}d) · Due in 3 days`,
      campaignId: renewTarget.id,
      renewDays: days,
    });
    window.persistState();
    window.syncDynamicCounts();
    if (pageState.currentPage === "campaigns") renderCampaignsPage();
    if (pageState.currentPage === "campaign-detail" && flowState.detailCampaign && flowState.detailCampaign.id === renewTarget.id) {
      renderCampaignDetail(renewTarget);
    }
    window.pushNotification({
      title: "Renewal Quote Sent",
      tag: inv,
      body: `₹${total.toLocaleString("en-IN")} quote queued for "${renewTarget.name}" (+${days} days). Campaign extends after payment.`,
      nav: "requests",
      subtab: "payment",
    });
  }
  closeModal("renew-modal");
  window.openConfirmation({
    title: "Renewal Quote Queued!",
    message: `Invoice ${inv} (₹${total.toLocaleString("en-IN")} incl. GST) added to Pending Payment. "${renewTarget ? renewTarget.name : "Campaign"}" will extend by ${days} days once paid.`,
  });
};

let activeInvoice = null;
window.openInvoiceModal = function (inv) {
  activeInvoice = inv;
  document.getElementById("inv-title").textContent = inv.invoice;
  const st = document.getElementById("inv-status");
  st.textContent = inv.status;
  st.className = `pay-status-pill ${inv.status === "Paid" ? "paid" : inv.status === "Pending Payment" ? "pending" : "internal"}`;
  document.getElementById("inv-table").innerHTML = `
    <tr><td>Landowner</td><td style="text-align:right;"><strong>${inv.owner}</strong></td></tr>
    <tr><td>Property</td><td style="text-align:right;">${inv.property}</td></tr>
    <tr><td>Package</td><td style="text-align:right;">${inv.pkg}</td></tr>
    <tr><td>Base Fee</td><td style="text-align:right;">₹${Math.round(inv.base).toLocaleString("en-IN")}</td></tr>
    <tr><td>GST (18%)</td><td style="text-align:right;">₹${Math.round(inv.gst).toLocaleString("en-IN")}</td></tr>
    <tr class="total"><td>Total Amount</td><td style="text-align:right;">₹${Math.round(inv.total).toLocaleString("en-IN")}</td></tr>
  `;
  openModal("invoice-modal");
};
document.getElementById("inv-close").onclick = () => closeModal("invoice-modal");
document.getElementById("inv-download-btn").onclick = () => {
  if (!activeInvoice) return;
  const html = `<!doctype html><html><head><title>${activeInvoice.invoice}</title><style>body{font-family:sans-serif;padding:32px}td{padding:8px;border-bottom:1px solid #ddd}</style></head><body><h1>${activeInvoice.invoice}</h1><p>Green Land Capital · Promotion Invoice</p><table><tr><td>Landowner</td><td>${activeInvoice.owner}</td></tr><tr><td>Property</td><td>${activeInvoice.property}</td></tr><tr><td>Base Fee</td><td>₹${activeInvoice.base}</td></tr><tr><td>GST (18%)</td><td>₹${activeInvoice.gst}</td></tr><tr><td><strong>Total</strong></td><td><strong>₹${activeInvoice.total}</strong></td></tr></table></body></html>`;
  window.downloadFile(`${activeInvoice.invoice}.html`, html, "text/html;charset=utf-8");
  window.showToast(`Downloaded ${activeInvoice.invoice}`);
};

// -------------------- CAMPAIGN DETAILS --------------------
function buildTrendSeries(totalInq, mode) {
  const weights = mode === "daily" ? [4, 6, 5, 7, 6, 6, 8] : [16, 26];
  const labels = mode === "daily" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["W1", "W2"];
  const sumW = weights.reduce((a, b) => a + b, 0);
  if (totalInq === 0) return labels.map((label) => ({ label, val: 0, h: 0 }));
  let used = 0;
  const vals = weights.map((w, i) => {
    if (i === weights.length - 1) return Math.max(0, totalInq - used);
    const v = Math.round((w / sumW) * totalInq);
    used += v;
    return v;
  });
  const maxV = Math.max(1, ...vals);
  return labels.map((label, i) => ({ label, val: vals[i], h: Math.max(16, Math.round((vals[i] / maxV) * 98)) }));
}

function renderCampaignDetail(camp) {
  const c = camp || CAMPAIGNS[0];
  if (!c) { window.switchPage("campaigns"); return; }
  flowState.detailCampaign = c;
  document.getElementById("cd-title").textContent = `${c.name} Analytics`;
  document.getElementById("cd-subtitle").textContent = `Landowner: ${c.owner} · Listing: ${c.landId} · ${c.apps.join(" & ")}`;
  document.getElementById("cd-fee").textContent = c.fee ? `₹${c.fee.toLocaleString("en-IN")}` : "Internal";
  document.getElementById("cd-pay-note").textContent = `${c.payStatus} · ${c.invoice}`;
  document.getElementById("detail-targets").textContent = c.apps.join(" + ");
  document.getElementById("cd-views").textContent = c.viewsNum.toLocaleString("en-IN");
  document.getElementById("cd-inquiries").textContent = String(c.inquiries);
  document.getElementById("cd-duration").textContent = c.duration;
  document.getElementById("cd-days-left").textContent = PAYMENT_QUEUE.some((p) => p.campaignId === c.id && p.renewDays)
    ? `${c.daysLeft} · Renewal quote pending`
    : c.daysLeft;
  document.getElementById("cd-placement-badge").textContent = c.slot.toUpperCase();
  document.getElementById("cd-creative-img").src = c.hero;
  document.getElementById("cd-creative-name").textContent = `${c.name} (${c.landId})`;

  const ctr = c.viewsNum ? ((c.tapsNum / c.viewsNum) * 100).toFixed(1) : "0.0";
  const inqRate = c.tapsNum ? ((c.inquiries / c.tapsNum) * 100).toFixed(1) : "0.0";
  document.getElementById("cd-ctr").textContent = `${ctr}%`;
  document.getElementById("cd-inq-rate").textContent = `${inqRate}%`;
  document.getElementById("cd-app-breakdown-sub").textContent = c.inquiries ? `Estimated split across ${c.inquiries} buyer inquiries (sample data)` : "No buyer inquiries recorded yet";
  document.getElementById("cd-app-breakdown").innerHTML = c.appSplit.map((s) => `<div style="margin-bottom:18px;"><div class="source-row-top"><span>${s.app}</span><span>${s.count} (${s.pct}%)</span></div><div class="source-track"><span style="width:${s.pct}%;background:${s.color};"></span></div></div>`).join("");

  const matched = IN_APP_INQUIRIES.filter((x) => x.campaignId === c.id);
  const cdInqEl = document.getElementById("cd-recent-inquiries");
  cdInqEl.innerHTML = matched.length
    ? matched.map((m) => `<div class="ri-row clickable-row" data-cd-inq="${m.id}" tabindex="0" role="button"><div class="ri-lead"><span class="ri-avatar" style="background:#e9f4d5;">${m.initials}</span><div><strong>${m.name}</strong><div class="buyers-subtitle">${m.email}</div></div></div><span class="app-pill ${m.app === "User App" ? "user" : "agent"}">${m.app}</span><span class="ri-verified">${m.tier.split(" ")[0]}</span></div>`).join("")
    : `<div class="empty-state" style="margin-top:12px;">No buyer inquiries logged for this campaign yet.</div>`;
  cdInqEl.querySelectorAll("[data-cd-inq]").forEach((row) => {
    const go = () => {
      const idx = IN_APP_INQUIRIES.findIndex((x) => x.id === row.dataset.cdInq);
      if (idx >= 0) pageState.selectedInquiry = idx;
      pageState.inqAppFilter = "all";
      window.switchPage("requests", { subtab: "inquiries" });
    };
    row.onclick = go;
    row.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
  });

  document.getElementById("cd-edit-btn").onclick = () => window.switchPage("campaign-editor", { mode: "edit", campaign: c, returnTo: "campaign-detail" });
  document.getElementById("cd-renew-btn").onclick = () => window.openRenewModal(c);
  document.getElementById("cd-invoice-btn").onclick = () => {
    const base = c.baseFee != null ? c.baseFee : Math.round(c.fee / 1.18);
    window.openInvoiceModal({ invoice: c.invoice, owner: c.owner, property: `${c.name} (${c.landId})`, pkg: `${c.slot} · ${c.duration}`, base, gst: c.fee - base, total: c.fee, status: c.payStatus });
  };
  const pauseBtn = document.getElementById("cd-pause-btn");
  const canPauseToggle = c.status === "Live" || c.status === "Expiring Soon" || c.status === "Paused";
  pauseBtn.classList.toggle("hidden", !canPauseToggle);
  pauseBtn.textContent = c.status === "Paused" ? "Resume" : "Pause";
  pauseBtn.onclick = () => {
    window.toggleCampaignPause(c);
    renderCampaignDetail(c);
  };
  document.getElementById("cd-delete-btn").onclick = () => {
    window.openDeleteModal(c.name, () => {
      window.deleteCampaignById(c.id);
      window.showToast(`Deleted "${c.name}"`);
      window.switchPage("campaigns");
    });
  };
  document.getElementById("cd-view-all-inq").onclick = () => window.switchPage("requests", { subtab: "inquiries" });
  renderTrendBars();
}

function renderTrendBars() {
  const c = flowState.detailCampaign || CAMPAIGNS[0];
  const el = document.getElementById("cd-trend-bars");
  if (!c || !c.inquiries) {
    el.style.gridTemplateColumns = "1fr";
    el.innerHTML = `<div class="empty-state" style="width:100%;">No inquiries recorded yet for this campaign.</div>`;
    return;
  }
  const data = buildTrendSeries(c.inquiries, flowState.detailTrendMode);
  if (flowState.detailActiveBar >= data.length) flowState.detailActiveBar = data.length - 1;
  el.style.gridTemplateColumns = `repeat(${data.length}, 1fr)`;
  el.innerHTML = data.map((d, i) => `
    <div class="tbar-col ${i === flowState.detailActiveBar ? "active" : ""}" data-tbar="${i}" tabindex="0" role="button"
      aria-label="${d.val} est. inquiries ${d.label}">
      <div class="tbar-tip" aria-hidden="true">${d.val} est. inquiries</div>
      <div class="tbar" style="height:${d.h}%;"></div><span>${d.label}</span>
    </div>`).join("");
  el.querySelectorAll("[data-tbar]").forEach((b) => {
    const activate = () => {
      flowState.detailActiveBar = Number(b.dataset.tbar);
      el.querySelector(".active")?.classList.remove("active");
      b.classList.add("active");
    };
    b.onclick = activate;
    b.onmouseenter = activate;
    b.onfocus = activate;
    b.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); activate(); } };
  });
}
document.querySelectorAll("[data-trend-mode]").forEach((btn) => {
  btn.onclick = () => { flowState.detailTrendMode = btn.dataset.trendMode; document.querySelectorAll("[data-trend-mode]").forEach((b) => b.classList.toggle("active", b === btn)); renderTrendBars(); };
});

// -------------------- CREATE / EDIT CAMPAIGN --------------------
function datesOverlap(s1, e1, s2, e2) { return Boolean(s1 && e1 && s2 && e2 && s1 <= e2 && s2 <= e1); }

function findSlotConflict() {
  const slot = document.getElementById("ed-slot").value;
  const s = document.getElementById("ed-start").value;
  const e = document.getElementById("ed-end").value;
  if (!s || !e || e < s) return { incomplete: true, conflict: null };
  const conflict = CAMPAIGNS.find((c) => {
    if (flowState.editCampaign && c.id === flowState.editCampaign.id) return false;
    return c.slot === slot && ["Live", "Expiring Soon", "Scheduled"].includes(c.status) && c.apps.some((a) => flowState.draft.apps.includes(a)) && datesOverlap(s, e, c.startDate, c.endDate);
  });
  return { incomplete: false, conflict };
}

function validateEditorForm() {
  const err = document.getElementById("ed-form-error");
  const name = document.getElementById("ed-name").value.trim();
  const landId = document.getElementById("ed-land-id").value.trim();
  const owner = document.getElementById("ed-owner").value.trim();
  const rawFee = document.getElementById("ed-budget").value.trim();
  const fee = Number(rawFee);
  const s = document.getElementById("ed-start").value;
  const e = document.getElementById("ed-end").value;
  const inv = document.getElementById("ed-invoice").value.trim();
  const isInternal = document.getElementById("ed-type").value === "GLC Internal";
  const dupCampInv = !isInternal && inv && CAMPAIGNS.some((c) => c.invoice === inv && (!flowState.editCampaign || c.id !== flowState.editCampaign.id));
  const dupQueueInv = !isInternal && inv && PAYMENT_QUEUE.some((p) => p.invoice === inv && (!flowState.editCampaign || p.campaignId !== flowState.editCampaign.id) && (!flowState.sourceRequestId || p.id !== flowState.sourceRequestId));
  const { conflict } = findSlotConflict();
  const overrideChecked = document.getElementById("ed-conflict-override").checked;
  const overrideReason = document.getElementById("ed-conflict-reason").value.trim();

  let msg = "";
  if (!name) msg = "Campaign / Property Title is required.";
  else if (!landId) msg = "Linked Land Listing ID is required.";
  else if (!owner) msg = "Landowner Name is required.";
  else if (!isInternal && (rawFee === "" || Number.isNaN(fee) || fee <= 0)) msg = "Base Fee must be greater than ₹0 for Landowner Paid promotions.";
  else if (!isInternal && !inv) msg = "Valid Invoice / Payment Reference is required for paid promotions.";
  else if (!isInternal && /^internal$/i.test(inv)) msg = "Paid promotions cannot use the INTERNAL invoice reference.";
  else if (dupCampInv || dupQueueInv) msg = `Invoice number "${inv}" is already used by another ${dupCampInv ? "campaign" : "pending invoice"}.`;
  else if (!s || !e) msg = "Both Start Date and End Date are required.";
  else if (e < s) msg = "End date must be on or after start date.";
  else if (conflict && (!overrideChecked || !overrideReason)) msg = `Resolve slot conflict with "${conflict.name}" or check Override and provide a reason.`;

  document.getElementById("ed-date-error").classList.toggle("hidden", !(s && e && e < s));
  err.textContent = msg;
  err.classList.toggle("hidden", !msg);
  return !msg;
}

function checkSlotConflict() {
  const slot = document.getElementById("ed-slot").value;
  const s = document.getElementById("ed-start").value;
  const e = document.getElementById("ed-end").value;
  const { incomplete, conflict } = findSlotConflict();
  const banner = document.getElementById("slot-status-banner");
  const ovWrap = document.getElementById("conflict-override-wrap");
  const ovReason = document.getElementById("ed-conflict-reason");
  const ovCheck = document.getElementById("ed-conflict-override");
  if (incomplete) {
    banner.className = "slot-status-banner warn";
    banner.textContent = "Select valid Start and End dates to verify slot availability.";
    ovWrap.classList.add("hidden");
    ovReason.classList.add("hidden");
  } else if (conflict) {
    banner.className = "slot-status-banner warn";
    banner.textContent = `⚠ "${conflict.name}" (${conflict.status}) overlaps ${slot} (${conflict.startDate} → ${conflict.endDate}).`;
    ovWrap.classList.remove("hidden");
    ovReason.classList.toggle("hidden", !ovCheck.checked);
  } else {
    banner.className = "slot-status-banner ok";
    banner.textContent = `✓ Slot available on ${flowState.draft.apps.join(" & ")} for ${s} → ${e}.`;
    ovWrap.classList.add("hidden");
    ovReason.classList.add("hidden");
    ovCheck.checked = false;
  }
}

function updateEditorSummary() {
  const preview = document.getElementById("ed-live-image");
  if (preview.getAttribute("src") !== flowState.draft.creativeImg) preview.src = flowState.draft.creativeImg;
  document.getElementById("ed-live-headline").textContent =
    document.getElementById("ed-headline").value.trim() || document.getElementById("ed-name").value.trim() || "Ad preview";
  const budgetEl = document.getElementById("ed-budget");
  const invEl = document.getElementById("ed-invoice");
  const payEl = document.getElementById("ed-pay-status");
  const isInternal = document.getElementById("ed-type").value === "GLC Internal";
  invEl.disabled = isInternal;
  payEl.disabled = isInternal;
  budgetEl.disabled = isInternal;
  if (isInternal) {
    payEl.value = "Waived (Internal)";
    invEl.value = "INTERNAL";
    budgetEl.value = "0";
  } else if (payEl.value === "Waived (Internal)") {
    payEl.value = "Pending Payment";
    if (invEl.value === "INTERNAL") invEl.value = `INV-2026-${Math.floor(420 + Math.random() * 500)}`;
  }
  const base = isInternal ? 0 : Math.max(0, Number(budgetEl.value) || 0);
  const gst = isInternal ? 0 : Math.round(base * 0.18);
  const total = isInternal ? 0 : base + gst;

  document.getElementById("ed-sum-apps").textContent = flowState.draft.apps.join(", ") || "None";
  document.getElementById("ed-sum-slot").textContent = document.getElementById("ed-slot").value;
  document.getElementById("ed-sum-base").textContent = isInternal ? "₹0" : `₹${base.toLocaleString("en-IN")}`;
  document.getElementById("ed-sum-gst").textContent = `₹${gst.toLocaleString("en-IN")}`;
  document.getElementById("ed-summary-budget").textContent = `₹${total.toLocaleString("en-IN")}`;
  const sp = document.getElementById("ed-sum-pay");
  sp.textContent = payEl.value;
  sp.className = `pay-status-pill ${payEl.value === "Paid" ? "paid" : payEl.value === "Pending Payment" ? "pending" : "internal"}`;
  checkSlotConflict();
}

function syncPackageTileHighlight(baseFee) {
  const matchMap = { 10000: "10000", 18000: "18000", 30000: "30000" };
  const target = matchMap[baseFee] || "custom";
  document.querySelectorAll("[data-pkg-price]").forEach((t) => {
    const isCustom = t.querySelector("strong").textContent === "Custom";
    t.classList.toggle("selected", target === "custom" ? isCustom : t.dataset.pkgPrice === target && !isCustom);
  });
}

function renderCampaignEditor(mode, camp, resetDraft = false, returnTo = null, keepDraft = false) {
  flowState.editorMode = mode;
  flowState.editCampaign = mode === "edit" ? camp : null;
  if (returnTo) flowState.editorReturnTo = returnTo;
  if (!keepDraft) {
    if (mode === "create" && resetDraft) { flowState.draft = BLANK_DRAFT(); flowState.sourceRequestId = null; }
    if (mode === "edit" && camp) {
      flowState.sourceRequestId = null;
      flowState.draft = {
        name: camp.name, landId: camp.landId, owner: camp.owner, type: camp.type,
        apps: [...camp.apps], slot: camp.slot, zone: camp.zone, baseFee: camp.baseFee != null ? camp.baseFee : Math.round(camp.fee / 1.18),
        startDate: camp.startDate, endDate: camp.endDate, payStatus: camp.payStatus,
        invoice: camp.invoice, headline: camp.headline, creativeImg: camp.hero, isCustomImg: false,
      };
    }
    flowState.editorDirty = false;
  }
  document.getElementById("editor-heading").textContent = mode === "edit" ? "Edit campaign" : "New campaign";
  const d = flowState.draft;
  document.getElementById("ed-name").value = d.name;
  document.getElementById("ed-land-id").value = d.landId;
  document.getElementById("ed-owner").value = d.owner;
  document.getElementById("ed-type").value = d.type;
  document.getElementById("ed-slot").value = d.slot;
  document.getElementById("ed-location").value = d.zone;
  document.getElementById("ed-budget").value = d.baseFee;
  document.getElementById("ed-start").value = d.startDate;
  document.getElementById("ed-end").value = d.endDate;
  document.getElementById("ed-pay-status").value = d.payStatus;
  document.getElementById("ed-invoice").value = d.invoice;
  document.getElementById("ed-headline").value = d.headline;
  document.getElementById("ed-creative-thumb").src = d.creativeImg;
  document.getElementById("ed-file-input").value = "";
  document.getElementById("ed-upload-label").textContent = d.isCustomImg ? "Custom image uploaded (click to replace)" : "Upload Banner or Listing Photo";
  document.getElementById("ed-remove-creative").classList.toggle("hidden", !d.isCustomImg);
  document.getElementById("ed-form-error").classList.add("hidden");
  document.querySelectorAll("[data-app-target]").forEach((t) => {
    const sel = d.apps.includes(t.dataset.appTarget);
    t.classList.toggle("selected", sel);
    t.setAttribute("aria-pressed", sel ? "true" : "false");
  });
  syncPackageTileHighlight(d.baseFee);
  updateEditorSummary();
}

function exitEditorTarget() {
  flowState.editorDirty = false;
  if (flowState.editorReturnTo === "campaign-detail" && flowState.editCampaign) {
    window.switchPage("campaign-detail", { campaign: flowState.editCampaign });
  } else if (flowState.editorReturnTo === "requests") {
    window.switchPage("requests", { subtab: "review" });
  } else {
    window.switchPage("campaigns");
  }
}

function goBackFromEditor() {
  if (flowState.editorDirty) { openModal("dirty-exit-modal"); return; }
  exitEditorTarget();
}
document.getElementById("ed-back-btn").onclick = goBackFromEditor;
document.getElementById("ed-cancel-btn").onclick = goBackFromEditor;
document.getElementById("dirty-continue-btn").onclick = () => closeModal("dirty-exit-modal");
document.getElementById("dirty-discard-btn").onclick = () => { closeModal("dirty-exit-modal"); exitEditorTarget(); };
document.getElementById("dirty-save-btn").onclick = () => {
  closeModal("dirty-exit-modal");
  syncDraft();
  // Never overwrite an active Live campaign with partial unvalidated edits — save a separate Draft copy!
  if (flowState.editorMode === "edit" && flowState.editCampaign && flowState.editCampaign.status === "Live") {
    const prevMode = flowState.editorMode;
    const prevCamp = flowState.editCampaign;
    flowState.editorMode = "create";
    flowState.editCampaign = null;
    flowState.draft.name = `${flowState.draft.name || prevCamp.name} (Draft Copy)`;
    const ok = saveCampaignFromDraft("Draft", true);
    flowState.editorMode = prevMode;
    flowState.editCampaign = prevCamp;
    if (ok) {
      window.showToast("Saved separate Draft copy (Live campaign untouched)");
      exitEditorTarget();
    }
    return;
  }
  if (saveCampaignFromDraft(flowState.editorMode === "edit" && flowState.editCampaign ? flowState.editCampaign.status : "Draft", true)) {
    window.showToast("Saved draft");
    exitEditorTarget();
  }
};

function syncDraft() {
  flowState.draft.name = document.getElementById("ed-name").value.trim();
  flowState.draft.landId = document.getElementById("ed-land-id").value.trim();
  flowState.draft.owner = document.getElementById("ed-owner").value.trim();
  flowState.draft.type = document.getElementById("ed-type").value;
  flowState.draft.slot = document.getElementById("ed-slot").value;
  flowState.draft.zone = document.getElementById("ed-location").value;
  flowState.draft.baseFee = Number(document.getElementById("ed-budget").value) || 0;
  flowState.draft.startDate = document.getElementById("ed-start").value;
  flowState.draft.endDate = document.getElementById("ed-end").value;
  flowState.draft.payStatus = document.getElementById("ed-pay-status").value;
  const rawInv = document.getElementById("ed-invoice").value.trim();
  flowState.draft.invoice = flowState.draft.type === "GLC Internal" ? "INTERNAL" : rawInv;
  flowState.draft.headline = document.getElementById("ed-headline").value.trim() || flowState.draft.name;
}

function computeTargetStatusForSave() {
  const d = flowState.draft;
  if (flowState.editorMode === "edit" && flowState.editCampaign) {
    if (d.payStatus === "Pending Payment" && flowState.editCampaign.status === "Live") return "Scheduled";
    return flowState.editCampaign.status;
  }
  if (d.payStatus === "Pending Payment") return "Scheduled";
  if (d.startDate && d.startDate > window.TODAY_ISO) return "Scheduled";
  return "Live";
}

function saveCampaignFromDraft(targetStatus, isPartialDraft = false) {
  const d = flowState.draft;
  const total = d.type === "GLC Internal" ? 0 : Math.round(d.baseFee * 1.18);
  const diffDays = d.startDate && d.endDate ? Math.max(1, Math.round((new Date(d.endDate) - new Date(d.startDate)) / 86400000) || 14) : 14;
  const campId = flowState.editorMode === "edit" && flowState.editCampaign ? flowState.editCampaign.id : "camp-" + Date.now();
  const invVal = d.type === "GLC Internal" ? "INTERNAL" : (d.invoice || (isPartialDraft ? `DRAFT-${Date.now().toString().slice(-4)}` : ""));

  if (!isPartialDraft) {
    if (flowState.editorMode === "edit" && flowState.editCampaign) {
      const oldInv = flowState.editCampaign.invoice;
      if (oldInv && oldInv !== invVal) {
        PAYMENT_QUEUE = PAYMENT_QUEUE.filter((p) => p.invoice !== oldInv);
        paidInvoices = paidInvoices.filter((p) => p.invoice !== oldInv);
      }
    }
    if (d.payStatus === "Paid") {
      PAYMENT_QUEUE = PAYMENT_QUEUE.filter((p) => p.invoice !== invVal);
      paidInvoices = paidInvoices.filter((p) => p.invoice !== invVal);
    } else if (d.payStatus === "Pending Payment" && d.type !== "GLC Internal" && total > 0) {
      const existingRow = PAYMENT_QUEUE.find((p) => p.invoice === invVal || p.campaignId === campId);
      const billingPatch = {
        campaignId: campId,
        land: d.name || "Untitled Promotion",
        owner: d.owner || "—",
        invoice: invVal,
        apps: d.apps.length === 2 ? "Both Apps" : d.apps[0],
        slot: d.slot,
        base: d.baseFee,
        gst: total - d.baseFee,
        total,
      };
      if (existingRow) Object.assign(existingRow, billingPatch);
      else PAYMENT_QUEUE.unshift({ id: d.landId || "CAMP", ...billingPatch, due: "Awaiting payment" });
    }
  }

  if (flowState.editorMode === "edit" && flowState.editCampaign) {
    Object.assign(flowState.editCampaign, {
      name: d.name || "Untitled Draft", landId: d.landId, owner: d.owner, type: d.type, apps: [...d.apps], slot: d.slot,
      zone: d.zone, baseFee: d.baseFee, fee: total, payStatus: d.payStatus, invoice: invVal,
      startDate: d.startDate, endDate: d.endDate, duration: `${diffDays} Days`,
      daysLeft: targetStatus === "Paused" ? `Paused (ends ${d.endDate})` : targetStatus === "Scheduled" ? (d.payStatus === "Pending Payment" ? "Awaiting payment" : `Starts ${d.startDate}`) : `${diffDays} days remaining`,
      headline: d.headline, hero: d.creativeImg, thumb: d.creativeImg, status: targetStatus,
      appSplit: window.computeAppSplit(d.apps, flowState.editCampaign.inquiries || 0),
    });
  } else {
    CAMPAIGNS.unshift({
      id: campId, name: d.name || "Untitled Draft", landId: d.landId || "TBD", owner: d.owner || "TBD", type: d.type,
      apps: [...d.apps], slot: d.slot, thumb: d.creativeImg, hero: d.creativeImg, headline: d.headline || d.name || "Draft promotion",
      status: targetStatus, payStatus: d.payStatus, baseFee: d.baseFee, fee: total, invoice: invVal,
      duration: `${diffDays} Days`, daysLeft: targetStatus === "Live" ? `${diffDays} days remaining` : targetStatus === "Scheduled" ? (d.payStatus === "Pending Payment" ? "Awaiting payment" : `Starts ${d.startDate}`) : targetStatus,
      startDate: d.startDate, endDate: d.endDate, zone: d.zone, viewsNum: 0, tapsNum: 0, inquiries: 0,
      appSplit: window.computeAppSplit(d.apps, 0),
      funnel: [{ label: "Views", val: "0", pct: 2, color: "#3d4a0d" }, { label: "Taps", val: "0", pct: 2, color: "#bdd327" }, { label: "Inquiries", val: "0", pct: 2, color: "#3d4a0d" }, { label: "Visits", val: "0", pct: 2, color: "#bdd327" }],
    });
    if (!isPartialDraft && flowState.sourceRequestId) {
      flowState.committedRequestIds.add(flowState.sourceRequestId);
      PROMO_REQUESTS = PROMO_REQUESTS.filter((r) => r.id !== flowState.sourceRequestId);
      flowState.sourceRequestId = null;
    }
  }
  const ok = window.persistState();
  if (ok) {
    flowState.editorDirty = false;
    window.syncDynamicCounts();
  }
  return ok;
}

const MAX_IMG_BYTES = 1.5 * 1024 * 1024; // 1.5 MB limit for localStorage persistence
function validateImageFile(file) {
  if (!file.type || !file.type.startsWith("image/")) {
    window.showToast("Please select a valid image file (JPG, PNG, or WebP).");
    return false;
  }
  if (file.size > MAX_IMG_BYTES) {
    window.showToast("Image must be 1.5 MB or smaller to save locally.");
    return false;
  }
  return true;
}

document.getElementById("ed-file-input").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!validateImageFile(file)) { e.target.value = ""; return; }
  const reader = new FileReader();
  reader.onload = () => {
    flowState.draft.creativeImg = reader.result;
    flowState.draft.isCustomImg = true;
    document.getElementById("ed-creative-thumb").src = reader.result;
    document.getElementById("ed-upload-label").textContent = `Uploaded: ${file.name}`;
    document.getElementById("ed-remove-creative").classList.remove("hidden");
    updateEditorSummary();
    window.showToast(`Loaded "${file.name}"`);
  };
  reader.readAsDataURL(file);
});

document.getElementById("ed-remove-creative").onclick = () => {
  flowState.draft.creativeImg = "./assets/creative-sunset.png";
  flowState.draft.isCustomImg = false;
  document.getElementById("ed-creative-thumb").src = flowState.draft.creativeImg;
  document.getElementById("ed-file-input").value = "";
  document.getElementById("ed-upload-label").textContent = "Upload Banner or Listing Photo";
  document.getElementById("ed-remove-creative").classList.add("hidden");
  updateEditorSummary();
  window.showToast("Creative reset to default image");
};

document.querySelectorAll("[data-app-target]").forEach((tile) => {
  tile.onclick = () => {
    const a = tile.dataset.appTarget;
    if (flowState.draft.apps.includes(a)) {
      if (flowState.draft.apps.length === 1) { window.showToast("Select at least one GLC app"); return; }
      flowState.draft.apps = flowState.draft.apps.filter((x) => x !== a);
    } else flowState.draft.apps.push(a);
    const sel = flowState.draft.apps.includes(a);
    tile.classList.toggle("selected", sel);
    tile.setAttribute("aria-pressed", sel ? "true" : "false");
    flowState.editorDirty = true;
    updateEditorSummary();
  };
});

document.querySelectorAll("[data-pkg-price]").forEach((tile) => {
  tile.onclick = () => {
    const isCustom = tile.querySelector("strong").textContent === "Custom";
    document.querySelectorAll("[data-pkg-price]").forEach((t) => { t.classList.remove("selected"); t.setAttribute("aria-pressed", "false"); });
    tile.classList.add("selected");
    tile.setAttribute("aria-pressed", "true");
    if (!isCustom) {
      document.getElementById("ed-budget").value = tile.dataset.pkgPrice;
      const days = Number(tile.dataset.pkgDays) || 14;
      const st = new Date(document.getElementById("ed-start").value || window.TODAY_ISO);
      st.setDate(st.getDate() + days);
      document.getElementById("ed-end").value = st.toISOString().slice(0, 10);
    }
    flowState.editorDirty = true;
    updateEditorSummary();
  };
});

["ed-name", "ed-land-id", "ed-owner", "ed-budget", "ed-invoice", "ed-slot", "ed-location", "ed-type", "ed-pay-status", "ed-start", "ed-end", "ed-headline", "ed-conflict-override", "ed-conflict-reason"].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("input", () => { flowState.editorDirty = true; updateEditorSummary(); document.getElementById("ed-form-error").classList.add("hidden"); });
  el.addEventListener("change", () => { flowState.editorDirty = true; updateEditorSummary(); });
});

document.getElementById("ed-preview-btn").onclick = () => {
  if (!validateEditorForm()) return;
  syncDraft();
  window.switchPage("campaign-preview");
};
document.getElementById("ed-draft-btn").onclick = () => {
  syncDraft();
  if (flowState.editorMode === "edit" && flowState.editCampaign && flowState.editCampaign.status === "Live") {
    window.openDeleteModal("", () => {
      if (saveCampaignFromDraft("Draft", true)) {
        window.showToast(`Moved "${flowState.draft.name}" to Draft`);
        window.switchPage("campaigns");
      }
    }, {
      title: "Unpublish Live Campaign to Draft?",
      message: "Saving as Draft will hide this live promotion from the GLC User & Agent Apps without deleting billing history.",
      confirmLabel: "Move to Draft",
    });
    return;
  }
  if (saveCampaignFromDraft("Draft", true)) {
    window.showToast(`Saved "${flowState.draft.name || "Untitled Draft"}" as Draft (no billing changes applied)`);
    window.switchPage("campaigns");
  }
};

// -------------------- DUAL IN-APP PREVIEW --------------------
function phoneMockupHTML(kind, d) {
  const isAgent = kind === "agent";
  return `<div class="phone-frame"><div class="phone-screen"><div class="phone-notch"></div><div class="phone-appbar"><span>${isAgent ? "GLC Agent App" : "GLC User App"}</span><span style="font-size:10px;color:#64748b;">${d.slot}</span></div><div class="phone-ad-card"><div class="phone-ad-media"><img src="${d.creativeImg}" alt="${d.name}" /><span class="phone-sponsored-tag">PROMOTED · ${isAgent ? "AGENT DEAL" : "FEATURED LAND"}</span></div><div class="phone-ad-body"><strong>${d.name}</strong><p>${d.headline}</p>${isAgent ? `<div class="phone-agent-meta"><span>ID: ${d.landId}</span><span>Owner: ${d.owner}</span></div>` : `<div style="font-size:10px;color:#64748b;">${d.zone} · Listing ${d.landId}</div>`}<button type="button" class="phone-ad-cta">${isAgent ? "Share With Buyer / Log Lead" : "View Plot & Request Callback"}</button></div></div><div class="phone-skeleton"><div class="phone-skel-bar" style="width:55%;"></div><div class="phone-skel-bar" style="width:88%;"></div><div class="phone-skel-bar" style="width:70%;"></div></div><div class="phone-skeleton"><div class="phone-skel-bar" style="width:45%;"></div><div class="phone-skel-bar" style="width:82%;"></div></div></div></div>`;
}
function renderPhoneStage() {
  const d = flowState.draft;
  const hasUser = d.apps.includes("User App");
  const hasAgent = d.apps.includes("Agent App");
  document.querySelectorAll("[data-pv-mode]").forEach((btn) => {
    const m = btn.dataset.pvMode;
    const disabled = (m === "user" && !hasUser) || (m === "agent" && !hasAgent);
    btn.disabled = disabled;
    const isAct = m === flowState.previewMode;
    btn.classList.toggle("active", isAct);
    btn.setAttribute("aria-selected", isAct ? "true" : "false");
  });
  const showUser = flowState.previewMode === "both" ? hasUser : (flowState.previewMode === "user" && hasUser);
  const showAgent = flowState.previewMode === "both" ? hasAgent : (flowState.previewMode === "agent" && hasAgent);
  const html = (showUser ? phoneMockupHTML("user", d) : "") + (showAgent ? phoneMockupHTML("agent", d) : "");
  document.getElementById("phone-stage").innerHTML = html || `<div class="empty-state">Selected app is not targeted by this campaign.</div>`;
}
function renderCampaignPreview() {
  const d = flowState.draft;
  if (flowState.previewMode === "user" && !d.apps.includes("User App")) flowState.previewMode = "both";
  if (flowState.previewMode === "agent" && !d.apps.includes("Agent App")) flowState.previewMode = "both";
  const total = d.type === "GLC Internal" ? 0 : Math.round(d.baseFee * 1.18);
  document.getElementById("pv-name").textContent = d.name;
  document.getElementById("pv-land-id").textContent = d.landId;
  document.getElementById("pv-owner").textContent = d.owner;
  document.getElementById("pv-apps").innerHTML = d.apps.map((a) => `<span class="app-pill ${a === "User App" ? "user" : "agent"}">${a}</span>`).join("");
  document.getElementById("pv-slot").textContent = `${d.slot} · ${d.zone}`;
  document.getElementById("pv-dates").textContent = `${d.startDate} → ${d.endDate}`;
  document.getElementById("pv-budget").textContent = `₹${total.toLocaleString("en-IN")}`;
  const ps = document.getElementById("pv-pay-status");
  ps.textContent = d.payStatus;
  ps.className = `pay-status-pill ${d.payStatus === "Paid" ? "paid" : d.payStatus === "Pending Payment" ? "pending" : "internal"}`;
  document.getElementById("pv-inv").textContent = d.invoice;
  const resultingStatus = computeTargetStatusForSave();
  document.getElementById("pv-foot-note").textContent = `● Resulting status: ${resultingStatus} (${d.startDate} → ${d.endDate}) · Exclusive to GLC User & Agent App.`;
  const launchBtn = document.getElementById("pv-launch-btn");
  launchBtn.disabled = false;
  launchBtn.textContent = flowState.editorMode === "edit" ? `Save changes (${resultingStatus})` : resultingStatus === "Live" ? "Publish now" : "Schedule campaign";
  renderPhoneStage();
}

const backToEd = () => window.switchPage("campaign-editor", { mode: flowState.editorMode, campaign: flowState.editCampaign, resetDraft: false, keepDraft: true });
document.getElementById("pv-back-btn").onclick = backToEd;
document.getElementById("pv-edit-btn").onclick = backToEd;

document.querySelectorAll("[data-pv-mode]").forEach((btn) => {
  btn.onclick = () => { if (btn.disabled) return; flowState.previewMode = btn.dataset.pvMode; renderPhoneStage(); };
});
document.getElementById("pv-launch-btn").onclick = () => {
  if (flowState.isPublishing) return;
  if (flowState.sourceRequestId && flowState.committedRequestIds.has(flowState.sourceRequestId)) {
    window.showToast("This request has already been published.");
    window.switchPage("campaigns");
    return;
  }
  const launchBtn = document.getElementById("pv-launch-btn");
  flowState.isPublishing = true;
  launchBtn.disabled = true;

  const newStatus = computeTargetStatusForSave();
  const wasEdit = flowState.editorMode === "edit";
  const ok = saveCampaignFromDraft(newStatus, false);
  flowState.isPublishing = false;
  if (!ok) {
    launchBtn.disabled = false;
    return;
  }
  window.pushNotification({ title: wasEdit ? "Campaign Updated" : "Campaign Published", tag: flowState.draft.landId, body: `"${flowState.draft.name}" saved as ${newStatus}.`, nav: "campaigns" });
  window.openConfirmation({
    title: wasEdit ? "Campaign Updated!" : newStatus === "Live" ? "Published to GLC Apps!" : "Saved as Scheduled",
    message: `"${flowState.draft.name}" is now ${newStatus} for ${flowState.draft.apps.join(" & ")} (${flowState.draft.startDate} → ${flowState.draft.endDate}).`,
    onDone: () => window.switchPage("campaigns"),
  });
};

// -------------------- 3-STEP REPORT WIZARD (Full Validation + Preset Dates + Edit Mode) --------------------
const METRIC_GROUPS = [
  { title: "Revenue & Billing", items: [{ id: "Total Revenue (INR)", desc: "Promotion fees collected from landowners" }, { id: "GST Collected", desc: "18% tax summary per invoice" }, { id: "Pending & Refunds", desc: "Unpaid dues & rejected request refunds" }] },
  { title: "App Performance", items: [{ id: "User App Views", desc: "Impressions & taps inside User App" }, { id: "Agent App Views", desc: "Impressions & shares inside Agent App" }, { id: "Buyer Inquiries", desc: "In-app callback & site visit leads" }] },
  { title: "Placement Slots", items: [{ id: "Home Banner", desc: "Top banner slot utilization & CTR" }, { id: "Featured Listing", desc: "Explore tab featured performance" }, { id: "In-App Feed Card", desc: "Feed placement engagement & expiry" }] },
];

function shiftIso(iso, deltaDays) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function applyLensDates(lens) {
  flowState.wizardLens = lens;
  if (lens === "7d") { flowState.wizardStart = shiftIso(window.TODAY_ISO, -6); flowState.wizardEnd = window.TODAY_ISO; }
  else if (lens === "30d") { flowState.wizardStart = shiftIso(window.TODAY_ISO, -29); flowState.wizardEnd = window.TODAY_ISO; }
  if (lens === "7d" || lens === "30d") {
    const [y, m, d] = window.TODAY_ISO.split("-").map(Number);
    flowState.wizardYear = y;
    flowState.wizardMonthIdx = m - 1;
    flowState.wizardDay = d;
  }
}

function setWizardError(msg) {
  const err = document.getElementById("wizard-error");
  err.textContent = msg;
  err.classList.toggle("hidden", !msg);
}

function renderReportWizard() {
  setWizardError("");
  const step = flowState.wizardStep;
  const focusedOption = document.activeElement.closest("[data-metric],[data-fmt],[data-cal-day],[data-lens]");
  const focusKey = focusedOption?.getAttributeNames().find(name => name.startsWith("data-"));
  document.querySelectorAll("[data-wstep]").forEach((el) => {
    const current = Number(el.dataset.wstep) === step;
    el.classList.toggle("active", current);
    if (current) el.setAttribute("aria-current", "step");
    else el.removeAttribute("aria-current");
  });
  document.getElementById("wizard-back-btn").classList.toggle("hidden", step === 1);
  const body = document.getElementById("wizard-body");
  const nextBtn = document.getElementById("wizard-next-btn");

  if (step === 1) {
    nextBtn.textContent = "Continue →";
    const daysInMonth = new Date(flowState.wizardYear, flowState.wizardMonthIdx + 1, 0).getDate();
    const firstDay = (new Date(flowState.wizardYear, flowState.wizardMonthIdx, 1).getDay() + 6) % 7;
    const blanks = Array.from({ length: firstDay }, () => "<span></span>").join("");
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    body.innerHTML = `
      <h2 style="font-size:26px;font-weight:700;">Reporting period</h2>
      <div class="lens-tabs">
        <button class="lens-tab ${flowState.wizardLens === "7d" ? "active" : ""}" data-lens="7d">Last 7 Days</button>
        <button class="lens-tab ${flowState.wizardLens === "30d" ? "active" : ""}" data-lens="30d">Last 30 Days</button>
        <button class="lens-tab ${flowState.wizardLens === "custom" ? "active" : ""}" data-lens="custom">Custom</button>
      </div>
      <div class="editor-grid-2">
        <div class="efield"><label for="wiz-start-input">START DATE</label><input type="date" id="wiz-start-input" value="${flowState.wizardStart}" /></div>
        <div class="efield"><label for="wiz-end-input">END DATE</label><input type="date" id="wiz-end-input" value="${flowState.wizardEnd}" /></div>
      </div>
      <div class="mini-filter-row" style="margin-top:12px;">
        <span class="buyers-subtitle">Calendar edits:</span>
        <button type="button" class="mini-filter-pill ${flowState.wizardCalTarget === "start" ? "active" : ""}" id="cal-target-start">Start Date</button>
        <button type="button" class="mini-filter-pill ${flowState.wizardCalTarget === "end" ? "active" : ""}" id="cal-target-end">End Date</button>
      </div>
      <div class="mini-cal">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;">
          <button type="button" class="action-icon-btn" id="cal-prev-m" aria-label="Previous month"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="ArrowLeft01Icon" aria-hidden="true"><path d="M15 6C15 6 9.00001 10.4189 9 12C8.99999 13.5812 15 18 15 18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg></button>
          <span>${MONTH_NAMES[flowState.wizardMonthIdx]} ${flowState.wizardYear}</span>
          <button type="button" class="action-icon-btn" id="cal-next-m" aria-label="Next month"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="ArrowRight01Icon" aria-hidden="true"><path d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg></button>
        </div>
        <div class="cal-grid" style="color:#334155;font-size:10px;font-weight:600;"><span>MO</span><span>TU</span><span>WE</span><span>TH</span><span>FR</span><span>SA</span><span>SU</span></div>
        <div class="cal-grid">${blanks}${days.map((d) => {
          const iso = `${flowState.wizardYear}-${String(flowState.wizardMonthIdx + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const inRange = flowState.wizardStart && flowState.wizardEnd && iso >= flowState.wizardStart && iso <= flowState.wizardEnd;
          const isEdge = iso === flowState.wizardStart || iso === flowState.wizardEnd;
          return `<button type="button" class="cal-day ${isEdge ? "selected" : inRange ? "in-range" : ""}" style="${!isEdge && inRange ? "background:#eef6d6;color:#2f3b07;" : ""}" data-cal-day="${d}">${d}</button>`;
        }).join("")}</div>
      </div>`;
    document.getElementById("cal-target-start").onclick = () => { flowState.wizardCalTarget = "start"; renderReportWizard(); };
    document.getElementById("cal-target-end").onclick = () => { flowState.wizardCalTarget = "end"; renderReportWizard(); };
    document.getElementById("wiz-start-input").onchange = (e) => { flowState.wizardStart = e.target.value; flowState.wizardLens = "custom"; renderReportWizard(); };
    document.getElementById("wiz-end-input").onchange = (e) => {
      flowState.wizardEnd = e.target.value;
      flowState.wizardLens = "custom";
      const pts = (e.target.value || "").split("-").map(Number);
      if (pts.length === 3 && pts[0]) { flowState.wizardYear = pts[0]; flowState.wizardMonthIdx = pts[1] - 1; flowState.wizardDay = pts[2]; }
      renderReportWizard();
    };
    document.getElementById("cal-prev-m").onclick = () => { flowState.wizardMonthIdx -= 1; if (flowState.wizardMonthIdx < 0) { flowState.wizardMonthIdx = 11; flowState.wizardYear -= 1; } renderReportWizard(); };
    document.getElementById("cal-next-m").onclick = () => { flowState.wizardMonthIdx += 1; if (flowState.wizardMonthIdx > 11) { flowState.wizardMonthIdx = 0; flowState.wizardYear += 1; } renderReportWizard(); };
    body.querySelectorAll("[data-lens]").forEach((b) => { b.onclick = () => { applyLensDates(b.dataset.lens); renderReportWizard(); }; });
    body.querySelectorAll("[data-cal-day]").forEach((b) => {
      b.onclick = () => {
        flowState.wizardDay = Number(b.dataset.calDay);
        flowState.wizardLens = "custom";
        const iso = `${flowState.wizardYear}-${String(flowState.wizardMonthIdx + 1).padStart(2, "0")}-${String(flowState.wizardDay).padStart(2, "0")}`;
        if (flowState.wizardCalTarget === "start") flowState.wizardStart = iso;
        else flowState.wizardEnd = iso;
        renderReportWizard();
      };
    });
  } else if (step === 2) {
    nextBtn.textContent = "Continue →";
    body.innerHTML = `<h2>Choose metrics</h2><div class="metrics-3col">${METRIC_GROUPS.map((g) => `<div><h3 style="font-size:16px;font-weight:700;margin-bottom:6px;">${g.title}</h3>${g.items.map((it) => { const sel = flowState.wizardMetrics.has(it.id); return `<div class="metric-opt ${sel ? "selected" : ""}" data-metric="${it.id}" tabindex="0" role="checkbox" aria-checked="${sel}"><div class="metric-opt-top"><span class="metric-check">✓</span></div><strong style="font-size:14px;">${it.id}</strong><small style="font-size:11px;color:#64748b;">${it.desc}</small></div>`; }).join("")}</div>`).join("")}</div>`;
    body.querySelectorAll("[data-metric]").forEach((el) => {
      const toggle = () => {
        const m = el.dataset.metric;
        if (flowState.wizardMetrics.has(m)) flowState.wizardMetrics.delete(m); else flowState.wizardMetrics.add(m);
        renderReportWizard();
      };
      el.onclick = toggle;
      el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } };
    });
  } else {
    nextBtn.textContent = flowState.wizardEditIdx != null ? "Save schedule" : "Create report";
    const fmts = [
      { id: "HTML", title: "Printable HTML Report (.html)", desc: "Formatted executive report ready for browser Print → Save as PDF." },
      { id: "CSV", title: "CSV Data Export (.csv)", desc: "Raw promotion & app performance data for spreadsheets." },
      { id: "Excel", title: "Excel-compatible HTML (.xls)", desc: "Structured tables grouped by User App & Agent App." },
    ];
    const previewData = typeof window.buildFilteredReportRows === "function"
      ? window.buildFilteredReportRows({ metrics: [...flowState.wizardMetrics], startDate: flowState.wizardStart, endDate: flowState.wizardEnd })
      : { cols: [], rows: [] };
    body.innerHTML = `
      <h2 style="font-size:20px;font-weight:700;">Select Output Format</h2>
      ${fmts.map((f) => `<div class="format-opt ${flowState.wizardFormat === f.id || (f.id === "HTML" && flowState.wizardFormat === "PDF") ? "selected" : ""}" data-fmt="${f.id}" tabindex="0" role="radio" aria-checked="${flowState.wizardFormat === f.id || (f.id === "HTML" && flowState.wizardFormat === "PDF")}"><div class="format-opt-left"><span class="format-icon">${f.id}</span><div><strong style="font-size:15px;">${f.title}</strong><p style="font-size:12px;color:#334155;">${f.desc}</p></div></div><span class="metric-check" style="${flowState.wizardFormat === f.id || (f.id === "HTML" && flowState.wizardFormat === "PDF") ? "background:#bdd327;border-color:#bdd327;color:#fff;" : ""}">✓</span></div>`).join("")}
      <div class="wizard-export-summary"><strong>Export Preview:</strong> ${previewData.rows.length} matching campaign(s) · ${previewData.cols.length} columns · Inclusive range <strong>${flowState.wizardStart} → ${flowState.wizardEnd}</strong></div>
      <div style="display:flex;align-items:center;justify-content:space-between;background:#f8fafc;border-radius:14px;padding:16px 20px;margin-top:20px;gap:12px;flex-wrap:wrap;">
        <div><small style="display:block;font-size:11px;color:#334155;">Deliver to <span class="demo-pill-tag">Demo config only</span></small>${flowState.editingEmail ? `<input type="email" class="inline-email-input" id="wiz-email-input" value="${flowState.wizardEmail}" />` : `<strong>${flowState.wizardEmail}</strong>`}</div>
        <button type="button" class="btn-outline-pill" style="height:34px;padding:0 16px;font-size:12px;" id="wiz-edit-email">${flowState.editingEmail ? "Save" : "Edit"}</button>
      </div>`;
    body.querySelectorAll("[data-fmt]").forEach((el) => {
      el.onclick = () => { flowState.wizardFormat = el.dataset.fmt; renderReportWizard(); };
      el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } };
    });
    document.getElementById("wiz-edit-email").onclick = () => {
      if (flowState.editingEmail) {
        const v = document.getElementById("wiz-email-input").value.trim();
        if (!EMAIL_RE.test(v)) { setWizardError("Enter a valid delivery email address."); return; }
        flowState.wizardEmail = v;
        flowState.editingEmail = false;
      } else {
        flowState.editingEmail = true;
      }
      renderReportWizard();
    };
  }
  if (focusKey) {
    const value = CSS.escape(focusedOption.getAttribute(focusKey));
    body.querySelector(`[${focusKey}="${value}"]`)?.focus({ preventScroll: true });
  }
}

document.querySelectorAll("[data-wstep]").forEach((el) => {
  el.setAttribute("role", "button");
  el.setAttribute("tabindex", "0");
  const goStep = () => {
    const target = Number(el.dataset.wstep);
    if (target === flowState.wizardStep) return;
    if (target > 1 && flowState.wizardEnd < flowState.wizardStart) { setWizardError("End date must be on or after start date."); return; }
    if (target > 2 && flowState.wizardMetrics.size === 0) { setWizardError("Select at least one metric to include in your report."); return; }
    flowState.wizardStep = target;
    renderReportWizard();
  };
  el.addEventListener("click", goStep);
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goStep(); } });
});

document.getElementById("wizard-back-btn").onclick = () => { if (flowState.wizardStep > 1) { flowState.wizardStep -= 1; renderReportWizard(); } };
document.getElementById("wizard-cancel-btn").onclick = () => { flowState.wizardStep = 1; flowState.wizardEditIdx = null; flowState.editingEmail = false; window.switchPage("reports"); };
document.getElementById("wizard-next-btn").onclick = () => {
  if (flowState.wizardStep === 1) {
    if (!flowState.wizardStart || !flowState.wizardEnd) { setWizardError("Both Start Date and End Date are required."); return; }
    if (flowState.wizardEnd < flowState.wizardStart) { setWizardError("End date must be on or after start date."); return; }
    flowState.wizardStep = 2; renderReportWizard();
  } else if (flowState.wizardStep === 2) {
    if (flowState.wizardMetrics.size === 0) { setWizardError("Select at least one metric to include in your report."); return; }
    flowState.wizardStep = 3; renderReportWizard();
  } else {
    if (flowState.editingEmail) { setWizardError("Save your delivery email before compiling."); return; }
    const metricsArr = [...flowState.wizardMetrics];
    const label = `${metricsArr.slice(0, 2).join(" & ")} Report`;
    if (flowState.wizardEditIdx != null && reportsList[flowState.wizardEditIdx]) {
      Object.assign(reportsList[flowState.wizardEditIdx], {
        name: label,
        format: flowState.wizardFormat,
        email: flowState.wizardEmail,
        metrics: metricsArr,
        startDate: flowState.wizardStart,
        endDate: flowState.wizardEnd,
        status: "Active",
      });
      if (!window.persistState()) return;
      window.showToast(`Updated saved report config "${label}" (demo)`);
    } else {
      reportsList.unshift({
        name: label,
        format: flowState.wizardFormat,
        requested: "Just now",
        status: "Ready",
        statusColor: "#166534",
        icon: "download",
        email: flowState.wizardEmail,
        metrics: metricsArr,
        startDate: flowState.wizardStart,
        endDate: flowState.wizardEnd,
      });
      if (!window.persistState()) return;
      window.showToast(`Compiled "${label}" (${flowState.wizardFormat})`);
    }
    flowState.wizardStep = 1; flowState.wizardEditIdx = null;
    window.switchPage("reports");
  }
};

// -------------------- DYNAMIC NOTIFICATIONS --------------------
window.renderNotifications = function () {
  const listEl = document.querySelector(".notif-pop-list");
  const badgeEl = document.getElementById("notif-badge");
  if (!listEl || !badgeEl) return;
  const unreadCount = NOTIFICATIONS.filter((n) => n.unread).length;
  badgeEl.textContent = String(unreadCount);
  badgeEl.classList.toggle("hidden", unreadCount === 0);
  document.getElementById("notif-btn").setAttribute("aria-label", `${unreadCount} unread notifications`);

  listEl.innerHTML = NOTIFICATIONS.map((n, i) => `
    <div class="notif-pop-item" data-nidx="${i}" tabindex="0">
      <div class="notif-pop-title-row">
        <span><strong>${n.title}</strong><span class="notif-pop-date">${n.date}</span></span>
        ${n.unread ? `<span class="notif-blue-dot"></span>` : ""}
      </div>
      <div class="notif-pop-tag">• ${n.tag}</div>
      <div class="notif-pop-body"><p>${n.body}</p><span class="notif-pop-time">${n.time}</span></div>
    </div>`).join("");

  listEl.querySelectorAll("[data-nidx]").forEach((item) => {
    const go = () => {
      const n = NOTIFICATIONS[Number(item.dataset.nidx)];
      n.unread = false;
      window.persistState();
      window.renderNotifications();
      document.getElementById("notif-popover").classList.add("hidden");
      if (n.nav === "requests") {
        if (n.ref && (!n.subtab || n.subtab === "review")) {
          const idx = PROMO_REQUESTS.findIndex((r) => r.id === n.ref);
          if (idx >= 0) pageState.selectedReq = idx;
          else window.showToast(`Request ${n.ref} was already processed`);
        }
        window.switchPage("requests", { subtab: n.subtab || "review" });
      } else if (n.nav === "campaigns") {
        if (n.ref) {
          if (CAMPAIGNS.some((c) => c.id === n.ref)) pageState.selectedCampaignId = n.ref;
          else window.showToast("That campaign is no longer available");
        }
        window.switchPage("campaigns");
      } else {
        window.switchPage(n.nav || "dashboard");
      }
    };
    item.addEventListener("click", go);
    item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });
};

const notifBtnEl = document.getElementById("notif-btn");
const notifPopEl = document.getElementById("notif-popover");
notifBtnEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const isHidden = notifPopEl.classList.toggle("hidden");
  if (!isHidden && window.shouldAnimate) gsap.fromTo(notifPopEl, { y: -8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22 });
});
document.addEventListener("click", (e) => { if (!notifPopEl.contains(e.target) && !notifBtnEl.contains(e.target)) notifPopEl.classList.add("hidden"); });
document.getElementById("notif-refresh-btn").onclick = (e) => {
  e.stopPropagation();
  if (window.shouldAnimate) gsap.fromTo(e.currentTarget, { rotation: 0 }, { rotation: 360, duration: 0.5 });
  window.renderNotifications();
  window.showToast("Notifications refreshed");
};
document.getElementById("notif-mark-all-btn").onclick = (e) => {
  e.stopPropagation();
  NOTIFICATIONS.forEach((n) => { n.unread = false; });
  window.persistState();
  window.renderNotifications();
  window.showToast("All notifications marked as read");
};

// -------------------- ADMIN PROFILE (Validation + PW & Logout Modals) --------------------
window.applyProfileToUI = function () {
  const full = `${adminProfile.first} ${adminProfile.last}`.trim() || "Yashwant Singh";
  document.getElementById("prof-first").value = adminProfile.first;
  document.getElementById("prof-last").value = adminProfile.last;
  document.getElementById("prof-dob").value = adminProfile.dob;
  document.getElementById("prof-phone").value = adminProfile.phone;
  document.getElementById("prof-email").value = adminProfile.email;
  document.querySelector(".profile-name").textContent = full;
  document.querySelector(".profile-email").textContent = adminProfile.email;
  document.querySelector(".admin-name-block h2").textContent = full;
  document.getElementById("admin-alerts-toggle").classList.toggle("on", Boolean(adminProfile.alertsOn));
  document.getElementById("admin-alerts-toggle").setAttribute("aria-checked", adminProfile.alertsOn ? "true" : "false");
  const av = adminProfile.avatar || "./assets/avatar.jpg";
  document.querySelector(".profile-avatar").src = av;
  document.querySelector(".admin-avatar").src = av;
};

document.getElementById("prof-avatar-input").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!validateImageFile(file)) { e.target.value = ""; return; }
  const reader = new FileReader();
  reader.onload = () => {
    adminProfile.avatar = reader.result;
    if (window.persistState()) {
      window.applyProfileToUI();
      window.showToast(`Profile photo updated (${file.name})`);
    }
  };
  reader.readAsDataURL(file);
});

const resetDemoBtn = document.getElementById("reset-demo-btn");
if (resetDemoBtn) {
  resetDemoBtn.onclick = () => {
    window.openDeleteModal("", () => {
      window.resetDemoData();
      window.switchPage("dashboard");
    }, {
      title: "Reset All Demo Data?",
      message: "This clears all saved requests, invoices, campaigns, reports, and profile changes in this browser.",
      confirmLabel: "Reset Demo Data",
    });
  };
}

["prof-first", "prof-last", "prof-dob", "prof-phone", "prof-email"].forEach((id) => {
  document.getElementById(id).addEventListener("input", () => {
    document.getElementById("prof-dirty-note").classList.remove("hidden");
    document.getElementById("prof-error").classList.add("hidden");
  });
});

const profAvatarBtn = document.getElementById("prof-avatar-btn");
if (profAvatarBtn) profAvatarBtn.onclick = () => document.getElementById("prof-avatar-input").click();

const persistRetryBtn = document.getElementById("persist-retry-btn");
if (persistRetryBtn) persistRetryBtn.onclick = () => { if (window.persistState()) window.showToast("Saved to browser storage"); };

document.getElementById("prof-save-btn").onclick = () => {
  const first = document.getElementById("prof-first").value.trim();
  const last = document.getElementById("prof-last").value.trim();
  const dob = document.getElementById("prof-dob").value.trim();
  const phone = document.getElementById("prof-phone").value.trim();
  const email = document.getElementById("prof-email").value.trim();
  const err = document.getElementById("prof-error");

  let msg = "";
  if (!first || !last) msg = "First and last name are required.";
  else if (dob && !/^\d{2}\/\d{2}\/\d{4}$/.test(dob)) msg = "Date of Birth must use DD/MM/YYYY format.";
  else if (!EMAIL_RE.test(email)) msg = "Enter a valid email address.";
  else if (phone.replace(/\D/g, "").length < 10) msg = "Enter a valid phone number (at least 10 digits).";
  if (msg) { err.textContent = msg; err.classList.remove("hidden"); return; }

  adminProfile = { ...adminProfile, first, last, dob, phone, email };
  if (!window.persistState()) return;
  window.applyProfileToUI();
  document.getElementById("prof-dirty-note").classList.add("hidden");
  window.showToast("Profile changes saved (demo)");
};

document.querySelector(".profile-info").onclick = () => window.switchPage("profile");
document.getElementById("admin-alerts-toggle").onclick = (e) => {
  e.currentTarget.classList.toggle("on");
  adminProfile.alertsOn = e.currentTarget.classList.contains("on");
  e.currentTarget.setAttribute("aria-checked", adminProfile.alertsOn ? "true" : "false");
  if (!window.persistState()) return;
  window.showToast(adminProfile.alertsOn ? "Toast pop-up alerts enabled" : "Toast pop-ups muted (in-app feed still logs history)", { force: true });
};

document.getElementById("admin-pw-btn").onclick = () => {
  document.getElementById("pw-error").classList.add("hidden");
  document.getElementById("pw-form").reset();
  openModal("pw-modal");
};
document.getElementById("pw-cancel").onclick = () => closeModal("pw-modal");
document.getElementById("pw-form").onsubmit = (e) => {
  e.preventDefault();
  const n = document.getElementById("pw-new").value;
  const c = document.getElementById("pw-confirm").value;
  if (n !== c) {
    const err = document.getElementById("pw-error");
    err.textContent = "New password and confirmation do not match.";
    err.classList.remove("hidden");
    return;
  }
  closeModal("pw-modal");
  window.showToast("Password change simulated (no auth backend connected)");
};

document.getElementById("admin-logout-btn").onclick = () => openModal("logout-modal");
document.getElementById("logout-cancel").onclick = () => closeModal("logout-modal");
document.getElementById("logout-confirm").onclick = () => {
  closeModal("logout-modal");
  window.showToast("Logout simulated — returned to Dashboard (demo)");
  window.switchPage("dashboard");
};

// Initialize notifications right away
window.renderNotifications();

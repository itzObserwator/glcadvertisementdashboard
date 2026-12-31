// =====================================================
// Standalone Screens, Modals + Focus Trap, Validation, Reset & Persistence
// =====================================================

const BLANK_DRAFT = () => ({
  name: "", landId: "", owner: "", type: "GLC Internal",
  apps: ["User App", "Agent App"], slot: "Home Banner", zone: "Hyderabad +50km",
  baseFee: 0, startDate: TODAY_ISO, endDate: shiftIso(TODAY_ISO,13),
  payStatus: "Waived (Internal)", invoice: "INTERNAL",
  headline: "", creativeImg: "./assets/creative-sunset.jpg", isCustomImg: false,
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
  wizardFormat: "HTML",
  wizardEmail: "yashwant.singh@glc.in",
  editingEmail: false,
};

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// -------------------- MODAL FOCUS TRAP & RESTORATION --------------------
let lastFocusedEl = null;
let decisionRoute=null;
// A Back gesture must dismiss the pending decision before leaving its record.
function dismissDecisionOnBack(event) {
  if (!decisionRoute) return false;
  event.stopImmediatePropagation();
  const {state,url,id}=decisionRoute;
  history.pushState(state,"",url);
  closeModal(id);
  return true;
}
function openModal(id) {
  lastFocusedEl = document.activeElement;
  if (["reject-modal","changes-modal","billing-confirm-modal","delete-modal","invoice-modal"].includes(id)) {
    decisionRoute={id,state:history.state,url:location.href};
    document.querySelector(".dashboard-canvas").inert=true;
  }
  const el = document.getElementById(id);
  el.querySelector(".save-error")?.remove();
  el.classList.remove("hidden");
  const focusable = Array.from(el.querySelectorAll("button, input, textarea, select, [tabindex='0']")).find(node=>!node.disabled && node.getClientRects().length);
  if (focusable) focusable.focus();
}
let activeConfirmOnDone = null;

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el || el.classList.contains("hidden")) return;
  el.classList.add("hidden");
  if (decisionRoute?.id===id) {
    decisionRoute=null;
    document.querySelector(".dashboard-canvas").inert=false;
  }
  if(id==="reject-modal") {
    document.getElementById("reject-form").reset();
    document.getElementById("reason-summary").textContent="";
    rejectCb=null;
  }
  if (lastFocusedEl && typeof lastFocusedEl.focus === "function") lastFocusedEl.focus();
  lastFocusedEl = null;
  if (id === "confirm-overlay" && activeConfirmOnDone) {
    const cb = activeConfirmOnDone;
    activeConfirmOnDone = null;
    cb();
  }
}
function closeAllOverlays() {
  ["confirm-overlay", "reject-modal", "invoice-modal", "delete-modal", "logout-modal", "changes-modal", "billing-confirm-modal", "dirty-exit-modal", "notif-popover"].forEach(closeModal);
  document.getElementById("notif-btn")?.setAttribute("aria-expanded", "false");
  if (pageState.openMenuId) {
    const id = pageState.openMenuId;
    pageState.openMenuId = null;
    if (pageState.currentPage === "campaigns") {
      renderCampaignsPage();
      document.querySelector('[data-menu-id="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});
    }
  }
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const inNotifications=document.getElementById("notif-popover").contains(document.activeElement);
    closeAllOverlays();
    if (inNotifications) document.getElementById("notif-btn").focus();
    return;
  }
  if (e.key === "Tab") {
    const open = ["confirm-overlay", "reject-modal", "invoice-modal", "delete-modal", "logout-modal", "changes-modal", "billing-confirm-modal", "dirty-exit-modal"]
      .map((id) => document.getElementById(id)).find((el) => el && !el.classList.contains("hidden"));
    if (!open) return;
    const focusables = [...open.querySelectorAll("button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex='0']")];
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

["confirm-overlay", "reject-modal", "invoice-modal", "delete-modal", "logout-modal", "changes-modal", "billing-confirm-modal", "dirty-exit-modal"].forEach((id) => {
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

const STANDALONE_TITLES = {
  profile: "Account Settings",
  "campaign-detail": "Campaign Analytics",
  "campaign-editor": "Campaign Editor",
  "campaign-preview": "Campaign Preview",
  "report-wizard": "Custom Report",
};

const _baseSwitch = window.switchPage;
window.switchPage = function (page, opts = {}) {
  if (page==="campaign-editor" && opts.campaign?.status==="Ended") return;
  if (pageState.currentPage==="profile" && page!=="profile" && flowState.profileDirty) {
    return guardProfileExit(()=>window.switchPage(page,opts));
  }
  const search = document.getElementById("search-input");
  if (SEARCH_PLACEHOLDERS[page]) search.setAttribute("aria-label", SEARCH_PLACEHOLDERS[page]);
  const standalone = new Set(["profile", "campaign-detail", "campaign-editor", "campaign-preview"]);
  if (standalone.has(page) || page === "report-wizard") {
    pageState.currentPage = page;
    document.title = `${STANDALONE_TITLES[page] || page} — Green Land Capital`;
    if (!opts.fromHistory && location.hash !== "#"+page) {
      history.pushState({page,campaignId:opts.campaign?.id,returnTo:opts.returnTo,requestId:opts.returnTo==="requests" ? opts.campaign?.sourceRequestId || flowState.sourceRequestId : null}, "", "#"+page);
    }
  }
  setChromeVisible(!standalone.has(page));
  document.getElementById("notif-popover").classList.add("hidden");
  document.getElementById("notif-btn")?.setAttribute("aria-expanded", "false");
  const scrollBehavior = window.shouldAnimate ? "smooth" : "instant";

  if (standalone.has(page)) {
    document.querySelectorAll(".page-view").forEach((v) => v.classList.toggle("active", v.id === `page-${page}`));
    if (page === "campaign-detail") renderCampaignDetail(opts.campaign);
    if (page === "campaign-editor") renderCampaignEditor(opts.mode || "create", opts.campaign, opts.resetDraft, opts.returnTo, Boolean(opts.keepDraft));
    if (page === "campaign-preview") renderCampaignPreview();
    if (window.shouldAnimate) gsap.fromTo(`#page-${page}`, { y: 8 }, { y: 0, duration: 0.24, ease: "power2.out", clearProps: "transform" });
    const h = document.querySelector(`#page-${page} h1, #page-${page} h2`);
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    window.scrollTo({ top: 0, behavior: scrollBehavior });
    return;
  }
  if (page === "report-wizard") {
    document.querySelectorAll(".page-view").forEach((v) => v.classList.toggle("active", v.id === "page-report-wizard"));
    document.querySelectorAll(".nav-item").forEach((btn) => {
      const active = btn.dataset.nav === "reports";
      btn.classList.toggle("active", active);
      if (active) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    document.getElementById("main-header-bar").classList.add("hidden");
    renderReportWizard(true);
    return;
  }
  _baseSwitch(page, opts);
  if (!opts.keepFocus) window.scrollTo({ top: 0, behavior: "instant" });
};

window.prefillAndOpenEditor = function (req) {
  if (req.status==="Changes Requested") return;
  const saved = draftForRequest(req);
  flowState.sourceRequestId=req.id;
  if (saved) return window.switchPage("campaign-editor",{mode:"edit",campaign:saved,returnTo:"requests"});
  const quote=paidInvoices.find(p=>p.invoice===req.invoice && p.estimated);
  const firstDay=availablePeriod(req,req.days,quote?.start).start;
  flowState.draft = {
    name: req.property, landId: req.landId, owner: req.owner, type: "Landowner Paid",
    apps: [...req.apps], slot: req.slot, zone: /zone/i.test(req.zone) ? req.zone : `${req.zone} Zone`, baseFee: req.baseFee,
    startDate:firstDay, endDate:shiftIso(firstDay,req.days-1),
    payStatus: req.payStatus, invoice: req.invoice, headline: req.headline,
    creativeImg: req.creativeImg || "./assets/creative-sunset.jpg", isCustomImg: false,
  };
  window.switchPage("campaign-editor", { mode: "create", resetDraft: false, returnTo: "requests" });
};

window.openReportWizardForEdit = function (idx, rep) {
  flowState.wizardLens = "custom";
  flowState.wizardCalTarget = "start";
  flowState.wizardName = rep?.name || "";
  flowState.wizardEditIdx = idx;
  flowState.wizardStep = 1;
  flowState.editingEmail = false;
  if (rep) {
    flowState.wizardFormat = rep.format === "PDF" ? "HTML" : (rep.format || "HTML");
    flowState.wizardEmail = rep.email || adminProfile.email;
    flowState.wizardMetrics = new Set(rep.metrics || ["Total Revenue (INR)"]);
    if (rep.startDate) flowState.wizardStart = rep.startDate;
    if (rep.endDate) flowState.wizardEnd = rep.endDate;
  } else {
    flowState.wizardFormat = "HTML";
    flowState.wizardEmail = adminProfile.email;
    flowState.wizardMetrics = new Set(["Total Revenue (INR)", "User App Views"]);
    flowState.wizardStart = TODAY_ISO.slice(0,7)+"-01";
    flowState.wizardEnd = TODAY_ISO;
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
  if (!["Live","Expiring Soon","Paused"].includes(c.status)) {
    window.showToast(`Cannot pause/resume a ${c.status} campaign.`);
    return;
  }
  const before = {status:c.status,daysLeft:c.daysLeft,pausedDays:c.pausedDays,pauseStart:c.pauseStart};
  const resuming = c.status === "Paused";
  if (resuming && CAMPAIGNS.some(other=>other!==c && !approvedOverlap(c,other) && reservesSlot(other) && other.slot===c.slot &&
      other.apps.some(a=>c.apps.includes(a)) && datesOverlap(c.startDate,c.endDate,other.startDate,other.endDate))) {
    window.showToast("Another campaign occupies this slot. Resolve the overlap before resuming.");
    return;
  }
  if (resuming) {
    // A resumed day counts as active. Only full paused calendar days accrue.
    if (c.pauseStart) c.pausedDays=(c.pausedDays || 0)+Math.max(0,(Date.parse(TODAY_ISO)-Date.parse(c.pauseStart))/86400000);
    c.pauseStart=null;
    if (c.startDate > window.TODAY_ISO) {
      c.status = "Scheduled";
      c.daysLeft = `Starts ${c.startDate}`;
    } else {
      c.status = "Live";
      c.daysLeft = `Active (ends ${c.endDate})`;
    }
  } else {
    c.pauseStart=TODAY_ISO;
    c.status = "Paused";
    c.daysLeft = `Paused (ends ${c.endDate})`;
  }
  if (!window.persistState()) {Object.assign(c,before);return;}
  window.syncDynamicCounts();
  const actionLabel = resuming ? "Resumed" : "Paused";
  window.pushNotification({ title: `Campaign ${actionLabel}`, tag: c.landId, body: `"${c.name}" is now ${c.status}.`, nav: "campaigns", ref: c.id });
  window.showToast(`${c.name} ${resuming ? "resumed" : "paused · Prepaid dates continue and the slot stays reserved"}`);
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
  const reasonEl = document.getElementById("changes-reason");
  if (req.lastRevisionNote) {
    const sepIdx = req.lastRevisionNote.indexOf(": ");
    const prevReason = sepIdx > -1 ? req.lastRevisionNote.slice(0, sepIdx) : "";
    const prevNote = sepIdx > -1 ? req.lastRevisionNote.slice(sepIdx + 2) : req.lastRevisionNote;
    if (prevReason && [...reasonEl.options].some(o => o.value === prevReason)) reasonEl.value = prevReason;
    noteEl.value = prevNote;
  } else {
    reasonEl.selectedIndex = 0;
    noteEl.value = "";
  }
  const preview = document.getElementById("changes-preview");
  const updatePrev = () => {
    document.getElementById("revision-error").textContent="";
    noteEl.removeAttribute("aria-invalid");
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
  if (!note) {
    const input=document.getElementById("changes-note");
    input.setAttribute("aria-invalid","true");
    input.setAttribute("aria-describedby","revision-error");
    document.getElementById("revision-error").textContent="Describe what the advertiser needs to change.";
    input.focus();
    return;
  }
  if (changesCb && changesCb(reason,note)===false) return;
  closeModal("changes-modal");
};

let billingCb = null;
window.openBillingConfirmModal = function ({ title, summary, confirmLabel, onConfirm, invoice="" }) {
  billingCb = onConfirm;
  const reference = document.getElementById("billing-invoice");
  reference.textContent = invoice;
  reference.hidden = !invoice;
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
  const by = document.getElementById("billing-by-input").value.trim();
  if (!billingCb || billingCb(ref,by)===false) return;
  billingCb = null;
  closeModal("billing-confirm-modal");

};

let deleteCb = null;
window.openDeleteModal = function (name, onConfirm, opts = {}) {
  deleteCb = onConfirm;
  document.getElementById("delete-title").textContent = opts.title || `Delete "${name}"?`;
  document.getElementById("delete-msg").textContent = opts.message || "Removes this placement. Historical paid revenue is preserved separately for accounting.";
  document.getElementById("delete-confirm").textContent = opts.confirmLabel || "Delete Permanently";
  openModal("delete-modal");
};
document.getElementById("delete-cancel").onclick = () => closeModal("delete-modal");
document.getElementById("delete-confirm").onclick = () => {
  closeModal("delete-modal");
  if (deleteCb?.() === false) {
    document.getElementById("delete-msg").textContent = "Storage failed. Nothing was deleted. Free storage, then retry or cancel.";
    document.getElementById("delete-confirm").textContent = "Retry deletion";
    openModal("delete-modal");
  }
};

let rejectCb = null;
window.openRejectModal = function (req, onConfirm) {
  const form=document.getElementById("reject-form");
  form.reset();
  const reason=form.elements.reason;
  const summary=document.getElementById("reason-summary");
  summary.textContent="";
  reason.onchange=()=>{summary.textContent=reason.value;};
  rejectCb = onConfirm;
  document.getElementById("reject-subtitle").textContent = `Rejecting ${req.id} (${req.property} by ${req.owner})`;
  document.getElementById("reject-refund-note").classList.toggle("hidden", req.payStatus !== "Paid");
  openModal("reject-modal");
};
document.getElementById("reject-cancel").onclick = () => closeModal("reject-modal");
document.getElementById("reject-form").onsubmit = (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  if(!fd.get("reason")) return;
  if (rejectCb && rejectCb(String(fd.get("reason")), String(fd.get("note")).trim())===false) return;
  closeModal("reject-modal");
  e.target.reset();
  if (history.state?.detail && pageState.currentPage==="requests") {
    history.replaceState({page:"requests",subtab:"review"},"","#requests/review");
  }
  const next=document.querySelector('#requests-list [data-current-row="true"]') || reviewFilter;
  next.focus();
  window.showToast("Request rejected & recorded in Rejected tab");
};

let activeInvoice = null;
function invoiceDetails(inv) {
  const row=billingRows().find(p=>p.invoice===inv.invoice);
  if (row) inv={
    changes:listingChanges(row),invoice:row.invoice,owner:row.owner,property:row.name+" · "+row.landId,
    pkg:[row.pkg,row.slot,row.apps.join(" + "),row.days && dayCount(row.days)].filter(Boolean).join(" · "),
    base:row.baseFee,gst:row.fee-row.baseFee,total:row.fee,date:row.date,txnRef:row.txnRef,
    period:row.period,status:row.refund?.refundStatus || "Paid",refundRef:row.refund?.refundRef,refundDate:row.refund?.refundDate
  };
  return inv;
}
window.openInvoiceModal = function (inv) {
  activeInvoice = inv = invoiceDetails(inv);
  document.getElementById("inv-title").textContent = inv.invoice;
  const st = document.getElementById("inv-status");
  st.textContent = inv.status;
  st.className = `pay-status-pill ${inv.status === "Paid" ? "paid" : "internal"}`;
  document.getElementById("inv-table").innerHTML=invoiceTable(inv);
  openModal("invoice-modal");
};
function invoiceTable(inv) {
  const esc=window.htmlText;
  return `
    <tr><td>Paid on</td><td>${esc(displayDate(inv.date))}</td></tr>
    ${inv.period?`<tr><td>Run</td><td>${esc(inv.period)}</td></tr>`:""}
    <tr><td>Reference</td><td>${esc(inv.txnRef==="—"?"Unavailable in demo":inv.txnRef)}</td></tr>
    ${inv.refundDate?`<tr><td>Refunded on</td><td>${esc(displayDate(inv.refundDate))}</td></tr>
      <tr><td>Amount returned</td><td>${money(inv.total)}</td></tr>`:""}
    ${inv.refundRef?`<tr><td>Refund reference</td><td>${esc(inv.refundRef)}</td></tr>`:""}
    <tr><td>Landowner</td><td style="text-align:right;"><strong>${esc(inv.owner)}</strong></td></tr>
    <tr><td>Property</td><td style="text-align:right;">${esc(inv.property)}${inv.changes || ""}</td></tr>
    <tr><td>Package</td><td style="text-align:right;">${esc(inv.pkg)}</td></tr>
    <tr><td>Base Fee</td><td style="text-align:right;">₹${Math.round(inv.base).toLocaleString("en-IN")}</td></tr>
    <tr><td>GST (18%)</td><td style="text-align:right;">₹${Math.round(inv.gst).toLocaleString("en-IN")}</td></tr>
    <tr class="total"><td>${inv.refundDate?"Original payment":"Total Amount"}</td><td style="text-align:right;">₹${Math.round(inv.total).toLocaleString("en-IN")}</td></tr>
  `;
}
document.getElementById("inv-close").onclick = () => closeModal("invoice-modal");
document.getElementById("inv-download-btn").onclick = () => downloadReceipt(activeInvoice);
function downloadReceipt(activeInvoice) {
  if (!activeInvoice) return;
  const esc = typeof window.htmlText === "function" ? window.htmlText : (v) => String(v ?? "");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(activeInvoice.invoice)}</title><style>body{font-family:sans-serif;padding:32px}td{padding:10px;border-bottom:1px solid #ddd}</style></head><body><h1>${esc(activeInvoice.invoice)}</h1><p>Green Land Capital · ${esc(activeInvoice.status)}</p><table>${invoiceTable(activeInvoice)}</table></body></html>`;
  window.downloadFile(`${activeInvoice.invoice}.html`, html, "text/html;charset=utf-8");
  window.showToast(`Downloaded ${activeInvoice.invoice}`);
};

// -------------------- CAMPAIGN DETAILS --------------------
// Example series independent of the selected campaign's lifetime counters.
// Real placements can supply an array of {date, count} daily aggregates.
function buildTrendSeries(c,mode) {
  const weekly = mode==="weekly";
  const end = c.endDate && c.endDate<TODAY_ISO ? c.endDate : TODAY_ISO;
  const dates = Array.from({length:14},(_,i)=>shiftIso(end,i-13));
  const sample = [2,1,3,2,3,1,2,1,4,2,5,1,3,2];
  const daily = Array.isArray(c.dailyInquiries)
    ? dates.map(date=>c.dailyInquiries.filter(d=>d.date===date && date>=c.startDate).reduce((sum,d)=>sum+d.count,0))
    : sample;
  const sum = values=>values.reduce((a,b)=>a+b,0);
  const values = weekly ? [sum(daily.slice(0,7)),sum(daily.slice(7))] : daily.slice(7);
  const max = Math.max(1,...values);
  return values.map((val,i)=>({
    val,h:Math.round(val/max*94),
    label:displayDate(dates[weekly ? 6+7*i : 7+i]).split(" ").slice(0,2).join(" ")
  }));
}

function renderCampaignDetail(camp) {
  const c = camp || CAMPAIGNS[0];
  if (!c) { window.switchPage("campaigns"); return; }
  if (typeof window.computeCampaignDaysLeft === "function") c.daysLeft = window.computeCampaignDaysLeft(c);
  flowState.showSample=false;
  flowState.detailCampaign = c;
  const draft = c.status==="Draft";
  const shared=campaignHistory().filter(peer=>peer!==c && approvedOverlap(c,peer));
  const sharing=document.getElementById("cd-overlap");
  sharing.hidden=!shared.length;
  sharing.textContent=shared.map(peer=>"Shared placement · "+overlapLabel(peer)+" · "+approvedOverlap(c,peer)).join(" / ");
  const run=currentRunStats(c);
  const through=c.startDate && c.endDate?displayDate(c.startDate)+" – "+displayDate(c.endDate):"Dates pending";
  document.getElementById("run-scope").textContent=(isArchived(c)?"Archived · ":draft?"Draft · ":c.status==="Scheduled"?"Scheduled · ":c.status==="Ended"?"Ended · ":"Current run · ")+through;
  const lifetime=document.getElementById("lifetime-stats");
  lifetime.hidden=draft;
  const archived=document.getElementById("old-edits");
  archived.hidden=!c.archivedEdits?.length;
  archived.innerHTML="<summary>Archived drafts · Read only</summary>"+(c.archivedEdits || []).map(d=>`<p>${htmlText(d.runInvoice || c.invoice)} · ${htmlText(d.headline)}</p>`).join("");
  document.getElementById("cd-title").textContent = c.name + (draft ? " · Draft" : " Analytics");
  document.getElementById("campaign-fee-label").textContent = draft ? "Estimated fee" : c.termInvoice ? "Extension fee" : "Campaign fee";
  const invoiceButton = document.getElementById("cd-invoice-btn");
  invoiceButton.textContent = c.termInvoice ? "Original invoice" : "Invoice";
  invoiceButton.disabled = draft || !c.fee;
  invoiceButton.hidden = invoiceButton.disabled;
  const receipts = document.getElementById("receipt-list");
  receipts.replaceChildren();
  const adjustments = campaignAdjustments(c);
  receipts.hidden = invoiceButton.disabled;
  receipts.open=false;
  const summary=document.createElement("summary");
  summary.textContent="Receipts ("+(adjustments.length+1)+")";
  receipts.append(summary);
  adjustments.sort((a,b)=>(b.date || "").localeCompare(a.date || ""));
  for (const a of adjustments) {
    const btn = document.createElement("button");
    btn.className = "btn-outline-pill";
    btn.textContent = displayDate(a.start || a.date)+" · "+(a.renewDays ? "+"+a.renewDays+" days" : "Adjustment")+" · ₹"+a.total.toLocaleString("en-IN")+" ↗";
    btn.onclick = () => window.openInvoiceModal({invoice:a.invoice,owner:a.owner,property:a.land,pkg:a.renewDays ? [a.pkg || a.renewDays+" day extension",a.slot,a.apps?.join(" + ")].filter(Boolean).join(" · ") : "Adjustment to "+a.adjustmentFor,base:a.base,gst:a.total-a.base,total:a.total,status:"Paid"});
    receipts.append(btn);
  }
  const original=c.originalReceipt || campaignReceipt(c);
  invoiceButton.textContent=displayDate(original.start || original.date)+" · Original invoice · "+money(original.total || 0);
  receipts.append(invoiceButton);
  document.getElementById("cd-subtitle").textContent = `${c.pkg ? c.pkg+" · " : ""}Landowner: ${c.owner} · Listing: ${c.landId} · ${c.apps.join(" & ")}`;
  document.getElementById("cd-fee").textContent = c.fee ? `₹${c.fee.toLocaleString("en-IN")}` : "Internal";
  const allRunsTotal = lifetimeSpend(c);
  document.getElementById("cd-pay-note").textContent=draft?"Draft estimate only":c.payStatus+" · "+(c.termInvoice || c.invoice);
  lifetime.textContent="Lifetime · "+money(allRunsTotal)+" spent · "+c.viewsNum.toLocaleString("en-IN")+" views · "+c.tapsNum.toLocaleString("en-IN")+" clicks · "+c.inquiries+" leads";
  document.getElementById("detail-targets").textContent=c.apps.join(" + ");
  document.getElementById("cd-views").textContent=run?.viewsNum.toLocaleString("en-IN") ?? "—";
  document.getElementById("cd-inquiries").textContent=run?.inquiries ?? "—";
  document.getElementById("cd-duration").textContent = c.duration;
  document.getElementById("cd-days-left").textContent = c.daysLeft+(c.status==="Paused" ? " · Slot reserved, dates unchanged" : "");
  document.getElementById("cd-edit-btn").hidden = c.status==="Ended";
  document.getElementById("cd-placement-badge").textContent = c.slot.toUpperCase();
  document.getElementById("cd-creative-img").src = c.hero;
  document.getElementById("cd-creative-name").textContent = `${c.name} (${c.landId})`;

  const ratio=(n,d)=>d ? (100*n/d).toFixed(1)+"%" : "—";
  const metrics=[
    ["Views",run?.viewsNum?.toLocaleString("en-IN")],
    ["Clicks",run?.tapsNum?.toLocaleString("en-IN")],
    ["Leads",run?.inquiries?.toLocaleString("en-IN")],
    ["CTR",ratio(run?.tapsNum,run?.viewsNum)],
    ["Click to lead",ratio(run?.inquiries,run?.tapsNum)],
    ["Cost per lead",run?.inquiries && (run?.fee ?? c.fee) ? money(Math.round((run?.fee ?? c.fee)/run.inquiries)) : "—"]
  ];
  document.getElementById("run-metrics").innerHTML=metrics.map(([label,value])=>`<div><dt>${label}</dt><dd>${value ?? "—"}</dd></div>`).join("");
  const cpiEl = document.getElementById("cd-cpi");
  document.getElementById("cd-ctr").textContent = ratio(c.tapsNum,c.viewsNum);
  document.getElementById("cd-inq-rate").textContent = ratio(c.inquiries,c.tapsNum);
  if (cpiEl) {
    cpiEl.textContent = c.inquiries > 0 && allRunsTotal > 0
      ? money(Math.round(allRunsTotal / c.inquiries))
      : allRunsTotal === 0 ? "Internal" : "—";
  }
  document.getElementById("cd-app-breakdown-sub").textContent = c.inquiries ? `${leadSourceFor(c,c.apps[0])} · ${c.inquiries} lifetime leads` : "No buyer inquiries recorded yet";
  const escCd = typeof window.htmlText === "function" ? window.htmlText : (v) => String(v ?? "");
  document.getElementById("cd-app-breakdown").innerHTML = c.appSplit.map((s) => `<div style="margin-bottom:18px;"><div class="source-row-top"><span>${escCd(s.app)}</span><span>${s.count} (${s.pct}%)</span></div><div class="source-track"><span style="width:${s.pct}%;background:${escCd(s.color)};"></span></div></div>`).join("");

  const matched = IN_APP_INQUIRIES.filter((x) => x.campaignId === c.id);
  const cdInqNote = document.getElementById("cd-inq-note");
  if (cdInqNote) {
    cdInqNote.textContent = c.inquiries > matched.length
      ? `Showing ${matched.length} logged sample of ${c.inquiries} total inquiries`
      : `${matched.length} logged inquir${matched.length === 1 ? "y" : "ies"}`;
  }
  const cdInqEl = document.getElementById("cd-recent-inquiries");
  cdInqEl.innerHTML = matched.length
    ? matched.map((m) => `<div class="ri-row clickable-row" data-cd-inq="${escCd(m.id)}" tabindex="0" role="button"><div class="ri-lead"><span class="ri-avatar" style="background:#e9f4d5;">${escCd(m.initials)}</span><div><strong>${escCd(m.name)}</strong><div class="buyers-subtitle">${escCd(m.email)}</div><small>${escCd(m.runInvoice || (c.invoice==="INTERNAL"?"Internal campaign":c.invoice))}</small></div></div><span class="app-pill ${m.app === "User App" ? "user" : "agent"}">${escCd(m.app)}</span><span class="ri-verified">${escCd(m.tier.split(" ")[0])}</span></div>`).join("")
    : `<div class="empty-state" style="margin-top:12px;">No buyer inquiries logged for this campaign yet.</div>`;
  cdInqEl.querySelectorAll("[data-cd-inq]").forEach((row) => {
    const go = () => {
      window.switchPage("requests",{subtab:"inquiries",inquiryId:row.dataset.cdInq});
    };
    row.onclick = go;
    row.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
  });

  document.getElementById("cd-edit-btn").textContent = c.savedEdit || c.status==="Draft" ? "Resume draft" : "Edit";
  document.getElementById("cd-edit-btn").onclick = () => window.switchPage("campaign-editor", { mode: "edit", campaign: c, returnTo: "campaign-detail" });
  document.getElementById("cd-invoice-btn").onclick = () => {
    if (draft || !c.fee) return;
    const record = c.originalReceipt || campaignReceipt(c);
    const base = record.base ?? Math.round(record.total / 1.18);
    window.openInvoiceModal({invoice:record.invoice,owner:record.owner,property:record.land,pkg:[record.pkg,record.slot,record.apps?.join(" + "),record.days && dayCount(record.days)].filter(Boolean).join(" · "),base,gst:record.total-base,total:record.total,status:c.payStatus});
  };
  const pauseBtn = document.getElementById("cd-pause-btn");
  const canPauseToggle = c.status === "Live" || c.status === "Expiring Soon" || c.status === "Paused";
  pauseBtn.classList.toggle("hidden", !canPauseToggle);
  pauseBtn.textContent = c.status === "Paused" ? "Resume" : "Pause";
  pauseBtn.onclick = () => {
    window.toggleCampaignPause(c);
    renderCampaignDetail(c);
  };
  const remove=document.getElementById("cd-delete-btn");
  remove.hidden=isArchived(c);
  remove.disabled=protectedTerm(c);
  remove.textContent=protectedTerm(c)?"Protected through "+displayDate(c.endDate):c.status==="Ended"?"Archive":"Delete";
  document.getElementById("cd-delete-btn").onclick = () => {
    if (protectedTerm(c)) return window.showToast("Prepaid through "+displayDate(c.endDate)+". Deletion is available after expiry.");
    window.openDeleteModal(c.name, () => {
      if (!window.deleteCampaignById(c.id)) return false;
      window.showToast((isArchived(c)?"Archived ":"Deleted ")+c.name);
      window.switchPage("campaigns");
    },removalOptions(c));
  };
  document.getElementById("cd-view-all-inq").onclick = () => {
    openOverviewQueue("inquiries");
  };
  renderTrendBars();
}

function renderTrendBars() {
  const c = flowState.detailCampaign || CAMPAIGNS[0];
  const el = document.getElementById("cd-trend-bars");
  const period = document.getElementById("trend-period");
  const actual = c?.dailyInquiries?.some(d=>d.date>=c.startDate && d.date<=c.endDate) || false;
  const mode=flowState.detailTrendMode;
  const sample=document.getElementById("trend-sample");
  const empty=!actual && !flowState.showSample;
  el.closest(".trend-chart-card").classList.toggle("no-records",empty);
  sample.hidden=actual || !c;
  sample.textContent=flowState.showSample?"Hide sample trend":"Show sample trend";
  sample.onclick=()=>{flowState.showSample=!flowState.showSample;renderTrendBars();};
  if (!c || (!actual && !flowState.showSample)) {
    period.textContent="";
    el.style.gridTemplateColumns="1fr";
    el.innerHTML=c.status==="Scheduled" ? '<div class="empty-state">Tracking begins on '+displayDate(c.startDate)+'.</div>' : '<div class="empty-state">No daily inquiry data for this run.</div>';
    sample.hidden=c.status==="Scheduled" || c.status==="Draft";
    return;
  }
  const data = buildTrendSeries(actual?c:{...c,dailyInquiries:null},mode);
  const end = c.endDate && c.endDate<TODAY_ISO ? c.endDate : TODAY_ISO;
  const start = shiftIso(end,mode==="daily"?-6:-13);
  period.textContent=(actual ? "Recorded" : "Illustration only · Campaign has no daily records")+
    " · "+displayDate(start)+" – "+displayDate(end)+" · "+data.reduce((sum,d)=>sum+d.val,0)+(actual?" inquiries":" sample inquiries");
  if (flowState.detailActiveBar >= data.length) flowState.detailActiveBar = data.length - 1;
  el.style.gridTemplateColumns = `repeat(${data.length}, 1fr)`;
  el.innerHTML = data.map((d, i) => `
    <div class="tbar-col ${i === flowState.detailActiveBar ? "active" : ""}" data-tbar="${i}" tabindex="0" role="button" aria-description="${actual ? "Leads" : "Sample leads"}" aria-describedby="trend-period">
      <div class="tbar-tip" aria-hidden="true">${d.val} ${actual?"":"sample "}inquiries</div>
      <div class="tbar" style="height:${d.h}%;">${d.val}</div><span>${d.label}</span>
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

// An approval is valid only for a specific pair of runs and their placement.
function runKey(c) {
  return JSON.stringify([c.id,c.termInvoice || c.invoice,c.startDate,c.endDate,c.slot,[...c.apps].sort()]);
}
function approvedOverlap(a,b) {
  const matches=(x,y)=>x.overlaps?.find(entry=>entry.run===runKey(x) && entry.peer===runKey(y))?.reason;
  return matches(a,b) || matches(b,a);
}
function findSlotConflict() {
  const slot=document.getElementById("ed-slot").value;
  const startDate=document.getElementById("ed-start").value;
  const endDate=document.getElementById("ed-end").value;
  if (!startDate || !endDate || endDate<startDate) return {incomplete:true,conflict:null,conflicts:[]};
  const record={...flowState.editCampaign,slot,startDate,endDate,apps:flowState.draft.apps};
  const conflicts=CAMPAIGNS.filter(c=>c.id!==record.id && reservesSlot(c) && c.slot===slot &&
    c.apps.some(app=>record.apps.includes(app)) && datesOverlap(startDate,endDate,c.startDate,c.endDate) &&
    !approvedOverlap(c,record));
  return {incomplete:false,conflict:conflicts[0],conflicts};
}
function overlapLabel(c) {
  return c.name+" · "+displayDate(c.startDate)+" – "+displayDate(c.endDate);
}

function settledCampaign() {
  const c = flowState.editCampaign;
  return c && c.status!=="Draft" && c.payStatus==="Paid" ? c : null;
}

function prepaidTermsValid(d) {
  const req = PROMO_REQUESTS.find(r=>r.id===flowState.sourceRequestId);
  const camp = settledCampaign();
  const terms = req || camp;
  if (!terms) return !flowState.sourceRequestId && d.type==="GLC Internal" &&
    d.payStatus==="Waived (Internal)" && d.baseFee===0;
  if (d.type!=="Landowner Paid" || d.payStatus!=="Paid" || d.invoice!==terms.invoice ||
      d.baseFee!==terms.baseFee || d.owner!==terms.owner || d.landId!==terms.landId ||
      d.slot!==terms.slot || d.apps.join()!==terms.apps.join()) return false;
  if (d.needsChoice) return false;
  if (camp) return camp.endDate>=TODAY_ISO && d.startDate===camp.startDate && d.endDate===camp.endDate;
  return req.status!=="Changes Requested" && req.payStatus==="Paid" && d.startDate>=TODAY_ISO && d.endDate===shiftIso(d.startDate,req.days-1)
    && paidInvoices.some(p=>p.invoice===req.invoice && p.total===req.totalFee);
}

function validateEditorForm(live=false) {
  const err = document.getElementById("ed-form-error");
  if (flowState.draft.needsChoice) {
    const box=document.getElementById("revision-compare");
    box.hidden=false;
    box.querySelector("button")?.focus();
    window.showToast("Confirm the advertiser update first.");
    return false;
  }
  const draft=flowState.draft;
  const image=document.getElementById("ed-creative-thumb");
  if (draft.creativeImg?.startsWith("data:") && creativeError(image,document.getElementById("ed-slot").value)) {
    window.showToast(creativeError(image,document.getElementById("ed-slot").value));
    return false;
  }
  const name = document.getElementById("ed-name").value.trim();
  const landId = document.getElementById("ed-land-id").value.trim();
  const owner = document.getElementById("ed-owner").value.trim();
  const rawFee = document.getElementById("ed-budget").value.trim();
  const fee = Number(rawFee);
  const s = document.getElementById("ed-start").value;
  const e = document.getElementById("ed-end").value;
  const inv = settledCampaign()?.invoice || document.getElementById("ed-invoice").value.trim();
  const isInternal = document.getElementById("ed-type").value === "GLC Internal";
  const dupCampInv = !isInternal && inv && CAMPAIGNS.some((c) => c.status !== "Draft" && c.invoice === inv && (!flowState.editCampaign || c.id !== flowState.editCampaign.id));
  const { conflict } = findSlotConflict();
  const overrideChecked = document.getElementById("ed-conflict-override").checked;
  const overrideReason = document.getElementById("ed-conflict-reason").value.trim();

  const settled = settledCampaign();
  const errors = [];
  document.querySelectorAll(".editor-feedback").forEach(node=>node.remove());
  document.querySelectorAll("#page-campaign-editor [aria-invalid]").forEach(el=>{
    el.removeAttribute("aria-invalid");
    el.removeAttribute("aria-describedby");
  });
  function invalid(field,message) {
    const el = document.getElementById("ed-"+field);
    if (errors.some(error => error.el === el)) return;
    el.setAttribute("aria-invalid","true");
    const note = document.createElement("small");
    note.className = "editor-feedback";
    note.id = el.id+"-feedback";
    note.textContent = message;
    el.setAttribute("aria-describedby",note.id);
    (el.closest(".efield") || el.parentElement).append(note);
    errors.push({el,message});
  }
  const request = PROMO_REQUESTS.find(r=>r.id===flowState.sourceRequestId);
  if (dupCampInv || (!isInternal && paidInvoices.some(p=>p.invoice===inv && request?.invoice!==inv))) invalid("invoice","Invoice already used. Choose another reference.");
  if (settled && (isInternal || inv!==settled.invoice || document.getElementById("ed-pay-status").value!=="Paid")) invalid("invoice","Original payment details must stay unchanged.");
  if (settled && fee!==settled.baseFee) invalid("budget","The prepaid fee cannot be changed.");
  if (!name) invalid("name","Enter a property title.");
  if (!landId) invalid("land-id","Enter the listing ID.");
  if (!owner) invalid("owner","Enter the landowner.");
  if (!isInternal && (!Number.isFinite(fee) || fee<=0)) invalid("budget","Enter a positive fee.");
  if (request && request.payStatus==="Paid" && (document.getElementById("ed-pay-status").value!=="Paid" || fee!==request.baseFee)) invalid("budget","Keep the paid request amount and payment status.");
  if (request && (inv!==request.invoice || isInternal)) invalid("invoice","Keep the original request invoice and paid promotion type.");
  if (!isInternal && (!inv || /^internal$/i.test(inv))) invalid("invoice","Enter an invoice reference.");
  if (request && s && s<TODAY_ISO) invalid("start","Choose today or a later date for the full prepaid term.");
  if (!s) invalid("start","Choose a start date.");
  if (!e || e<s || e<TODAY_ISO) invalid("end","Choose an end date on or after the start and demo date.");
  if (conflict && (!overrideChecked || !overrideReason)) invalid(overrideChecked?"conflict-reason":"conflict-override","Resolve the slot conflict or provide an override reason.");
  err.textContent = errors.map(x=>x.message).join(" ");
  err.classList.toggle("hidden",!errors.length);
  if (!live && errors.length) {
    const firstVisible = errors.find(x => x.el && x.el.getClientRects().length);
    if (firstVisible) firstVisible.el.focus();
    else { err.setAttribute("tabindex", "-1"); err.focus({ preventScroll: true }); }
    window.showToast(err.textContent);
  }
  return !errors.length;
}

function checkSlotConflict() {
  const slot = document.getElementById("ed-slot").value;
  const s = document.getElementById("ed-start").value;
  const e = document.getElementById("ed-end").value;
  const { incomplete, conflict } = findSlotConflict();
  const banner = document.getElementById("slot-status-banner");
  const schedule = document.getElementById("ed-date-error");
  schedule.replaceChildren();
  schedule.classList.add("hidden");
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
    banner.textContent = slot+" overlaps "+findSlotConflict().conflicts.map(c=>overlapLabel(c)+" ("+c.status+")").join(", ")+". ";
    const next = document.createElement("button");
    next.type = "button";
    next.className = "link-btn";
    next.textContent = "Find next available dates";
    next.onclick = () => {
      const start = document.getElementById("ed-start");
      const end = document.getElementById("ed-end");
      const span = Math.round((Date.parse(e)-Date.parse(s))/86400000);
      let hit = conflict;
      while (hit) {
        start.value = shiftIso(hit.endDate,1);
        end.value = shiftIso(start.value,span);
        hit = findSlotConflict().conflict;
      }
      start.dispatchEvent(new Event("input"));
      start.focus();
    };
    if (settledCampaign()) { ovWrap.classList.remove("hidden"); ovReason.classList.toggle("hidden", !ovCheck.checked); return; }
    banner.append(" ",next);
    ovWrap.classList.remove("hidden");
    ovReason.classList.toggle("hidden", !ovCheck.checked);
  } else {
    banner.className = "slot-status-banner ok";
    banner.textContent = `✓ Slot available on ${flowState.draft.apps.join(" & ")} for ${displayDate(s)} → ${displayDate(e)}.`;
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

  const payEl = document.getElementById("ed-pay-status");
  const isInternal = document.getElementById("ed-type").value === "GLC Internal";
  const settled = settledCampaign();
  const req = PROMO_REQUESTS.find(r=>r.id===flowState.sourceRequestId);
  const terms = req || settled;
  document.getElementById("page-campaign-editor").classList.toggle("prepaid-editor",Boolean(terms));
  const summary=document.getElementById("paid-terms");
  summary.hidden=!terms;
  if (terms) {
    const title=[terms.pkg || "Prepaid promotion",terms.days?dayCount(terms.days):terms.duration,money(terms.totalFee ?? terms.fee)+" paid"].filter(Boolean).join(" · ");
    summary.innerHTML=`<strong>${htmlText(title)}</strong><br>${htmlText(terms.slot)} · ${htmlText(terms.apps.join(" + "))}<br>${htmlText([terms.owner,terms.landId,terms.termInvoice || terms.invoice].join(" · "))}`;
  }
  if(req) {
    const quote=paidInvoices.find(p=>p.invoice===req.invoice && p.estimated);
    if(quote) {
      summary.innerHTML+="<br>Checkout estimate "+displayDate(quote.start)+" – "+displayDate(quote.end);
      if(document.getElementById("ed-start").value!==quote.start) {
        summary.innerHTML+=quote.start<TODAY_ISO?" · Estimate has passed. Confirm the updated dates.":" · Dates changed after checkout. Review availability and the selected start.";
      }
    }
  }
  const selectedStart=document.getElementById("ed-start").value;
  if(req && selectedStart) summary.insertAdjacentHTML("beforeend",queueWarning(req,req.days,true,false,selectedStart));
  for (const id of ["ed-type","ed-budget","ed-pay-status","ed-invoice"]) {
    const inp = document.getElementById(id);
    inp.disabled = true;
    inp.closest(".efield")?.classList.toggle("locked-term", Boolean(terms));
  }
  for (const id of ["ed-land-id","ed-owner","ed-slot"]) {
    const inp = document.getElementById(id);
    inp.disabled = !!terms;
    inp.closest(".efield")?.classList.toggle("locked-term", Boolean(terms));
  }
  document.querySelectorAll("[data-app-target]").forEach(btn=>btn.disabled=!!terms);
  document.querySelector(".rec-pill").textContent = terms ? "Prepaid" : "Select one or both";
  const start = document.getElementById("ed-start");
  const end = document.getElementById("ed-end");
  start.disabled = !!settled;
  start.closest(".efield")?.classList.toggle("locked-term", Boolean(settled));
  start.min = req ? TODAY_ISO : "";
  end.disabled = !!terms;
  end.closest(".efield")?.classList.toggle("locked-term", Boolean(terms));
  if (req) end.value = start.value ? shiftIso(start.value,req.days-1) : "";
  const base = isInternal ? 0 : Math.max(0, Number(budgetEl.value) || 0);
  const gst = isInternal ? 0 : Math.round(base * 0.18);
  const total = isInternal ? 0 : base + gst;
  document.getElementById("fee-notice").textContent = req ? dayCount(req.days)+" prepaid · Choose the start date. The end date updates automatically."
    : settled ? "Prepaid dates are fixed. Only the advertiser can extend after the campaign ends." : "Internal placements have no promotion fee.";
  document.getElementById("ed-sum-apps").textContent = flowState.draft.apps.join(", ") || "None";
  document.getElementById("ed-sum-slot").textContent = document.getElementById("ed-slot").value;
  document.getElementById("ed-sum-base").textContent = isInternal ? "₹0" : `₹${base.toLocaleString("en-IN")}`;
  document.getElementById("ed-sum-gst").textContent = `₹${gst.toLocaleString("en-IN")}`;
  document.getElementById("ed-summary-budget").textContent = `₹${total.toLocaleString("en-IN")}`;
  const sp = document.getElementById("ed-sum-pay");
  sp.textContent = payEl.value;
  sp.className = `pay-status-pill ${payEl.value === "Paid" ? "paid" : "internal"}`;
  checkSlotConflict();
  if (document.querySelector(".editor-feedback")) validateEditorForm(true);
}

function renderCampaignEditor(mode, camp, resetDraft = false, returnTo = null, keepDraft = false) {
  flowState.editorMode = mode;
  flowState.editCampaign = mode === "edit" ? camp : null;
  if (returnTo) flowState.editorReturnTo = returnTo;
  if (!keepDraft) {
    if (mode === "create" && resetDraft) { flowState.draft = BLANK_DRAFT(); flowState.sourceRequestId = null; }
    if (mode === "edit" && camp) {
      flowState.sourceRequestId = camp.sourceRequestId || (camp.status === "Draft" && PROMO_REQUESTS.find(r=>r.invoice===camp.invoice)?.id) || null;
      flowState.draft = camp.savedEdit ? clone(camp.savedEdit) : {
        name: camp.name, landId: camp.landId, owner: camp.owner, type: camp.type,
        apps: [...camp.apps], slot: camp.slot, zone: camp.zone, baseFee: camp.baseFee != null ? camp.baseFee : Math.round(camp.fee / 1.18),
        startDate: camp.startDate, endDate: camp.endDate, payStatus: camp.payStatus,
        revision:camp.revision, invoice: camp.invoice, headline: camp.headline, creativeImg: camp.hero, isCustomImg: camp.hero.startsWith("data:"),
      };
    }
    flowState.editorDirty = false;
  }
  if (!keepDraft) {
    document.querySelectorAll("#page-campaign-editor [aria-invalid]").forEach(el=>{el.removeAttribute("aria-invalid");el.removeAttribute("aria-describedby");});
    document.querySelectorAll(".editor-feedback").forEach(node=>node.remove());
    document.getElementById("ed-conflict-override").checked = false;
    document.getElementById("ed-conflict-reason").value = "";
  }
  document.getElementById("editor-heading").textContent = camp?.savedEdit ? "Resume saved edits" : mode === "edit" ? "Edit campaign" : "New campaign";
  const d = flowState.draft;
  const source=PROMO_REQUESTS.find(r=>r.id===flowState.sourceRequestId);
  if (source?.status==="Changes Requested") {
    window.switchPage("requests",{subtab:"review",reqId:source.id});
    return;
  }
  if (source) document.getElementById("editor-heading").textContent="Review prepaid campaign";
  document.getElementById("identity-title").textContent=source || settledCampaign() ? "Property" : "Property and landowner";
  document.getElementById("placement-title").textContent=source || settledCampaign() ? "Target location" : "Apps and placement";
  const conflictBox=document.getElementById("revision-compare");
  conflictBox.hidden=true;
  if (source && !keepDraft) {
    const revision=source.revision || 0;
    const zone=source.zone.endsWith(" Zone") ? source.zone : source.zone+" Zone";
    if (camp && revision>(camp.revision || 0)) {
      const original={headline:d.headline,creativeImg:d.creativeImg,zone:d.zone};
      const revised={headline:source.headline,creativeImg:source.creativeImg,zone};
      Object.assign(d,revised);
      conflictBox.hidden=false;
      conflictBox.innerHTML=`<h2>Review the resubmission</h2><p>The advertiser updated this request after the draft was saved. Confirm the latest version to proceed. The earlier draft is shown for reference.</p>
        ${[revised,original].map((item,i)=>`<button type="button" ${i?"disabled":""}><img alt="" src="${htmlText(item.creativeImg)}"><span><strong>${i?"Saved draft":"Advertiser update"}</strong>${htmlText(item.headline)} · ${htmlText(item.zone)}</span></button>`).join("")}`;
      d.needsChoice=true;
      conflictBox.querySelectorAll("button").forEach((btn,i)=>btn.onclick=()=>{
        if (i) return;
        Object.assign(d,revised);
        d.needsChoice=false;
        d.isCustomImg=d.creativeImg.startsWith("data:");
        flowState.editorDirty=true;
        renderCampaignEditor(mode,camp,false,returnTo,true);
      });
    }
    d.revision=revision;
  }
  const terms = settledCampaign() || PROMO_REQUESTS.find(r=>r.id===flowState.sourceRequestId);
  if (terms) {
    Object.assign(d,{owner:terms.owner,landId:terms.landId,slot:terms.slot,apps:[...terms.apps],type:"Landowner Paid",payStatus:"Paid",invoice:terms.invoice,baseFee:terms.baseFee});
    if (settledCampaign()) Object.assign(d,{startDate:terms.startDate,endDate:terms.endDate});
    else if (!d.startDate || d.startDate<TODAY_ISO) d.startDate=TODAY_ISO;
  }
  document.getElementById("ed-name").value = d.name;
  document.getElementById("ed-land-id").value = d.landId;
  document.getElementById("ed-owner").value = d.owner;
  document.getElementById("ed-type").value = d.type;
  document.getElementById("ed-slot").value = d.slot;
  const zone = document.getElementById("ed-location");
  if (d.zone && !Array.from(zone.options).some(opt=>opt.value===d.zone)) zone.add(new Option(d.zone,d.zone));
  zone.value = d.zone || zone.options[0].value;
  document.getElementById("ed-budget").value = d.baseFee;
  document.getElementById("ed-start").value = d.startDate;
  document.getElementById("ed-end").value = d.endDate;
  document.getElementById("ed-pay-status").value = d.payStatus;
  document.getElementById("ed-invoice").value = camp?.termInvoice || d.invoice;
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
  updateEditorSummary();
}

function exitEditorTarget() {
  flowState.editorDirty = false;
  if (flowState.editorReturnTo === "campaign-detail" && flowState.editCampaign) {
    window.switchPage("campaign-detail", { campaign: flowState.editCampaign });
  } else if (flowState.editorReturnTo === "requests") {
    if(history.state?.returnTo==="requests") return history.back();
    history.replaceState({page:"requests",subtab:"review"},"","#requests/review");
    window.switchPage("requests", { subtab:"review",reqId:flowState.sourceRequestId });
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
  if (saveCampaignFromDraft("Draft", true)) {
    window.showToast("Draft saved");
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
  flowState.draft.invoice = flowState.draft.type === "GLC Internal" ? "INTERNAL" : settledCampaign()?.invoice || rawInv;
  flowState.draft.headline = document.getElementById("ed-headline").value.trim() || flowState.draft.name;
}

function computeTargetStatusForSave() {
  return campaignState({...flowState.draft,status:flowState.editCampaign?.status});
}

function saveCampaignFromDraft(targetStatus, isPartialDraft = false) {
  const d = flowState.draft;
  const existing = flowState.editCampaign;
  if (d.needsChoice) return validateEditorForm();
  if (!prepaidTermsValid(d) && (!isPartialDraft || settledCampaign())) {
    window.showToast("Check the prepaid terms and dates before publishing.");
    return false;
  }
  if (isPartialDraft && existing && existing.status !== "Draft") {
    const previous = existing.savedEdit;
    existing.savedEdit = {...clone(d),runInvoice:existing.termInvoice || existing.invoice};
    if (!window.persistState()) { existing.savedEdit = previous; return false; }
    flowState.editorDirty = false;
    return true;
  }
  const {conflicts}=findSlotConflict();
  const reason=document.getElementById("ed-conflict-reason").value.trim();
  if (!isPartialDraft && conflicts.length && (!reason || !document.getElementById("ed-conflict-override").checked)) {
    window.showToast("Review the overlapping dates before publishing.",{force:true});
    return false;
  }
  // Work on copies so failed saves can be retried without mutating the open record.
  const before = { campaigns:CAMPAIGNS, paid:paidInvoices, requests:PROMO_REQUESTS };
  CAMPAIGNS = CAMPAIGNS.map(c=>c===existing ? {...c} : c);
  const edited = CAMPAIGNS.find(c=>c.id===existing?.id);
  const total = d.type === "GLC Internal" ? 0 : Math.round(d.baseFee * 1.18);
  const diffDays = d.startDate && d.endDate ? Math.max(1, Math.round((new Date(d.endDate) - new Date(d.startDate)) / 86400000) + 1) : 14;
  const campId = flowState.editorMode === "edit" && flowState.editCampaign ? flowState.editCampaign.id : "camp-" + Date.now();
  const invVal = d.type === "GLC Internal" ? "INTERNAL" : (d.invoice || (isPartialDraft ? `DRAFT-${Date.now().toString().slice(-4)}` : ""));

  if (!isPartialDraft && flowState.sourceRequestId) paidInvoices = paidInvoices.filter(p=>p.invoice!==invVal);

  if (edited) {
    if (settledCampaign() && !edited.originalReceipt) edited.originalReceipt=campaignReceipt(existing);
    Object.assign(edited, {
      name: d.name || "Untitled Draft", landId: d.landId, owner: d.owner, type: d.type, apps: [...d.apps], slot: d.slot,
      zone: d.zone, baseFee: d.baseFee, fee: total, payStatus: d.payStatus, invoice: invVal,
      startDate: d.startDate, endDate: d.endDate, duration: `${diffDays} ${diffDays===1?"Day":"Days"}`,
      daysLeft: targetStatus === "Paused" ? `Paused (ends ${d.endDate})` : targetStatus === "Scheduled" ? `Starts ${d.startDate}` : `${diffDays} days remaining`,
      headline: d.headline, hero: d.creativeImg, thumb: d.creativeImg, status: targetStatus,
      appSplit: edited.appSplit ?? window.computeAppSplit(d.apps, edited.inquiries || 0),
    });
  } else {
    CAMPAIGNS.unshift({
      id: campId, name: d.name || "Untitled Draft", landId: d.landId || "", owner: d.owner || "", type: d.type,
      apps: [...d.apps], slot: d.slot, thumb: d.creativeImg, hero: d.creativeImg, headline: d.headline || d.name || "Draft promotion",
      status: targetStatus, payStatus: d.payStatus, baseFee: d.baseFee, fee: total, invoice: invVal,
      duration: `${diffDays} ${diffDays===1?"Day":"Days"}`, daysLeft: targetStatus === "Live" ? `${diffDays} days remaining` : targetStatus === "Scheduled" ? `Starts ${d.startDate}` : targetStatus,
      startDate: d.startDate, endDate: d.endDate, zone: d.zone, viewsNum: 0, tapsNum: 0, inquiries: 0,
      appSplit: window.computeAppSplit(d.apps, 0),
      funnel: [{ label: "Views", val: "0", pct: 2, color: "#3d4a0d" }, { label: "Taps", val: "0", pct: 2, color: "#bdd327" }, { label: "Inquiries", val: "0", pct: 2, color: "#3d4a0d" }, { label: "Visits", val: "0", pct: 2, color: "#bdd327" }],
    });
  }
  const saved = edited || CAMPAIGNS[0];
  saved.revision=d.revision || 0;
  const source=PROMO_REQUESTS.find(req=>req.id===flowState.sourceRequestId);
  if (source) {
    saved.pkg=source.pkg;
    saved.packageVersion=source.packageVersion;
    saved.packageKey=source.packageKey || packageKeyFor(source);
    saved.checkoutLandId=source.checkoutLandId || source.landId;
    saved.amendments=(source.amendments || []).map(a=>isPartialDraft?a:{...a,reviewer:adminProfile.first+" "+adminProfile.last});
  }
  if (!isPartialDraft) {
    const run=runKey(saved);
    saved.overlaps=[...(saved.overlaps || []).filter(a=>a.run===run),
      ...conflicts.map(peer=>({run,peer:runKey(peer),reason}))];
  }
  const receipt = before.paid.find(p=>p.invoice===invVal);
  if (receipt && !isPartialDraft) {
    saved.confirmedBy = receipt.confirmedBy;
    saved.txnRef = receipt.txnRef;
    saved.paidDays = diffDays;
    saved.originalReceipt = {...receipt,packageKey:receipt.packageKey || saved.packageKey,pkg:receipt.pkg || source?.pkg,land:receipt.land || saved.name,days:diffDays,estimated:false,start:d.startDate,end:d.endDate};
  }
  saved.billingDate = receipt?.date || (existing && existing.status!=="Draft" && existing.payStatus===d.payStatus ? existing.billingDate || existing.startDate : TODAY_ISO);
  if (isPartialDraft) saved.sourceRequestId = flowState.sourceRequestId;
  else {
    delete saved.savedEdit;
    delete saved.sourceRequestId;
    PROMO_REQUESTS = PROMO_REQUESTS.filter(r=>r.id!==flowState.sourceRequestId);
  }
  const ok = window.persistState();
  if (!ok) {
    CAMPAIGNS = before.campaigns;
    paidInvoices = before.paid;
    PROMO_REQUESTS = before.requests;

    return false;
  }
  if (!isPartialDraft && flowState.sourceRequestId) {
    flowState.committedRequestIds.add(flowState.sourceRequestId);
    flowState.sourceRequestId = null;
  }
  if (edited) {
    flowState.editCampaign = edited;
    if (flowState.detailCampaign === existing) flowState.detailCampaign = edited;
  }
  flowState.editorDirty = false;
  pageState.selectedCampaignId=saved.id;
  window.syncDynamicCounts();
  return true;
}

const MAX_IMG_BYTES = 1.5 * 1024 * 1024; // 1.5 MB limit for localStorage persistence
function validateImageFile(file,report=msg=>window.showToast(msg,{force:true})) {
  if (!file.type || !["image/png","image/jpeg","image/webp"].includes(file.type)) {
    report("Please select a valid image file (JPG, PNG, or WebP).");
    return false;
  }
  if (file.size > MAX_IMG_BYTES) {
    report("Image must be 1.5 MB or smaller to save locally.");
    return false;
  }
  return true;
}

function creativeHeight(slot) {
  return slot==="Home Banner"?540:slot==="Featured Listing"?720:1080;
}
function creativeError(image,slot) {
  const h=creativeHeight(slot);
  if (image.naturalWidth<1080 || image.naturalHeight<h || Math.abs(image.naturalWidth/image.naturalHeight-1080/h)>0.01)
    return "Use a 1080 × "+h+" px image or larger with the same proportions for "+slot+" (uploaded: "+image.naturalWidth+" × "+image.naturalHeight+" px).";
  return "";
}
document.getElementById("ed-file-input").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (!validateImageFile(file)) { e.target.value = ""; return; }
  const reader = new FileReader();
  const draft = flowState.draft;
  reader.onerror = () => window.showToast("Unable to read the image.");
  reader.onload = async () => {
    const image = new Image();
    image.src = reader.result;
    try { await image.decode(); } catch { window.showToast("Choose a readable JPG, PNG or WebP."); return; }
    if (draft !== flowState.draft || !document.querySelector("#page-campaign-editor.active") || e.target.files[0]!==file) return;
    flowState.editorDirty = true;
    const error=creativeError(image,document.getElementById("ed-slot").value);
    if (error) {
      e.target.value="";
      document.getElementById("ed-upload-label").textContent=error;
      window.showToast(error);
      return;
    }
    flowState.draft.creativeImg = reader.result;
    flowState.draft.isCustomImg = true;
    document.getElementById("ed-creative-thumb").src = reader.result;
    document.getElementById("ed-upload-label").textContent = `${image.width} × ${image.height} · ${file.name}`;
    document.getElementById("ed-remove-creative").classList.remove("hidden");
    updateEditorSummary();
    window.showToast("Image loaded.");
  };
  reader.readAsDataURL(file);
});

document.getElementById("ed-remove-creative").onclick = () => {
  flowState.draft.creativeImg = "./assets/creative-sunset.jpg";
  flowState.editorDirty = true;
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

["ed-name", "ed-land-id", "ed-owner", "ed-budget", "ed-invoice", "ed-slot", "ed-location", "ed-type", "ed-pay-status", "ed-start", "ed-end", "ed-headline", "ed-conflict-override", "ed-conflict-reason"].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("input", () => { flowState.editorDirty = true; updateEditorSummary(); });
  el.addEventListener("change", () => { flowState.editorDirty = true; updateEditorSummary(); });
});

document.getElementById("ed-preview-btn").onclick = () => {
  if (!validateEditorForm()) return;
  syncDraft();
  window.switchPage("campaign-preview");
};
document.getElementById("ed-draft-btn").onclick = () => {
  syncDraft();
  const isLiveEdit = flowState.editCampaign && flowState.editCampaign.status !== "Draft";
  if (saveCampaignFromDraft("Draft", true)) {
    window.showToast(isLiveEdit
      ? `Saved pending edits for "${flowState.draft.name || "Untitled"}" (live campaign unchanged)`
      : `Saved "${flowState.draft.name || "Untitled Draft"}" as Draft (no billing changes applied)`);
    revealCampaign(pageState.selectedCampaignId);
  }
};

// -------------------- DUAL IN-APP PREVIEW --------------------
function phoneMockupHTML(kind, d) {
  const esc = typeof window.htmlText === "function" ? window.htmlText : (v) => String(v ?? "");
  const isAgent = kind === "agent";
  return `<div class="phone-frame"><div class="phone-screen"><div class="phone-notch"></div><div class="phone-appbar"><span>${isAgent ? "GLC Agent App" : "GLC User App"}</span><span style="font-size:10px;color:#64748b;">${esc(d.slot)}</span></div><div class="phone-ad-card" data-slot="${esc(d.slot)}"><div class="phone-ad-media"><img src="${esc(d.creativeImg)}" alt="${esc(d.name)}" /><span class="phone-sponsored-tag">PROMOTED · ${isAgent ? "AGENT DEAL" : "FEATURED LAND"}</span></div><div class="phone-ad-body"><strong>${esc(d.name)}</strong><p>${esc(d.headline)}</p>${isAgent ? `<div class="phone-agent-meta"><span>ID: ${esc(d.landId)}</span><span>Owner: ${esc(d.owner)}</span></div>` : `<div style="font-size:10px;color:#64748b;">${esc(d.zone)} · Listing ${esc(d.landId)}</div>`}<button type="button" disabled class="phone-ad-cta">${isAgent ? "Share With Buyer / Log Lead" : "View Plot & Request Callback"}</button></div></div><div class="phone-skeleton"><div class="phone-skel-bar" style="width:55%;"></div><div class="phone-skel-bar" style="width:88%;"></div><div class="phone-skel-bar" style="width:70%;"></div></div><div class="phone-skeleton"><div class="phone-skel-bar" style="width:45%;"></div><div class="phone-skel-bar" style="width:82%;"></div></div></div></div>`;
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
  document.getElementById("pv-name").textContent = d.name+(d.revision?" · Revision "+d.revision:"");
  document.getElementById("pv-land-id").textContent = d.landId;
  document.getElementById("pv-owner").textContent = d.owner;
  document.getElementById("pv-apps").innerHTML = d.apps.map((a) => `<span class="app-pill ${a === "User App" ? "user" : "agent"}">${a}</span>`).join("");
  const overlap=document.getElementById("pv-overlap");
  const peers=findSlotConflict().conflicts;
  overlap.hidden=!peers.length;
  overlap.textContent=peers.length?"Shared placement with "+peers.map(overlapLabel).join(", ")+" · "+document.getElementById("ed-conflict-reason").value.trim():"";
  document.getElementById("pv-slot").textContent = `${d.slot} · ${d.zone}`;
  const request=PROMO_REQUESTS.find(r=>r.id===flowState.sourceRequestId);
  const quote=request && paidInvoices.find(r=>r.invoice===request.invoice && r.estimated);
  const comparison=document.getElementById("pv-comparison");
  comparison.hidden=!request;
  comparison.textContent=request?[request.pkg,dayCount(request.days),quote?"Checkout estimate "+displayDate(quote.start)+" – "+displayDate(quote.end)+(quote.start===d.startDate?" (unchanged)":" (dates changed)"):"No checkout estimate recorded"].join(" · "):"";
  document.getElementById("pv-dates").textContent = `${displayDate(d.startDate)} → ${displayDate(d.endDate)}`;
  document.getElementById("pv-budget").textContent = `₹${total.toLocaleString("en-IN")}`;
  const ps = document.getElementById("pv-pay-status");
  ps.textContent = d.payStatus;
  ps.className = `pay-status-pill ${d.payStatus === "Paid" ? "paid" : "internal"}`;
  document.getElementById("pv-inv").textContent = settledCampaign()?.termInvoice || d.invoice;
  const resultingStatus = computeTargetStatusForSave();
  document.getElementById("pv-foot-note").textContent = `Resulting status · ${resultingStatus} (${displayDate(d.startDate)} → ${displayDate(d.endDate)}) · ${d.apps.join(" + ")}.`;
  const launchBtn = document.getElementById("pv-launch-btn");
  launchBtn.disabled = false;
  document.getElementById("pv-settlement").textContent = d.payStatus==="Paid" ? "Paid by advertiser" : "";
  launchBtn.textContent = flowState.editorMode === "edit" ? `Save changes (${resultingStatus})` : resultingStatus === "Live" ? "Publish now" : resultingStatus==="Scheduled" ? "Schedule campaign" : "Publish now";
  renderPhoneStage();
}

const backToEd = () => history.back();
document.getElementById("pv-back-btn").onclick = backToEd;
document.getElementById("pv-edit-btn").onclick = backToEd;

document.querySelectorAll("[data-pv-mode]").forEach((btn) => {
  btn.onclick = () => { if (btn.disabled) return; flowState.previewMode = btn.dataset.pvMode; renderPhoneStage(); };
});
document.getElementById("pv-launch-btn").onclick = () => {
  if (flowState.isPublishing || !document.querySelector("#page-campaign-preview.active")) return;
  if (flowState.sourceRequestId && flowState.committedRequestIds.has(flowState.sourceRequestId)) {
    window.showToast("This request has already been published.");
    window.switchPage("campaigns");
    return;
  }
  publishCampaign();
};

function publishCampaign() {
  if (flowState.isPublishing || !document.querySelector("#page-campaign-preview.active")) return;
  const launchBtn = document.getElementById("pv-launch-btn");
  flowState.isPublishing = true;
  launchBtn.disabled = true;

  const newStatus = computeTargetStatusForSave();
  const wasEdit = flowState.editorMode === "edit";
  const ok = saveCampaignFromDraft(newStatus);
  flowState.isPublishing = false;
  if (!ok) {
    launchBtn.disabled = false;
    return;
  }
  window.pushNotification({ title: wasEdit ? "Campaign Updated" : "Campaign Published", tag: flowState.draft.landId, body: `"${flowState.draft.name}" saved as ${newStatus}.`, nav: "campaigns",ref:pageState.selectedCampaignId });
  window.openConfirmation({
    title: wasEdit ? "Campaign Updated!" : newStatus === "Live" ? "Published to GLC Apps!" : "Campaign saved",
    message: `"${flowState.draft.name}"${flowState.draft.revision?" (revision "+flowState.draft.revision+")":""} is now ${newStatus} for ${flowState.draft.apps.join(" & ")} (${displayDate(flowState.draft.startDate)} → ${displayDate(flowState.draft.endDate)}).`,
    onDone: () => revealCampaign(pageState.selectedCampaignId),
  });
};

// -------------------- 3-STEP REPORT WIZARD (Full Validation + Preset Dates + Edit Mode) --------------------
const METRIC_GROUPS = [
  { title: "Revenue & Billing", items: [{ id: "Total Revenue (INR)", desc: "Promotion fees collected from landowners" }, { id: "GST Collected", desc: "Gross GST before refunds · No tax adjustments" }, { id: "Refunds", desc: "Pending and completed refunds for rejected requests" }] },
  { title: "App Performance", items: [{ id: "User App Views", desc: "Estimated User App views" }, { id: "Agent App Views", desc: "Estimated Agent App views" }, { id: "Buyer Inquiries", desc: "In-app callback & site visit leads" },
    {id:"Clicks",desc:"Clicks per run"}, {id:"CTR",desc:"Clicks as a percentage of views"},
    {id:"Click to lead",desc:"Leads as a percentage of clicks"}, {id:"Cost per lead",desc:"Run fee including GST divided by leads so far"}] },
  { title: "Placement Slots", items: [{ id: "Home Banner", desc: "Active on the demo date · Yes or No" }, { id: "Featured Listing", desc: "Active on the demo date · Yes or No" }, { id: "In-App Feed Card", desc: "Active on the demo date · Yes or No" }] },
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

// Keep unfinished settings local to this history entry. Cancel and save replace it.
const wizardFields=["wizardStep","wizardLens","wizardCalTarget","wizardName","wizardStart","wizardEnd",
  "wizardYear","wizardMonthIdx","wizardDay","wizardEmail","editingEmail","wizardFormat","wizardMetrics"];
function rememberWizard() {
  if(location.hash!=="#report-wizard") return;
  const fields=Object.fromEntries(wizardFields.map(key=>[key,flowState[key]]));
  const original=flowState.wizardEditIdx==null ? null : reportsList[flowState.wizardEditIdx];
  history.replaceState({page:"report-wizard",fields,originalKey:original?.reportId || original?.name},"",location.href);
}
function restoreWizard() {
  const {fields,originalKey}=history.state || {};
  if(!fields) return window.openReportWizardForEdit(null,null);
  const idx=originalKey ? reportsList.findIndex(r=>(r.reportId || r.name)===originalKey) : null;
  if(idx===-1) {
    history.replaceState({page:"reports"},"","#reports");
    window.switchPage("reports",{fromHistory:true});
    window.showToast("The original report was removed.",{force:true});
    return;
  }
  for(const key of wizardFields) flowState[key]=fields[key];
  flowState.wizardEditIdx=idx;
  window.switchPage("report-wizard",{fromHistory:true});
}
function validRecipient(field) {
  if(EMAIL_RE.test(field.value.trim())) return true;
  field.setAttribute("aria-invalid","true");
  document.getElementById("recipient-error").textContent="Enter a valid email address.";
  field.focus();
  return false;
}
function renderReportWizard(opening=false) {
  rememberWizard();
  setWizardError("");
  const step = flowState.wizardStep;
  const focusId=document.activeElement.closest(".mini-cal,.mini-filter-row") ? document.activeElement.id : "";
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
  const changed=opening || body.dataset.step!==String(step);
  body.dataset.step=String(step);
  const nextBtn = document.getElementById("wizard-next-btn");

  if (step === 1) {
    nextBtn.textContent = "Continue →";
    const daysInMonth = new Date(flowState.wizardYear, flowState.wizardMonthIdx + 1, 0).getDate();
    const firstDay = (new Date(flowState.wizardYear, flowState.wizardMonthIdx, 1).getDay() + 6) % 7;
    const blanks = Array.from({ length: firstDay }, () => "<span></span>").join("");
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
    body.innerHTML = `
      <h2 style="font-size:26px;font-weight:700;">Reporting period</h2><p class="buyers-subtitle">Demo · ${displayDate(TODAY_ISO)}. ${reportScope}</p>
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
        <button type="button" class="mini-filter-pill ${flowState.wizardCalTarget === "start" ? "active" : ""}" id="cal-target-start" aria-pressed="${flowState.wizardCalTarget==="start"}">Start Date</button>
        <button type="button" class="mini-filter-pill ${flowState.wizardCalTarget === "end" ? "active" : ""}" id="cal-target-end" aria-pressed="${flowState.wizardCalTarget==="end"}">End Date</button>
      </div>
      <div class="mini-cal">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;">
          <button type="button" class="action-icon-btn" id="cal-prev-m" aria-label="Previous month"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="ArrowLeft01Icon" aria-hidden="true"><path d="M15 6C15 6 9.00001 10.4189 9 12C8.99999 13.5812 15 18 15 18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg></button>
          <span>${MONTH_NAMES[flowState.wizardMonthIdx]} ${flowState.wizardYear}</span>
          <button type="button" class="action-icon-btn" id="cal-next-m" aria-label="Next month"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="ArrowRight01Icon" aria-hidden="true"><path d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg></button>
        </div>
        <div class="cal-grid" style="color:#334155;font-size:11px;font-weight:600;"><span>MO</span><span>TU</span><span>WE</span><span>TH</span><span>FR</span><span>SA</span><span>SU</span></div>
        <div class="cal-grid">${blanks}${days.map((d) => {
          const iso = `${flowState.wizardYear}-${String(flowState.wizardMonthIdx + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          const inRange = flowState.wizardStart && flowState.wizardEnd && iso >= flowState.wizardStart && iso <= flowState.wizardEnd;
          const isEdge = iso === flowState.wizardStart || iso === flowState.wizardEnd;
          return `<button type="button" class="cal-day ${isEdge ? "selected" : inRange ? "in-range" : ""}" style="${!isEdge && inRange ? "background:#eef6d6;color:#2f3b07;" : ""}" data-cal-day="${d}" aria-label="${displayDate(iso)}${isEdge?", selected endpoint":""}" aria-pressed="${Boolean(inRange)}">${d}</button>`;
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
    const allIds = METRIC_GROUPS.flatMap((g) => g.items.map((it) => it.id));
    body.innerHTML = `<div class="wizard-metrics-tools"><h2>Choose metrics</h2><div><button type="button" class="mini-filter-pill" id="wiz-select-all">Select all</button><button type="button" class="mini-filter-pill" id="wiz-clear-all">Clear</button></div></div><div class="metrics-3col" role="group" aria-label="Report metrics">${METRIC_GROUPS.map((g) => `<div><h3 style="font-size:16px;font-weight:700;margin-bottom:6px;">${g.title}</h3>${g.items.map((it) => { const sel = flowState.wizardMetrics.has(it.id); return `<div class="metric-opt ${sel ? "selected" : ""}" data-metric="${it.id}" tabindex="0" role="checkbox" aria-checked="${sel}"><div class="metric-opt-top"><span class="metric-check">✓</span></div><strong style="font-size:14px;">${it.id}</strong><small style="font-size:12px;color:#475569;">${it.desc}</small></div>`; }).join("")}</div>`).join("")}</div>`;
    document.getElementById("wiz-select-all").onclick = () => { allIds.forEach((id) => flowState.wizardMetrics.add(id)); renderReportWizard(); };
    document.getElementById("wiz-clear-all").onclick = () => { flowState.wizardMetrics.clear(); renderReportWizard(); };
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
    nextBtn.textContent = flowState.wizardEditIdx != null ? "Save changes" : "Save report";
    const fmts = [
      { id: "HTML", badge: "HTML", title: "Printable HTML Report (.html)", desc: "Formatted executive report ready for browser Print → Save as PDF." },
      { id: "CSV", badge: "CSV", title: "CSV Data Export (.csv)", desc: "Raw promotion & app performance data for spreadsheets." },
      { id: "Excel", badge: "GRP", title: "Grouped HTML (.html)", desc: "Structured tables grouped by User App & Agent App." },
    ];
    const previewData = typeof window.buildFilteredReportRows === "function"
      ? window.buildFilteredReportRows({ metrics: [...flowState.wizardMetrics], startDate: flowState.wizardStart, endDate: flowState.wizardEnd })
      : { cols: [], rows: [] };
    const samples=previewData.rows.filter((row,i,rows)=>i===rows.findIndex(r=>r.record===row.record));
    const missing=previewData.rows.filter(r=>r.record==="Campaign" && r.viewsNum==null).length;
    body.innerHTML = `
      <h2 style="font-size:20px;font-weight:700;">Report setup</h2>
      <div class="efield"><label for="report-name">Report name</label><input id="report-name" maxlength="80" autocomplete="off" aria-describedby="name-preview"><small id="name-preview"></small></div>
      <div role="radiogroup" aria-label="Report format">
      ${fmts.map((f) => `<div class="format-opt ${flowState.wizardFormat === f.id || (f.id === "HTML" && flowState.wizardFormat === "PDF") ? "selected" : ""}" data-fmt="${f.id}" tabindex="0" role="radio" aria-checked="${flowState.wizardFormat === f.id || (f.id === "HTML" && flowState.wizardFormat === "PDF")}"><div class="format-opt-left"><span class="format-icon">${f.badge}</span><div><strong style="font-size:15px;">${f.title}</strong><p style="font-size:12px;color:#334155;">${f.desc}</p></div></div><span class="metric-check" style="${flowState.wizardFormat === f.id || (f.id === "HTML" && flowState.wizardFormat === "PDF") ? "background:#bdd327;border-color:#bdd327;color:#fff;" : ""}">✓</span></div>`).join("")}
      </div>
      <section class="wizard-export-summary">
        <strong>${displayDate(flowState.wizardStart)} – ${displayDate(flowState.wizardEnd)}</strong>
        <p>${previewData.rows.filter(r=>r.record==="Campaign").length} campaign runs · ${previewData.rows.filter(r=>r.record!=="Campaign").length} billing records</p>
        <p>${reportScope}</p>
        ${flowState.wizardMetrics.has("GST Collected")?`<p>${gstScope}</p>`:""}
        ${missing?`<p>${missing} ${missing===1?"run":"runs"} with unavailable performance</p>`:""}
        ${samples.length?`<details><summary>Preview each record type · ${previewData.cols.length} columns</summary>
          ${samples.map(row=>`<h3>${htmlText(row.record)}</h3><dl>${previewData.cols.map(col=>`<div><dt>${htmlText(col.key)}</dt><dd>${htmlText(col.fn(row))}</dd></div>`).join("")}</dl>`).join("")}
        </details>`:"<p>No records match these dates.</p>"}
      </section>
      <div style="display:flex;align-items:center;justify-content:space-between;background:#f8fafc;border-radius:14px;padding:16px 20px;margin-top:20px;gap:12px;flex-wrap:wrap;">
        <div><small style="display:block;font-size:12px;color:#334155;">Demo recipient <span class="demo-pill-tag">Demo config only</span></small>${flowState.editingEmail ? `<input type="email" class="inline-email-input" id="wiz-email-input" aria-label="Delivery email address" value="${htmlText(flowState.wizardEmail)}" />` : `<strong>${htmlText(flowState.wizardEmail)}</strong>`}</div>
        <button type="button" class="btn-outline-pill" style="height:36px;padding:0 16px;font-size:12px;" id="wiz-edit-email">${flowState.editingEmail ? "Save" : "Edit"}</button>
      </div>`;
    const name = document.getElementById("report-name");
    name.placeholder = "Optional · Auto-name by metrics";
    name.value = flowState.wizardName || "";
    const hint=document.getElementById("name-preview");
    hint.textContent="Automatic name · "+defaultReportName();
    hint.hidden=Boolean(name.value.trim());
    name.oninput = () => {
      flowState.wizardName=name.value;
      hint.hidden=Boolean(name.value.trim());
      rememberWizard();
    };
    const recipient=document.getElementById("wiz-email-input");
    if (recipient) {
      recipient.insertAdjacentHTML("afterend",'<small id="recipient-error" class="field-error" role="alert"></small>');
      recipient.setAttribute("aria-describedby","recipient-error");
      recipient.oninput=()=>{
        flowState.wizardEmail=recipient.value;
        recipient.removeAttribute("aria-invalid");
        document.getElementById("recipient-error").textContent="";
        rememberWizard();
      };
    }
    const fmtCards = [...body.querySelectorAll("[data-fmt]")];
    fmtCards.forEach((el, i) => {
      el.onclick = () => { flowState.wizardFormat = el.dataset.fmt; renderReportWizard(); };
      el.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); return; }
        const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const next = fmtCards[(i + step + fmtCards.length) % fmtCards.length];
        flowState.wizardFormat = next.dataset.fmt;
        renderReportWizard();
        body.querySelector(`[data-fmt="${next.dataset.fmt}"]`)?.focus({ preventScroll: true });
      };
    });
    document.getElementById("wiz-edit-email").onclick = () => {
      if (flowState.editingEmail) {
        const v = document.getElementById("wiz-email-input").value.trim();
        if (!validRecipient(recipient)) return;
        flowState.wizardEmail = v;
        flowState.editingEmail = false;
      } else {
        flowState.editingEmail = true;
      }
      renderReportWizard();
      document.getElementById(flowState.editingEmail?"wiz-email-input":"wiz-edit-email").focus();
    };
  }
  const announce=document.getElementById("calendar-announcement");
  announce.textContent=step===1 ? [MONTH_NAMES[flowState.wizardMonthIdx],flowState.wizardYear,"Editing "+flowState.wizardCalTarget+" date",flowState.wizardStart,flowState.wizardEnd].join(" · ") : "";
  if(changed) {
    const heading=body.querySelector("h2,h3") || document.querySelector("[data-wstep].active");
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:"instant"});
    return;
  }
  if (focusId) document.getElementById(focusId)?.focus({preventScroll:true});
  if (focusKey) {
    const value = CSS.escape(focusedOption.getAttribute(focusKey));
    body.querySelector(`[${focusKey}="${value}"]`)?.focus({ preventScroll: true });
  }
}

function defaultReportName() {
  const metrics=[...flowState.wizardMetrics];
  const title=metrics.join(" + ");
  const base=(title.length<=48 ? title : metrics[0]+" + "+(metrics.length-1)+" more")+" · "+flowState.wizardStart+" – "+flowState.wizardEnd;
  const taken=new Set(reportsList.filter((_,i)=>i!==flowState.wizardEditIdx).map(r=>r.name.trim().toLowerCase()));
  let candidate=base.slice(0,80);
  for(let i=2;taken.has(candidate.toLowerCase());i++) {
    const suffix=" ("+i+")";
    candidate=base.slice(0,80-suffix.length)+suffix;
  }
  return candidate;
}

function validateReport(target) {
  const {wizardStart:start,wizardEnd:end,wizardMetrics:metrics} = flowState;
  if (target>1 && (!start || !end || end<start)) {
    flowState.wizardStep=1;
    renderReportWizard();
    setWizardError(!start || !end ? "Choose both start and end dates." : "End date must be on or after start date.");
    const field=document.getElementById(!start?"wiz-start-input":"wiz-end-input");
    field.setAttribute("aria-invalid","true");
    field.setAttribute("aria-describedby","wizard-error");
    field.focus();
    return false;
  }
  if (target>2 && !metrics.size) {
    flowState.wizardStep=2;
    renderReportWizard();
    setWizardError("Choose at least one metric.");
    const first=document.querySelector(".metric-opt[data-metric]");
    first.setAttribute("aria-describedby","wizard-error");
    first.focus({preventScroll:true});
    window.scrollTo({top:0,behavior:"instant"});
    return false;
  }
  return true;
}

document.querySelectorAll("[data-wstep]").forEach((el) => {
  el.setAttribute("role", "button");
  el.setAttribute("tabindex", "0");
  const goStep = () => {
    const target = Number(el.dataset.wstep);
    if (target === flowState.wizardStep) return;
    if (!validateReport(target)) return;
    flowState.wizardStep = target;
    renderReportWizard();
  };
  el.addEventListener("click", goStep);
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goStep(); } });
});

document.getElementById("wizard-back-btn").onclick = () => { if (flowState.wizardStep > 1) { flowState.wizardStep -= 1; renderReportWizard(); } };
document.getElementById("wizard-cancel-btn").onclick = () => { flowState.wizardStep = 1; flowState.wizardEditIdx = null; flowState.editingEmail = false;
  flowState.wizardName="";
  history.replaceState({page:"reports"},"","#reports");
  window.switchPage("reports"); };
document.getElementById("wizard-next-btn").onclick = () => {
  if (!validateReport(flowState.wizardStep+1)) return;
  if (flowState.wizardStep < 3) {
    flowState.wizardStep++;
    renderReportWizard();
  } else {
    if (flowState.editingEmail) {
      const emailInput = document.getElementById("wiz-email-input");
      const v = (emailInput?.value || "").trim();
      if(!validRecipient(emailInput)) return;
      flowState.wizardEmail = v;
      flowState.editingEmail = false;
    }
    const label = flowState.wizardName?.trim() || defaultReportName();
    const idx = flowState.wizardEditIdx;
    const prior = reportsList;
    if (prior.some((item,i)=>i!==idx && item.name.trim().toLowerCase()===label.toLowerCase())) {
      setWizardError("This report name is already in use. Edit the existing report or choose another name.");
      document.getElementById("report-name").focus();
      return;
    }
    const rep = {
      ...(idx!=null ? prior[idx] : {status:"Saved",statusColor:"#166534",icon:"download"}),
      name:label, format:flowState.wizardFormat, email:flowState.wizardEmail, metrics:[...flowState.wizardMetrics],
      startDate:flowState.wizardStart,endDate:flowState.wizardEnd,savedAt:new Date().toISOString(),
      reportId:prior[idx]?.reportId || crypto.randomUUID()
    };
    reportsList = idx!=null ? prior.map((r,i)=>i===idx ? rep : r) : [rep,...prior];
    if (!window.persistState()) {
      reportsList=prior;
      setWizardError("Could not save the configuration. Free storage and retry.");
      return;
    }
    pageState.searchByPage.reports="";
    window.showToast(idx!=null?"Changes saved":"Report saved. Generate a file from Reports.");
    history.replaceState({page:"reports"},"","#reports");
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

  const esc = typeof window.htmlText === "function" ? window.htmlText : (v) => String(v ?? "");
  listEl.innerHTML = NOTIFICATIONS.map((event, i) => {
    const n={...event};
    const day=n.eventDay || (n.date==="Yesterday"?"2026-12-22":n.date==="Today"?"2026-12-23":null);
    n.date=!day?"Earlier":day===TODAY_ISO?"Today":day===shiftIso(TODAY_ISO,-1)?"Yesterday":displayDate(day);
    const expiry=n.expiry || (n.ref==="chevella" && n.title==="Campaign Expiring Soon"?"2026-12-24":null);
    if (expiry) {
      const camp=CAMPAIGNS.find(c=>c.id===n.ref);
      const resolved=expiry<TODAY_ISO || camp?.endDate!==expiry;
      n.title=resolved?"Expiry notice resolved":"Campaign expiring soon";
      n.body=(camp?.name || "Campaign")+" · "+(resolved?"Original expiry ":"Ends ")+displayDate(expiry);
    }
    return `
    <button type="button" class="notif-pop-item" data-nidx="${i}">
      <span class="visually-clipped">${n.unread?"Unread":"Read"}, </span>
      <span class="notif-pop-title-row">
        <span><strong>${esc(n.title)}</strong><span class="notif-pop-date">${esc(n.date)}</span></span>
        ${n.unread ? `<span class="notif-blue-dot"></span>` : ""}
      </span>
      <span class="notif-pop-tag">• ${esc(n.tag)}</span>
      <span class="notif-pop-body"><span class="notice-copy">${esc(n.body)}</span><span class="notif-pop-time">${esc(n.time)}</span></span>
    </button>`;}).join("");

  listEl.querySelectorAll("[data-nidx]").forEach((item) => {
    const go = () => {
      const n = NOTIFICATIONS[Number(item.dataset.nidx)];
      const unread=n.unread;
      n.unread = false;
      if (!window.persistState()) n.unread=unread;
      window.renderNotifications();
      document.getElementById("notif-popover").classList.add("hidden");
      document.getElementById("notif-btn").setAttribute("aria-expanded", "false");
      if (n.nav === "requests") {
        const subtab = n.subtab || "review";
        const reqId = subtab === "review" && PROMO_REQUESTS.some(r => r.id === n.ref) ? n.ref : undefined;
        if (subtab === "review" && n.ref && !reqId) window.showToast(`Request ${n.ref} was already processed`);
        const inquiryId=subtab==="inquiries"?(n.ref || n.tag):undefined;
        if (inquiryId && !IN_APP_INQUIRIES.some(i=>i.id===inquiryId)) return window.showToast("Inquiry unavailable");
        window.switchPage("requests", { subtab, reqId,inquiryId, query: "" });
      } else if (n.nav === "campaigns") {
        if (n.ref) {
          if (!historyCampaign(n.ref)) return window.showToast("That campaign is no longer available");
          revealCampaign(n.ref);
          return;
        }
        window.switchPage("campaigns");
      } else {
        window.switchPage(n.nav || "dashboard");
      }
    };
    item.addEventListener("click", go);

  });
};

const notifBtnEl = document.getElementById("notif-btn");
const notifPopEl = document.getElementById("notif-popover");
notifBtnEl.addEventListener("click", (e) => {
  e.stopPropagation();
  const isHidden = notifPopEl.classList.toggle("hidden");
  notifBtnEl.setAttribute("aria-expanded", String(!isHidden));
  if (!isHidden) {
    window.renderNotifications();
    if (window.shouldAnimate) gsap.fromTo(notifPopEl, { y: -8, opacity: 0 }, { y: 0, opacity: 1, duration: 0.22 });
    const first = notifPopEl.querySelector("button, [tabindex='0']");
    if (first) first.focus({ preventScroll: true });
  }
});
function dismissNotifications(e) {
  if (!notifPopEl.contains(e.target) && !notifBtnEl.contains(e.target)) {
    notifPopEl.classList.add("hidden");
    notifBtnEl.setAttribute("aria-expanded", "false");
  }
}
document.addEventListener("click",dismissNotifications);
document.addEventListener("focusin",dismissNotifications);
document.getElementById("notif-close").onclick=()=>{
  notifPopEl.classList.add("hidden");
  notifBtnEl.setAttribute("aria-expanded","false");
  notifBtnEl.focus();
};
document.getElementById("notif-refresh-btn").onclick = (e) => {
  e.stopPropagation();
  if (window.shouldAnimate) gsap.fromTo(e.currentTarget, { rotation: 0 }, { rotation: 360, duration: 0.5 });
  window.renderNotifications();
  window.showToast("Notifications refreshed");
};
document.getElementById("notif-mark-all-btn").onclick = (e) => {
  e.stopPropagation();
  const prior=NOTIFICATIONS;
  NOTIFICATIONS=prior.map(n=>({...n,unread:false}));
  if (!window.persistState()) { NOTIFICATIONS=prior;return; }
  window.renderNotifications();
  window.showToast("All notifications marked as read");
};

// -------------------- ADMIN PROFILE (Validation + PW & Logout Modals) --------------------
// Convert between stored DD/MM/YYYY and native date input YYYY-MM-DD
function dobToIso(dob) {
  if (!dob) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dob)) return dob;
  const parts = dob.split("/");
  return parts.length === 3 ? `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}` : "";
}
function isoToDob(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

window.applyProfileToUI = function () {
  const full = `${adminProfile.first} ${adminProfile.last}`.trim() || "Yashwant Singh";
  document.getElementById("prof-first").value = adminProfile.first;
  document.getElementById("prof-last").value = adminProfile.last;
  document.getElementById("prof-dob").value = dobToIso(adminProfile.dob);
  document.getElementById("prof-phone").value = adminProfile.phone;
  document.getElementById("prof-email").value = adminProfile.email;
  document.querySelectorAll(".profile-avatar,.admin-avatar").forEach(img=>img.alt=full);
  clearProfileError();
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
  const error=document.getElementById("photo-alert");
  error.textContent="";
  e.target.value="";
  if (!validateImageFile(file,msg=>error.textContent=msg)) return;
  const reader=new FileReader();
  reader.onerror=()=>error.textContent="Could not read this file. Choose another image.";
  reader.onload=async()=>{
    const image=new Image();
    image.src=reader.result;
    try { await image.decode(); }
    catch { reader.onerror(); return; }
    const old=adminProfile.avatar;
    adminProfile.avatar=reader.result;
    if (!window.persistState()) {
      adminProfile.avatar=old;
      error.textContent="Could not save the photo. Free browser storage and try again.";
      return;
    }
    document.querySelectorAll(".profile-avatar,.admin-avatar").forEach(img=>img.src=reader.result);
    window.showToast("Profile photo updated");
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

function clearProfileError() {
  document.getElementById("prof-error").classList.add("hidden");
  document.querySelectorAll('[aria-describedby="prof-error"]').forEach(field=>{
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
  });
}
["prof-first", "prof-last", "prof-dob", "prof-phone", "prof-email"].forEach((id) => {
  document.getElementById(id).addEventListener("input", () => {
    flowState.profileDirty=true;
    document.getElementById("prof-dirty-note").classList.remove("hidden");
    clearProfileError();
  });
});

const profAvatarBtn = document.getElementById("prof-avatar-btn");
if (profAvatarBtn) profAvatarBtn.onclick = () => document.getElementById("prof-avatar-input").click();

const persistRetryBtn = document.getElementById("persist-retry-btn");
if (persistRetryBtn) persistRetryBtn.onclick = () => document.getElementById("persist-error-banner").classList.add("hidden");

document.getElementById("prof-save-btn").onclick = () => {
  const first = document.getElementById("prof-first").value.trim();
  const last = document.getElementById("prof-last").value.trim();
  const dobRaw = document.getElementById("prof-dob").value.trim();
  const dob = /^\d{4}-\d{2}-\d{2}$/.test(dobRaw) ? isoToDob(dobRaw) : dobRaw;
  const phone = document.getElementById("prof-phone").value.trim();
  const email = document.getElementById("prof-email").value.trim();
  const err = document.getElementById("prof-error");

  clearProfileError();
  function invalid(id,msg) {
    const field=document.getElementById("prof-"+id);
    err.textContent=msg;
    err.classList.remove("hidden");
    field.setAttribute("aria-invalid","true");
    field.setAttribute("aria-describedby","prof-error");
    field.focus();
  }
  if(!first || !last) return invalid(first?"last":"first","First and last name are required.");
  if(dob && !validBirthDate(dob)) return invalid("dob","Enter a real birth date on or before the demo date.");
  if(!/^\+?[\d ()-]+$/.test(phone) || !/^\d{10,15}$/.test(phone.replace(/\D/g,"")))
    return invalid("phone","Enter a phone number with 10 to 15 digits.");
  if(!EMAIL_RE.test(email)) return invalid("email","Enter a valid email address.");

  const original = adminProfile;
  adminProfile = { ...adminProfile, first, last, dob, phone, email };
  if (!window.persistState()) { adminProfile=original; return; }
  flowState.profileDirty=false;
  window.applyProfileToUI();
  document.getElementById("prof-dirty-note").classList.add("hidden");
  window.showToast("Profile changes saved (demo)");
};

document.querySelector(".profile-info").onclick = () => window.switchPage("profile");
document.getElementById("admin-alerts-toggle").onclick = (e) => {
  e.currentTarget.classList.toggle("on");
  adminProfile.alertsOn = e.currentTarget.classList.contains("on");
  e.currentTarget.setAttribute("aria-checked", adminProfile.alertsOn ? "true" : "false");
  if (!window.persistState()) {
    adminProfile.alertsOn=!adminProfile.alertsOn;
    e.currentTarget.classList.toggle("on",adminProfile.alertsOn);
    e.currentTarget.setAttribute("aria-checked",String(adminProfile.alertsOn));
    return;
  }
  window.showToast(adminProfile.alertsOn ? "Pop-up confirmations on" : "Pop-up confirmations off · Feed history stays available", { force: true });
};

document.getElementById("admin-logout-btn").onclick = () => openModal("logout-modal");
document.getElementById("logout-cancel").onclick = () => closeModal("logout-modal");
document.getElementById("logout-confirm").onclick = () => {
  closeModal("logout-modal");
  const finish=()=>{
    window.switchPage("dashboard");
    window.showToast("Logout simulated — returned to Dashboard (demo)");
  };
  if(flowState.profileDirty) return guardProfileExit(finish);
  finish();
};

// Initialize notifications right away
window.renderNotifications();

function validBirthDate(value) {
  const iso = value.split("/").reverse().join("-");
  return iso <= TODAY_ISO && Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().startsWith(iso);
}

window.addEventListener("beforeunload", event => {
  if (!flowState.editorDirty && !flowState.profileDirty) return;
  event.preventDefault();
  event.returnValue = true;
});

function guardProfileExit(leave) {
  const dialog = document.getElementById("profile-exit");
  if (dialog.open) return;
  dialog.returnValue="";
  dialog.onclose=()=>{
    if (dialog.returnValue==="save") {
      document.getElementById("prof-save-btn").click();
      if (flowState.profileDirty) return;
    } else if (dialog.returnValue==="discard") {
      window.applyProfileToUI();
      flowState.profileDirty=false;
      document.getElementById("prof-dirty-note").classList.add("hidden");
      document.getElementById("prof-error").classList.add("hidden");
    } else return;
    leave();
  };
  dialog.showModal();
}

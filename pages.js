// =====================================================
// GLC User App & Agent App Pages: Requests, Campaigns, Reports
// localStorage persistence, Rejected/Refunds tab, prepaid receipts,
// real format exports, Campaign search & live donut share computation
// =====================================================

const STORE_KEY = "glc_ad_dash_v4";
let TODAY_ISO = "2026-12-23";
function setDemoDate(date) {
  TODAY_ISO=window.TODAY_ISO=date;
  document.querySelector(".demo-date").textContent="Demo · "+displayDate(date);
  document.querySelector('[for="ed-start"]').textContent="Start date · Demo "+displayDate(date);
}
window.TODAY_ISO = TODAY_ISO;

function money(n) { return "₹"+n.toLocaleString("en-IN"); }

function htmlText(value) {
  const span = document.createElement("span");
  span.textContent = String(value ?? "");
  return span.innerHTML.replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
window.htmlText = htmlText;

function displayDate(iso) {
  return iso ? new Date(iso).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}) : "—";
}

// Distinct pending requests (zero overlap with existing live/paused CAMPAIGNS!)
// Listing-specific demo artwork for placements without distinct property photos.
function listingPlaceholder(id,background,ink) {
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
    <rect width="600" height="600" fill="${background}"/>
    <path d="M-50 320L260 20L680 205M-40 410L280 90L645 255M360 -30L232 92M435 127L515 -10M60 0L260 187M50 644L660 116" stroke="${ink}" opacity=".2" stroke-width="8" fill="none"/>
    <text x="300" y="305" font-family="sans-serif" text-anchor="middle" font-size="64" font-weight="bold" fill="${ink}">${id}</text>
  </svg>`;
  return "data:image/svg+xml,"+encodeURIComponent(svg);
}
const shadnagarArt=listingPlaceholder("GLC-4108","#30451f","#e4efab");
// Demo catalog. Paid requests and invoices snapshot terms at checkout.
const defaultPackages = [
  {key:"field",color:"#83991d",benefit:"Reach buyers browsing farmland listings",pkg:"Field Listing",days:7,slot:"Featured Listing",apps:["User App"],base:10000},
  {key:"agent",color:"#537465",benefit:"Reach agents sourcing land for clients",pkg:"Agent Spotlight",days:7,slot:"In-App Feed Card",apps:["Agent App"],base:10000},
  {key:"both",color:"#a7bc1b",benefit:"Reach buyers and agents on both home screens",pkg:"Both Apps Bundle",days:14,slot:"Home Banner",apps:["User App","Agent App"],base:20000}
];
let farmlandPackages=structuredClone(defaultPackages);
let legacyRates={};
const DEFAULT_PROMO_REQUESTS = [
  {
    id: "PR-1090", submittedOn:"2026-12-23",submittedTime:"13:30", landId: "GLC-LAND-4201", initials: "AN", property: "Keesara Farm Plot", owner: "Arjun Nair",
    phone: "+91 98765 43210", email: "arjun.n@example.com", apps: ["User App", "Agent App"], slot: "Home Banner",
    packageVersion:1,packageKey:"both", pkg: "Both Apps Bundle", days: 14, baseFee: 20000, totalFee: 23600, payStatus: "Paid", invoice: "INV-2026-0421",
    status: "Under Review", zone: "Medchal", headline: "Own clear-title farmland in Keesara from ₹6 Lakhs",
    creativeImg: "./assets/camp-kyc.jpg",
    timeline: [
      { time: "Today, 1:30 PM", head: "Payment Verified (UPI)", sub: "₹23,600 incl. 18% GST · INV-2026-0421", active: true },
      { time: "Today, 1:12 PM", head: "Checkout Started", sub: "14-day Home Banner on User & Agent App", active: false },
    ],
  },
  {
    id: "PR-1088", submittedOn:"2026-12-23",submittedTime:"10:15", landId: "GLC-LAND-4192", initials: "MR", property: "Ibrahimpatnam Acres", owner: "Mohan Rao",
    phone: "+91 98490 31029", email: "mohan.r@example.com", apps: ["Agent App"], slot: "In-App Feed Card",
    packageVersion:1,packageKey:"agent", pkg: "Agent Spotlight", days: 7, baseFee: 10000, totalFee: 11800, payStatus: "Paid", invoice: "INV-2026-0423",
    status: "Under Review", zone: "Shadnagar", headline: "Bulk investor plots — commission tier ready",
    creativeImg: listingPlaceholder("GLC-4192","#e1e7cd","#384226"),
    timeline: [
      { time: "Today, 10:15 AM", head: "Payment Verified (Net Banking)", sub: "₹11,800 incl. 18% GST · INV-2026-0423", active: true },
      { time: "Today, 9:48 AM", head: "Checkout Started", sub: "7-day Feed Card on Agent App", active: false },
    ],
  },
];

const DEFAULT_IN_APP_INQUIRIES = [
  {
    id: "INQ-9012", receivedAt:"2026-12-23T13:20:00+05:30", initials: "AM", name: "Aditi M.", email: "aditi.m@example.com", app: "User App", slot: "Home Banner",
    campaignId: "medchal", campaign: "Medchal Launch", ago: "10 mins ago", assigned: false,
    tier: "Gold Tier", range: "₹25L - ₹50L", phone: "+91 98XXX XXXXX",
    signals: ["Viewed Plot Map", "15m on Listing Details"],
    journey: [
      { head: "Submitted Inquiry Form", sub: "GLC User App · Home Banner → Medchal Farm Plot", time: "10m ago", lime: true },
      { head: "Tapped Sponsored Banner", sub: "User App Home Screen", time: "15m ago", lime: false },
      { head: "Saved Listing", sub: "Bookmarked GLC-LAND-4092", time: "2d ago", lime: false },
    ],
  },
  {
    id: "INQ-9013", receivedAt:"2026-12-22T16:45:00+05:30", initials: "SP", name: "Sneha P.", email: "sneha.p@example.com", app: "User App", slot: "Featured Listing",
    campaignId: "vikarabad", campaign: "Vikarabad Plots", ago: "22 Dec 2026 · 16:45", assigned: false,
    tier: "Silver Tier", range: "₹10L - ₹25L", phone: "+91 97XXX XXXXX",
    signals: ["Viewed Brochure", "Callback Requested"],
    journey: [
      { head: "Submitted Inquiry Form", sub: "GLC User App · Featured Listing → Vikarabad Plots", time: "22 Dec 2026 · 16:45", lime: true },
      { head: "Opened Featured Card", sub: "User App Explore Tab · Clear-title docs viewed", time: "22 Dec 2026 · 16:30", lime: false },
    ],
  },
  {
    id: "INQ-9014", receivedAt:"2026-12-23T11:30:00+05:30", initials: "VS", name: "Vikram S.", email: "vikram.s@example.com", app: "User App", slot: "In-App Feed Card",
    campaignId: "chevella", campaign: "Chevella Orchard", ago: "2 hours ago", assigned: false,
    tier: "Platinum Tier", range: "₹50L - ₹1Cr", phone: "+91 90XXX XXXXX",
    signals: ["Requested Site Visit", "Downloaded Layout PDF"],
    journey: [
      { head: "Site Visit Requested", sub: "GLC User App · In-App Feed Card → Chevella Orchard", time: "2h ago", lime: true },
      { head: "Opened Feed Card", sub: "User App Home Feed", time: "2h ago", lime: false },
    ],
  },
];

const DEFAULT_CAMPAIGNS = [
  {
    id: "medchal", name: "Medchal Launch", landId: "GLC-LAND-4092", owner: "Ravi Kumar", type: "Landowner Paid",
    apps: ["User App", "Agent App"], slot: "Home Banner", thumb: "./assets/camp-hero.jpg", hero: "./assets/camp-hero.jpg",
    headline: "Own clear-title farmland in Medchal from ₹5 Lakhs", status: "Live", payStatus: "Paid",
    baseFee: 20000, fee: 23600, invoice: "INV-2026-0412", duration: "14 Days", daysLeft: "6 days remaining",
    startDate: "2026-12-14", endDate: "2026-12-28", zone: "Hyderabad +50km",
    viewsNum: 18400, tapsNum: 780, inquiries: 42,
    appSplit: [{ app: "User App", count: 27, pct: 64, color: "#3d4a0d" }, { app: "Agent App", count: 15, pct: 36, color: "#bdd327" }],
    funnel: [{ label: "Views", val: "18.4k", pct: 88, color: "#3d4a0d" }, { label: "Taps", val: "780", pct: 40, color: "#bdd327" }, { label: "Inquiries", val: "42", pct: 18, color: "#3d4a0d" }, { label: "Visits", val: "9", pct: 7, color: "#bdd327" }],
  },
  {
    id: "vikarabad", name: "Vikarabad Plots", landId: "GLC-LAND-3810", owner: "Priya Sharma", type: "Landowner Paid",
    apps: ["User App"], slot: "Featured Listing", thumb: "./assets/camp-vikarabad.jpg", hero: "./assets/camp-vikarabad.jpg",
    headline: "Managed mango orchard plots near Vikarabad", status: "Ended", payStatus: "Paid",
    baseFee: 10000, fee: 11800, invoice: "INV-2026-0404", duration: "14 Days", daysLeft: "Ended yesterday",
    startDate: "2026-12-09", endDate: "2026-12-22", zone: "Vikarabad Zone",
    viewsNum: 11200, tapsNum: 490, inquiries: 24,
    appSplit: [{ app: "User App", count: 24, pct: 100, color: "#3d4a0d" }, { app: "Agent App", count: 0, pct: 0, color: "#bdd327" }],
    funnel: [{ label: "Views", val: "11.2k", pct: 62, color: "#3d4a0d" }, { label: "Taps", val: "490", pct: 28, color: "#bdd327" }, { label: "Inquiries", val: "24", pct: 13, color: "#3d4a0d" }, { label: "Visits", val: "4", pct: 4, color: "#bdd327" }],
  },
  {
    id: "shadnagar", name: "Shadnagar Acres", landId: "GLC-LAND-4108", owner: "GLC Internal", type: "GLC Internal",
    apps: ["Agent App"], slot: "In-App Feed Card", thumb: shadnagarArt, hero: shadnagarArt,
    headline: "Bulk investor farmland parcels — Agent Priority", status: "Scheduled", payStatus: "Waived (Internal)",
    baseFee: 0, fee: 0, invoice: "INTERNAL", duration: "7 Days", daysLeft: "Starts Dec 24",
    startDate: "2026-12-24", endDate: "2026-12-31", zone: "Shadnagar Zone",
    viewsNum: 0, tapsNum: 0, inquiries: 0,
    appSplit: [{ app: "User App", count: 0, pct: 0, color: "#3d4a0d" }, { app: "Agent App", count: 0, pct: 0, color: "#bdd327" }],
    funnel: [{ label: "Views", val: "0", pct: 2, color: "#3d4a0d" }, { label: "Taps", val: "0", pct: 2, color: "#bdd327" }, { label: "Inquiries", val: "0", pct: 2, color: "#3d4a0d" }, { label: "Visits", val: "0", pct: 2, color: "#bdd327" }],
  },
  {
    id: "chevella", name: "Chevella Orchard", landId: "GLC-LAND-3775", owner: "Suresh Reddy", type: "Landowner Paid",
    apps: ["User App", "Agent App"], slot: "In-App Feed Card", thumb: "./assets/creative-sunset.jpg", hero: "./assets/creative-sunset.jpg",
    headline: "Weekend orchard plots with clear title in Chevella", status: "Expiring Soon", payStatus: "Paid",
    baseFee: 15000, fee: 17700, invoice: "INV-2026-0398", duration: "14 Days", daysLeft: "2 days remaining",
    startDate: "2026-12-10", endDate: "2026-12-24", zone: "Chevella Zone",
    viewsNum: 9800, tapsNum: 410, inquiries: 19,
    appSplit: [{ app: "User App", count: 11, pct: 58, color: "#3d4a0d" }, { app: "Agent App", count: 8, pct: 42, color: "#bdd327" }],
    funnel: [{ label: "Views", val: "9.8k", pct: 54, color: "#3d4a0d" }, { label: "Taps", val: "410", pct: 24, color: "#bdd327" }, { label: "Inquiries", val: "19", pct: 11, color: "#3d4a0d" }, { label: "Visits", val: "5", pct: 5, color: "#bdd327" }],
  },
];

const DEFAULT_REPORTS = [
  { name: "Dec 2026 Promotion Revenue & GST", format: "CSV", requested: "Today 10:15 AM", status: "Ready", statusColor: "#9bb424", icon: "download", email: "yashwant.singh@glc.in", metrics: ["Total Revenue (INR)", "GST Collected"], startDate: "2026-12-01", endDate: "2026-12-31" },
  { name: "User App vs Agent App Performance", format: "CSV", requested: "Today 10:12 AM", status: "Sample job · 85%", statusColor: "#f59e0b", icon: "cancel", email: "yashwant.singh@glc.in", metrics: ["User App Views", "Agent App Views"], startDate: "2026-12-01", endDate: "2026-12-31" },
  { name: "Weekly Expiring Promotions Alert", format: "Excel", requested: "Scheduled (Every Friday)", status: "Active", statusColor: "#19213d", icon: "edit", email: "yashwant.singh@glc.in", metrics: ["In-App Feed Card"], startDate: "2026-12-01", endDate: "2026-12-31" },
];

const DEFAULT_NOTIFS = [
  { title: "New Promotion Request", date: "Today", tag: "Request #PR-1090", body: "Arjun Nair requested a 14-day Both Apps promotion for Keesara Farm Plot (GLC-LAND-4201).", time: "1:30PM", unread: true, nav: "requests", ref: "PR-1090" },
  { title: "Payment Confirmed", date: "Today", tag: "Invoice INV-2026-0412", body: "₹23,600 received via UPI for Medchal Launch (User App & Agent App).", time: "11:10AM", unread: true, nav: "campaigns", ref: "medchal" },
  { title: "Campaign Expiring Soon", expiry:"2026-12-24", date: "Yesterday", tag: "Campaign status", body: "Chevella Orchard (Both Apps · Feed Card) expires in 2 days.", time: "4:45PM", unread: false, nav: "campaigns", ref: "chevella" },
];

const clone = (x) => JSON.parse(JSON.stringify(x));

// Seed confirmed pre-publish paid invoices directly from Paid promotion requests (zero double-counting!)
function seedPaidInvoicesFromRequests(requests) {
  return requests
    .filter((r) => r.payStatus === "Paid" && r.totalFee > 0)
    .map((r) => ({
      invoice: r.invoice,
      total: r.totalFee,
      apps: [...r.apps],
      slot: r.slot,
      packageVersion:r.packageVersion,time:r.submittedTime,packageKey:r.packageKey,pkg:r.pkg, owner:r.owner, landId:r.landId, date:TODAY_ISO, days:r.days, land:r.property,base:r.baseFee,
      source: "Paid Request (Awaiting Launch)",
    }));
}

let PROMO_REQUESTS = clone(DEFAULT_PROMO_REQUESTS);
let REJECTED_REQUESTS = [];
let IN_APP_INQUIRIES = clone(DEFAULT_IN_APP_INQUIRIES);
let CAMPAIGNS = clone(DEFAULT_CAMPAIGNS);
let archivedCampaigns=[];
function campaignHistory() { return [...CAMPAIGNS,...archivedCampaigns]; }
function historyCampaign(id) { return campaignHistory().find(c=>c.id===id); }
function isArchived(c) { return archivedCampaigns.includes(c); }
function removalOptions(c) {
  return c.status==="Ended" ? {
    title:"Archive "+c.name+"?",
    message:"This hides the placement from inventory. Reports, leads and receipts stay available. The advertiser can still review results and extend.",
    confirmLabel:"Archive campaign"
  } : {};
}
let reportsList = clone(DEFAULT_REPORTS);
let NOTIFICATIONS = clone(DEFAULT_NOTIFS);
// Track confirmed paid invoices NOT yet represented by a Paid campaign (zero double-counting!)
let paidInvoices = seedPaidInvoicesFromRequests(PROMO_REQUESTS);

window.computeCampaignDaysLeft = function (c) {
  if (!c || !c.endDate) return c && c.daysLeft ? c.daysLeft : "—";
  if (c.status === "Draft") return c.status;
  const todayMs = new Date(`${TODAY_ISO}T00:00:00Z`).getTime();
  const startMs = c.startDate ? new Date(`${c.startDate}T00:00:00Z`).getTime() : todayMs;
  const endMs = new Date(`${c.endDate}T00:00:00Z`).getTime();
  const daysToEnd = Math.round((endMs - todayMs) / 86400000);
  if (c.status === "Scheduled" && startMs > todayMs) {
    const d = new Date(startMs);
    return `Starts ${d.toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
  }
  if (daysToEnd < 0) return `Ended ${Math.abs(daysToEnd)}d ago`;
  const day=1+Math.round((todayMs-startMs)/86400000);
  const progress=(c.status==="Paused"?"Paused · ":"")+"Day "+day+" of "+(day+daysToEnd);
  if (daysToEnd===0) return progress+" · Ends today";
  return progress+" · "+dayCount(daysToEnd)+" after today";
};
let adminProfile = { first: "Yashwant", last: "Singh", dob: "03/09/1996", phone: "+91 992 325 7593", email: "yashwant.singh@glc.in", alertsOn: true, avatar: "./assets/avatar.jpg" };

// Compare against the last snapshot this tab actually read. Checkout also serializes
// read/validate/write across tabs with the Web Locks API.
let lastSnapshot = null;
const storageMessage = "Could not save. Check browser storage and try again.";
function stateChanged() { return localStorage.getItem(STORE_KEY)!==lastSnapshot; }
function showSaveFailure(message) {
  const banner = document.getElementById("persist-error-banner");
  const modal = document.querySelector(".modal-backdrop:not(.hidden) form, dialog[open] #ad-screen");
  if (modal) {
    const note = modal.querySelector(".save-error, #ad-error") || document.createElement("p");
    note.classList.add("save-error");
    note.setAttribute("role","alert");
    note.textContent=message;
    if (!note.isConnected) modal.insertBefore(note,modal.querySelector(".modal-actions"));
    note.scrollIntoView({block:"nearest"});
    banner.classList.add("hidden");
  } else {
    banner.querySelector("span").textContent=message;
    banner.classList.remove("hidden");
  }
}
window.persistState = function () {
  const banner = document.getElementById("persist-error-banner");
  try {
    if (stateChanged()) {
      showSaveFailure("Another tab saved changes. Reload before continuing.");
      return false;
    }
    const payload = JSON.stringify({
      PROMO_REQUESTS, REJECTED_REQUESTS, IN_APP_INQUIRIES,
      farmlandPackages,legacyRates,CAMPAIGNS, archivedCampaigns, reportsList, NOTIFICATIONS, paidInvoices, adminProfile, demoDate:TODAY_ISO,
    });
    localStorage.setItem(STORE_KEY, payload);
    lastSnapshot=payload;
    document.querySelectorAll(".save-error").forEach(n=>n.textContent="");
    if (banner) banner.classList.add("hidden");
    return true;
  } catch {
    showSaveFailure(storageMessage);
    return false;
  }
};

function protectedTerm(c) {
  return c.payStatus==="Paid" && c.status!=="Draft" && c.endDate>=TODAY_ISO;
}
window.deleteCampaignById = function (campId) {
  const target = CAMPAIGNS.find((c) => c.id === campId);
  if (!target || protectedTerm(target)) return null;
  const prior = {CAMPAIGNS, archivedCampaigns, IN_APP_INQUIRIES};
  const archive=target.status==="Ended";
  CAMPAIGNS=CAMPAIGNS.filter(c=>c!==target);
  if (archive) archivedCampaigns=[target,...archivedCampaigns];
  else IN_APP_INQUIRIES=IN_APP_INQUIRIES.map(i=>i.campaignId===campId
    ? {...i,campaignId:null,campaign:i.campaign+" (deleted)"} : i);
  if (!window.persistState()) {
    ({CAMPAIGNS, archivedCampaigns, IN_APP_INQUIRIES} = prior);
    document.getElementById("persist-error-banner").classList.add("hidden");
    window.showToast("Deletion failed. No records changed.", {force:true});
    return null;
  }
  pageState.selectedCampaignId = CAMPAIGNS[0]?.id ?? null;
  window.syncDynamicCounts();
  window.pushNotification({ title: archive?"Campaign archived":"Campaign deleted", tag: target.landId, body: target.name,ref:archive?target.id:null, nav: "campaigns" });
  return target;
};

window.loadPersistedState = function () {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    lastSnapshot=raw;
    if (!raw) return;
    const s = JSON.parse(raw);
    farmlandPackages=clone(s.farmlandPackages || defaultPackages);
    legacyRates=s.legacyRates || {};
    if (s.demoDate && Number.isFinite(Date.parse(s.demoDate))) setDemoDate(s.demoDate);
    if (Array.isArray(s.PROMO_REQUESTS)) PROMO_REQUESTS = s.PROMO_REQUESTS;
    if (Array.isArray(s.REJECTED_REQUESTS)) REJECTED_REQUESTS = s.REJECTED_REQUESTS;
    if (Array.isArray(s.IN_APP_INQUIRIES)) IN_APP_INQUIRIES = s.IN_APP_INQUIRIES;
    const legacyLead=IN_APP_INQUIRIES.find(l=>l.id==="INQ-9013" && l.ago==="45 mins ago");
    if (legacyLead) {
      const sample=DEFAULT_IN_APP_INQUIRIES.find(l=>l.id===legacyLead.id);
      legacyLead.ago=sample.ago;
      legacyLead.journey=clone(sample.journey);
    }
    archivedCampaigns=Array.isArray(s.archivedCampaigns)?s.archivedCampaigns:[];
    if (Array.isArray(s.CAMPAIGNS)) CAMPAIGNS = s.CAMPAIGNS;
    if (Array.isArray(s.reportsList)) reportsList = s.reportsList;
    if (Array.isArray(s.NOTIFICATIONS)) NOTIFICATIONS = s.NOTIFICATIONS;
    if (Array.isArray(s.paidInvoices)) paidInvoices = s.paidInvoices;
    if (s.adminProfile) adminProfile = { ...adminProfile, ...s.adminProfile };
  } catch { /* ignore corrupt cache */ }
  // Never import legacy unpaid orders as completed checkouts.
  PROMO_REQUESTS = PROMO_REQUESTS.filter(r=>r.payStatus==="Paid" && r.invoice && r.totalFee===Math.round(r.baseFee*1.18) && r.totalFee>0 && Number.isInteger(r.days) && r.days>0);
  CAMPAIGNS = CAMPAIGNS.filter(c=>c.type==="GLC Internal" || (c.status==="Draft"
    ? PROMO_REQUESTS.some(r=>r.invoice===c.invoice) : c.payStatus==="Paid"));
  NOTIFICATIONS = NOTIFICATIONS.filter(n=>!(/reminder|renewal quote|awaiting payment/i.test(n.title+" "+n.body) ||
    (n.ref?.startsWith("PR-") && !PROMO_REQUESTS.some(r=>r.id===n.ref))));
  reportsList.forEach(r=>{if(r.metrics) r.metrics=r.metrics.map(m=>m==="Pending & Refunds"?"Refunds":m);});
  // Backfill any Paid request not yet tracked in CAMPAIGNS or paidInvoices (handles pre-fix localStorage caches)
  for (const c of campaignHistory()) {
    // Older local records held one free-text approval on the newer campaign.
    // Only migrate the original term, never transfer a reason to an extension.
    if (c.slotOverride && !c.termInvoice && !c.overlaps && reservesSlot(c)) {
      c.overlaps=CAMPAIGNS.filter(peer=>peer!==c && !peer.termInvoice && reservesSlot(peer)
        && peer.slot===c.slot && peer.apps.some(a=>c.apps.includes(a))
        && datesOverlap(c.startDate,c.endDate,peer.startDate,peer.endDate))
        .map(peer=>({run:runKey(c),peer:runKey(peer),reason:c.slotOverride}));
    }
    if (c.savedEdit && (c.savedEdit.runInvoice || c.invoice)!==(c.termInvoice || c.invoice)) {
      c.archivedEdits=[...(c.archivedEdits || []),c.savedEdit];
      delete c.savedEdit;
    }
    if (c.status==="Draft" && !c.sourceRequestId) c.sourceRequestId = PROMO_REQUESTS.find(r=>r.invoice===c.invoice)?.id;
  }
  const knownPaidInvs = new Set([
    ...campaignHistory().filter((c) => c.status !== "Draft" && c.payStatus === "Paid").map((c) => c.invoice),
    ...paidInvoices.map((p) => p.invoice),
    ...REJECTED_REQUESTS.map((r) => r.invoice),
  ]);
  PROMO_REQUESTS.filter((r) => r.payStatus === "Paid" && r.totalFee > 0 && !knownPaidInvs.has(r.invoice)).forEach((r) => {
    paidInvoices.push({
      invoice: r.invoice,
      total: r.totalFee,
      apps: [...r.apps],
      slot: r.slot,
      packageVersion:r.packageVersion,time:r.submittedTime,packageKey:r.packageKey,pkg:r.pkg, owner:r.owner, landId:r.landId, date:TODAY_ISO, days:r.days, land:r.property,base:r.baseFee,
      source: "Paid Request (Awaiting Launch)",
    });
  });
  CAMPAIGNS.forEach(refreshCampaignState);
  if (typeof window.applyProfileToUI === "function") window.applyProfileToUI();
  if (typeof window.renderNotifications === "function") window.renderNotifications();
};

window.pushNotification = function ({ title, tag, body, nav = "dashboard", ref = null, subtab = null }) {
  NOTIFICATIONS.unshift({ title, eventDay:TODAY_ISO, date: "Just now", tag, body, time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), unread: true, nav, ref, subtab });
  NOTIFICATIONS = NOTIFICATIONS.slice(0, 12);
  window.persistState();
  if (typeof window.renderNotifications === "function") window.renderNotifications();
};

const pageState = {
  currentPage: "dashboard",
  reqTab: "review",
  requestQueries:{},
  extensionsOnly:false,receiptType:"",
  selectedReq: 0,
  selectedPayment: 0,
  selectedInquiry: 0,
  selectedInquiryId: null,
  inqAppFilter: "all",
  inqStatusFilter: "all",
  inqCampaignFilter: "all",
  inqPage: 0,
  campaignFilter: "all",
  campaignStatusFilter: "all",
  campaignSearch: "",
  selectedCampaignId: "medchal",
  openMenuId: null,
};

const SVG_ICONS = {
  phone: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="CallIcon" aria-hidden="true"><path d="M4.68608 11.8562L8.27241 8.91997C9.09363 8.24762 9.50425 7.91144 9.62686 7.43546C9.74948 6.95947 9.55244 6.46656 9.15837 5.48073L9.08964 5.30881C8.56427 3.99453 8.30159 3.33739 7.73035 3.09241C7.15911 2.84743 6.50239 3.11029 5.18896 3.636L4.23135 4.0193C3.61206 4.26718 3.30241 4.39112 3.12904 4.67831C2.95567 4.96549 2.98711 5.26856 3.05001 5.8747C3.24604 7.76391 3.81427 10.0987 4.68608 11.8562ZM4.68608 11.8562C6.28944 15.0883 8.91961 17.7202 12.1496 19.3246M12.1496 19.3246L15.0839 15.7359C15.7558 14.9141 16.0918 14.5033 16.5674 14.3806C17.0431 14.2579 17.5357 14.455 18.5209 14.8494L18.6927 14.9181C20.0061 15.4438 20.6628 15.7067 20.9076 16.2783C21.1525 16.8499 20.8898 17.5071 20.3644 18.8214L19.9814 19.7796C19.7356 20.3944 19.6127 20.7018 19.3199 20.8753C19.0271 21.0487 18.7278 21.0123 18.1292 20.9393C16.3678 20.7246 13.8433 20.1658 12.1496 19.3246Z" stroke="currentColor" stroke-width="1.8"/></svg>`,
  mail: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="Mail01Icon" aria-hidden="true"><path d="M21.5 7.99976L14.0518 11.5596C12.747 12.1468 11.253 12.1468 9.94818 11.5596L2.5 7.99976" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/><path d="M9 4H15C18.2998 4 19.9497 4 20.9749 5.02513C22 6.05025 22 7.70017 22 11V13C22 16.2998 22 17.9497 20.9749 18.9749C19.9497 20 18.2998 20 15 20H9C5.70017 20 4.05025 20 3.02513 18.9749C2 17.9497 2 16.2998 2 13V11C2 7.70017 2 6.05025 3.02513 5.02513C4.05025 4 5.70017 4 9 4Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>`,
  more: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="MoreHorizontalIcon" aria-hidden="true"><path d="M6.00449 12.5V12M18.0045 12.5V12M12.0045 12.5V12M7.00449 12.5C7.00449 11.9477 6.55677 11.5 6.00449 11.5C5.4522 11.5 5.00449 11.9477 5.00449 12.5C5.00449 13.0523 5.4522 13.5 6.00449 13.5C6.55677 13.5 7.00449 13.0523 7.00449 12.5ZM19.0045 12.5C19.0045 11.9477 18.5568 11.5 18.0045 11.5C17.4522 11.5 17.0045 11.9477 17.0045 12.5C17.0045 13.0523 17.4522 13.5 18.0045 13.5C18.5568 13.5 19.0045 13.0523 19.0045 12.5ZM13.0045 12.5C13.0045 11.9477 12.5568 11.5 12.0045 11.5C11.4522 11.5 11.0045 11.9477 11.0045 12.5C11.0045 13.0523 11.4522 13.5 12.0045 13.5C12.5568 13.5 13.0045 13.0523 13.0045 12.5Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2"/></svg>`,
  download: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="Download01Icon" aria-hidden="true"><path d="M2.99969 17.0002C2.99969 17.9302 2.99969 18.3952 3.10192 18.7767C3.37932 19.8119 4.18796 20.6206 5.22324 20.898C5.60474 21.0002 6.06972 21.0002 6.99969 21.0002L16.9997 21.0002C17.9297 21.0002 18.3947 21.0002 18.7762 20.898C19.8114 20.6206 20.6201 19.8119 20.8975 18.7767C20.9997 18.3952 20.9997 17.9302 20.9997 17.0002" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/><path d="M16.4998 11.5002C16.4998 11.5002 13.1856 16.0002 11.9997 16.0002C10.8139 16.0002 7.49976 11.5002 7.49976 11.5002M11.9997 15.0002V3.00016" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>`,
  cancel: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="Cancel01Icon" aria-hidden="true"><path d="M18.9991 19L5 5.00098" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/><path d="M19 5L5.00092 18.999" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>`,
  edit: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="PencilEdit02Icon" aria-hidden="true"><path d="M16.4249 4.60509L17.4149 3.6151C18.2351 2.79497 19.5648 2.79497 20.3849 3.6151C21.205 4.43524 21.205 5.76493 20.3849 6.58507L19.3949 7.57506M16.4249 4.60509L9.76558 11.2644C9.25807 11.772 8.89804 12.4078 8.72397 13.1041L8 16L10.8959 15.276C11.5922 15.102 12.228 14.7419 12.7356 14.2344L19.3949 7.57506M16.4249 4.60509L19.3949 7.57506" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/><path d="M18.9999 13.5C18.9999 16.7875 18.9999 18.4312 18.092 19.5376C17.9258 19.7401 17.7401 19.9258 17.5375 20.092C16.4312 21 14.7874 21 11.4999 21H11C7.22876 21 5.34316 21 4.17159 19.8284C3.00003 18.6569 3 16.7712 3 13V12.5C3 9.21252 3 7.56879 3.90794 6.46244C4.07417 6.2599 4.2599 6.07417 4.46244 5.90794C5.56879 5 7.21252 5 10.5 5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>`,
};

function bindCardKeyboard(container, selector) {
  container.querySelectorAll(selector).forEach((el) => {
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } });
  });
}

function payPillHTML(status) {
  if (status === "Paid") return `<span class="pay-status-pill paid">● Paid</span>`;
  if (status === "Rejected") return `<span class="pay-status-pill rejected">● Rejected</span>`;
  if (status === "Changes Requested") return `<span class="pay-status-pill changes">● Changes Requested</span>`;
  if (status === "Assigned") return `<span class="pay-status-pill assigned">● Assigned</span>`;
  return `<span class="pay-status-pill internal">● ${status}</span>`;
}

function campStatusPillHTML(status) {
  if (status === "Live") return `<span class="camp-status-pill active">Live</span>`;
  if (status === "Paused") return `<span class="camp-status-pill paused">Paused</span>`;
  if (status === "Expiring Soon") return `<span class="pay-status-pill expiring">● Expiring Soon</span>`;
  return `<span class="camp-status-pill draft">● ${status}</span>`;
}

window.computeAppSplit = function (apps, inquiries) {
  if (!inquiries || apps.length === 0) {
    return [
      { app: "User App", count: 0, pct: 0, color: "#3d4a0d" },
      { app: "Agent App", count: 0, pct: 0, color: "#bdd327" },
    ];
  }
  if (apps.length === 1) {
    return [
      { app: "User App", count: apps[0] === "User App" ? inquiries : 0, pct: apps[0] === "User App" ? 100 : 0, color: "#3d4a0d" },
      { app: "Agent App", count: apps[0] === "Agent App" ? inquiries : 0, pct: apps[0] === "Agent App" ? 100 : 0, color: "#bdd327" },
    ];
  }
  const userC = appTraffic({apps},inquiries,"User App");
  const agentC = inquiries - userC;
  const userPct = Math.round((userC / inquiries) * 100);
  return [
    { app: "User App", count: userC, pct: userPct, color: "#3d4a0d" },
    { app: "Agent App", count: agentC, pct: 100 - userPct, color: "#bdd327" },
  ];
};

// -------------------- SINGLE SOURCE OF TRUTH COUNTS --------------------
// Keep one row per invoice. Drafts never participate in the ledger.
function dayCount(n) { return n+" day"+(n===1?"":"s"); }
function reservesSlot(c) { return ["Live","Expiring Soon","Scheduled","Paused"].includes(c.status); }
// Each snapshot stores cumulative counters at the end of the run.
function campaignAdjustments(c) {
  return paidInvoices.filter(p=>p.campaignId===c.id && (p.adjustmentFor===c.invoice || p.renewDays));
}
function lifetimeSpend(c) {
  if (c.status==="Draft") return 0;
  return (c.originalReceipt?.total ?? c.fee ?? 0) + campaignAdjustments(c).reduce((sum,p)=>sum+p.total,0);
}
  function availablePeriod(c,days,earliest=TODAY_ISO,holds=[]) {
    let start=earliest>TODAY_ISO ? earliest : TODAY_ISO;
    let end=shiftIso(start,days-1);
    let shifted=false;
    for (const other of [...CAMPAIGNS,...holds].sort((a,b)=>a.startDate.localeCompare(b.startDate))) {
      if (other===c || !reservesSlot(other) || other.slot!==c.slot ||
        !other.apps.some(a=>c.apps.includes(a)) || other.endDate<start || other.startDate>end) continue;
      start=shiftIso(other.endDate,1);
      end=shiftIso(start,days-1);
      shifted=true;
    }
    return {start,end,shifted};
  }

function campaignRuns(c) {
  const previous=c.previousRuns || [];
  const current={startDate:c.startDate,endDate:c.endDate,invoice:c.termInvoice || c.invoice,
    fee:c.fee,totals:c,pausedDays:pausedDays(c)};
  return [...previous,current].map((run,i)=>{
    const prior=i ? previous[i-1].totals : {};
    const stats={};
    for (const key of ["viewsNum","tapsNum","inquiries"]) {
      const n=run.totals?.[key]-(i ? prior?.[key] : 0);
      if (!Number.isFinite(n) || n<0) return {...run,stats:null};
      stats[key]=n;
    }
    return {...run,stats};
  });
}
function currentRunStats(c) { return campaignRuns(c).at(-1).stats; }
function pausedDays(c) {
  if (c.pauseUnknown || (c.status==="Paused" && !c.pauseStart)) return null;
  const until=c.endDate<TODAY_ISO ? c.endDate : TODAY_ISO;
  const open=c.pauseStart ? Math.max(0,1+(Date.parse(until)-Date.parse(c.pauseStart))/86400000) : 0;
  return (c.pausedDays || 0)+open;
}
function campaignReceipt(c) {
  return {packageVersion:c.packageVersion,packageKey:c.packageKey,pkg:c.pkg,invoice:c.invoice, start:c.startDate,end:c.endDate,days:parseInt(c.duration,10) || c.paidDays, total:c.fee, base:c.baseFee, confirmedBy:c.confirmedBy, txnRef:c.txnRef,
    date:c.billingDate || c.startDate, land:c.name, landId:c.landId, owner:c.owner, slot:c.slot, apps:[...c.apps]};
}

function billingRows() {
  const rows = new Map();
  function add(p, campaign = null) {
    if (!p.invoice || !p.total) return;
    const linked = campaign || historyCampaign(p.campaignId);
    const req = PROMO_REQUESTS.find(r => r.invoice === p.invoice) || REJECTED_REQUESTS.find(r=>r.invoice===p.invoice);
    const apps = p.apps || linked?.apps || req?.apps;
    rows.set(p.invoice, {
      paidAt:p.paidAt,time:p.time || req?.submittedTime,packageVersion:p.packageVersion || req?.packageVersion || linked?.packageVersion,
      packageKey:p.packageKey || req?.packageKey || linked?.packageKey, pkg:p.pkg || req?.pkg, period:p.start && p.end ? (p.estimated?"Earliest · ":"")+displayDate(p.start)+" – "+displayDate(p.end) : "",
      refund: REJECTED_REQUESTS.find(r=>r.invoice===p.invoice),
      currentName:linked?.name || req?.property,currentId:linked?.landId || req?.landId,
      amendments:linked?.amendments || req?.amendments || [],
      invoice: p.invoice, name: p.land || linked?.name || req?.property || p.retainedFromDeleted || "Invoice",
      owner: p.owner || linked?.owner || req?.owner || "—", landId: p.landId || linked?.landId || req?.landId || "—",
      slot: p.slot || linked?.slot || req?.slot || "Unknown", confirmedBy: p.confirmedBy || "—",
      apps: Array.isArray(apps) ? apps : apps === "Both Apps" ? ["User App","Agent App"] : apps ? [apps] : [],
      txnRef:p.txnRef || "—", record: p.adjustmentFor ? "Adjustment" : p.renewDays ? "Extension" : "Invoice", fee: p.total, baseFee: p.base ?? Math.round(p.total / 1.18),
      date: p.date || linked?.billingDate || linked?.startDate || TODAY_ISO,
      payStatus: "Paid", days:p.renewDays || p.days || linked?.paidDays || req?.days
    });
  }
  paidInvoices.forEach(p => add(p));
  campaignHistory().filter(c => c.status !== "Draft" && c.payStatus === "Paid").forEach(c =>
    add(c.originalReceipt || campaignReceipt(c), c));
  return [...rows.values()];
}
function netRows() {
  return billingRows().filter(row=>row.refund?.refundStatus!=="Refunded");
}

function refreshCampaignState(c) {
  if (c.status==="Paused" && !c.pauseStart) c.pauseUnknown=true;
  if (c.status !== "Draft") c.status = campaignState(c);
  if (c.startDate && c.endDate && c.endDate>=c.startDate) {
    const days = (Date.parse(c.endDate)-Date.parse(c.startDate))/86400000 + 1;
    c.duration = days+" "+(days===1?"Day":"Days");
  }
  c.daysLeft = window.computeCampaignDaysLeft(c);
}

function campaignState(c) {
  if (c.endDate < TODAY_ISO) return "Ended";
  if (c.startDate > TODAY_ISO) return "Scheduled";
  if (c.status === "Paused") return "Paused";
  return (Date.parse(c.endDate)-Date.parse(TODAY_ISO))/86400000 <= 2 ? "Expiring Soon" : "Live";
}

window.getCollectedRevenue = () => netRows().reduce((sum,r) => sum + (r.payStatus === "Paid" ? r.fee : 0), 0);

window.resetDemoData = function () {
  setDemoDate("2026-12-23");
  try { localStorage.removeItem(STORE_KEY); lastSnapshot=null; } catch { return showSaveFailure(storageMessage); }
  farmlandPackages=clone(defaultPackages);
  legacyRates={};
  resetPackageFilters();
  PROMO_REQUESTS = clone(DEFAULT_PROMO_REQUESTS);
  REJECTED_REQUESTS = [];
  IN_APP_INQUIRIES = clone(DEFAULT_IN_APP_INQUIRIES);
  CAMPAIGNS = clone(DEFAULT_CAMPAIGNS);
  archivedCampaigns=[];
  reportsList = clone(DEFAULT_REPORTS);
  NOTIFICATIONS = clone(DEFAULT_NOTIFS);
  paidInvoices = seedPaidInvoicesFromRequests(PROMO_REQUESTS);
  CAMPAIGNS.forEach(refreshCampaignState);
  adminProfile = { first: "Yashwant", last: "Singh", dob: "03/09/1996", phone: "+91 992 325 7593", email: "yashwant.singh@glc.in", alertsOn: true, avatar: "./assets/avatar.jpg" };
  pageState.selectedReq = 0;
  pageState.selectedReqId = null;
  pageState.selectedPayment = 0;
  pageState.selectedInquiry = 0;
  pageState.selectedInquiryId = null;
  pageState.selectedCampaignId = "medchal";
  pageState.searchByPage = { dashboard: "", requests: "", reports: "" };
  Object.assign(pageState,{reqTab:"review",extensionsOnly:false,requestQueries:{},campaignSearch:"",campaignFilter:"all",campaignStatusFilter:"all",inqAppFilter:"all",inqStatusFilter:"all",inqCampaignFilter:"all",inqPage:0,openMenuId:null});
  Object.assign(campaignSort,{key:"",direction:1});
  pendingCampaignFilters=null;
  reviewOrder.value="new";
  document.getElementById("inq-order").value="new";
  previousInquiryFilters=null;
  pageState.receiptType="";
  document.getElementById("show-demo-jobs").checked=false;
  document.getElementById("camp-search-input").value="";
  statusSelect.value="all";
  reviewFilter.value="";
  document.querySelector('[data-camp-tab="all"]').click();
  document.querySelector('[data-inq-filter="all"]').click();
  document.getElementById("month-count").value="5";
  document.getElementById("funnel-range").value="All Apps";
  document.getElementById("donut-range").value="placement";
  conversion=false;
  flowState.committedRequestIds.clear();
  flowState.sourceRequestId=null;
  flowState.editorDirty=false;
  flowState.profileDirty=false;
  document.getElementById("prof-dirty-note").classList.add("hidden");
  const sEl = document.getElementById("search-input");
  if (sEl) sEl.value = "";
  CAMPAIGNS.forEach(refreshCampaignState);
  if (typeof window.applyProfileToUI === "function") window.applyProfileToUI();
  if (typeof window.renderNotifications === "function") window.renderNotifications();
  const banner = document.getElementById("persist-error-banner");
  if (banner) banner.classList.add("hidden");
  window.syncDynamicCounts();
  window.showToast("Demo data reset to defaults");
};

function searchFeedback(query,count,noun) {
  const button=document.getElementById("search-result-link");
  button.hidden=!query;
  button.textContent=query?count+" matching "+noun+(count===1?"":"s")+" · Go to results ↓":"";
}
function jumpToMatches() {
  const target=document.querySelector(pageState.currentPage==="reports"?".reports-table-wrap":".buyers-card");
  target.tabIndex=-1;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:"start"});
}
document.getElementById("search-result-link").onclick=jumpToMatches;
document.getElementById("search-input").addEventListener("keydown",event=>{
  if(event.key==="Enter" && !event.isComposing && !document.getElementById("search-result-link").hidden) jumpToMatches();
});
function renderDashboardPipelineTable() {
  const tbody = document.getElementById("buyers-tbody");
  const countEl = document.getElementById("dash-table-count");
  if (!tbody) return;
  const q = (pageState.searchByPage.dashboard || "").trim().toLowerCase();
  const matched = PROMO_REQUESTS.filter(
    (r) => !q || r.pkg?.toLowerCase().includes(q) || r.id.toLowerCase().includes(q) || r.landId.toLowerCase().includes(q) || r.property.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q) || r.slot.toLowerCase().includes(q) || r.apps.join(" ").toLowerCase().includes(q) || [r.invoice,r.checkoutLandId,...(r.amendments || []).flatMap(a=>[a.from,a.to])].some(v=>v?.toLowerCase().includes(q)) || r.payStatus.toLowerCase().includes(q) || reviewStatus(r).toLowerCase().includes(q)
  );
  const rows = matched.slice(0, 4);
  document.getElementById("page-dashboard").classList.toggle("searching",Boolean(q));
  document.getElementById("mobile-review").textContent="Review requests ("+matched.length+") →";
  if(pageState.currentPage==="dashboard") searchFeedback(q,matched.length,"request");
  if (countEl) countEl.textContent = q ? `${matched.length} of ${PROMO_REQUESTS.length} requests match · Showing ${rows.length}` : `Showing ${rows.length} of ${matched.length} request${matched.length === 1 ? "" : "s"}`;

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#334155;padding:20px;">No matching promotion requests found${q ? ` <button type="button" class="link-btn" data-clear-search>Clear search</button>` : ""}</td></tr>`;
    const clr = tbody.querySelector("[data-clear-search]");
    if (clr) clr.onclick = window.clearActiveSearch;
    return;
  }
  tbody.innerHTML = rows.map((r) => `
    <tr class="clickable-row" data-jump-req="${htmlText(r.id)}" tabindex="0">
      <td><span class="request-property"><img src="${htmlText(r.creativeImg || './assets/creative-sunset.jpg')}" alt=""><span>${htmlText(r.property)}<small>${htmlText(r.owner)}</small></span></span></td>
      <td>${htmlText(r.id)}</td>
      <td>${r.apps.length === 2 ? "Both apps" : htmlText(r.apps[0])}</td>
      <td>${htmlText(r.pkg || r.slot)}<small class="package-terms">${dayCount(r.days)} · ${htmlText(r.slot)}</small></td>
      <td>₹${r.totalFee.toLocaleString("en-IN")}</td>
      <td><span class="review-stage" data-stage="${reviewStatus(r)}">${reviewStatus(r)}</span></td>
    </tr>`).join("");
  tbody.querySelectorAll("[data-jump-req]").forEach((tr) => {
    const go = () => {
      // Carry stable record ID & clear incompatible search query (#20)
      pageState.selectedReqId = tr.dataset.jumpReq;
      pageState.searchByPage = pageState.searchByPage || { dashboard: "", requests: "", reports: "" };
      pageState.searchByPage.requests = "";
      window.switchPage("requests", { subtab: "review", reqId: tr.dataset.jumpReq });
    };
    tr.addEventListener("click", go);
    tr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });
}

function roundedDonutArcPath(cx, cy, rIn, rOut, a0, a1, cornerR = 11) {
  const polar = (r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const sweep = a1 - a0;
  if (sweep <= 0) return "";
  const sweepRad = (sweep * Math.PI) / 180;
  const cMax = Math.min((rOut - rIn) * 0.42, sweepRad * rIn * 0.36);
  const c = Math.max(0, Math.min(cornerR, cMax));

  if (c < 0.8) {
    const large = sweep > 180 ? 1 : 0;
    const [x1, y1] = polar(rOut, a0);
    const [x2, y2] = polar(rOut, a1);
    const [x3, y3] = polar(rIn, a1);
    const [x4, y4] = polar(rIn, a0);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rOut} ${rOut} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${x3.toFixed(2)} ${y3.toFixed(2)} A ${rIn} ${rIn} 0 ${large} 0 ${x4.toFixed(2)} ${y4.toFixed(2)} Z`;
  }

  const dOut = rOut - c;
  const dIn = rIn + c;
  const angOut = (Math.asin(Math.min(0.99, c / dOut)) * 180) / Math.PI;
  const angIn = (Math.asin(Math.min(0.99, c / dIn)) * 180) / Math.PI;
  const rSideOut = Math.sqrt(Math.max(0, dOut * dOut - c * c));
  const rSideIn = Math.sqrt(Math.max(0, dIn * dIn - c * c));
  const largeOut = sweep - 2 * angOut > 180 ? 1 : 0;
  const largeIn = sweep - 2 * angIn > 180 ? 1 : 0;

  const pOStart = polar(rOut, a0 + angOut);
  const pOEnd = polar(rOut, a1 - angOut);
  const pR1Top = polar(rSideOut, a1);
  const pR1Bot = polar(rSideIn, a1);
  const pIEnd = polar(rIn, a1 - angIn);
  const pIStart = polar(rIn, a0 + angIn);
  const pR0Bot = polar(rSideIn, a0);
  const pR0Top = polar(rSideOut, a0);

  return [
    `M ${pOStart[0].toFixed(2)} ${pOStart[1].toFixed(2)}`,
    `A ${rOut} ${rOut} 0 ${largeOut} 1 ${pOEnd[0].toFixed(2)} ${pOEnd[1].toFixed(2)}`,
    `A ${c.toFixed(2)} ${c.toFixed(2)} 0 0 1 ${pR1Top[0].toFixed(2)} ${pR1Top[1].toFixed(2)}`,
    `L ${pR1Bot[0].toFixed(2)} ${pR1Bot[1].toFixed(2)}`,
    `A ${c.toFixed(2)} ${c.toFixed(2)} 0 0 1 ${pIEnd[0].toFixed(2)} ${pIEnd[1].toFixed(2)}`,
    `A ${rIn} ${rIn} 0 ${largeIn} 0 ${pIStart[0].toFixed(2)} ${pIStart[1].toFixed(2)}`,
    `A ${c.toFixed(2)} ${c.toFixed(2)} 0 0 1 ${pR0Bot[0].toFixed(2)} ${pR0Bot[1].toFixed(2)}`,
    `L ${pR0Top[0].toFixed(2)} ${pR0Top[1].toFixed(2)}`,
    `A ${c.toFixed(2)} ${c.toFixed(2)} 0 0 1 ${pOStart[0].toFixed(2)} ${pOStart[1].toFixed(2)}`,
    "Z",
  ].join(" ");
}
window.roundedDonutArcPath = roundedDonutArcPath;

function renderDonutArcsSVG(pcts, colors) {
  const host = document.getElementById("donut-svg-host");
  if (!host) return;
  const cx = 133, cy = 133, rOut = 123, rIn = 76;
  const active = pcts.map((p, i) => ({ p, color: colors[i] })).filter((x) => x.p > 0);
  const sum = active.reduce((s, x) => s + x.p, 0);
  let paths = "";
  if (!sum) {
    paths = `<circle cx="${cx}" cy="${cy}" r="${(rOut + rIn) / 2}" stroke="#e2e8f0" stroke-width="${rOut - rIn}" fill="none" />`;
  } else if (active.length === 1) {
    paths = `<circle cx="${cx}" cy="${cy}" r="${(rOut + rIn) / 2}" stroke="${active[0].color}" stroke-width="${rOut - rIn}" fill="none" />`;
  } else {
    // Center the largest active segment symmetrically at the bottom (180° = 6 o'clock)
    const maxIdx = active.reduce((bi, x, i) => (x.p > active[bi].p ? i : bi), 0);
    const maxSweep = (active[maxIdx].p / sum) * 360;
    const sweepBefore = active.slice(0, maxIdx).reduce((s, x) => s + (x.p / sum) * 360, 0);
    let angle = 180 - maxSweep / 2 - sweepBefore;
    const gap = 3.8;
    paths = active.map((seg) => {
      const sweep = (seg.p / sum) * 360;
      const a0 = angle + gap / 2;
      const a1 = angle + sweep - gap / 2;
      angle += sweep;
      const d = roundedDonutArcPath(cx, cy, rIn, rOut, a0, a1, 11);
      return d ? `<path d="${d}" fill="${seg.color}"/>` : "";
    }).join("");
  }
  const mode = typeof window.getDonutMode === "function" ? window.getDonutMode() : "placement";
  const modeLabel = mode === "payment" ? "payment type" : mode === "app" ? "app" : "ad spot";
  host.innerHTML = `<svg class="donut-svg" width="266" height="266" viewBox="0 0 266 266" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Net revenue mix by ${modeLabel}">
    <rect x="0.64" y="0.64" width="264.72" height="264.72" rx="132.36" stroke="black" stroke-opacity="0.16" stroke-width="1.28"/>
    <rect x="66.5" y="66.5" width="133" height="133" rx="66.5" fill="#3D4A0D" fill-opacity="0.08"/>
    ${paths}
  </svg>`;
}

function roundPercentagesTo100(values) {
  const total = values.reduce((a, b) => a + b, 0);
  if (!total) return values.map(() => 0);
  const raw = values.map((v, i) => {
    const exact = (v / total) * 100;
    return { i, floor: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let diff = 100 - raw.reduce((s, r) => s + r.floor, 0);
  const sorted = [...raw].sort((a, b) => b.rem - a.rem);
  for (let k = 0; k < diff; k++) sorted[k % sorted.length].floor += 1;
  const out = new Array(values.length);
  raw.forEach((r) => { out[r.i] = r.floor; });
  return out;
}

// Attribute dual-app events once. The Agent share is the exact remainder.
function appTraffic(c,total=0,app="All Apps") {
  if (app==="All Apps") return total;
  if (!c.apps.includes(app)) return 0;
  if (c.apps.length===1) return total;
  const user=Math.round(total*0.62);
  return app==="User App" ? user : total-user;
}

window.computeBuyerFunnelStats = function (appMode = "All Apps") {
  let views = 0, taps = 0, inquiries = 0, visits = 0;
  campaignHistory().forEach((c) => {
    if (appMode === "User App" && !c.apps.includes("User App")) return;
    if (appMode === "Agent App" && !c.apps.includes("Agent App")) return;
    views += appTraffic(c,c.viewsNum,appMode);
    taps += appTraffic(c,c.tapsNum,appMode);
    if (appMode !== "All Apps" && Array.isArray(c.appSplit)) {
      const sp = c.appSplit.find((s) => s.app === appMode);
      inquiries += sp ? sp.count : 0;
    } else {
      inquiries += c.inquiries || 0;
    }
    const vEntry = Array.isArray(c.funnel) ? c.funnel.find((f) => f.label === "Visits") : null;
    visits += appTraffic(c,Number(vEntry?.val)||0,appMode);
  });
  return { views, taps, inquiries, visits };
};

function computeBillingDonutSlices(mode) {
  const colors = ["#b8d327", "#3d4a0d", "#7a951c", "#dce994"];
  const groups = new Map();
  for (const row of netRows()) {
    let label = row.slot;
    if (mode === "payment") {
      label = row.record === "Invoice" ? "New ad" : row.record === "Extension" ? "Extra days" : row.record === "Adjustment" ? "Fee change" : row.record;
    }
    if (mode === "app") label = row.apps.length === 2 ? "Both Apps" : row.apps[0] || "Unknown";
    groups.set(label, (groups.get(label) || 0) + row.fee);
  }
  const items = Array.from(groups, ([label,value]) => ({label,value}));
  const pcts = roundPercentagesTo100(items.map((x) => x.value));
  const total = items.reduce((s, x) => s + x.value, 0);
  return {
    total,
    colors: colors.slice(0, items.length),
    pcts,
    items: items.map((x, i) => ({ ...x, pct: pcts[i], color: colors[i] })),
  };
}

function updateDonutLegendLive() {
  const mode = typeof window.getDonutMode === "function" ? window.getDonutMode() : "placement";
  const { total, pcts, colors, items } = computeBillingDonutSlices(mode);
  const totalEl = document.getElementById("donut-total-val");
  if (totalEl) totalEl.textContent = `₹${total.toLocaleString("en-IN")}`;
  const lblEl = document.getElementById("donut-range-label");
  if (lblEl) lblEl.textContent = "Net revenue";

  const legend = document.getElementById("donut-legend-list");
  if (legend) {
    legend.innerHTML = items.map((it) => `
      <div class="legend-item">
        <span class="legend-dot" style="background: ${it.color};"></span>
        <span class="legend-name">${it.label}</span>
        <span class="legend-amount">${money(it.value)}</span>
        <strong class="legend-pct">${it.pct}%</strong>
      </div>`).join("");
  }
  renderDonutArcsSVG(pcts, colors);
}

function expiresThisWeek(c) {
  return c.payStatus==="Paid" && c.status!=="Draft" && c.endDate>=TODAY_ISO && c.endDate<=shiftIso(TODAY_ISO,6);
}
window.syncDynamicCounts = function () {
  // Sync live daysLeft from TODAY_ISO so labels never go stale or off-by-one
  CAMPAIGNS.forEach(refreshCampaignState);
  const invoices = billingRows();
  const paid = invoices.filter(r=>r.refund?.refundStatus!=="Refunded");
  const revCollected = paid.reduce((sum,r)=>sum+r.fee,0);
  const liveCamps = CAMPAIGNS.filter((c) => c.status === "Live" || c.status === "Expiring Soon");
  const liveCount = liveCamps.length;
  const expiringCount = CAMPAIGNS.filter((c) => c.status === "Expiring Soon").length;
  const otherCount = CAMPAIGNS.length - liveCount;
  // Live breakdown counts ONLY live campaigns (#24)
  const both = liveCamps.filter(c=>c.apps.length===2).length;
  const userOnly = liveCamps.filter(c=>c.apps.length===1 && c.apps[0]==="User App").length;
  const totalTaps = campaignHistory().reduce((s, c) => s + (c.tapsNum || 0), 0);
  const totalInq = campaignHistory().reduce((s, c) => s + (c.inquiries || 0), 0);
  const convPct = totalTaps ? ((totalInq / totalTaps) * 100).toFixed(1)+"%" : "—";

  const paidCount = paid.length;
  document.getElementById("dash-kpi-rev").textContent = `₹${revCollected.toLocaleString("en-IN")}`;
  document.getElementById("dash-kpi-rev-delta").textContent = `${paidCount} paid`;
  document.getElementById("dash-kpi-active").textContent = String(liveCount);
  const urgent=document.getElementById("dash-expiring");
  const upcoming=CAMPAIGNS.filter(expiresThisWeek).length;
  urgent.hidden=!upcoming;
  urgent.textContent=upcoming+" ending within 7 days ↗";
  const packaged=liveCamps.filter(c=>c.payStatus==="Paid" && packageKeyFor(c)!=="legacy").length;
  const earlier=liveCamps.filter(c=>c.payStatus==="Paid" && packageKeyFor(c)==="legacy").length;
  const internal=liveCount-packaged-earlier;
  document.getElementById("dash-kpi-active-note").textContent=[
    packaged && packaged+" on packages",earlier && earlier+" on earlier plans",internal && internal+" internal"
  ].filter(Boolean).join(" · ") || "None live";
  document.getElementById("dash-kpi-conv").textContent = convPct;
  const convDelta = document.getElementById("dash-kpi-conv-delta");
  if (convDelta) convDelta.textContent = `Lifetime · ${totalInq} leads / ${totalTaps.toLocaleString("en-IN")} clicks`;
  const extensions = paid.filter(r=>r.record==="Extension");
  document.getElementById("dash-kpi-pending").textContent = money(extensions.reduce((sum,r)=>sum+r.fee,0));
  document.getElementById("dash-kpi-pending-count").textContent = "Lifetime · Included in net revenue";
  updateDonutLegendLive();
  refreshPackageViews();
  if (typeof window.refreshFunnelFromCampaigns === "function") window.refreshFunnelFromCampaigns();

  document.getElementById("stage-num-review").textContent = String(PROMO_REQUESTS.length);
  const parts=["Scheduled","Paused","Ended","Draft"].map(status=>{
    const n=CAMPAIGNS.filter(c=>c.status===status).length;
    return n?n+" "+status.toLowerCase():"";
  }).filter(Boolean);
  document.getElementById("dash-inactive").title="View inactive campaigns";
  document.getElementById("dash-inactive").hidden=!otherCount;
  document.getElementById("stage-num-other").textContent = parts.join(" · ");

  document.getElementById("req-count-review").textContent = String(PROMO_REQUESTS.length);
  document.getElementById("req-count-payment").textContent = String(invoices.length);
  document.getElementById("req-count-inquiries").textContent = String(IN_APP_INQUIRIES.length);
  document.getElementById("req-count-rejected").textContent = String(REJECTED_REQUESTS.length);
  document.getElementById("ckpi-live-count").textContent = String(liveCount);
  document.getElementById("ckpi-app-split").textContent = `Both ${both} · User only ${userOnly} · Agent only ${liveCount-both-userOnly}`;
  document.getElementById("ckpi-rev").textContent = `₹${revCollected.toLocaleString("en-IN")}`;
  document.getElementById("ckpi-pct-sub").textContent = `${paid.length} paid · Net of refunds`;
  document.getElementById("ckpi-expiring").textContent = String(expiringCount);
  document.getElementById("ckpi-expiry-note").textContent = "Active placements";
  document.getElementById("ckpi-views").textContent = campaignHistory().reduce((sum,c)=>sum+c.viewsNum,0).toLocaleString("en-IN");
  document.getElementById("ckpi-taps").textContent = `${totalTaps.toLocaleString("en-IN")} clicks · ${totalInq} leads`;
  const needsChanges = PROMO_REQUESTS.filter(r=>reviewStatus(r)==="Changes Requested").length;
  const refunds = REJECTED_REQUESTS.filter(r=>r.refundStatus==="Refund Pending").length;
  document.getElementById("scope-review").textContent = `${PROMO_REQUESTS.length-needsChanges} in review · ${needsChanges} revision${needsChanges===1?"":"s"}`;
  document.getElementById("scope-payment").textContent = money(revCollected)+" net";
  document.getElementById("scope-inquiries").textContent = `${IN_APP_INQUIRIES.filter(l=>!l.assigned).length} unassigned`;
  document.getElementById("scope-rejected").textContent = refunds ? `${refunds} refund${refunds===1?"":"s"} pending` : "No pending refunds";

  renderDashboardPipelineTable();
};

// -------------------- REQUESTS: REVIEW / PAYMENT / INQUIRIES / REJECTED --------------------
function restoreMobileSelection() {
  if (!matchMedia("(max-width:960px)").matches) return;
  const state=history.state;
  const id=state?.detail || state?.returnToList;
  if (!id) return;
  const element=[...document.querySelectorAll(".page-view.active [data-record],.page-view.active [data-camp-id]")].find(el=>
    (el.dataset.record || el.dataset.campId)===id && el.getClientRects().length);
  if (state.detail) element?.click();
  else if (element) {
    element.focus({preventScroll:true});
    window.scrollTo({top:state.listY || 0,behavior:"instant"});
  }
}
const singlePane=matchMedia("(max-width:960px)");
function syncSelectionButtons() {
  document.querySelectorAll("[data-current-row]").forEach(button=>{
    if(singlePane.matches) button.removeAttribute("aria-pressed");
    else button.setAttribute("aria-pressed",button.dataset.currentRow);
  });
}
singlePane.addEventListener("change",syncSelectionButtons);
function showSelection(list, detail) {
  if (matchMedia("(max-width: 960px)").matches) {
    const selected = list.querySelector('[data-current-row="true"],[aria-pressed="true"]');
    const top = selected?.getBoundingClientRect().top;
    const id=selected?.dataset.record || selected?.dataset.campId;
    if (id && !history.state?.detail && !history.state?.advertiser) {
      const url=location.hash.split("/item/")[0];
      history.replaceState({...history.state,returnToList:id,listY:scrollY},"",url);
      history.pushState({...history.state,detail:id,page:pageState.currentPage,subtab:pageState.reqTab},"",url+"/item/"+encodeURIComponent(id));
    }
    list.classList.add("detail-open");
    const back = document.createElement("button");
    back.className = "return-list";
    back.textContent = "← Back to list";
    back.onclick = () => {
      list.classList.remove("detail-open");
      back.remove();
      if (history.state?.detail) history.back();
      selected?.focus({preventScroll:true});
      if (selected) window.scrollBy(0,selected.getBoundingClientRect().top-top);
    };
    list.prepend(back);
    back.focus({preventScroll:true});
    const nav = document.querySelector(".navbar");
    const inset = nav.getBoundingClientRect().height + 16;
    back.style.scrollMarginTop = inset+"px";
    back.scrollIntoView({block:"start",behavior:"instant"});
  } else {
    list.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
}

function reviewStatus(req) {
  if (req.status==="Resubmitted") return "Resubmitted";
  return req.status === "Changes Requested" ? req.status : "Under review";
}

function draftForRequest(req) {
  return CAMPAIGNS.find(c=>c.status==="Draft" && (c.sourceRequestId===req.id || (!c.sourceRequestId && c.invoice===req.invoice)));
}

const reviewFilter = document.getElementById("review-filter");
reviewFilter.onchange = renderRequestsQueue;
const reviewOrder=document.getElementById("review-order");
reviewOrder.onchange=renderRequestsQueue;
function submitted(r) {
  const initial=DEFAULT_PROMO_REQUESTS.find(item=>item.id===r.id);
  const date=r.submittedOn || initial?.submittedOn || paidInvoices.find(p=>p.invoice===r.invoice)?.date;
  const time=r.submittedTime || initial?.submittedTime;
  return {key:(date || "")+(time || ""),label:date?displayDate(date)+(time?" · "+time+" IST":""):"Date unavailable"};
}

function propertyPreview(src, title, headline, tag) {
  return `<figure class="desk-photo"><img src="${htmlText(src)}" alt="">
    <span>${htmlText(tag)}</span><figcaption><h2>${htmlText(title)}</h2><p>${htmlText(headline)}</p></figcaption></figure>`;
}

function renderRequestsQueue() {
  const listEl = document.getElementById("requests-list");
  const detailEl = document.getElementById("request-detail-panel");
  if (!listEl || !detailEl) return;

  const q = window.getSearchQuery();
  if(pageState.currentPage==="requests" && pageState.reqTab==="review") {
    history.replaceState({...history.state,reviewScope:{key:packEl("review-package").value,period:drillPeriods["review-package"]}},"",location.href);
  }
  const visible = PROMO_REQUESTS.filter(r=>matchesPackage(r,"review-package")).filter(r=>reviewFilter.value==="Slot conflicts"?requestOpening(r).conflict:!reviewFilter.value || [draftForRequest(r)?"Draft saved":"",reviewStatus(r)].includes(reviewFilter.value)).filter(
    (r) => !q || r.pkg?.toLowerCase().includes(q) || r.id.toLowerCase().includes(q) || r.property.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q) || r.landId.toLowerCase().includes(q) || r.slot.toLowerCase().includes(q) || r.apps.join(" ").toLowerCase().includes(q) || [r.invoice,r.checkoutLandId,...(r.amendments || []).flatMap(a=>[a.from,a.to])].some(v=>v?.toLowerCase().includes(q)) || r.payStatus.toLowerCase().includes(q) || reviewStatus(r).toLowerCase().includes(q)
  );
  visible.sort((a,b)=>{
    const order=submitted(a).key.localeCompare(submitted(b).key)
      || (a.submittedAt || 0)-(b.submittedAt || 0)
      || PROMO_REQUESTS.indexOf(b)-PROMO_REQUESTS.indexOf(a);
    return reviewOrder.value==="old"?order:-order;
  });
  document.getElementById("review-total").textContent = visible.length;
  if (!visible.length) {
    listEl.classList.remove("detail-open");
  listEl.innerHTML = `<div class="empty-state">${q || reviewFilter.value || packEl("review-package").value || drillPeriods["review-package"] ? `No matching requests.${reviewFilter.value || packEl("review-package").value || drillPeriods["review-package"] ? '<button type="button" class="link-btn" data-clear-search>Reset filters</button>' : ""}` : "All caught up — no promotion requests waiting for review."}</div>`;
    const clr = listEl.querySelector("[data-clear-search]");
    if (clr) clr.onclick = () => { setDrill("review-package",null); reviewFilter.value=packEl("review-package").value=""; window.clearActiveSearch(); };
    detailEl.innerHTML = `<div class="empty-state">Select a request to review details.</div>`;
    return;
  }
  let curIdx = pageState.selectedReqId ? visible.findIndex((r) => r.id === pageState.selectedReqId) : pageState.selectedReq;
  if (curIdx < 0 || curIdx >= visible.length) curIdx = 0;
  pageState.selectedReq = curIdx;
  const cur = visible[curIdx];
  pageState.selectedReqId = cur.id;

  listEl.classList.remove("detail-open");
  listEl.innerHTML = visible.map(r => `
    <button class="desk-request" type="button" data-record="${htmlText(r.id)}" data-req-id="${htmlText(r.id)}" data-current-row="${r.id===cur.id}">
      <span class="inventory-name"><img src="${htmlText(r.creativeImg || './assets/creative-sunset.jpg')}" alt="">
        <span><b>${htmlText(r.property)}</b><small>${htmlText(r.owner)} · ${htmlText(r.id)}</small><small>Submitted ${submitted(r).label}</small></span>
      </span>
      <span class="desk-slot">${htmlText(r.pkg || r.slot)}<small>${htmlText(r.slot)}</small><small>${r.apps.length===2?"Both apps":htmlText(r.apps[0])} · ${dayCount(r.days)}</small>${requestOpening(r).line}</span>
      <span class="desk-fee">₹${r.totalFee.toLocaleString("en-IN")}</span>
      <span class="desk-pay">${reviewStatus(r)}${draftForRequest(r)?"<small>Draft saved</small>":""}</span>
    </button>`).join("");
  const {period,label,conflict}=requestOpening(cur);
  const preview={...cur,name:cur.property,creativeImg:cur.creativeImg || "./assets/creative-sunset.jpg"};
  detailEl.innerHTML = `
    ${propertyPreview(cur.creativeImg || "./assets/creative-sunset.jpg",cur.property,cur.headline,reviewStatus(cur))}
    <div class="desk-id"><span>${htmlText(cur.id)} · ${htmlText(cur.landId)}</span>${payPillHTML(cur.payStatus)}</div>
    <dl class="desk-facts">
      <div><dt>Landowner</dt><dd>${htmlText(cur.owner)}<small>${htmlText(cur.phone)}</small>${cur.email ? `<small>${htmlText(cur.email)}</small>` : ""}</dd></div>
      <div><dt>Placement</dt><dd>${htmlText(cur.slot)}<small>${htmlText(cur.apps.join(" + "))}</small></dd></div>
      <div><dt>Package</dt><dd>${htmlText(cur.pkg)}<small>${dayCount(cur.days)}</small></dd></div>
      <div><dt>Total with GST</dt><dd>₹${cur.totalFee.toLocaleString("en-IN")}<button class="invoice-link" type="button" id="req-inv-btn">${htmlText(cur.invoice)} ↗</button></dd></div>
    </dl>
    <div class="review-window ${conflict?"busy":""}">
      <strong>${label}</strong>
      ${displayDate(period.start)} – ${displayDate(period.end)}
      ${queueWarning(cur,cur.days,true,false,period.start,true)}
    </div>
    <button class="btn-olive-pill" type="button" id="req-approve-btn">${draftForRequest(cur) ? "Resume draft" : "Review campaign"} →</button>
    <details class="placement-proof"><summary>Preview in app</summary>
      ${cur.apps.map(app=>phoneMockupHTML(app==="Agent App"?"agent":"user",preview)).join("")}
    </details>
    ${listingChanges(cur)}
    ${cur.lastRevisionNote?`<p class="review-note">Awaiting advertiser · ${htmlText(cur.lastRevisionNote)}</p>`:""}
    ${cur.proof?`<a class="link-btn" download="verification-${htmlText(cur.id)}" href="${htmlText(cur.proof)}">Review submitted proof ↓</a>`:""}
    <details class="activity-log"><summary>Request history <span>${cur.timeline.length} updates</span></summary>
      ${cur.timeline.map(t=>`<div><time>${htmlText(eventTime(t.time))}</time><span>${htmlText(t.head)}<small>${htmlText(t.sub || "")}</small></span></div>`).join("")}
    </details>
    <footer class="review-actions">
      <button class="btn-danger-outline" type="button" id="req-reject-btn">Reject</button>
      <button class="btn-outline-pill" type="button" id="req-changes-btn">Request changes</button>

    </footer>`;

  syncSelectionButtons();
  listEl.querySelectorAll("[data-req-id]").forEach((el) => {
    el.addEventListener("click", () => {
      pageState.selectedReqId = el.dataset.reqId;
      renderRequestsQueue();
      showSelection(listEl, detailEl);
    });
  });

  document.getElementById("req-inv-btn").onclick = () => {
    window.openInvoiceModal({ invoice: cur.invoice, owner: cur.owner, property: `${cur.property} (${cur.landId})`, pkg: [cur.pkg,cur.slot,cur.apps.join(" + "),dayCount(cur.days)].filter(Boolean).join(" · "), base: cur.baseFee, gst: cur.totalFee - cur.baseFee, total: cur.totalFee, status: cur.payStatus });
  };
  detailEl.querySelectorAll("[data-peer]").forEach(btn=>btn.onclick=()=>{
    const row=Array.from(listEl.querySelectorAll("[data-req-id]")).find(el=>el.dataset.reqId===btn.dataset.peer);
    if(row) row.click();
    else window.switchPage("requests",{subtab:"review",reqId:btn.dataset.peer});
  });
  const approve=document.getElementById("req-approve-btn");
  approve.disabled=cur.status==="Changes Requested";
  if (approve.disabled) approve.textContent="Awaiting changes";
  approve.onclick=()=>window.prefillAndOpenEditor(cur);
  const chBtn = document.getElementById("req-changes-btn");
  chBtn.textContent = cur.status === "Changes Requested" ? "Resend Revision" : "Request Changes";
  chBtn.onclick = () => {
    window.openChangesModal(cur, (reason, note) => {
      const before=clone(cur);
      cur.status = "Changes Requested";
      cur.revisionType=document.getElementById("changes-reason").selectedIndex;
      cur.lastRevisionNote = `${reason}: ${note}`;
      cur.timeline.unshift({ time: "Just now", head: `Revision Requested: ${reason}`, sub: note, active: true });
      if (!window.persistState()) {for (const k of Object.keys(cur)) if (!(k in before)) delete cur[k]; Object.assign(cur,before);return false;}
      renderRequestsQueue();
      window.syncDynamicCounts();
      window.pushNotification({ title: "Changes Requested", tag: cur.id, body: `${reason} — ${note}`, nav: "requests", ref: cur.id });
      window.showToast(`Revision instructions logged for ${cur.owner} (demo)`);
    });
  };
  document.getElementById("req-reject-btn").onclick = () => {
    window.openRejectModal(cur, (reason, note) => {
      const prior={PROMO_REQUESTS,CAMPAIGNS,REJECTED_REQUESTS};
      REJECTED_REQUESTS=[...REJECTED_REQUESTS];
      REJECTED_REQUESTS.unshift({
        id: cur.id, packageVersion:cur.packageVersion,packageKey:cur.packageKey,pkg:cur.pkg, slot:cur.slot, days:cur.days, creativeImg:cur.creativeImg, invoice: cur.invoice, property: cur.property, owner: cur.owner, landId: cur.landId, checkoutLandId:cur.checkoutLandId,
        amendments:cur.amendments,fee: cur.totalFee, apps:cur.apps, rejectionDate:TODAY_ISO,rejectionTime:new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"}), refundStatus: cur.payStatus === "Paid" ? "Refund Pending" : "No Refund Needed",
        reason, note: note || "", rejectedAt: displayDate(TODAY_ISO),
      });
      PROMO_REQUESTS = PROMO_REQUESTS.filter((r) => r.id !== cur.id);
      CAMPAIGNS = CAMPAIGNS.filter(c=>c.sourceRequestId !== cur.id);
      if (!window.persistState()) {
        ({PROMO_REQUESTS,CAMPAIGNS,REJECTED_REQUESTS}=prior);
        return false;
      }
      pageState.selectedReq = 0;
      renderRequestsQueue();
      renderPaymentQueue();
      renderRejectedQueue();
      window.syncDynamicCounts();
      window.pushNotification({ title: "Request Rejected", tag: cur.id, body: `${cur.property} rejected (${reason}).`, nav: "requests", subtab: "rejected" });
    });
  };
}

function renderRejectedQueue() {
  const el = document.getElementById("rejected-list");
  if (!el) return;
  const q = window.getSearchQuery();
  const visible = REJECTED_REQUESTS.filter(
    (r) => !q || r.pkg?.toLowerCase().includes(q) || r.id.toLowerCase().includes(q) || r.property.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q) || r.landId.toLowerCase().includes(q) || [r.invoice,r.refundRef,r.checkoutLandId].some(v=>v?.toLowerCase().includes(q)) || r.reason.toLowerCase().includes(q) || r.refundStatus.toLowerCase().includes(q)
  );
  if (!visible.length) {
    el.onclick = e => { if (e.target.matches("[data-review]")) openOverviewQueue("review"); };
    el.innerHTML = `<div class="empty-state">${q ? "No rejected requests match your search." : "Rejected requests and their refund progress will appear here. <button type='button' class='link-btn' data-review>Review promotions</button>"}</div>`;
    return;
  }
  el.innerHTML = `
    <div class="order-table-wrap">
      <table class="order-table">
        <thead><tr><th>Req ID</th><th>Property / Owner</th><th>Reason</th><th>Fee</th><th>Refund Status</th><th>Action</th></tr></thead>
        <tbody>
          ${visible.map((r) => {
            const realIdx = REJECTED_REQUESTS.indexOf(r);
            return `
            <tr>
              <td>${htmlText(r.id)}<br><button class="invoice-link" data-rejected-invoice="${htmlText(r.invoice)}">${htmlText(r.invoice)} ↗</button>
              <small>Rejected ${htmlText(r.rejectedAt)}${r.rejectionTime?" · "+htmlText(r.rejectionTime)+" IST":""}</small></td>
              <td><strong>${htmlText(r.property)}</strong><div class="buyers-subtitle">${htmlText(r.owner)} · ${htmlText(r.landId)}</div></td>
              <td>${htmlText(r.reason)}${r.note ? `<div class="buyers-subtitle">${htmlText(r.note)}</div>` : ""}</td>
              <td>₹${r.fee.toLocaleString("en-IN")}</td>
              <td><span class="pay-status-pill ${r.refundStatus === "Refund Pending" ? "pending" : r.refundStatus === "Refunded" ? "paid" : "internal"}">● ${htmlText(r.refundStatus)}</span></td>
              <td>${r.refundStatus === "Refund Pending" ? `<button type="button" class="btn-outline-pill" style="min-height:40px;padding:0 14px;font-size:12px;" data-refund-idx="${realIdx}">Mark Refunded</button>` : `<span class="buyers-subtitle">${htmlText(r.refundDate ? "Refunded "+displayDate(r.refundDate) : r.refundedAt || "—")}<br>${htmlText(r.confirmedBy || "")} · ${htmlText(r.refundRef || "")}</span>`}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
  el.querySelectorAll("[data-rejected-invoice]").forEach(btn=>{
    btn.onclick=()=>window.openInvoiceModal({invoice:btn.dataset.rejectedInvoice});
  });
  el.querySelectorAll("[data-refund-idx]").forEach((btn) => {
    btn.onclick = () => {
      const r = REJECTED_REQUESTS[Number(btn.dataset.refundIdx)];
      if (!r || r.refundStatus!=="Refund Pending") return;
      window.openBillingConfirmModal({
        title: "Confirm refund", invoice:r.invoice,
        summary: `Record the ${money(r.fee)} refund to ${r.owner} only after it has been issued. This reduces net revenue.`,
        confirmLabel: "Confirm Refund",
        onConfirm: (txnRef, confirmedBy) => {
          if (!txnRef || !confirmedBy || REJECTED_REQUESTS.some(x=>x.refundRef?.toLowerCase()===txnRef.toLowerCase())) {
            showSaveFailure("Enter the operator and a unique refund transaction reference.");
            return false;
          }
          const entry={...r,refundStatus:"Refunded",refundDate:TODAY_ISO,refundedAt:new Date().toISOString(),refundRef:txnRef,confirmedBy};
          REJECTED_REQUESTS[Number(btn.dataset.refundIdx)]=entry;
          if (!window.persistState()) {
            REJECTED_REQUESTS[Number(btn.dataset.refundIdx)]=r;
            document.getElementById("billing-confirm-submit").textContent="Retry save";
            return false;
          }
          renderPaymentQueue();
          renderRejectedQueue();
          window.syncDynamicCounts();
          window.pushNotification({ title: "Refund Processed", tag: r.id, body: `₹${r.fee.toLocaleString("en-IN")} refunded to ${r.owner} (${confirmedBy}${txnRef ? ` · ${txnRef}` : ""}).`, nav: "requests", subtab: "rejected" });
          window.showToast(`Marked ${r.id} refund as completed`);
        },
      });
    };
  });
}

function listingChanges(row) {
  const lines=[];
  if (row.currentName && row.name!==row.currentName) lines.push("Current campaign · "+row.currentName);
  if (row.currentId && row.landId!==row.currentId) lines.push("Current listing · "+row.currentId);
  for (const a of row.amendments || []) lines.push(a.from+" → "+a.to+" · "+displayDate(a.date)+" · "+(a.reviewer?"Reviewed by "+a.reviewer:"Awaiting review"));
  return lines.map(line=>`<small class="listing-change">${htmlText(line)}</small>`).join("");
}
const receiptType=document.getElementById("receipt-type");
receiptType.onchange=()=>{
  pageState.selectedPayment=0;
  window.switchPage("requests",{subtab:"payment",receiptType:receiptType.value});
};
function renderPaymentQueue() {
  const listEl = document.getElementById("payment-queue-list");
  const detailEl = document.getElementById("payment-detail-panel");
  if (!listEl || !detailEl) return;

  const q = window.getSearchQuery();
  const filter=document.getElementById("extension-filter");
  receiptType.value=pageState.receiptType || "";
  filter.hidden=!pageState.extensionsOnly;
  filter.onclick=()=>{pageState.selectedPayment=0;window.switchPage("requests",{subtab:"payment",extensionsOnly:false});};
  const visible = billingRows().filter(p=>{
    if(pageState.receiptType==="refunds") return Boolean(p.refund);
    if(pageState.receiptType==="originals") return p.record==="Invoice";
    if(pageState.receiptType==="adjustments") return p.record==="Adjustment";
    if(pageState.receiptType==="other") return p.refund?.refundStatus!=="Refunded" && (p.record==="Adjustment" || (p.record==="Invoice" && packageKeyFor(p)==="legacy"));
    return !pageState.extensionsOnly || p.record==="Extension";
  }).filter(p=>[p.name,p.pkg,p.owner,p.invoice,p.record,p.landId,p.txnRef,p.refund?.refundRef,p.currentName,p.currentId,...p.amendments.flatMap(a=>[a.from,a.to])].some(v=>v?.toLowerCase().includes(q)))
    .sort(recentFirst)
    .map(p=>({...p,land:p.name,total:p.fee,base:p.baseFee,gst:p.fee-p.baseFee,apps:p.apps.join(" + "),
      slot:p.slot+(!p.pkg && p.days?" · "+dayCount(p.days):""),due:p.record+" · "+displayDate(p.date)}));
  document.getElementById("pay-kpi-count").textContent = visible.length;
  const gross=visible.reduce((sum,p)=>sum+p.total,0);
  const refunded=visible.reduce((sum,p)=>sum+(p.refund?.refundStatus==="Refunded"?p.total:0),0);
  document.getElementById("pay-kpi-total").textContent = refunded ? money(gross-refunded)+" net" : money(gross);
  document.getElementById("receipt-summary").innerHTML=receiptBreakdown(visible);
  if (!visible.length) {
    listEl.classList.remove("detail-open");
  listEl.innerHTML = `<div class="empty-state">${q ? "No receipts match your search." : pageState.extensionsOnly?"No extension payments yet.":pageState.receiptType==="refunds"?"No pending or completed refunds.":"No payments received yet."}</div>`;
    detailEl.innerHTML = `<div class="empty-state">Select an invoice to view details.</div>`;
    return;
  }
  if (pageState.selectedPayment >= visible.length) pageState.selectedPayment = 0;

  listEl.classList.remove("detail-open");
  listEl.innerHTML = visible.map((p, i) => `
    <div class="dropoff-card ${i === pageState.selectedPayment ? "selected" : ""}" data-record="${htmlText(p.invoice)}" data-pay-idx="${i}" data-current-row="${i === pageState.selectedPayment}" tabindex="0" role="button">
      <div><div class="chip-name">${htmlText(p.land)}</div><div class="chip-meta">${htmlText(p.owner)}<br>${htmlText(p.invoice)}<br>${htmlText(p.pkg || p.record)} · ${displayDate(p.date)}</div></div>
      <span class="due-date">${htmlText(p.refund?.refundStatus || "Paid")}</span>
      <strong>₹${p.total.toLocaleString("en-IN")}</strong>
    </div>`).join("");

  const cur = visible[pageState.selectedPayment];
  detailEl.innerHTML = `
    <header class="invoice-summary">
      <div class="desk-id"><span>${htmlText(cur.invoice)}</span>${cur.refund ? htmlText(cur.refund.refundStatus) : payPillHTML("Paid")}</div>
      <h2>${htmlText(cur.land)}</h2>
      <p>${htmlText(cur.landId)}</p>
      ${listingChanges(cur)}
      <p>${htmlText(cur.owner)}</p>
      <strong>${htmlText(cur.due)}</strong>
    </header>
    <table class="invoice-table" style="margin:20px 0;">
      ${cur.pkg?`<tr><td>Package</td><td style="text-align:right;">${htmlText(cur.pkg)}${cur.days?" · "+dayCount(cur.days):""}</td></tr>`:""}
      <tr><td>Target</td><td style="text-align:right;">${htmlText(cur.apps)}</td></tr>
      <tr><td>Placement</td><td style="text-align:right;">${htmlText(cur.slot)}</td></tr>
      <tr><td>Base promotion fee</td><td style="text-align:right;">₹${cur.base.toLocaleString("en-IN")}</td></tr>
      <tr><td>GST (18%)</td><td style="text-align:right;">₹${cur.gst.toLocaleString("en-IN")}</td></tr>
      ${cur.refund?`<tr><td>Refund</td><td style="text-align:right;">${htmlText(cur.refund.refundRef || "Pending")}</td></tr>`:""}
      <tr class="${cur.refund?.refundDate?"":"total"}"><td>Original payment</td><td style="text-align:right;">${money(cur.total)}</td></tr>
      ${cur.refund?.refundDate?`<tr><td>Refunded · ${displayDate(cur.refund.refundDate)}</td><td>−${money(cur.total)}</td></tr>
        <tr class="total"><td>Net payment</td><td>${money(0)}</td></tr>`:""}
    </table>
    <div class="req-action-row">
      <button class="btn-outline-pill" type="button" id="view-receipt">View receipt ↗</button>
    </div>
  `;

  listEl.querySelectorAll("[data-pay-idx]").forEach((el) => { el.onclick = () => { pageState.selectedPayment = Number(el.dataset.payIdx); renderPaymentQueue(); showSelection(listEl, detailEl); }; });
  bindCardKeyboard(listEl, "[data-pay-idx]");
  syncSelectionButtons();

  document.getElementById("view-receipt").onclick=()=>window.openInvoiceModal({invoice:cur.invoice});
}

function inquiryCampaign(lead) {
  const name=historyCampaign(lead.campaignId)?.name;
  return name && name!==lead.campaign ? name+" (formerly "+lead.campaign+")" : lead.campaign;
}
// Only seeded events use relative strings from the initial demo day.
function eventTime(text) {
  if (TODAY_ISO==="2026-12-23") return text;
  if (text.startsWith("Today,")) return displayDate("2026-12-23")+text.slice(5);
  const match=text.match(/^(\d+)(m|h|d| mins| hours) ago$/);
  return match?displayDate(shiftIso("2026-12-23",match[2]==="d"?-Number(match[1]):0)):text;
}
const INQ_PAGE_SIZE = 20;
const inqStatusSelect = document.getElementById("inq-status-filter");
const inqCampSelect = document.getElementById("inq-campaign-filter");
if (inqStatusSelect) inqStatusSelect.onchange = () => {
  pageState.inqStatusFilter = inqStatusSelect.value;
  pageState.inqPage = 0;
  pageState.selectedInquiry = 0;
  pageState.selectedInquiryId = null;
  renderBuyerInquiries();
};
if (inqCampSelect) inqCampSelect.onchange = () => {
  pageState.inqCampaignFilter = inqCampSelect.value;
  pageState.inqPage = 0;
  pageState.selectedInquiry = 0;
  pageState.selectedInquiryId = null;
  renderBuyerInquiries();
};

let previousInquiryFilters=null;
function resetInquiryScope(allowRestore=false) {
  const {inqAppFilter,inqStatusFilter,inqCampaignFilter}=pageState;
  const query=pageState.requestQueries.inquiries || "";
  previousInquiryFilters=allowRestore && (query || [inqAppFilter,inqStatusFilter,inqCampaignFilter].some(f=>f!=="all"))
    ? {inqAppFilter,inqStatusFilter,inqCampaignFilter,query}:null;
  Object.assign(pageState,{inqAppFilter:"all",inqStatusFilter:"all",inqCampaignFilter:"all",inqPage:0,selectedInquiry:0,selectedInquiryId:null});
}
const restoreInquiries=document.getElementById("restore-inquiries");
restoreInquiries.onclick=()=>{
  const {query,...filters}=previousInquiryFilters;
  previousInquiryFilters=null;
  Object.assign(pageState,filters);
  window.switchPage("requests",{subtab:"inquiries",query});
  inqStatusSelect.focus();
};
const inquiryOrder=document.getElementById("inq-order");
inquiryOrder.onchange=()=>{
  pageState.selectedInquiryId=null;
  pageState.selectedInquiry=0;
  renderBuyerInquiries();
};
function inquiryTime(lead) {
  return Date.parse(lead.receivedAt || DEFAULT_IN_APP_INQUIRIES.find(row=>row.id===lead.id)?.receivedAt) || 0;
}
function renderBuyerInquiries() {
  restoreInquiries.hidden=!previousInquiryFilters;
  document.querySelectorAll("[data-inq-filter]").forEach(btn=>{
    const active = btn.dataset.inqFilter===pageState.inqAppFilter;
    btn.classList.toggle("active",active);
    btn.setAttribute("aria-pressed",String(active));
  });
  const strip = document.getElementById("inquiries-strip");
  const grid = document.getElementById("inquiry-detail-grid");
  const assignBtn = document.getElementById("assign-buyer-btn");
  const pager = document.getElementById("inquiries-pager");
  const countBadge = document.getElementById("inq-visible-count");
  if (!strip || !grid) return;

  // Keep campaign dropdown synced without rebuilding DOM unnecessarily
  if (inqCampSelect) {
    const camps = [...new Map(IN_APP_INQUIRIES.map(l => [l.campaignId || l.campaign, inquiryCampaign(l)])).entries()];
    const sig = JSON.stringify(camps);
    const curVal = pageState.inqCampaignFilter || "all";
    if (inqCampSelect.dataset.sig !== sig) {
      inqCampSelect.innerHTML = `<option value="all">All campaigns</option>` + camps.map(([id, label]) => `<option value="${htmlText(id)}">${htmlText(label)}</option>`).join("");
      inqCampSelect.dataset.sig = sig;
    }
    inqCampSelect.value = camps.some(([id]) => id === curVal) ? curVal : "all";
    pageState.inqCampaignFilter = inqCampSelect.value;
  }
  if (inqStatusSelect) inqStatusSelect.value = pageState.inqStatusFilter || "all";

  const q = window.getSearchQuery();
  const visible = IN_APP_INQUIRIES.filter((l) => {
    const matchApp = pageState.inqAppFilter === "all" || l.app === pageState.inqAppFilter;
    const matchStatus = pageState.inqStatusFilter === "all"
      || (pageState.inqStatusFilter === "assigned" && l.assigned)
      || (pageState.inqStatusFilter === "unassigned" && !l.assigned);
    const campKey = l.campaignId || l.campaign;
    const matchCamp = pageState.inqCampaignFilter === "all" || campKey === pageState.inqCampaignFilter;
    const linked=historyCampaign(l.campaignId);
    const matchQ = !q || [l.id,linked?.name,linked?.landId,linked?.checkoutLandId,...(linked?.amendments || []).flatMap(a=>[a.from,a.to])].some(v=>v?.toLowerCase().includes(q)) || l.name.toLowerCase().includes(q) || l.campaign.toLowerCase().includes(q) || l.app.toLowerCase().includes(q);
    return matchApp && matchStatus && matchCamp && matchQ;
  }).sort((a,b)=>(inquiryTime(b)-inquiryTime(a))*(inquiryOrder.value==="old"?-1:1));
  const total = window.computeBuyerFunnelStats(pageState.inqAppFilter==="all"?"All Apps":pageState.inqAppFilter).inquiries;
  if (countBadge) countBadge.textContent = String(visible.length);
  document.getElementById("inquiry-scope").textContent = `${visible.length} matching sample record${visible.length===1?"":"s"} · ${total} lifetime inquiries for selected apps`;
  if (!visible.length) {
    strip.classList.remove("detail-open");
    const noSamples=pageState.inqAppFilter==="Agent App" && !IN_APP_INQUIRIES.some(l=>l.app==="Agent App");
    strip.innerHTML = `<div class="empty-state">${noSamples?"No sample records available for Agent App.":"No matching buyer inquiries found."} <button type="button" class="link-btn">Show all inquiries</button></div>`;
    strip.querySelector("button").onclick=()=>openOverviewQueue("inquiries");
    grid.innerHTML = "";
    if (pager) pager.hidden = true;
    assignBtn.hidden = assignBtn.disabled = true;
    assignBtn.textContent="";
    return;
  }
  let resolvedIdx = pageState.selectedInquiryId ? visible.findIndex(l => l.id === pageState.selectedInquiryId) : pageState.selectedInquiry;
  if (resolvedIdx < 0 || resolvedIdx >= visible.length) resolvedIdx = 0;
  pageState.selectedInquiry = resolvedIdx;
  pageState.selectedInquiryId = visible[resolvedIdx].id;

  const totalPages = Math.max(1, Math.ceil(visible.length / INQ_PAGE_SIZE));
  pageState.inqPage = Math.max(0, Math.min(totalPages - 1, Math.floor(pageState.selectedInquiry / INQ_PAGE_SIZE)));
  const start = pageState.inqPage * INQ_PAGE_SIZE;
  const pageItems = visible.slice(start, start + INQ_PAGE_SIZE);

  strip.classList.remove("detail-open");
  strip.innerHTML = pageItems.map((l, offset) => {
    const i = start + offset;
    return `
    <div class="new-lead-chip ${i === pageState.selectedInquiry ? "selected" : ""}" data-record="${htmlText(l.id)}" data-binq-idx="${i}" data-current-row="${i === pageState.selectedInquiry}" tabindex="0" role="button">
      <div class="chip-left">
        <span class="chip-avatar">${htmlText(l.initials)}</span>
        <div><div class="chip-name">${htmlText(l.name)}</div><div class="chip-meta">${htmlText(l.id)} • ${htmlText(eventTime(l.ago))}</div><div class="lead-property">${htmlText(inquiryCampaign(l))} · ${l.assigned?"Sales team":"Unassigned"}</div></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;">
        <span class="app-pill ${l.app === "User App" ? "user" : "agent"}">${htmlText(l.app)}</span>
        ${l.assigned ? payPillHTML("Assigned") : ""}
      </div>
    </div>`;
  }).join("");

  if (pager) {
    pager.hidden = totalPages <= 1;
    if (totalPages > 1) {
      pager.innerHTML = `
        <button type="button" class="btn-outline-pill" id="inq-prev-page" ${pageState.inqPage === 0 ? "disabled" : ""}>← Prev</button>
        <span>${start + 1}–${Math.min(start + INQ_PAGE_SIZE, visible.length)} of ${visible.length}</span>
        <button type="button" class="btn-outline-pill" id="inq-next-page" ${pageState.inqPage >= totalPages - 1 ? "disabled" : ""}>Next →</button>`;
      const goPage = (delta, btnId, fallbackId) => {
        const nextPage = pageState.inqPage + delta;
        if (nextPage < 0 || nextPage >= totalPages) return;
        pageState.inqPage = nextPage;
        pageState.selectedInquiry = nextPage * INQ_PAGE_SIZE;
        pageState.selectedInquiryId = visible[pageState.selectedInquiry]?.id ?? null;
        renderBuyerInquiries();
        if (matchMedia("(max-width:960px)").matches) {
          strip.scrollIntoView({ block: "start", behavior: window.shouldAnimate ? "smooth" : "instant" });
        } else {
          strip.scrollTop = 0;
        }
        const target = document.getElementById(btnId);
        const fallback = document.getElementById(fallbackId);
        const focusEl = (target && !target.disabled) ? target : (fallback && !fallback.disabled) ? fallback : strip.querySelector("[data-binq-idx]");
        focusEl?.focus({ preventScroll: true });
      };
      document.getElementById("inq-prev-page").onclick = () => goPage(-1, "inq-prev-page", "inq-next-page");
      document.getElementById("inq-next-page").onclick = () => goPage(1, "inq-next-page", "inq-prev-page");
    }
  }

  const cur = visible[pageState.selectedInquiry];
  grid.innerHTML = `
    <div class="new-lead-col">
      <div class="white-card gold-tier-card">
        <div class="tier-kicker">${htmlText(cur.app)} · ${htmlText(cur.slot)}</div>
        <div class="gold-title">${htmlText(cur.name)}</div><div>${htmlText(cur.tier)}</div>
        <div class="gold-range">${htmlText(cur.range)}</div>
      </div>
      <div class="white-card">
        <div class="new-contact-row"><span class="new-contact-circle">${SVG_ICONS.phone}</span><div><div class="journey-title">PHONE</div><strong>${htmlText(cur.phone)}</strong></div></div>
        <div class="new-contact-row"><span class="new-contact-circle">${SVG_ICONS.mail}</span><div><div class="journey-title">EMAIL</div><strong>${htmlText(cur.email)}</strong></div></div>
      </div>
    </div>
    <div class="new-lead-col">
      <div class="white-card"><div class="journey-title">Buyer activity</div><div class="intent-tags">${cur.signals.map((s) => `<span class="intent-tag">${htmlText(s)}</span>`).join("")}</div></div>
      <div class="white-card" style="flex:1;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
          <div class="journey-title">Journey · ${htmlText(inquiryCampaign(cur))}</div>
          ${cur.campaignId && historyCampaign(cur.campaignId) ? `<button type="button" class="link-btn" id="inq-jump-camp-btn">View campaign ↗</button>` : ""}
        </div>
        ${cur.journey.map((j) => `<div class="journey-item"><span class="journey-dot ${j.lime ? "lime" : ""}"></span><div class="journey-row-wide"><div><div class="journey-head">${htmlText(j.head)}</div><div class="journey-sub">${htmlText(j.sub)}</div></div><span class="journey-time">${htmlText(eventTime(j.time))}</span></div></div>`).join("")}
      </div>
    </div>
  `;

  const jumpCampBtn = document.getElementById("inq-jump-camp-btn");
  if (jumpCampBtn) {
    jumpCampBtn.onclick = () => {
      const target = historyCampaign(cur.campaignId);
      if (target) window.switchPage("campaign-detail", { campaign: target });
    };
  }

  assignBtn.hidden=false;
  assignBtn.disabled = Boolean(cur.assigned);
  assignBtn.textContent = cur.assigned ? `${cur.name} assigned` : `Assign ${cur.name} to sales team`;
  assignBtn.onclick = () => {
    cur.assigned = true;
    if (!window.persistState()) {cur.assigned=false;return;}
    renderBuyerInquiries();
    if (matchMedia("(max-width:960px)").matches) strip.querySelector('[data-current-row="true"]')?.click();
    window.syncDynamicCounts();
    window.pushNotification({ title: "Inquiry Assigned", ref:cur.id, tag: cur.id, body: `${cur.name} (${cur.app} · ${inquiryCampaign(cur)}) assigned to Sales Team.`, nav: "requests", subtab: "inquiries" });
    window.openConfirmation({ title: "Inquiry Assigned to Sales", message: `${cur.name} (from ${cur.app} · ${inquiryCampaign(cur)}) has been assigned to the Sales Team.` });
  };
  strip.querySelectorAll("[data-binq-idx]").forEach((el) => { el.onclick = () => { pageState.selectedInquiry = Number(el.dataset.binqIdx); pageState.selectedInquiryId = el.dataset.record; renderBuyerInquiries(); showSelection(strip, grid); }; });
  bindCardKeyboard(strip, "[data-binq-idx]");
  syncSelectionButtons();
}

// -------------------- CAMPAIGNS PAGE --------------------
function leadSourceFor(c,app) {
  if (app==="All Apps" || c.apps.length===1) return "Campaign total";
  return c.appSplit?.some(a=>a.app===app) ? "Sample split" : "Estimated";
}
function getFilteredCampaigns() {
  const q = pageState.campaignSearch.trim().toLowerCase();
  const inventory=pageState.campaignStatusFilter==="Archived"?archivedCampaigns:CAMPAIGNS;
  return inventory.filter((c) => {
    const matchApp = pageState.campaignFilter === "all"
      || (pageState.campaignFilter === "user" && c.apps.includes("User App"))
      || (pageState.campaignFilter === "agent" && c.apps.includes("Agent App"));
    const matchStatus = isArchived(c) || pageState.campaignStatusFilter === "all"
      || (pageState.campaignStatusFilter === "week" && expiresThisWeek(c))
      || (pageState.campaignStatusFilter === "inactive" && !["Live", "Expiring Soon"].includes(c.status))
      || (pageState.campaignStatusFilter === "Live" ? (c.status === "Live" || c.status === "Expiring Soon") : c.status === pageState.campaignStatusFilter);
    const matchQ = !q || [c.pkg,c.originalReceipt?.pkg,c.checkoutLandId,c.originalReceipt?.land,...(c.amendments || []).flatMap(a=>[a.from,a.to])].some(v=>v?.toLowerCase().includes(q)) || c.name.toLowerCase().includes(q) || c.owner.toLowerCase().includes(q) || c.landId.toLowerCase().includes(q) || c.slot.toLowerCase().includes(q);
    return matchApp && matchStatus && matchQ && matchesPackage(c,"camp-package");
  });
}

const totalsToggle=document.getElementById("show-totals");
totalsToggle.onclick=()=>{
  const open=totalsToggle.getAttribute("aria-expanded")!=="true";
  totalsToggle.setAttribute("aria-expanded",String(open));
  totalsToggle.textContent=open?"Hide campaign totals":"Show all campaign totals";
};
const inventoryToggle=document.getElementById("inventory-filter-toggle");
inventoryToggle.onclick=()=>{
  const expanded=inventoryToggle.getAttribute("aria-expanded")!=="true";
  inventoryToggle.setAttribute("aria-expanded",String(expanded));
  inventoryToggle.textContent=expanded?"Hide filters":"Filters";
};
const statusSelect = document.getElementById("camp-status-select");
statusSelect.onchange = () => {
  pageState.campaignStatusFilter = statusSelect.value;
  pageState.openMenuId = null;
  renderCampaignsPage();
};
document.querySelectorAll("[data-summary]").forEach(button=>{
  button.onclick = ()=>{
    const action = button.dataset.summary;
    if (action==="reports") return document.querySelector('[data-overview="rev"]').click();
    if (action==="all") {
      campaignSort.key = "viewsNum";
      campaignSort.direction = -1;
    }
    statusSelect.value=({expiry:"Expiring Soon",active:"Live",all:"all"})[action];
    statusSelect.onchange();
    statusSelect.focus();
    statusSelect.scrollIntoView({block:"center"});
  };
});

const campaignSort = { key: "", direction: 1 };
document.querySelectorAll("[data-sort]").forEach(button => {
  button.onclick = () => {
    const key = button.dataset.sort;
    campaignSort.direction = campaignSort.key === key ? -campaignSort.direction : 1;
    campaignSort.key = key;
    renderCampaignsPage();
  };
});

const mobileSort = document.getElementById("inventory-sort");
mobileSort.add(new Option("Default",""));
document.querySelectorAll("[data-sort]").forEach(btn=>{
  for (const dir of [1,-1]) mobileSort.add(new Option(btn.textContent+(dir===1?" ↑":" ↓"),btn.dataset.sort+":"+dir));
});
mobileSort.onchange = () => {
  const [key,dir] = mobileSort.value.split(":");
  campaignSort.key = key;
  campaignSort.direction = Number(dir || 1);
  renderCampaignsPage();
};

let pendingCampaignFilters=null;
function campaignFilters() {
  return {period:drillPeriods["camp-package"],pack:packEl("camp-package").value,query:pageState.campaignSearch,status:pageState.campaignStatusFilter,app:pageState.campaignFilter,...campaignSort};
}
function applyCampaignFilters(filters) {
  packEl("camp-package").value=filters.pack || "";
  setDrill("camp-package",filters.period);
  document.getElementById("camp-search-input").value=pageState.campaignSearch=filters.query;
  statusSelect.value=pageState.campaignStatusFilter=filters.status;
  pageState.campaignFilter=filters.app;
  pageState.openMenuId=null;
  Object.assign(campaignSort,{key:filters.key,direction:filters.direction});
  document.querySelectorAll("[data-camp-tab]").forEach(tab=>{
    const active=tab.dataset.campTab===filters.app;
    tab.classList.toggle("active",active);
    tab.setAttribute("aria-selected",String(active));
  });
}
document.getElementById("restore-filters").onclick=()=>{
  if(!pendingCampaignFilters) return;
  applyCampaignFilters(pendingCampaignFilters);
  pendingCampaignFilters=null;
  history.replaceState({page:"campaigns"},"","#campaigns");
  renderCampaignsPage();
  document.getElementById("camp-search-input").focus();
};
function renderCampaignsPage() {
  document.getElementById("restore-filters").hidden=!pendingCampaignFilters;
  if(pageState.currentPage==="campaigns" && location.hash.startsWith("#campaigns")) {
    history.replaceState({...history.state,filters:campaignFilters(),pendingCampaignFilters},"",location.href);
  }
  mobileSort.value = campaignSort.key ? campaignSort.key+":"+campaignSort.direction : "";
  const list = getFilteredCampaigns();
  document.getElementById("inventory-total").textContent = list.length;
  const {key, direction} = campaignSort;
  const app = {user:"User App",agent:"Agent App",all:"All Apps"}[pageState.campaignFilter];
  const shown = (c,k) => {
    if (k==="fee") return lifetimeSpend(c);
    if (k==="viewsNum") return appTraffic(c,c.viewsNum,app);
    if (k==="inquiries" && app!=="All Apps") return c.appSplit?.find(a=>a.app===app)?.count ?? appTraffic(c,c.inquiries,app);
    return c[k];
  };
  const leadSource=c=>leadSourceFor(c,app);
  const selectedPack=packEl("camp-package").value;
  const pending=selectedPack || drillPeriods["camp-package"]?PROMO_REQUESTS.filter(r=>matchesPackage(r,"camp-package")):[];
  const pendingBtn=packEl("camp-pack-pending");
  pendingBtn.hidden=!pending.length;
  pendingBtn.textContent="Review "+pending.length+" paid request"+(pending.length===1?"":"s")+" ↗";
  pendingBtn.onclick=()=>{
    window.switchPage("requests",{subtab:"review",query:""});
    packEl("review-package").value=selectedPack;
    setDrill("review-package",drillPeriods["camp-package"]);
    renderRequestsQueue();
  };
  const inventorySize=pageState.campaignStatusFilter==="Archived"?archivedCampaigns.length:CAMPAIGNS.length;
  const filtered = list.length!==inventorySize || app!=="All Apps" || !!selectedPack || !!drillPeriods["camp-package"] || !!pageState.campaignSearch || pageState.campaignStatusFilter!=="all";
  packEl("clear-campaign-scope").hidden=!filtered;
  packEl("clear-campaign-scope").onclick=()=>{
    applyCampaignFilters({...campaignFilters(),period:null,pack:"",query:"",app:"all",status:"all"});
    renderCampaignsPage();
  };
  const scopeLabels=[statusSelect.value!=="all" && statusSelect.selectedOptions[0]?.textContent,
    selectedPack && packEl("camp-package").selectedOptions[0]?.textContent].filter(Boolean);
  const views=list.reduce((n,c)=>n+shown(c,"viewsNum"),0);
  document.getElementById("inventory-scope").textContent = (filtered ? list.length+" of "+inventorySize+" campaigns · " : "") + (scopeLabels.length?scopeLabels.join(" · ")+" · ":"")+
    (app==="All Apps" ? "All apps" : app+" · dual-app views estimated") + " · "+views.toLocaleString("en-IN")+" lifetime views · Lifetime spend" +
    (key ? " · "+document.querySelector('[data-sort="'+key+'"]').textContent+(direction===1?" ↑":" ↓") : "");

  if (key) list.sort((a,b) => {
    if (key==="endDate" && (!a.endDate || !b.endDate)) return Number(!a.endDate)-Number(!b.endDate);
    return direction * (typeof a[key] === "string" ? a[key].localeCompare(b[key]) : shown(a,key) - shown(b,key));
  });
  const exportList = document.getElementById("export-inventory");
  exportList.disabled = !list.length;
  exportList.onclick = () => {
    const lines = [["Campaign","Land ID","Original package","Current term","Status","End date","Lifetime spend INR (all targeted apps)","Traffic scope","Lead source","Lifetime views","Lifetime inquiries"],
      ...list.map(c=>[c.name,c.landId,c.originalReceipt?.pkg || c.pkg || "—",c.pkg || "—",c.status,c.endDate,lifetimeSpend(c),app==="All Apps"?app:app+" · estimated dual-app views",leadSource(c),shown(c,"viewsNum"),shown(c,"inquiries")])];
    window.downloadFile("campaigns-"+TODAY_ISO+".csv",lines.map(row=>row.map(csvCell).join(",")).join("\n"));
  };
  document.querySelectorAll("[data-sort]").forEach(button => {
    button.dataset.order = button.dataset.sort === key ? (direction === 1 ? "ascending" : "descending") : "";
    button.setAttribute("aria-label", [button.textContent, button.dataset.order].filter(Boolean).join(", "));
  });
  const listEl = document.getElementById("campaign-cards-list");
  const detailEl = document.getElementById("camp-detail-panel");
  if (!listEl || !detailEl) return;

  if (!list.length) {
    listEl.classList.remove("detail-open");
  listEl.innerHTML = `<div class="empty-state">No matching campaigns. <button class="link-btn" id="reset-campaigns">Clear filters</button></div>`;
    document.getElementById("reset-campaigns").onclick = () => {
      setDrill("camp-package",null);
      packEl("camp-package").value="";
      document.getElementById("camp-search-input").value = pageState.campaignSearch = "";
      document.querySelector('[data-camp-tab="all"]').click();
      statusSelect.value="all"; statusSelect.onchange();
    };
    detailEl.innerHTML = `<div class="empty-state">Select a campaign to inspect live metrics.</div>`;
    return;
  }

  let cur = list.find((c) => c.id === pageState.selectedCampaignId) || list[0];
  pageState.selectedCampaignId = cur.id;

  listEl.classList.remove("detail-open");
  listEl.innerHTML = list.map((c) => `
    <div class="camp-card ${c.id === cur.id ? "selected" : ""}">
      <button class="camp-card-select" type="button" data-camp-id="${htmlText(c.id)}" data-current-row="${c.id === cur.id ? "true" : "false"}">
        <span class="inventory-name"><img src="${htmlText(c.thumb)}" alt=""><span><b>${htmlText(c.name)}</b>
          <small>${htmlText(campaignLabel(c))}${c.apps.length === 2 ? "Both apps" : htmlText(c.apps[0])} · ${htmlText(c.slot)}</small>
          ${c.savedEdit ? "<small class='saved-flag'>Draft saved</small>" : ""}
        </span></span>
        <span data-unit="Spend">${c.status==="Draft"?"—":c.fee ? money(lifetimeSpend(c)) : "Internal"}${app!=="All Apps" && c.apps.length>1?"<small>Both apps</small>":""}</span>
        <span data-unit="Views">${shown(c,"viewsNum").toLocaleString("en-IN")}</span>
        <span data-unit="Leads">${shown(c,"inquiries")}${app!=="All Apps" && c.apps.length>1?"<small>"+leadSource(c)+"</small>":""}</span>
        <span class="camp-end">${campStatusPillHTML(c.status)}<small>${c.endDate?displayDate(c.endDate):"Dates pending"}</small></span>
      </button>
      <div class="camp-card-actions">
        <button class="more-btn" type="button" data-menu-id="${c.id}" aria-haspopup="menu" aria-expanded="${pageState.openMenuId === c.id ? "true" : "false"}" aria-label="Actions for ${c.name}">${SVG_ICONS.more}</button>
      </div>
      ${pageState.openMenuId === c.id ? `
        <div class="camp-menu" role="menu">
          <button type="button" role="menuitem" data-cact="view" data-cid="${c.id}">View analytics →</button>
          <button type="button" ${c.status==="Ended"?"hidden":""} role="menuitem" data-cact="edit" data-cid="${c.id}">${c.savedEdit || c.status==="Draft" ? "Resume draft" : "Edit campaign"}</button>
          ${(c.status === "Live" || c.status === "Expiring Soon") ? `<button type="button" role="menuitem" data-cact="pause" data-cid="${c.id}">Pause</button>` : ""}
          ${c.status === "Paused" ? `<button type="button" role="menuitem" data-cact="pause" data-cid="${c.id}">Resume</button>` : ""}
          <button type="button" ${isArchived(c)?"hidden":""} role="menuitem" data-cact="delete" data-cid="${c.id}" ${protectedTerm(c)?"disabled":""}>${protectedTerm(c)?"Protected through "+displayDate(c.endDate):c.status==="Ended"?"Archive":"Delete"}</button>
        </div>` : ""}
    </div>`).join("");

  const visits = cur.funnel.find(item=>item.label==="Visits")?.val ?? "—";
  const elapsed = cur.status==="Draft" ? 0 : Math.max(0,Math.min(100,100*(Date.parse(TODAY_ISO)-Date.parse(cur.startDate))/(Date.parse(cur.endDate)-Date.parse(cur.startDate)+86400000))) || 0;
  detailEl.innerHTML = `
    ${propertyPreview(cur.hero,cur.name,cur.headline,cur.status)}
    <div class="desk-id"><span>${htmlText(cur.landId)} · ${htmlText(cur.owner)}</span>${cur.status==="Draft"?"Estimate":payPillHTML(cur.payStatus)}</div>
    <dl class="desk-facts">
      ${cur.pkg?`<div><dt>Package</dt><dd>${htmlText(cur.pkg)}</dd></div>`:""}
      <div><dt>Placement</dt><dd>${htmlText(cur.slot)}<small>${htmlText(cur.apps.join(" + "))}</small></dd></div>
      <div><dt>${cur.status==="Draft"?"Estimated fee":cur.termInvoice?"Extension fee":"Campaign fee"}</dt><dd>${cur.fee ? "₹"+cur.fee.toLocaleString("en-IN") : "Internal"}<small>${htmlText(cur.duration)}</small></dd></div>
    </dl>
    <section class="desk-schedule">
      <h3>Schedule <span>${cur.daysLeft}</span></h3>
      <div class="date-track"><div style="width:${elapsed}%"></div></div>
      <div><time>${displayDate(cur.startDate)}</time><time>${displayDate(cur.endDate)}</time></div>
    </section>
    ${campaignPackageInfo(cur)}
    <small class="detail-scope">Lifetime · All targeted apps</small>
    <div class="desk-results">
      ${[["Views",cur.viewsNum],["Clicks",cur.tapsNum],["Leads",cur.inquiries],["Visits",visits]].map(([label,n])=>`<div><small>${label}</small><strong>${n.toLocaleString("en-IN")}</strong></div>`).join("")}
    </div>
    ${cur.status==="Ended" && cur.payStatus==="Paid" ? '<small class="detail-scope">Prepaid period ended · The advertiser can review results and extend in the app.</small>' : ""}
    ${(cur.savedEdit && cur.status!=="Ended") || cur.status==="Draft" ? '<button class="btn-outline-pill" id="resume-campaign">Resume draft</button>' : ""}
    <button class="btn-olive-pill" type="button" id="camp-view-details-btn">${cur.status==="Draft"?"Draft details":"View analytics"} ↗</button>`;

  const resume = document.getElementById("resume-campaign");
  if (resume) resume.onclick = () => window.switchPage("campaign-editor",{mode:"edit",campaign:cur,returnTo:"campaigns"});
  document.getElementById("camp-view-details-btn").onclick = () => window.switchPage("campaign-detail", { campaign: cur });
  syncSelectionButtons();
  listEl.querySelectorAll("[data-camp-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      pageState.openMenuId = null;
      pageState.selectedCampaignId = btn.dataset.campId;
      renderCampaignsPage();
      showSelection(listEl, detailEl);
    });
  });

  listEl.querySelectorAll("[data-menu-id]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = pageState.openMenuId !== btn.dataset.menuId;
      pageState.openMenuId = willOpen ? btn.dataset.menuId : null;
      renderCampaignsPage();
      if (willOpen) {
        const menu=listEl.querySelector(".camp-menu");
        menu.querySelector("button:not([hidden]):not(:disabled)")?.focus({preventScroll:true});
        const bounds=menu.getBoundingClientRect();
        const trigger=menu.parentElement.querySelector(".more-btn").getBoundingClientRect();
        if(bounds.bottom>innerHeight-12 && trigger.top>bounds.height+88) {
          menu.style.top=(trigger.top-menu.parentElement.getBoundingClientRect().top-bounds.height-6)+"px";
        } else if(bounds.bottom>innerHeight-12 || bounds.top<80) {
          menu.scrollIntoView({block:"center",behavior:"instant"});
        }
      } else {
        listEl.querySelector('[data-menu-id="'+CSS.escape(btn.dataset.menuId)+'"]')?.focus();
      }
    });
  });

  const openMenu = listEl.querySelector(".camp-menu");
  if (openMenu) {
    openMenu.addEventListener("keydown", (e) => {
      const items = [...openMenu.querySelectorAll("button:not([hidden]):not(:disabled)")];
      const i = items.indexOf(document.activeElement);
      if (!items.length || i < 0) return;
      const next = { ArrowDown: (i + 1) % items.length, ArrowUp: (i + items.length - 1) % items.length, Home: 0, End: items.length - 1 }[e.key];
      if (next == null) return;
      e.preventDefault();
      items[next].focus();
    });
  }

  listEl.querySelectorAll("[data-cact]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const target = historyCampaign(btn.dataset.cid);
      const act = btn.dataset.cact;
      pageState.openMenuId = null;
      if (!target) return;
      if (act === "view") window.switchPage("campaign-detail", { campaign: target });
      else if (act === "edit") window.switchPage("campaign-editor", { mode: "edit", campaign: target, returnTo: "campaigns" });
      else if (act === "pause") {
        window.toggleCampaignPause(target);
        renderCampaignsPage();
      } else if (act === "delete") {
        if (protectedTerm(target)) { window.showToast("Prepaid through "+displayDate(target.endDate)+". Deletion is available after expiry."); renderCampaignsPage(); return; }
        window.openDeleteModal(target.name, () => {
          if (!window.deleteCampaignById(target.id)) return false;
          renderCampaignsPage();
          window.showToast((isArchived(target)?"Archived ":"Deleted ")+target.name);
        },removalOptions(target));
      }
    });
  });
}

// -------------------- REPORTS PAGE (Accurate Metrics, Templates & Honest Formats) --------------------
const reportScope="Billing uses transaction dates. Performance is per run through the demo date. Partial ranges without a full snapshot show Unavailable.";
const gstScope="Gross GST is recorded at payment. Refunds reduce revenue separately. This demo does not record GST adjustments.";
function buildFilteredReportRows(rep) {
  const metrics = rep.metrics?.length ? rep.metrics : ["Total Revenue (INR)", "User App Views", "Agent App Views"];
  const inRange = date => (!rep.startDate || date >= rep.startDate) && (!rep.endDate || date <= rep.endDate);
  const paid = metrics.some(m => ["Total Revenue (INR)", "GST Collected"].includes(m));
  const includeRefunds = metrics.includes("Refunds") || paid;
  const rows = paid ? billingRows().filter(r=>inRange(r.date)) : [];
  if (includeRefunds) {
    for (const r of REJECTED_REQUESTS) {
      const date = r.refundDate || r.rejectionDate || TODAY_ISO;
      if (r.refundStatus === "No Refund Needed" || !inRange(date)) continue;
      rows.push({...r, txnRef:r.refundRef,record:"Refund", name:r.property, apps:r.apps || [], date, payStatus:r.refundStatus});
    }
  }
  if (metrics.some(m => !["Total Revenue (INR)", "GST Collected", "Refunds"].includes(m))) {
    const receipts=new Map(billingRows().map(p=>[p.invoice,p]));
    for (const c of campaignHistory()) {
      if (c.status==="Draft") continue;
      for (const run of campaignRuns(c)) {
        if ((rep.endDate && run.startDate>rep.endDate) || (rep.startDate && run.endDate<rep.startDate)) continue;
        const receipt=receipts.get(run.invoice);
        const through=run.endDate<TODAY_ISO ? run.endDate : TODAY_ISO;
        const partial=(rep.startDate && rep.startDate>run.startDate) || (rep.endDate && rep.endDate<through);
        const stats=partial || run.startDate>TODAY_ISO ? null : run.stats;
        rows.push({...c,pkg:receipt?.pkg,record:"Campaign",date:run.startDate,invoice:run.invoice || "Unlinked",
          txnRef:receipt?.txnRef,confirmedBy:receipt?.confirmedBy,period:run.startDate+" – "+run.endDate,
          runFee:run.fee, activeRun:run.startDate<=TODAY_ISO && TODAY_ISO<=run.endDate && ["Live","Expiring Soon"].includes(c.status),
          coverage:partial?"Partial period · unavailable":!stats?"Unavailable":through<run.endDate?"Through "+through:"Full run",
          viewsNum:stats?.viewsNum,tapsNum:stats?.tapsNum,inquiries:stats?.inquiries,fee:0,baseFee:0});
      }
    }
  }
  const cols = ["Record","Date","Campaign","Invoice","Land ID","Owner","Confirmed by","Reference","Payment"].map((key,i) => ({
    key, fn:r => r[["record","date","name","invoice","landId","owner","confirmedBy","txnRef","payStatus"][i]] || "—"
  }));
  cols.push({key:"Package",fn:r=>r.pkg || "—"});
  if (rows.some(r=>r.period)) cols.push({key:"Run dates",fn:r=>r.period || "—"},{key:"Coverage",fn:r=>r.coverage || "—"});
  if (metrics.includes("Total Revenue (INR)")) cols.push(
    {key:"Gross receipts (INR)",fn:r=>r.payStatus==="Paid"?r.fee:0},
    {key:"Net revenue (INR)",fn:r=>r.payStatus==="Refunded"?-r.fee:r.payStatus==="Paid"?r.fee:0});
  if (metrics.includes("GST Collected")) cols.push({key:"Gross GST at payment (INR, before refunds)",fn:r=>r.record==="Campaign"?"—":r.payStatus==="Paid"?r.fee-r.baseFee:0});
  if (includeRefunds) cols.push(
    {key:"Refund Pending (INR)",fn:r=>r.payStatus==="Refund Pending"?r.fee:0},
    {key:"Refunded (INR)",fn:r=>r.payStatus==="Refunded"?r.fee:0});

  for (const app of ["User App","Agent App"]) {
    if (metrics.includes(app+" Views")) cols.push({key:"Est. run "+app+" views",fn:c=>c.record!=="Campaign"?"—":c.viewsNum==null?"Unavailable":appTraffic(c,c.viewsNum,app)});
  }
  if (metrics.includes("Buyer Inquiries")) cols.push({key:"Run buyer inquiries",fn:c=>c.record!=="Campaign"?"—":c.inquiries ?? "Unavailable"});
  const rates = [
    ["Clicks","Run clicks",r=>r.tapsNum],
    ["CTR","Run CTR (%)",r=>r.viewsNum ? (100*r.tapsNum/r.viewsNum).toFixed(2) : "—"],
    ["Click to lead","Run click to lead (%)",r=>r.tapsNum ? (100*r.inquiries/r.tapsNum).toFixed(2) : "—"],
    ["Cost per lead","Run cost per lead (INR incl. GST)",r=>r.inquiries && r.runFee!=null ? (r.runFee/r.inquiries).toFixed(2) : "—"]
  ];
  for (const [metric,key,value] of rates) {
    if (metrics.includes(metric)) cols.push({key,fn:r=>r.record!=="Campaign"?"—":r.tapsNum==null?"Unavailable":value(r)});
  }
  for (const slot of ["Home Banner","Featured Listing","In-App Feed Card"]) {
    if (metrics.includes(slot)) cols.push({key:slot+" active on demo date",fn:r=>r.record!=="Campaign"?"—":r.slot===slot && r.activeRun?"Yes":"No"});
  }
  for (const col of cols.filter(c=>c.key.endsWith("(INR)"))) {
    const amount=col.fn;
    col.fn=r=>r.record==="Campaign"?"—":amount(r);
  }
  return { cols, rows };
}
window.buildFilteredReportRows = buildFilteredReportRows;

function downloadByFormat(rep) {
  const stem = rep.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,48) || "report";
  const slug = [stem,rep.startDate,rep.endDate,(rep.metrics?.length||0)+"-metrics",rep.reportId || crypto.randomUUID()].join("-");
  const title = htmlText(rep.name);
  const { cols, rows } = buildFilteredReportRows(rep);
  const htmlCell = value => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const escCsv = csvCell;
  const rangeNote = rep.startDate && rep.endDate ? ` (${rep.startDate} to ${rep.endDate}) · ${reportScope}${rep.metrics?.includes("GST Collected")?" "+gstScope:""}` : "";

  if (rep.format === "Excel") {
    // Non-overlapping groups so Both Apps revenue/inquiries are NEVER double-counted
    const groups = [
      { label: "Unknown app", items: rows.filter(r=>!r.apps.length) },
      { label: "Both Apps (Combined)", items: rows.filter((r) => r.apps.length === 2) },
      { label: "User App Only", items: rows.filter((r) => r.apps.length === 1 && r.apps[0] === "User App") },
      { label: "Agent App Only", items: rows.filter((r) => r.apps.length === 1 && r.apps[0] === "Agent App") },
    ].map(({ label, items: grp }) => {
      const header = cols.map((c) => `<th>${c.key}</th>`).join("");
      const body = grp.length
        ? grp.map((r) => `<tr>${cols.map((c) => `<td>${htmlCell(c.fn(r))}</td>`).join("")}</tr>`).join("")
        : `<tr><td colspan="${cols.length}">No rows in ${label} for this range.</td></tr>`;
      return `<h4>${label}</h4><table border="1"><tr>${header}</tr>${body}</table>`;
    }).join("<br/>");
    window.downloadFile(`${slug}-grouped.html`, `<html><body><h3>${title}${rangeNote}</h3>${groups}</body></html>`, "text/html;charset=utf-8");
  } else if (rep.format === "PDF" || rep.format === "HTML") {
    // Repeat identity columns in every band so A4 printing never crops metrics.
    const identity=cols.filter(c=>["Record","Campaign","Invoice"].includes(c.key));
    const fields=cols.filter(c=>!identity.includes(c));
    const tables=[];
    for(let offset=0;offset<fields.length;offset+=3) {
      const band=[...identity,...fields.slice(offset,offset+3)];
      const header=band.map(c=>`<th scope="col">${htmlCell(c.key)}</th>`).join("");
      const lines=rows.map(row=>`<tr>${band.map(c=>`<td>${htmlCell(c.fn(row))}</td>`).join("")}</tr>`).join("");
      tables.push(`<section><h2>Report fields · ${offset+1}–${Math.min(offset+3,fields.length)} of ${fields.length}</h2>
        <table><thead><tr>${header}</tr></thead><tbody>${lines}</tbody></table></section>`);
    }
    const html=`<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
    <style>@page{size:A4 landscape;margin:12mm}body{font:14px/1.45 sans-serif;color:#1a2307;padding:12px;overflow-wrap:anywhere}
    h1{font-size:1.8em}h2{font-size:1.1em;break-after:avoid}section{margin-top:24px}table{table-layout:fixed;border-collapse:collapse;width:100%}
    th,td{border:1px solid #c8cfba;padding:6px;text-align:left;vertical-align:top}th{background:#eff5d2}
    tr{break-inside:avoid}thead{display:table-header-group}@media print{body{padding:0;font-size:10pt}}</style>
    <body><h1>${title}</h1><p>Green Land Capital${rangeNote} · Demo date ${displayDate(TODAY_ISO)}</p>
    ${rows.length?tables.join(""):"<p>No records matched this date range.</p>"}</body></html>`;
    window.downloadFile(`${slug}-printable.html`, html, "text/html;charset=utf-8");
  } else {
    const csvHeader = cols.map((c) => escCsv(c.key)).join(",");
    const csvBody = rows.length ? rows.map((r) => cols.map((c) => escCsv(c.fn(r))).join(",")).join("\n") : "";
    window.downloadFile(`${slug}.csv`, csvBody ? `${csvHeader}\n${csvBody}` : `${csvHeader}\n`);
  }
}

document.querySelectorAll('[role="tablist"]').forEach(group => {
  group.addEventListener("keydown", event => {
    const tabs = Array.from(group.querySelectorAll('[role="tab"]:not(:disabled)'));
    const i = tabs.indexOf(event.target);
    if (i < 0) return;
    const target = { ArrowRight: (i+1)%tabs.length, ArrowLeft: (i+tabs.length-1)%tabs.length, Home: 0, End: tabs.length-1 }[event.key];
    if (target == null) return;
    event.preventDefault();
    tabs[target].focus();
    tabs[target].click();
  });
});

document.getElementById("show-demo-jobs").onchange=renderReportsPage;
function renderReportsPage() {
  document.getElementById("expiry-window").textContent=displayDate(TODAY_ISO)+" – "+displayDate(shiftIso(TODAY_ISO,6))+" inclusive · Includes paused paid campaigns.";
  const tbody = document.getElementById("reports-table-body");
  if (!tbody) return;
  const q = window.getSearchQuery();
  const toggle=document.getElementById("toggle-templates");
  const templates=document.getElementById("report-templates");
  toggle.hidden=!q;
  document.getElementById("template-heading").hidden=Boolean(q);
  const expand=open=>{
    templates.hidden=!open;
    toggle.setAttribute("aria-expanded",String(open));
    toggle.textContent=open?"Hide templates":"Show templates";
  };
  expand(!q);
  toggle.onclick=()=>expand(templates.hidden);
  const formatOf=r=>["PDF","HTML"].includes(r.format)?"HTML (Print)":r.format==="Excel"?"Grouped HTML":"CSV";
  const statusOf=r=>r.icon==="edit"?"Simulated":r.icon==="cancel"?"Example · 85%":"Saved";
  const visible = reportsList.filter(r=>r.icon==="download" || document.getElementById("show-demo-jobs").checked).filter((r) => !q || [r.name,formatOf(r),statusOf(r)].some(value=>value.toLowerCase().includes(q)));
  if(pageState.currentPage==="reports") searchFeedback(q,visible.length,"configuration");
  if (!visible.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#334155;padding:28px;">${q ? `No configurations match "${htmlText(q)}". <button type="button" class="link-btn" data-clear-search>Clear search</button>` : `No saved configurations. Click <strong>+ Custom report</strong> to generate one.`}</td></tr>`;
    const clr = tbody.querySelector("[data-clear-search]");
    if (clr) clr.onclick = window.clearActiveSearch;
    return;
  }
  const section = {download:"Saved configurations",edit:"Schedules · Simulation only",cancel:"Sample jobs"};
  const order = ["download","edit","cancel"];
  visible.sort((a,b)=>order.indexOf(a.icon)-order.indexOf(b.icon));
  tbody.innerHTML = visible.map((r,i) => {
    const realIdx = reportsList.indexOf(r);
    const fmtDisplay=formatOf(r);
    return `
      ${visible[i-1]?.icon!==r.icon ? `<tr class="report-divider"><th colspan="5" scope="colgroup">${section[r.icon]}</th></tr>` : ""}
      <tr>
        <td data-label="Report"><strong>${htmlText(r.name)}</strong><div class="buyers-subtitle">${r.startDate && r.endDate ? displayDate(r.startDate)+" – "+displayDate(r.endDate) : "Incomplete dates"} · ${r.metrics?.length || 0} metrics</div></td>
        <td data-label="Format"><span class="fmt-pill">${fmtDisplay}</span></td>
        <td data-label="${r.icon==="edit"?"Schedule":"Saved"}">${r.icon==="edit"?"Every Friday":r.savedAt ? new Date(r.savedAt).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short"}) : "Demo data"}</td>
        <td data-label="Status">${statusOf(r)}</td>
        <td data-label="Action"><div class="report-actions"><button class="action-icon-btn" type="button" data-rep-idx="${realIdx}" data-rep-act="${r.icon}" aria-label="${r.icon==="cancel"?"Remove":r.icon==="download"?"Generate now":"Edit"} ${htmlText(r.name)}">${SVG_ICONS[r.icon]} ${r.icon==="edit"?"Edit":r.icon==="cancel"?"Remove":"Generate now"}</button>
          ${r.icon==="download"?`<button type="button" data-rep-idx="${realIdx}" data-rep-act="edit" aria-label="Edit or rename ${htmlText(r.name)}">Edit</button>
          <button type="button" data-rep-idx="${realIdx}" data-rep-act="delete" aria-label="Delete ${htmlText(r.name)}">Delete</button>`:""}
        </div></td>
      </tr>`;
  }).join("");

  tbody.querySelectorAll("[data-rep-idx]").forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.repIdx);
      const rep = reportsList[idx];
      if (btn.dataset.repAct === "download") {
        if (!rep.startDate || !rep.endDate || rep.endDate<rep.startDate) {
          window.openReportWizardForEdit(idx,rep);
          setWizardError("Choose a valid reporting period before generating.");
          return;
        }
        downloadByFormat(rep);
        window.showToast(`Downloaded ${rep.name} (${rep.format==="CSV"?"CSV":"HTML"})`);
      } else if (btn.dataset.repAct==="delete") {
        window.openDeleteModal(rep.name,()=>{
          const prior=reportsList;
          reportsList=prior.filter(item=>item!==rep);
          if (!window.persistState()) { reportsList=prior;return false; }
          renderReportsPage();
          window.showToast("Configuration removed");
        },{title:"Delete "+rep.name+"?",message:"Only this saved configuration will be removed. Your downloaded files stay on this device.",confirmLabel:"Delete configuration"});
      } else if (btn.dataset.repAct === "cancel") {
        reportsList.splice(idx, 1);
        if (!window.persistState()) {
          reportsList.splice(idx,0,rep);
          document.querySelector("#persist-error-banner span").prepend("Removal failed. The configuration was kept. ");
          return;
        }
        renderReportsPage();
        window.showToast(`Removed "${rep.name}"`);
      } else {
        window.openReportWizardForEdit(idx, rep);
      }
    };
  });
}

function csvCell(v) {
  const s = String(v ?? "");
  const safe = typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

pageState.searchByPage = { dashboard: "", requests: "", reports: "" };
const SEARCH_PLACEHOLDERS = {
  dashboard: "Search promotion requests",
  requests: "Search requests and billing",
  reports: "Search report configurations",
};

window.getSearchQuery = function () {
  const key = pageState.currentPage === "reports" ? "reports" : pageState.currentPage === "requests" ? "requests" : "dashboard";
  return ((pageState.searchByPage && pageState.searchByPage[key]) || "").trim().toLowerCase();
};

window.clearActiveSearch = function () {
  const key = pageState.currentPage === "reports" ? "reports" : pageState.currentPage === "requests" ? "requests" : "dashboard";
  pageState.searchByPage[key] = "";
  const input = document.getElementById("search-input");
  if (input) input.value = "";
  window.applyActivePageSearch();
};

window.applyActivePageSearch = function () {
  const input = document.getElementById("search-input");
  const key = pageState.currentPage === "reports" ? "reports" : pageState.currentPage === "requests" ? "requests" : "dashboard";
  if (input) pageState.searchByPage[key] = input.value;
  if (key==="requests") {
    pageState.requestQueries[pageState.reqTab]=input.value;
    document.getElementById("clear-queue").hidden=!input.value;
  }
  if (pageState.currentPage === "dashboard") renderDashboardPipelineTable();
  else if (pageState.currentPage === "requests") { renderRequestsQueue(); renderPaymentQueue(); renderBuyerInquiries(); renderRejectedQueue(); }
  else if (pageState.currentPage === "reports") renderReportsPage();
};

const PAGE_TITLES = {
  dashboard: "Dashboard",
  requests: "Requests & billing",
  campaigns: "Campaigns",
  packages:"Packages",
  reports: "Reports",
};

const queueTabs = ["review","payment","inquiries","rejected"];
document.getElementById("clear-queue").onclick = window.clearActiveSearch;
function switchPage(page, opts = {}) {
  pageState.currentPage = page;
  if (page==="requests") {
    const tab = queueTabs.includes(opts.subtab) ? opts.subtab : pageState.reqTab;
    opts = {...opts,subtab:tab};
    pageState.reqTab=tab;
    const scope=opts.fromHistory ? location.hash.split("/")[2] : opts.extensionsOnly?"extensions":opts.receiptType;
    pageState.receiptType=tab==="payment" && ["originals","extensions","refunds","adjustments","other"].includes(scope)?scope:"";
    pageState.extensionsOnly=pageState.receiptType==="extensions";
    if (opts.extensionsOnly) pageState.selectedPayment=0;
    if(opts.inquiryId) resetInquiryScope(true);
    const query = opts.query ?? (opts.reqId || opts.inquiryId ? "" : pageState.requestQueries[tab] || "");
    pageState.searchByPage.requests = pageState.requestQueries[tab] = query;
    document.getElementById("clear-queue").hidden=!query;
    if (opts.inquiryId) {
      pageState.inqAppFilter="all";
      pageState.selectedInquiryId = opts.inquiryId;
      pageState.selectedInquiry=Math.max(0,IN_APP_INQUIRIES.findIndex(i=>i.id===opts.inquiryId));
    }
  }
  document.querySelectorAll(".page-view").forEach((v) => v.classList.toggle("active", v.id === `page-${page}`));
  document.querySelectorAll(".nav-item").forEach((btn) => {
    const active = btn.dataset.nav === page;
    btn.classList.toggle("active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  document.getElementById("search-tools").hidden=page==="campaigns" || page==="packages";
  searchFeedback("",0,"");
  document.getElementById("header-campaigns-actions").classList.toggle("hidden", page !== "campaigns");
  document.getElementById("advertiser-demo").hidden = !["dashboard","requests","campaigns"].includes(page);
  const titleEl = document.querySelector(".header-title");
  if (titleEl && PAGE_TITLES[page]) {
    titleEl.textContent = PAGE_TITLES[page];
    document.title = `${PAGE_TITLES[page]} — Green Land Capital`;
    if (!opts.fromHistory) {
      titleEl.setAttribute("tabindex", "-1");
      titleEl.focus({ preventScroll: true });
    }
  }
  // Independent search query & honest placeholder per screen (#21)
  const sInput = document.getElementById("search-input");
  if (sInput && SEARCH_PLACEHOLDERS[page]) {
    sInput.placeholder = page==="requests" ? ({review:"Search promotion requests",payment:"Search receipts or references",inquiries:"Search buyer inquiries",rejected:"Search rejected requests"})[opts.subtab] : SEARCH_PLACEHOLDERS[page];
    sInput.setAttribute("aria-label",sInput.placeholder);
    sInput.value = pageState.searchByPage[page] || "";
  }
  // URL hash history without breaking reload (#38)
  const route = page==="requests" ? "#requests/"+opts.subtab+(pageState.receiptType?"/"+pageState.receiptType:"") : "#"+page;
  if (!opts.fromHistory && location.hash!==route) {
    try { history.pushState({ page, subtab: opts.subtab || null }, "", route); } catch { /* ignore */ }
  }

  if (page === "requests") {
    if (opts.reqId || opts.query!==undefined) {setDrill("review-package",null);reviewFilter.value=packEl("review-package").value="";}
    if(opts.fromHistory && !opts.reqId && history.state?.reviewScope) {
      const scope=history.state.reviewScope;
      packEl("review-package").value=scope.key;
      setDrill("review-package",scope.period);
    }
    if (opts.reqId) pageState.selectedReqId = opts.reqId;
    if (opts.subtab) {
      pageState.reqTab = opts.subtab;
      document.querySelectorAll("[data-req-subtab]").forEach((b) => {
        const active = b.dataset.reqSubtab === opts.subtab;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      document.querySelectorAll(".leads-panel").forEach((p) => p.classList.toggle("active", p.id === `req-panel-${opts.subtab}`));
    }
    renderRequestsQueue(); renderPaymentQueue(); renderBuyerInquiries(); renderRejectedQueue();
    const target = opts.reqId ? "[data-req-id][data-current-row=true]" : opts.inquiryId ? "[data-binq-idx][data-current-row=true]" : opts.openPayment ? "[data-pay-idx][data-current-row=true]" : null;
    if (target && matchMedia("(max-width:960px)").matches) requestAnimationFrame(()=>document.querySelector(".leads-panel.active "+target)?.click());
  } else if (page === "campaigns") {
    if(opts.fromHistory && history.state?.filters) {
      applyCampaignFilters(history.state.filters);
      pendingCampaignFilters=history.state.pendingCampaignFilters;
    }
    renderCampaignsPage();
  } else if (page==="packages") {
    renderCatalog();
  } else if (page === "reports") {
    renderPackageReport();
    renderReportsPage();
  } else if (page === "dashboard") {
    window.syncDynamicCounts();
  }
  if (window.shouldAnimate) {
    if (page === "dashboard") window.playEntrance();
    else gsap.fromTo(`#page-${page}`, { y: 8 }, { y: 0, duration: 0.24, ease: "power2.out", clearProps: "transform" });
  }
}
window.switchPage = switchPage;

window.addEventListener("popstate", (e) => {
  if (dismissDecisionOnBack(e)) return;
  const [hash,subtab] = (window.location.hash || "#dashboard").slice(1).split("/");
  if (pageState.currentPage==="profile" && flowState.profileDirty) {
    history.pushState({page:"profile"},"","#profile");
    return guardProfileExit(()=>history.back());
  }
  if (pageState.currentPage==="campaign-editor" && flowState.editorDirty && hash!=="campaign-preview") {
    history.pushState({page:"campaign-editor",returnTo:flowState.editorReturnTo,requestId:flowState.sourceRequestId},"","#campaign-editor");
    goBackFromEditor();
    return;
  }
  if (hash==="campaign-editor" && pageState.currentPage==="campaign-preview" && !flowState.isPublishing) {
    window.switchPage(hash,{fromHistory:true,keepDraft:true,mode:flowState.editorMode,campaign:flowState.editCampaign});
    return;
  }
  if(hash==="campaign-editor" && e.state?.returnTo==="requests") {
    history.replaceState({page:"requests",subtab:"review"},"","#requests/review");
    return window.switchPage("requests",{fromHistory:true,subtab:"review"});
  }
  if (hash==="campaign-detail") {
    const campaign = historyCampaign(e.state?.campaignId);
    if (campaign) return window.switchPage(hash,{fromHistory:true,campaign});
  }
  if(hash==="report-wizard") return restoreWizard();
  if (hash==="profile") return window.switchPage(hash,{fromHistory:true});
  const valid = new Set(["dashboard", "requests", "campaigns", "packages", "reports"]);
  if (!valid.has(hash)) {
    history.replaceState({page:"campaigns"},"","#campaigns");
    return window.switchPage("campaigns",{fromHistory:true});
  }
  if (valid.has(hash)) {
    window.switchPage(hash, { fromHistory: true, subtab: subtab || e.state?.subtab });
    restoreMobileSelection();
  }
});

document.querySelectorAll("[data-req-subtab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (pageState.reqTab!==btn.dataset.reqSubtab) {
      window.switchPage("requests",{subtab:btn.dataset.reqSubtab,keepFocus:true});
      btn.focus({preventScroll:true});
    }
  });
});

document.querySelectorAll("[data-inq-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    pageState.inqAppFilter = btn.dataset.inqFilter; pageState.selectedInquiry = 0; pageState.selectedInquiryId = null; pageState.inqPage = 0;
    document.querySelectorAll("[data-inq-filter]").forEach((b) => b.classList.toggle("active", b === btn));
    renderBuyerInquiries();
  });
});

document.querySelectorAll("[data-camp-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    pageState.campaignFilter = btn.dataset.campTab; pageState.openMenuId = null;
    document.querySelectorAll("[data-camp-tab]").forEach((b) => {
      b.classList.toggle("active", b === btn);
      b.setAttribute("aria-selected", b === btn ? "true" : "false");
    });
    renderCampaignsPage();
  });
});

document.getElementById("camp-search-input").addEventListener("input", (e) => {
  pageState.campaignSearch = e.target.value;
  renderCampaignsPage();
});

function openOverviewQueue(subtab,openPayment=false) {
  const query = subtab === "review" ? pageState.searchByPage.dashboard : "";
  if (subtab === "inquiries") resetInquiryScope();
  window.switchPage("requests", { subtab,query,openPayment });
}

function revealCampaign(id) {
  const c=historyCampaign(id);
  if (!c) return;
  if (!getFilteredCampaigns().includes(c)) {
    pendingCampaignFilters ||= campaignFilters();
    applyCampaignFilters({...campaignFilters(),period:null,pack:"",query:"",status:isArchived(c)?"Archived":"all",app:"all"});
  }
  pageState.selectedCampaignId=id;
  window.switchPage("campaigns");
  document.querySelector('[data-camp-id][data-current-row="true"]')?.click();
}

function openCampaignGroup(status) {
  setDrill("camp-package",null);
  packEl("camp-package").value="";
  document.getElementById("camp-search-input").value = pageState.campaignSearch = "";
  document.querySelector('[data-camp-tab="all"]').click();
  statusSelect.value=status;
  statusSelect.onchange();
  if (pageState.currentPage!=="campaigns") window.switchPage("campaigns");
}

document.querySelector('[data-overview="rev"]').onclick = () => {
  pageState.searchByPage.reports = "";
  window.switchPage("reports");
};
document.querySelector('[data-overview="active"]').onclick = () => openCampaignGroup("Live");
document.querySelector('[data-overview="conv"]').onclick = () => {
  conversion=true;
  document.getElementById("funnel-range").value="All Apps";
  window.refreshFunnelFromCampaigns();
  document.getElementById("performance").scrollIntoView({block:"center"});
  document.getElementById("view-toggle").focus({preventScroll:true});
};
document.getElementById("mobile-review").onclick=()=>openOverviewQueue("review");
document.querySelector('[data-overview="pending"]').onclick = () => window.switchPage("requests",{subtab:"payment",query:"",extensionsOnly:true});
document.getElementById("dash-expiring").onclick=()=>openCampaignGroup("week");
document.getElementById("dash-inactive").onclick = () => openCampaignGroup("inactive");
document.getElementById("dash-view-all-req").onclick = () => window.switchPage("requests",{subtab:"review",query:""});
document.getElementById("open-create-camp").addEventListener("click", () => window.switchPage("campaign-editor", { mode: "create", resetDraft: true, returnTo: "campaigns" }));
document.getElementById("open-custom-report").addEventListener("click", () => window.openReportWizardForEdit(null, null));

document.querySelectorAll("[data-template-dl]").forEach((btn) => {
  btn.onclick = () => {
    const file = btn.dataset.templateDl;
    let csv = "";
    if (file.includes("revenue")) {
      const {rows,cols} = buildFilteredReportRows({metrics:["Total Revenue (INR)","GST Collected","Refunds"]});
      csv = [cols.map(c=>csvCell(c.key)).join(","), ...rows.map(r=>cols.map(c=>csvCell(c.fn(r))).join(","))].join("\n");
    } else if (file.includes("user-vs-agent")) {
      csv = "Campaign,App,Slot,Est lifetime views,Est lifetime clicks,Lifetime leads,Lead source,Lifetime CTR %,Lifetime conversion %\n" + campaignHistory().filter(c=>c.status!=="Draft").flatMap((c) => c.apps.map((app) => {
        const v = appTraffic(c,c.viewsNum,app);
        const t = appTraffic(c,c.tapsNum,app);
        const inq = c.appSplit?.find(a=>a.app===app)?.count ?? appTraffic(c,c.inquiries,app);
        const ctr = v ? ((t / v) * 100).toFixed(1) : "0.0";
        const conv = t ? ((inq / t) * 100).toFixed(1) : "0.0";
        return [c.name, app, c.slot, v, t, inq, leadSourceFor(c,app), v?ctr:"—", t?conv:"—"].map(csvCell).join(",");
      })).join("\n");
    } else {
      const expiringOrEnded = CAMPAIGNS.filter(expiresThisWeek);
      csv = `Campaign,Land ID,Owner,Status,End Date,Days Left,From (inclusive),To (inclusive)\n` + expiringOrEnded.map((c) => [c.name, c.landId, c.owner, c.status, c.endDate, c.daysLeft,TODAY_ISO,shiftIso(TODAY_ISO,6)].map(csvCell).join(",")).join("\n");
    }
    window.downloadFile(file.includes("expiring")?`expiring-${TODAY_ISO}-to-${shiftIso(TODAY_ISO,6)}.csv`:file, csv);
    window.showToast(`Downloaded ${file}`);
  };
});

document.addEventListener("click", () => { if (pageState.openMenuId) { pageState.openMenuId = null; renderCampaignsPage(); } });

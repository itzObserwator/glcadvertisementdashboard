// =====================================================
// GLC User App & Agent App Pages: Requests, Campaigns, Reports
// localStorage persistence, Rejected/Refunds tab, Mark-as-Paid revenue sync,
// real format exports, Campaign search & live donut share computation
// =====================================================

const STORE_KEY = "glc_ad_dash_v4";
const TODAY_ISO = "2026-12-23";
window.TODAY_ISO = TODAY_ISO;

// Distinct pending requests (zero overlap with existing live/paused CAMPAIGNS!)
const DEFAULT_PROMO_REQUESTS = [
  {
    id: "PR-1090", landId: "GLC-LAND-4201", initials: "AN", property: "Keesara Farm Plot", owner: "Arjun Nair",
    phone: "+91 98765 43210", email: "arjun.n@example.com", apps: ["User App", "Agent App"], slot: "Home Banner",
    pkg: "Both Apps Bundle", days: 14, baseFee: 20000, totalFee: 23600, payStatus: "Paid", invoice: "INV-2026-0421",
    status: "Under Review", zone: "Medchal", headline: "Own clear-title farmland in Keesara from ₹6 Lakhs",
    creativeImg: "./assets/camp-hero.jpg",
    timeline: [
      { time: "Today, 1:30 PM", head: "Payment Verified (UPI)", sub: "₹23,600 incl. 18% GST · INV-2026-0421", active: true },
      { time: "Today, 1:12 PM", head: "Promotion Request Submitted", sub: "14-day Home Banner on User & Agent App", active: false },
    ],
  },
  {
    id: "PR-1089", landId: "GLC-LAND-4198", initials: "LD", property: "Maheshwaram Orchard", owner: "Lakshmi Devi",
    phone: "+91 99120 44812", email: "lakshmi.d@example.com", apps: ["User App"], slot: "Featured Listing",
    pkg: "User App Featured", days: 14, baseFee: 15000, totalFee: 17700, payStatus: "Pending Payment", invoice: "INV-2026-0422",
    status: "Pending Payment", zone: "Shadnagar", headline: "Managed mango orchard plots near Maheshwaram",
    creativeImg: "./assets/camp-vikarabad.jpg",
    timeline: [
      { time: "Yesterday, 4:00 PM", head: "Fee Quote Sent to Landowner", sub: "₹17,700 incl. 18% GST · Awaiting payment", active: true },
      { time: "Yesterday, 2:10 PM", head: "Promotion Request Submitted", sub: "14-day Featured Listing on User App", active: false },
    ],
  },
  {
    id: "PR-1088", landId: "GLC-LAND-4192", initials: "MR", property: "Ibrahimpatnam Acres", owner: "Mohan Rao",
    phone: "+91 98490 31029", email: "mohan.r@example.com", apps: ["Agent App"], slot: "In-App Feed Card",
    pkg: "Agent Spotlight", days: 7, baseFee: 10000, totalFee: 11800, payStatus: "Paid", invoice: "INV-2026-0423",
    status: "Under Review", zone: "Shadnagar", headline: "Bulk investor plots — commission tier ready",
    creativeImg: "./assets/camp-kyc.jpg",
    timeline: [
      { time: "Today, 10:15 AM", head: "Payment Verified (Net Banking)", sub: "₹11,800 incl. 18% GST · INV-2026-0423", active: true },
      { time: "Today, 9:48 AM", head: "Promotion Request Submitted", sub: "7-day Feed Card on Agent App", active: false },
    ],
  },
  {
    id: "PR-1087", landId: "GLC-LAND-4187", initials: "KR", property: "Sangareddy Eco Plot", owner: "Kiran Reddy",
    phone: "+91 97001 66420", email: "kiran.r@example.com", apps: ["User App"], slot: "Home Banner",
    pkg: "Starter Plan", days: 7, baseFee: 8000, totalFee: 9440, payStatus: "Pending Payment", invoice: "INV-2026-0424",
    status: "Changes Requested", zone: "Vikarabad", headline: "Green weekend farmland plots in Sangareddy",
    creativeImg: "./assets/creative-sunset.png",
    timeline: [
      { time: "Yesterday, 6:20 PM", head: "Admin Requested Better Banner", sub: "Upload landscape 1080×540 image", active: true },
      { time: "Yesterday, 3:05 PM", head: "Promotion Request Submitted", sub: "7-day Home Banner on User App", active: false },
    ],
  },
];

const DEFAULT_PAYMENT_QUEUE = [
  { id: "PR-1089", land: "Maheshwaram Orchard", owner: "Lakshmi Devi", invoice: "INV-2026-0422", apps: "User App", slot: "Featured Listing", base: 15000, gst: 2700, total: 17700, due: "48 hrs overdue" },
  { id: "PR-1087", land: "Sangareddy Eco Plot", owner: "Kiran Reddy", invoice: "INV-2026-0424", apps: "User App", slot: "Home Banner", base: 8000, gst: 1440, total: 9440, due: "Due tomorrow" },
  { id: "PR-1081", land: "Zaheerabad Acreage", owner: "Anil Kumar", invoice: "INV-2026-0416", apps: "Both Apps", slot: "Featured Listing", base: 22000, gst: 3960, total: 25960, due: "Due in 2 days" },
  { id: "PR-1079", land: "Bhongir Plot 14", owner: "Kavitha M.", invoice: "INV-2026-0417", apps: "Agent App", slot: "In-App Feed Card", base: 7500, gst: 1350, total: 8850, due: "Due in 3 days" },
];

const DEFAULT_IN_APP_INQUIRIES = [
  {
    id: "INQ-9012", initials: "AM", name: "Aditi M.", email: "aditi.m@example.com", app: "User App", slot: "Home Banner",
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
    id: "INQ-9013", initials: "SP", name: "Sneha P.", email: "sneha.p@example.com", app: "User App", slot: "Featured Listing",
    campaignId: "vikarabad", campaign: "Vikarabad Plots", ago: "45 mins ago", assigned: false,
    tier: "Silver Tier", range: "₹10L - ₹25L", phone: "+91 97XXX XXXXX",
    signals: ["Viewed Brochure", "Callback Requested"],
    journey: [
      { head: "Submitted Inquiry Form", sub: "GLC User App · Featured Listing → Vikarabad Plots", time: "45m ago", lime: true },
      { head: "Opened Featured Card", sub: "User App Explore Tab · Clear-title docs viewed", time: "1h ago", lime: false },
    ],
  },
  {
    id: "INQ-9014", initials: "VS", name: "Vikram S.", email: "vikram.s@example.com", app: "User App", slot: "In-App Feed Card",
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
    apps: ["User App", "Agent App"], slot: "Home Banner", thumb: "./assets/camp-medchal.jpg", hero: "./assets/camp-hero.jpg",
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
    headline: "Managed mango orchard plots near Vikarabad", status: "Paused", payStatus: "Paid",
    baseFee: 10000, fee: 11800, invoice: "INV-2026-0404", duration: "14 Days", daysLeft: "Paused (8 left)",
    startDate: "2026-12-10", endDate: "2026-12-24", zone: "Vikarabad Zone",
    viewsNum: 11200, tapsNum: 490, inquiries: 24,
    appSplit: [{ app: "User App", count: 24, pct: 100, color: "#3d4a0d" }, { app: "Agent App", count: 0, pct: 0, color: "#bdd327" }],
    funnel: [{ label: "Views", val: "11.2k", pct: 62, color: "#3d4a0d" }, { label: "Taps", val: "490", pct: 28, color: "#bdd327" }, { label: "Inquiries", val: "24", pct: 13, color: "#3d4a0d" }, { label: "Visits", val: "4", pct: 4, color: "#bdd327" }],
  },
  {
    id: "shadnagar", name: "Shadnagar Acres", landId: "GLC-LAND-4108", owner: "GLC Internal", type: "GLC Internal",
    apps: ["Agent App"], slot: "In-App Feed Card", thumb: "./assets/camp-kyc.jpg", hero: "./assets/camp-kyc.jpg",
    headline: "Bulk investor farmland parcels — Agent Priority", status: "Scheduled", payStatus: "Waived (Internal)",
    baseFee: 0, fee: 0, invoice: "INTERNAL", duration: "7 Days", daysLeft: "Starts Dec 24",
    startDate: "2026-12-24", endDate: "2026-12-31", zone: "Shadnagar Zone",
    viewsNum: 0, tapsNum: 0, inquiries: 0,
    appSplit: [{ app: "User App", count: 0, pct: 0, color: "#3d4a0d" }, { app: "Agent App", count: 0, pct: 0, color: "#bdd327" }],
    funnel: [{ label: "Views", val: "0", pct: 2, color: "#3d4a0d" }, { label: "Taps", val: "0", pct: 2, color: "#bdd327" }, { label: "Inquiries", val: "0", pct: 2, color: "#3d4a0d" }, { label: "Visits", val: "0", pct: 2, color: "#bdd327" }],
  },
  {
    id: "chevella", name: "Chevella Orchard", landId: "GLC-LAND-3775", owner: "Suresh Reddy", type: "Landowner Paid",
    apps: ["User App", "Agent App"], slot: "In-App Feed Card", thumb: "./assets/creative-sunset.png", hero: "./assets/creative-sunset.png",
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
  { name: "User App vs Agent App Performance", format: "CSV", requested: "Today 10:12 AM", status: "Compiling (85%)", statusColor: "#f59e0b", icon: "cancel", email: "yashwant.singh@glc.in", metrics: ["User App Views", "Agent App Views"], startDate: "2026-12-01", endDate: "2026-12-31" },
  { name: "Weekly Expiring Promotions Alert", format: "Excel", requested: "Scheduled (Every Friday)", status: "Active", statusColor: "#19213d", icon: "edit", email: "yashwant.singh@glc.in", metrics: ["In-App Feed Card"], startDate: "2026-12-01", endDate: "2026-12-31" },
];

const DEFAULT_NOTIFS = [
  { title: "New Promotion Request", date: "Today", tag: "Request #PR-1090", body: "Arjun Nair requested a 14-day Both Apps promotion for Keesara Farm Plot (GLC-LAND-4201).", time: "1:30PM", unread: true, nav: "requests", ref: "PR-1090" },
  { title: "Payment Confirmed", date: "Today", tag: "Invoice INV-2026-0412", body: "₹23,600 received via UPI for Medchal Launch (User App & Agent App).", time: "11:10AM", unread: true, nav: "campaigns", ref: "medchal" },
  { title: "Campaign Expiring Soon", date: "Yesterday", tag: "Renewal Alert", body: "Chevella Orchard (Both Apps · Feed Card) expires in 2 days.", time: "4:45PM", unread: false, nav: "campaigns", ref: "chevella" },
  { title: "Pending Payment Reminder", date: "2 days ago", tag: "Request #PR-1089", body: "Maheshwaram Orchard (₹17,700) has been awaiting landowner payment for 48 hours.", time: "2:15PM", unread: false, nav: "requests", subtab: "payment" },
];

const clone = (x) => JSON.parse(JSON.stringify(x));

let PROMO_REQUESTS = clone(DEFAULT_PROMO_REQUESTS);
let PAYMENT_QUEUE = clone(DEFAULT_PAYMENT_QUEUE);
let REJECTED_REQUESTS = [];
let IN_APP_INQUIRIES = clone(DEFAULT_IN_APP_INQUIRIES);
let CAMPAIGNS = clone(DEFAULT_CAMPAIGNS);
let reportsList = clone(DEFAULT_REPORTS);
let NOTIFICATIONS = clone(DEFAULT_NOTIFS);
// Track confirmed paid invoices NOT yet represented by a Paid campaign (zero double-counting!)
let paidInvoices = [];
let adminProfile = { first: "Yashwant", last: "Singh", dob: "03/09/1996", phone: "+91 992 325 7593", email: "yashwant.singh@glc.in", alertsOn: true, avatar: "./assets/avatar.jpg" };

window.persistState = function () {
  const banner = document.getElementById("persist-error-banner");
  try {
    const payload = JSON.stringify({
      PROMO_REQUESTS, PAYMENT_QUEUE, REJECTED_REQUESTS, IN_APP_INQUIRIES,
      CAMPAIGNS, reportsList, NOTIFICATIONS, paidInvoices, adminProfile,
    });
    localStorage.setItem(STORE_KEY, payload);
    const readBack = localStorage.getItem(STORE_KEY);
    if (!readBack) throw new Error("Readback failed");
    if (banner) banner.classList.add("hidden");
    return true;
  } catch {
    if (banner) banner.classList.remove("hidden");
    if (typeof window.showToast === "function") window.showToast("Storage save failed — changes kept in memory only");
    return false;
  }
};

window.deleteCampaignById = function (campId) {
  const target = CAMPAIGNS.find((c) => c.id === campId);
  if (!target) return null;
  // Retain collected payment history independently when deleting a Paid campaign (#09)
  if (target.payStatus === "Paid" && target.fee > 0 && !paidInvoices.some((p) => p.invoice === target.invoice)) {
    paidInvoices.push({
      invoice: target.invoice,
      total: target.fee,
      apps: [...target.apps],
      slot: target.slot,
      retainedFromDeleted: target.name,
    });
  }
  CAMPAIGNS = CAMPAIGNS.filter((c) => c.id !== campId);
  // Remove ALL pending billing rows linked to this deleted campaign (#08)
  PAYMENT_QUEUE = PAYMENT_QUEUE.filter((p) => p.campaignId !== campId && p.invoice !== target.invoice);
  IN_APP_INQUIRIES.forEach((inq) => {
    if (inq.campaignId === campId) {
      inq.campaignId = null;
      if (!inq.campaign.includes("(deleted)")) inq.campaign = `${inq.campaign} (deleted)`;
    }
  });
  pageState.selectedCampaignId = CAMPAIGNS[0] ? CAMPAIGNS[0].id : null;
  if (!window.persistState()) return null;
  window.syncDynamicCounts();
  window.pushNotification({ title: "Campaign Deleted", tag: target.landId, body: `Removed "${target.name}" and pending invoices. Historical paid revenue preserved.`, nav: "campaigns" });
  return target;
};

window.loadPersistedState = function () {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (Array.isArray(s.PROMO_REQUESTS)) PROMO_REQUESTS = s.PROMO_REQUESTS;
    if (Array.isArray(s.PAYMENT_QUEUE)) PAYMENT_QUEUE = s.PAYMENT_QUEUE;
    if (Array.isArray(s.REJECTED_REQUESTS)) REJECTED_REQUESTS = s.REJECTED_REQUESTS;
    if (Array.isArray(s.IN_APP_INQUIRIES)) IN_APP_INQUIRIES = s.IN_APP_INQUIRIES;
    if (Array.isArray(s.CAMPAIGNS)) CAMPAIGNS = s.CAMPAIGNS;
    if (Array.isArray(s.reportsList)) reportsList = s.reportsList;
    if (Array.isArray(s.NOTIFICATIONS)) NOTIFICATIONS = s.NOTIFICATIONS;
    if (Array.isArray(s.paidInvoices)) paidInvoices = s.paidInvoices;
    if (s.adminProfile) adminProfile = { ...adminProfile, ...s.adminProfile };
  } catch { /* ignore corrupt cache */ }
  if (typeof window.applyProfileToUI === "function") window.applyProfileToUI();
  if (typeof window.renderNotifications === "function") window.renderNotifications();
};

window.pushNotification = function ({ title, tag, body, nav = "dashboard", ref = null, subtab = null }) {
  NOTIFICATIONS.unshift({ title, date: "Just now", tag, body, time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), unread: true, nav, ref, subtab });
  NOTIFICATIONS = NOTIFICATIONS.slice(0, 12);
  window.persistState();
  if (typeof window.renderNotifications === "function") window.renderNotifications();
};

const pageState = {
  currentPage: "dashboard",
  reqTab: "review",
  selectedReq: 0,
  selectedPayment: 0,
  selectedInquiry: 0,
  inqAppFilter: "all",
  campaignFilter: "all",
  campaignStatusFilter: "all",
  campaignSearch: "",
  selectedCampaignId: "medchal",
  openMenuId: null,
};

const SVG_ICONS = {
  phone: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="CallIcon" aria-hidden="true"><path d="M4.68608 11.8562L8.27241 8.91997C9.09363 8.24762 9.50425 7.91144 9.62686 7.43546C9.74948 6.95947 9.55244 6.46656 9.15837 5.48073L9.08964 5.30881C8.56427 3.99453 8.30159 3.33739 7.73035 3.09241C7.15911 2.84743 6.50239 3.11029 5.18896 3.636L4.23135 4.0193C3.61206 4.26718 3.30241 4.39112 3.12904 4.67831C2.95567 4.96549 2.98711 5.26856 3.05001 5.8747C3.24604 7.76391 3.81427 10.0987 4.68608 11.8562ZM4.68608 11.8562C6.28944 15.0883 8.91961 17.7202 12.1496 19.3246M12.1496 19.3246L15.0839 15.7359C15.7558 14.9141 16.0918 14.5033 16.5674 14.3806C17.0431 14.2579 17.5357 14.455 18.5209 14.8494L18.6927 14.9181C20.0061 15.4438 20.6628 15.7067 20.9076 16.2783C21.1525 16.8499 20.8898 17.5071 20.3644 18.8214L19.9814 19.7796C19.7356 20.3944 19.6127 20.7018 19.3199 20.8753C19.0271 21.0487 18.7278 21.0123 18.1292 20.9393C16.3678 20.7246 13.8433 20.1658 12.1496 19.3246Z" stroke="currentColor" stroke-width="1.8"/></svg>`,
  mail: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="Mail01Icon" aria-hidden="true"><path d="M21.5 7.99976L14.0518 11.5596C12.747 12.1468 11.253 12.1468 9.94818 11.5596L2.5 7.99976" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/><path d="M9 4H15C18.2998 4 19.9497 4 20.9749 5.02513C22 6.05025 22 7.70017 22 11V13C22 16.2998 22 17.9497 20.9749 18.9749C19.9497 20 18.2998 20 15 20H9C5.70017 20 4.05025 20 3.02513 18.9749C2 17.9497 2 16.2998 2 13V11C2 7.70017 2 6.05025 3.02513 5.02513C4.05025 4 5.70017 4 9 4Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>`,
  chevRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="ArrowRight01Icon" aria-hidden="true"><path d="M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>`,
  chevUp: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="ArrowUp01Icon" aria-hidden="true"><path d="M17.9998 15C17.9998 15 13.5809 9.00001 11.9998 9C10.4187 8.99999 5.99985 15 5.99985 15" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>`,
  user: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="UserIcon" aria-hidden="true"><path d="M20 21.0001C19.713 17.269 16.7289 14.3151 12.995 14.0662L12 13.9999C11.6446 14.0096 11.3134 14.0225 11.0008 14.0378C7.3 14.2192 4.28417 17.3057 4 21.0001" stroke="#19213d" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/><circle cx="12" cy="6.99988" r="4" stroke="#19213d" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>`,
  more: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="MoreHorizontalIcon" aria-hidden="true"><path d="M6.00449 12.5V12M18.0045 12.5V12M12.0045 12.5V12M7.00449 12.5C7.00449 11.9477 6.55677 11.5 6.00449 11.5C5.4522 11.5 5.00449 11.9477 5.00449 12.5C5.00449 13.0523 5.4522 13.5 6.00449 13.5C6.55677 13.5 7.00449 13.0523 7.00449 12.5ZM19.0045 12.5C19.0045 11.9477 18.5568 11.5 18.0045 11.5C17.4522 11.5 17.0045 11.9477 17.0045 12.5C17.0045 13.0523 17.4522 13.5 18.0045 13.5C18.5568 13.5 19.0045 13.0523 19.0045 12.5ZM13.0045 12.5C13.0045 11.9477 12.5568 11.5 12.0045 11.5C11.4522 11.5 11.0045 11.9477 11.0045 12.5C11.0045 13.0523 11.4522 13.5 12.0045 13.5C12.5568 13.5 13.0045 13.0523 13.0045 12.5Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2"/></svg>`,
  download: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="Download01Icon" aria-hidden="true"><path d="M2.99969 17.0002C2.99969 17.9302 2.99969 18.3952 3.10192 18.7767C3.37932 19.8119 4.18796 20.6206 5.22324 20.898C5.60474 21.0002 6.06972 21.0002 6.99969 21.0002L16.9997 21.0002C17.9297 21.0002 18.3947 21.0002 18.7762 20.898C19.8114 20.6206 20.6201 19.8119 20.8975 18.7767C20.9997 18.3952 20.9997 17.9302 20.9997 17.0002" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/><path d="M16.4998 11.5002C16.4998 11.5002 13.1856 16.0002 11.9997 16.0002C10.8139 16.0002 7.49976 11.5002 7.49976 11.5002M11.9997 15.0002V3.00016" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>`,
  cancel: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="Cancel01Icon" aria-hidden="true"><path d="M18.9991 19L5 5.00098" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/><path d="M19 5L5.00092 18.999" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>`,
  edit: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="PencilEdit02Icon" aria-hidden="true"><path d="M16.4249 4.60509L17.4149 3.6151C18.2351 2.79497 19.5648 2.79497 20.3849 3.6151C21.205 4.43524 21.205 5.76493 20.3849 6.58507L19.3949 7.57506M16.4249 4.60509L9.76558 11.2644C9.25807 11.772 8.89804 12.4078 8.72397 13.1041L8 16L10.8959 15.276C11.5922 15.102 12.228 14.7419 12.7356 14.2344L19.3949 7.57506M16.4249 4.60509L19.3949 7.57506" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/><path d="M18.9999 13.5C18.9999 16.7875 18.9999 18.4312 18.092 19.5376C17.9258 19.7401 17.7401 19.9258 17.5375 20.092C16.4312 21 14.7874 21 11.4999 21H11C7.22876 21 5.34316 21 4.17159 19.8284C3.00003 18.6569 3 16.7712 3 13V12.5C3 9.21252 3 7.56879 3.90794 6.46244C4.07417 6.2599 4.2599 6.07417 4.46244 5.90794C5.56879 5 7.21252 5 10.5 5" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/></svg>`,
  verified: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" data-hugeicon="CheckmarkCircle02Icon" aria-hidden="true"><path d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z" stroke="#7a951c" stroke-width="1.9"/><path d="M8 12.5L10.5 15L16 9" stroke="#7a951c" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"/></svg>`,
};

function bindCardKeyboard(container, selector) {
  container.querySelectorAll(selector).forEach((el) => {
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } });
  });
}

function appPillHTML(apps) {
  if (apps.length === 2) return `<span class="app-pill both">Both Apps</span>`;
  return apps[0] === "User App" ? `<span class="app-pill user">User App</span>` : `<span class="app-pill agent">Agent App</span>`;
}

function payPillHTML(status) {
  if (status === "Paid") return `<span class="pay-status-pill paid">● Paid</span>`;
  if (status === "Pending Payment") return `<span class="pay-status-pill pending">● Pending Payment</span>`;
  if (status === "Rejected") return `<span class="pay-status-pill rejected">● Rejected</span>`;
  if (status === "Changes Requested") return `<span class="pay-status-pill changes">● Changes Requested</span>`;
  if (status === "Assigned") return `<span class="pay-status-pill assigned">● Assigned</span>`;
  return `<span class="pay-status-pill internal">● ${status}</span>`;
}

function campStatusPillHTML(status) {
  if (status === "Live") return `<span class="camp-status-pill active">● Live</span>`;
  if (status === "Paused") return `<span class="camp-status-pill paused">● Paused</span>`;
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
  const userC = Math.round(inquiries * 0.62);
  const agentC = inquiries - userC;
  const userPct = Math.round((userC / inquiries) * 100);
  return [
    { app: "User App", count: userC, pct: userPct, color: "#3d4a0d" },
    { app: "Agent App", count: agentC, pct: 100 - userPct, color: "#bdd327" },
  ];
};

// -------------------- SINGLE SOURCE OF TRUTH COUNTS --------------------
window.getCollectedRevenue = function () {
  const fromCampaigns = CAMPAIGNS.filter((c) => c.payStatus === "Paid").reduce((s, c) => s + c.fee, 0);
  const campPaidSet = new Set(CAMPAIGNS.filter((c) => c.payStatus === "Paid").map((c) => c.invoice));
  const extraOnly = paidInvoices.filter((p) => !campPaidSet.has(p.invoice)).reduce((s, p) => s + p.total, 0);
  return fromCampaigns + extraOnly;
};

window.resetDemoData = function () {
  try { localStorage.removeItem(STORE_KEY); } catch { /* ignore */ }
  PROMO_REQUESTS = clone(DEFAULT_PROMO_REQUESTS);
  PAYMENT_QUEUE = clone(DEFAULT_PAYMENT_QUEUE);
  REJECTED_REQUESTS = [];
  IN_APP_INQUIRIES = clone(DEFAULT_IN_APP_INQUIRIES);
  CAMPAIGNS = clone(DEFAULT_CAMPAIGNS);
  reportsList = clone(DEFAULT_REPORTS);
  NOTIFICATIONS = clone(DEFAULT_NOTIFS);
  paidInvoices = [];
  adminProfile = { first: "Yashwant", last: "Singh", dob: "03/09/1996", phone: "+91 992 325 7593", email: "yashwant.singh@glc.in", alertsOn: true, avatar: "./assets/avatar.jpg" };
  pageState.selectedReq = 0;
  pageState.selectedReqId = null;
  pageState.selectedPayment = 0;
  pageState.selectedInquiry = 0;
  pageState.selectedCampaignId = "medchal";
  pageState.searchByPage = { dashboard: "", requests: "", reports: "" };
  const sEl = document.getElementById("search-input");
  if (sEl) sEl.value = "";
  if (typeof window.applyProfileToUI === "function") window.applyProfileToUI();
  if (typeof window.renderNotifications === "function") window.renderNotifications();
  const banner = document.getElementById("persist-error-banner");
  if (banner) banner.classList.add("hidden");
  window.syncDynamicCounts();
  window.showToast("Demo data reset to defaults");
};

function renderDashboardPipelineTable() {
  const tbody = document.getElementById("buyers-tbody");
  const countEl = document.getElementById("dash-table-count");
  if (!tbody) return;
  const q = window.getSearchQuery();
  const matched = PROMO_REQUESTS.filter(
    (r) => !q || r.id.toLowerCase().includes(q) || r.landId.toLowerCase().includes(q) || r.property.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q) || r.slot.toLowerCase().includes(q) || r.apps.join(" ").toLowerCase().includes(q) || r.payStatus.toLowerCase().includes(q) || r.status.toLowerCase().includes(q)
  );
  const rows = matched.slice(0, 4);
  if (countEl) countEl.textContent = `Showing ${rows.length} of ${matched.length} request${matched.length === 1 ? "" : "s"}`;

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#334155;padding:20px;">No matching promotion requests found${q ? ` <button type="button" class="link-btn" data-clear-search>Clear search</button>` : ""}</td></tr>`;
    const clr = tbody.querySelector("[data-clear-search]");
    if (clr) clr.onclick = window.clearActiveSearch;
    return;
  }
  tbody.innerHTML = rows.map((r) => `
    <tr class="clickable-row" data-jump-req="${r.id}" tabindex="0">
      <td><span class="request-property"><img src="${r.creativeImg || './assets/creative-sunset.png'}" alt=""><span>${r.property}<small>${r.owner}</small></span></span></td>
      <td>${r.id}</td>
      <td>${r.apps.length === 2 ? "Both apps" : r.apps[0]}</td>
      <td>${r.slot}</td>
      <td>₹${r.totalFee.toLocaleString("en-IN")}</td>
      <td>${payPillHTML(r.status === "Changes Requested" ? "Changes Requested" : r.payStatus)}</td>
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
  host.innerHTML = `<svg class="donut-svg" width="266" height="266" viewBox="0 0 266 266" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="App revenue distribution donut chart">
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

function addToDonutBucket(buckets, apps, slot, fee) {
  const list = Array.isArray(apps) ? apps : (apps === "Both Apps" ? ["User App", "Agent App"] : [apps]);
  if (list.length === 2) buckets[3] += fee;
  else if (list[0] === "User App" && slot === "Home Banner") buckets[0] += fee;
  else if (list[0] === "Agent App") buckets[1] += fee;
  else buckets[2] += fee;
}

function updateDonutLegendLive() {
  const buckets = [0, 0, 0, 0]; // [User Banner, Agent Feed, User Featured, Both Bundle]
  const colors = ["#b8d327", "#3d4a0d", "#7a951c", "#dce994"];
  const campPaidSet = new Set();
  CAMPAIGNS.filter((c) => c.payStatus === "Paid").forEach((c) => {
    campPaidSet.add(c.invoice);
    addToDonutBucket(buckets, c.apps, c.slot, c.fee);
  });
  // Include pre-publish paid invoices so donut shares always match Total Revenue
  paidInvoices.filter((p) => !campPaidSet.has(p.invoice)).forEach((p) => {
    const req = PROMO_REQUESTS.find((r) => r.invoice === p.invoice);
    addToDonutBucket(buckets, p.apps || (req ? req.apps : "Both Apps"), p.slot || (req ? req.slot : "Featured Listing"), p.total);
  });
  const pcts = roundPercentagesTo100(buckets);
  document.querySelectorAll("#donut-legend-list .legend-pct").forEach((el, i) => {
    el.textContent = `${pcts[i]}%`;
  });
  renderDonutArcsSVG(pcts, colors);
}

window.syncDynamicCounts = function () {
  const revCollected = window.getCollectedRevenue();
  const pendingTotal = PAYMENT_QUEUE.reduce((s, p) => s + p.total, 0);
  const liveCamps = CAMPAIGNS.filter((c) => c.status === "Live" || c.status === "Expiring Soon");
  const liveCount = liveCamps.length;
  const expiringCount = CAMPAIGNS.filter((c) => c.status === "Expiring Soon").length;
  const otherCount = CAMPAIGNS.length - liveCount;
  // Live breakdown counts ONLY live campaigns (#24)
  const userCount = liveCamps.filter((c) => c.apps.includes("User App")).length;
  const agentCount = liveCamps.filter((c) => c.apps.includes("Agent App")).length;
  const totalTaps = CAMPAIGNS.reduce((s, c) => s + (c.tapsNum || 0), 0);
  const totalInq = CAMPAIGNS.reduce((s, c) => s + (c.inquiries || 0), 0);
  const convPct = totalTaps ? ((totalInq / totalTaps) * 100).toFixed(1) : "0.0";
  const scaledRev = Math.round(revCollected * window.getDonutScale());

  const paidCampCount = CAMPAIGNS.filter((c) => c.payStatus === "Paid").length;
  const campPaidInvs = new Set(CAMPAIGNS.filter((c) => c.payStatus === "Paid").map((c) => c.invoice));
  const extraPaidCount = paidInvoices.filter((p) => !campPaidInvs.has(p.invoice)).length;
  document.getElementById("dash-kpi-rev").textContent = `₹${revCollected.toLocaleString("en-IN")}`;
  const revDelta = document.getElementById("dash-kpi-rev-delta");
  if (revDelta) revDelta.textContent = `${paidCampCount + extraPaidCount} paid · GST included`;
  document.getElementById("dash-kpi-active").textContent = String(liveCount);
  const activeNote = document.getElementById("dash-kpi-active-note");
  if (activeNote) activeNote.textContent = expiringCount > 0 ? `${liveCount - expiringCount} Live · ${expiringCount} Expiring` : `${liveCount} Live`;
  document.getElementById("dash-kpi-conv").textContent = `${convPct}%`;
  const convDelta = document.getElementById("dash-kpi-conv-delta");
  if (convDelta) convDelta.textContent = `${totalInq} inquiries from ${totalTaps.toLocaleString("en-IN")} taps`;
  document.getElementById("dash-kpi-pending").textContent = `₹${pendingTotal.toLocaleString("en-IN")}`;
  document.getElementById("dash-kpi-pending-count").textContent = `${PAYMENT_QUEUE.length} unpaid invoice${PAYMENT_QUEUE.length === 1 ? "" : "s"}`;
  document.getElementById("donut-total-val").textContent = `₹${scaledRev.toLocaleString("en-IN")}`;
  const donutLbl = document.getElementById("donut-range-label");
  if (donutLbl && typeof window.getDonutRangeLabel === "function") donutLbl.textContent = window.getDonutRangeLabel();
  updateDonutLegendLive();

  document.getElementById("stage-num-review").textContent = String(PROMO_REQUESTS.length);
  document.getElementById("stage-num-other").textContent = String(otherCount);

  document.getElementById("req-count-review").textContent = String(PROMO_REQUESTS.length);
  document.getElementById("req-count-payment").textContent = String(PAYMENT_QUEUE.length);
  document.getElementById("req-count-inquiries").textContent = String(IN_APP_INQUIRIES.length);
  document.getElementById("req-count-rejected").textContent = String(REJECTED_REQUESTS.length);
  document.getElementById("pay-kpi-total").textContent = `₹${pendingTotal.toLocaleString("en-IN")}`;
  document.getElementById("pay-kpi-count").textContent = String(PAYMENT_QUEUE.length);

  const totalPool = revCollected + pendingTotal;
  const pctCollected = totalPool ? Math.round((revCollected / totalPool) * 100) : 100;
  document.getElementById("ckpi-live-count").textContent = String(liveCount);
  document.getElementById("ckpi-app-split").textContent = `User: ${userCount} · Agent: ${agentCount}`;
  document.getElementById("ckpi-rev").textContent = `₹${revCollected.toLocaleString("en-IN")}`;
  const gauge = document.querySelector(".live-gauge");
  gauge.style.setProperty("--share", `${CAMPAIGNS.length ? liveCount / CAMPAIGNS.length * 100 : 0}%`);
  gauge.firstElementChild.textContent = `${liveCount}/${CAMPAIGNS.length}`;
  document.getElementById("ckpi-pct-sub").textContent = `${pctCollected}% of billed fees`;
  document.getElementById("ckpi-rev-bar").style.width = `${pctCollected}%`;
  document.getElementById("ckpi-expiring").textContent = String(expiringCount);

  renderDashboardPipelineTable();
};

// -------------------- REQUESTS: REVIEW / PAYMENT / INQUIRIES / REJECTED --------------------
function showSelection(list, detail) {
  if (matchMedia("(max-width: 960px)").matches) {
    detail.tabIndex = -1;
    detail.focus({ preventScroll: true });
    detail.scrollIntoView({ block: "start" });
  } else {
    list.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
}

function renderRequestsQueue() {
  const listEl = document.getElementById("requests-list");
  const detailEl = document.getElementById("request-detail-panel");
  if (!listEl || !detailEl) return;

  const q = window.getSearchQuery();
  const visible = PROMO_REQUESTS.filter(
    (r) => !q || r.id.toLowerCase().includes(q) || r.property.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q) || r.landId.toLowerCase().includes(q) || r.slot.toLowerCase().includes(q) || r.apps.join(" ").toLowerCase().includes(q) || r.payStatus.toLowerCase().includes(q) || r.status.toLowerCase().includes(q)
  );
  if (!visible.length) {
    listEl.innerHTML = `<div class="empty-state">${q ? `No requests match "${q}". <button type="button" class="link-btn" data-clear-search>Clear search</button>` : "All caught up — no promotion requests waiting for review."}</div>`;
    const clr = listEl.querySelector("[data-clear-search]");
    if (clr) clr.onclick = window.clearActiveSearch;
    detailEl.innerHTML = `<div class="empty-state">Select a request to review details.</div>`;
    return;
  }
  let curIdx = pageState.selectedReqId ? visible.findIndex((r) => r.id === pageState.selectedReqId) : pageState.selectedReq;
  if (curIdx < 0 || curIdx >= visible.length) curIdx = 0;
  pageState.selectedReq = curIdx;
  const cur = visible[curIdx];
  pageState.selectedReqId = cur.id;

  listEl.innerHTML = `<div class="queue-head"><h2>Review queue</h2><span>${visible.length} of ${PROMO_REQUESTS.length}</span></div>` + visible.map((r) => `
    <button class="request-line" type="button" data-req-id="${r.id}" aria-pressed="${r.id === cur.id}">
      <img src="${r.creativeImg || './assets/creative-sunset.png'}" alt="">
      <span><strong>${r.property}</strong><small>${r.owner} · ${r.id}</small>
      <span class="request-meta">${payPillHTML(r.status === "Changes Requested" ? r.status : r.payStatus)}<b>₹${r.totalFee.toLocaleString("en-IN")}</b></span></span>
    </button>`).join("");
  detailEl.innerHTML = `
    <header class="sheet-title"><div><small>${cur.id} &nbsp; / &nbsp; ${cur.landId}</small>
      <h2>${cur.property}</h2></div>${payPillHTML(cur.payStatus)}</header>
    <div class="request-proof">
      <figure><img src="${cur.creativeImg || './assets/creative-sunset.png'}" alt=""><figcaption><small>${cur.slot} &nbsp; / &nbsp; ${cur.days} days</small>${cur.headline}</figcaption></figure>
      <dl class="facts">
        <div><dt>Landowner</dt><dd>${cur.owner}<small>${cur.phone}</small></dd></div>
        <div><dt>Placement</dt><dd>${cur.slot}<small>${cur.apps.join(" + ")}</small></dd></div>
        <div><dt>Package</dt><dd>${cur.pkg}<small>${cur.days} days</small></dd></div>
        <div><dt>Total with GST</dt><dd>₹${cur.totalFee.toLocaleString("en-IN")}<button class="invoice-link" type="button" id="req-inv-btn">${cur.invoice} ↗</button></dd></div>
      </dl>
    </div>
    <div class="activity-log"><h3>Request history</h3>
      ${cur.timeline.map(t=>`<div><time>${t.time}</time><span>${t.head}<small>${t.sub || ""}</small></span></div>`).join("")}
    </div>
    <footer class="review-actions">
      <button class="btn-danger-outline" type="button" id="req-reject-btn">Reject</button>
      <button class="btn-outline-pill" type="button" id="req-changes-btn">Request changes</button>
      <button class="btn-olive-pill" type="button" id="req-approve-btn">Approve &amp; create campaign →</button>
    </footer>`;

  listEl.querySelectorAll("[data-req-id]").forEach((el) => {
    el.addEventListener("click", () => {
      pageState.selectedReqId = el.dataset.reqId;
      renderRequestsQueue();
      showSelection(listEl, detailEl);
    });
  });

  document.getElementById("req-inv-btn").onclick = () => {
    window.openInvoiceModal({ invoice: cur.invoice, owner: cur.owner, property: `${cur.property} (${cur.landId})`, pkg: `${cur.pkg} (${cur.days} days)`, base: cur.baseFee, gst: cur.totalFee - cur.baseFee, total: cur.totalFee, status: cur.payStatus });
  };
  document.getElementById("req-approve-btn").onclick = () => window.prefillAndOpenEditor(cur);
  const chBtn = document.getElementById("req-changes-btn");
  chBtn.textContent = cur.status === "Changes Requested" ? "Resend Revision" : "Request Changes";
  chBtn.onclick = () => {
    window.openChangesModal(cur, (reason, note) => {
      cur.status = "Changes Requested";
      cur.lastRevisionNote = `${reason}: ${note}`;
      cur.timeline.unshift({ time: "Just now", head: `Revision Requested: ${reason}`, sub: note, active: true });
      if (!window.persistState()) return;
      renderRequestsQueue();
      window.syncDynamicCounts();
      window.pushNotification({ title: "Changes Requested", tag: cur.id, body: `${reason} — ${note}`, nav: "requests", ref: cur.id });
      window.showToast(`Revision instructions logged for ${cur.owner} (demo)`);
    });
  };
  document.getElementById("req-reject-btn").onclick = () => {
    window.openRejectModal(cur, (reason, note) => {
      REJECTED_REQUESTS.unshift({
        id: cur.id, invoice: cur.invoice, property: cur.property, owner: cur.owner, landId: cur.landId,
        fee: cur.totalFee, refundStatus: cur.payStatus === "Paid" ? "Refund Pending" : "No Refund Needed",
        reason, note: note || "", rejectedAt: new Date().toLocaleDateString("en-IN"),
      });
      PROMO_REQUESTS = PROMO_REQUESTS.filter((r) => r.id !== cur.id);
      // Remove any matching unpaid invoice from Pending Payment queue
      PAYMENT_QUEUE = PAYMENT_QUEUE.filter((p) => p.invoice !== cur.invoice && p.id !== cur.id);
      pageState.selectedReq = 0;
      window.persistState();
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
    (r) => !q || r.id.toLowerCase().includes(q) || r.property.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q) || r.landId.toLowerCase().includes(q) || r.reason.toLowerCase().includes(q) || r.refundStatus.toLowerCase().includes(q)
  );
  if (!visible.length) {
    el.innerHTML = `<div class="empty-state">${q ? "No rejected requests match your search." : "No rejected requests yet."}</div>`;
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
              <td>${r.id}</td>
              <td><strong>${r.property}</strong><div class="buyers-subtitle">${r.owner} · ${r.landId}</div></td>
              <td>${r.reason}${r.note ? `<div class="buyers-subtitle">${r.note}</div>` : ""}</td>
              <td>₹${r.fee.toLocaleString("en-IN")}</td>
              <td><span class="pay-status-pill ${r.refundStatus === "Refund Pending" ? "pending" : r.refundStatus === "Refunded" ? "paid" : "internal"}">● ${r.refundStatus}</span></td>
              <td>${r.refundStatus === "Refund Pending" ? `<button type="button" class="btn-outline-pill" style="height:30px;padding:0 12px;font-size:11px;" data-refund-idx="${realIdx}">Mark Refunded</button>` : `<span class="buyers-subtitle">${r.refundedAt || "—"}</span>`}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
  el.querySelectorAll("[data-refund-idx]").forEach((btn) => {
    btn.onclick = () => {
      const r = REJECTED_REQUESTS[Number(btn.dataset.refundIdx)];
      if (!r) return;
      window.openBillingConfirmModal({
        title: `Confirm Refund — ${r.id}`,
        summary: `Refund ₹${r.fee.toLocaleString("en-IN")} to ${r.owner} (${r.invoice || r.id}). This deducts from collected Promotion Revenue.`,
        confirmLabel: "Confirm Refund",
        onConfirm: (txnRef, confirmedBy) => {
          r.refundStatus = "Refunded";
          r.refundedAt = new Date().toLocaleDateString("en-IN");
          r.refundRef = txnRef || "N/A";
          r.confirmedBy = confirmedBy;
          if (r.invoice) paidInvoices = paidInvoices.filter((p) => p.invoice !== r.invoice);
          if (!window.persistState()) return;
          renderRejectedQueue();
          window.syncDynamicCounts();
          window.pushNotification({ title: "Refund Processed", tag: r.id, body: `₹${r.fee.toLocaleString("en-IN")} refunded to ${r.owner} (${confirmedBy}${txnRef ? ` · ${txnRef}` : ""}).`, nav: "requests", subtab: "rejected" });
          window.showToast(`Marked ${r.id} refund as completed`);
        },
      });
    };
  });
}

function renderPaymentQueue() {
  const listEl = document.getElementById("payment-queue-list");
  const detailEl = document.getElementById("payment-detail-panel");
  if (!listEl || !detailEl) return;

  const q = window.getSearchQuery();
  const visible = PAYMENT_QUEUE.filter((p) => !q || p.id.toLowerCase().includes(q) || p.land.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q) || p.invoice.toLowerCase().includes(q));
  if (!visible.length) {
    listEl.innerHTML = `<div class="empty-state">${q ? "No unpaid invoices match your search." : "No unpaid invoices — all landowners are settled."}</div>`;
    detailEl.innerHTML = `<div class="empty-state">Select an invoice to view details.</div>`;
    return;
  }
  if (pageState.selectedPayment >= visible.length) pageState.selectedPayment = 0;

  listEl.innerHTML = visible.map((p, i) => `
    <div class="dropoff-card ${i === pageState.selectedPayment ? "selected" : ""}" data-pay-idx="${i}" aria-pressed="${i === pageState.selectedPayment}" tabindex="0" role="button">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div><div class="chip-name">${p.land}</div><div class="chip-meta">${p.owner} · ${p.invoice}</div></div>
        <strong style="font-size:15px;">₹${p.total.toLocaleString("en-IN")}</strong>
      </div>
      <span class="dropoff-badge">${p.due} · ${p.apps}</span>
    </div>`).join("");

  const cur = visible[pageState.selectedPayment];
  detailEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <div><h2 style="font-size:22px;font-weight:600;">${cur.land}</h2><p class="buyers-subtitle">${cur.owner} · ${cur.apps} · ${cur.slot}</p></div>
      ${payPillHTML("Pending Payment")}
    </div>
    <table class="invoice-table" style="margin:20px 0;">
      <tr><td>Invoice Number</td><td style="text-align:right;"><strong>${cur.invoice}</strong></td></tr>
      <tr><td>Base Promotion Fee</td><td style="text-align:right;">₹${cur.base.toLocaleString("en-IN")}</td></tr>
      <tr><td>GST (18%)</td><td style="text-align:right;">₹${cur.gst.toLocaleString("en-IN")}</td></tr>
      <tr class="total"><td>Total Due</td><td style="text-align:right;">₹${cur.total.toLocaleString("en-IN")}</td></tr>
    </table>
    <div class="req-action-row">
      <button class="btn-olive-pill" type="button" id="mark-paid-btn">Mark as paid</button>
      <button class="btn-outline-pill" type="button" id="remind-pay-btn">Send Reminder</button>
    </div>
  `;

  listEl.querySelectorAll("[data-pay-idx]").forEach((el) => { el.onclick = () => { pageState.selectedPayment = Number(el.dataset.payIdx); renderPaymentQueue(); showSelection(listEl, detailEl); }; });
  bindCardKeyboard(listEl, "[data-pay-idx]");

  document.getElementById("mark-paid-btn").onclick = () => {
    window.openBillingConfirmModal({
      title: `Confirm Payment — ${cur.invoice}`,
      summary: `Mark ₹${cur.total.toLocaleString("en-IN")} (incl. 18% GST) as paid for "${cur.land}" by ${cur.owner}.`,
      confirmLabel: "Confirm Paid",
      onConfirm: (txnRef, confirmedBy) => {
        PAYMENT_QUEUE = PAYMENT_QUEUE.filter((x) => x.invoice !== cur.invoice);
        const matchingReq = PROMO_REQUESTS.find((r) => r.invoice === cur.invoice);
        if (matchingReq) matchingReq.payStatus = "Paid";
        const matchingCamp = cur.campaignId
          ? CAMPAIGNS.find((c) => c.id === cur.campaignId)
          : CAMPAIGNS.find((c) => c.invoice === cur.invoice);
        if (matchingCamp) {
          if (cur.renewDays) {
            const dt = new Date(matchingCamp.endDate);
            dt.setDate(dt.getDate() + cur.renewDays);
            matchingCamp.endDate = dt.toISOString().slice(0, 10);
            matchingCamp.duration = `${parseInt(matchingCamp.duration, 10) + cur.renewDays} Days`;
            matchingCamp.daysLeft = `Extended +${cur.renewDays} days (ends ${matchingCamp.endDate})`;
            if (matchingCamp.startDate <= TODAY_ISO) matchingCamp.status = "Live";
            matchingCamp.baseFee += cur.base;
            matchingCamp.fee += cur.total;
            matchingCamp.payStatus = "Paid";
          } else {
            matchingCamp.payStatus = "Paid";
            if (matchingCamp.status === "Scheduled" && matchingCamp.startDate <= TODAY_ISO) {
              matchingCamp.status = "Live";
              matchingCamp.daysLeft = `Active (ends ${matchingCamp.endDate})`;
            }
          }
        } else if (!paidInvoices.some((p) => p.invoice === cur.invoice)) {
          paidInvoices.push({ invoice: cur.invoice, total: cur.total, apps: cur.apps, slot: cur.slot, txnRef, confirmedBy });
        }
        pageState.selectedPayment = 0;
        if (!window.persistState()) return;
        renderPaymentQueue();
        renderRequestsQueue();
        window.syncDynamicCounts();
        window.pushNotification({ title: "Payment Confirmed", tag: cur.invoice, body: `₹${cur.total.toLocaleString("en-IN")} collected for ${cur.land} (${confirmedBy}${txnRef ? ` · ${txnRef}` : ""}).`, nav: matchingCamp ? "campaigns" : "requests", subtab: "review", ref: matchingCamp ? matchingCamp.id : undefined });
        window.openConfirmation({ title: "Payment Marked as Paid", message: cur.renewDays ? `${cur.invoice} paid — "${cur.land}" extended by ${cur.renewDays} days.` : `${cur.invoice} (₹${cur.total.toLocaleString("en-IN")}) added to Promotion Revenue.` });
      },
    });
  };
  document.getElementById("remind-pay-btn").onclick = () => window.showToast(`Simulated payment reminder logged for ${cur.owner} (demo)`);
}

function renderBuyerInquiries() {
  const strip = document.getElementById("inquiries-strip");
  const grid = document.getElementById("inquiry-detail-grid");
  const assignBtn = document.getElementById("assign-buyer-btn");
  if (!strip || !grid) return;

  const q = window.getSearchQuery();
  const visible = IN_APP_INQUIRIES.filter((l) => {
    const matchApp = pageState.inqAppFilter === "all" || l.app === pageState.inqAppFilter;
    const matchQ = !q || l.name.toLowerCase().includes(q) || l.campaign.toLowerCase().includes(q) || l.app.toLowerCase().includes(q);
    return matchApp && matchQ;
  });
  if (!visible.length) {
    strip.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">No matching buyer inquiries found.</div>`;
    grid.innerHTML = "";
    assignBtn.disabled = true;
    return;
  }
  if (pageState.selectedInquiry >= visible.length) pageState.selectedInquiry = 0;

  strip.innerHTML = visible.map((l, i) => `
    <div class="new-lead-chip ${i === pageState.selectedInquiry ? "selected" : ""}" data-binq-idx="${i}" aria-pressed="${i === pageState.selectedInquiry}" tabindex="0" role="button">
      <div class="chip-left">
        <span class="chip-avatar">${l.initials}</span>
        <div><div class="chip-name">${l.name}</div><div class="chip-meta">${l.id} • ${l.ago}</div></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;">
        <span class="app-pill ${l.app === "User App" ? "user" : "agent"}">${l.app}</span>
        ${l.assigned ? payPillHTML("Assigned") : ""}
      </div>
    </div>`).join("");

  const cur = visible[pageState.selectedInquiry];
  grid.innerHTML = `
    <div class="new-lead-col">
      <div class="white-card gold-tier-card">
        <div class="tier-kicker">${cur.app} · ${cur.slot}</div>
        <div class="gold-title">${cur.name}</div><div>${cur.tier}</div>
        <div class="gold-range">${cur.range}</div>
      </div>
      <div class="white-card">
        <div class="new-contact-row"><span class="new-contact-circle">${SVG_ICONS.phone}</span><div><div class="journey-title">PHONE</div><strong>${cur.phone}</strong></div></div>
        <div class="new-contact-row"><span class="new-contact-circle">${SVG_ICONS.mail}</span><div><div class="journey-title">EMAIL</div><strong>${cur.email}</strong></div></div>
      </div>
    </div>
    <div class="new-lead-col">
      <div class="white-card"><div class="journey-title">Buyer activity</div><div class="intent-tags">${cur.signals.map((s) => `<span class="intent-tag">${s}</span>`).join("")}</div></div>
      <div class="white-card" style="flex:1;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
          <div class="journey-title">Journey · ${cur.campaign}</div>
          ${cur.campaignId && CAMPAIGNS.some((c) => c.id === cur.campaignId) ? `<button type="button" class="link-btn" id="inq-jump-camp-btn">View Campaign →</button>` : ""}
        </div>
        ${cur.journey.map((j) => `<div class="journey-item"><span class="journey-dot ${j.lime ? "lime" : ""}"></span><div class="journey-row-wide"><div><div class="journey-head">${j.head}</div><div class="journey-sub">${j.sub}</div></div><span class="journey-time">${j.time}</span></div></div>`).join("")}
      </div>
    </div>
  `;

  const jumpCampBtn = document.getElementById("inq-jump-camp-btn");
  if (jumpCampBtn) {
    jumpCampBtn.onclick = () => {
      const target = CAMPAIGNS.find((c) => c.id === cur.campaignId);
      if (target) window.switchPage("campaign-detail", { campaign: target });
    };
  }

  assignBtn.disabled = Boolean(cur.assigned);
  assignBtn.textContent = cur.assigned ? "Already assigned" : "Assign to sales team";
  assignBtn.onclick = () => {
    cur.assigned = true;
    window.persistState();
    renderBuyerInquiries();
    window.pushNotification({ title: "Inquiry Assigned", tag: cur.id, body: `${cur.name} (${cur.app} · ${cur.campaign}) assigned to Sales Team.`, nav: "requests", subtab: "inquiries" });
    window.openConfirmation({ title: "Inquiry Assigned to Sales", message: `${cur.name} (from ${cur.app} · ${cur.campaign}) has been assigned to the Sales Team.` });
  };
  strip.querySelectorAll("[data-binq-idx]").forEach((el) => { el.onclick = () => { pageState.selectedInquiry = Number(el.dataset.binqIdx); renderBuyerInquiries(); showSelection(strip, grid); }; });
  bindCardKeyboard(strip, "[data-binq-idx]");
}

// -------------------- CAMPAIGNS PAGE --------------------
function getFilteredCampaigns() {
  const q = pageState.campaignSearch.trim().toLowerCase();
  return CAMPAIGNS.filter((c) => {
    const matchApp = pageState.campaignFilter === "all"
      || (pageState.campaignFilter === "user" && c.apps.includes("User App"))
      || (pageState.campaignFilter === "agent" && c.apps.includes("Agent App"));
    const matchStatus = pageState.campaignStatusFilter === "all"
      || (pageState.campaignStatusFilter === "inactive" && !["Live", "Expiring Soon"].includes(c.status))
      || (pageState.campaignStatusFilter === "Live" ? (c.status === "Live" || c.status === "Expiring Soon") : c.status === pageState.campaignStatusFilter);
    const matchQ = !q || c.name.toLowerCase().includes(q) || c.owner.toLowerCase().includes(q) || c.landId.toLowerCase().includes(q) || c.slot.toLowerCase().includes(q);
    return matchApp && matchStatus && matchQ;
  });
}

document.getElementById("expiring-filter").onclick = () => {
  document.getElementById("camp-search-input").value = pageState.campaignSearch = "";
  document.querySelector('[data-camp-tab="all"]').click();
  const filter = document.querySelector('[data-cstatus="Expiring Soon"]');
  filter.click();
  filter.focus();
};

const campaignSort = { key: "", direction: 1 };
document.querySelectorAll("[data-sort]").forEach(button => {
  button.onclick = () => {
    const key = button.dataset.sort;
    campaignSort.direction = campaignSort.key === key ? -campaignSort.direction : 1;
    campaignSort.key = key;
    renderCampaignsPage();
  };
});

function renderCampaignsPage() {
  const list = getFilteredCampaigns();
  const {key, direction} = campaignSort;
  if (key) list.sort((a,b) => direction * (typeof a[key] === "string" ? a[key].localeCompare(b[key]) : a[key] - b[key]));
  document.querySelectorAll("[data-sort]").forEach(button => {
    button.dataset.order = button.dataset.sort === key ? (direction === 1 ? "ascending" : "descending") : "";
    button.setAttribute("aria-label", [button.textContent, button.dataset.order].filter(Boolean).join(", "));
  });
  const listEl = document.getElementById("campaign-cards-list");
  const detailEl = document.getElementById("camp-detail-panel");
  if (!listEl || !detailEl) return;

  if (!list.length) {
    listEl.innerHTML = `<div class="empty-state">No matching campaigns. <button class="link-btn" id="reset-campaigns">Clear filters</button></div>`;
    document.getElementById("reset-campaigns").onclick = () => {
      document.getElementById("camp-search-input").value = pageState.campaignSearch = "";
      document.querySelector('[data-camp-tab="all"]').click();
      document.querySelector('[data-cstatus="all"]').click();
    };
    detailEl.innerHTML = `<div class="empty-state">Select a campaign to inspect live metrics.</div>`;
    return;
  }

  let cur = list.find((c) => c.id === pageState.selectedCampaignId) || list[0];
  pageState.selectedCampaignId = cur.id;

  listEl.innerHTML = list.map((c) => `
    <div class="camp-card ${c.id === cur.id ? "selected" : ""}">
      <button class="camp-card-select" type="button" data-camp-id="${c.id}" aria-pressed="${c.id === cur.id ? "true" : "false"}">
        <span class="inventory-name"><img src="${c.thumb}" alt=""><span><b>${c.name}</b>
          <small>${c.apps.length === 2 ? "Both apps" : c.apps[0]} · ${c.slot}</small>
          ${PAYMENT_QUEUE.some(p => p.campaignId === c.id && p.renewDays) ? "<small>Renewal pending</small>" : ""}
        </span></span>
        <span data-unit="Fee">${c.fee ? `₹${c.fee.toLocaleString("en-IN")}` : "Internal"}</span>
        <span data-unit="Views">${c.viewsNum?.toLocaleString("en-IN") ?? "—"}</span>
        <span data-unit="Inquiries">${c.inquiries ?? "—"}</span>
        ${campStatusPillHTML(c.status)}
      </button>
      <div class="camp-card-actions">
        <button class="more-btn" type="button" data-menu-id="${c.id}" aria-haspopup="menu" aria-expanded="${pageState.openMenuId === c.id ? "true" : "false"}" aria-label="Actions for ${c.name}">${SVG_ICONS.more}</button>
      </div>
      ${pageState.openMenuId === c.id ? `
        <div class="camp-menu" role="menu">
          <button type="button" role="menuitem" data-cact="view" data-cid="${c.id}">View analytics →</button>
          <button type="button" role="menuitem" data-cact="edit" data-cid="${c.id}">Edit Campaign</button>
          <button type="button" role="menuitem" data-cact="renew" data-cid="${c.id}">Renew / Extend</button>
          ${(c.status === "Live" || c.status === "Expiring Soon") ? `<button type="button" role="menuitem" data-cact="pause" data-cid="${c.id}">Pause</button>` : ""}
          ${c.status === "Paused" ? `<button type="button" role="menuitem" data-cact="pause" data-cid="${c.id}">Resume</button>` : ""}
          <button type="button" role="menuitem" data-cact="delete" data-cid="${c.id}">Delete</button>
        </div>` : ""}
    </div>`).join("");

  detailEl.innerHTML = `
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><h2 style="font-size:20px;font-weight:700;color:#19213d;">${cur.name}</h2>${campStatusPillHTML(cur.status)}</div>
      <p class="buyers-subtitle">${cur.landId} · ${cur.owner} · ${cur.daysLeft}</p>
    </div>
    <div class="camp-hero"><img src="${cur.hero}" alt="${cur.name}" /><div class="camp-hero-overlay">${cur.headline}</div></div>
    <div class="agency-box">
      <div class="detail-section-label">Fee and placement</div>
      <div style="display:flex;justify-content:space-between;align-items:center;"><strong style="font-size:20px;">${cur.fee ? `₹${cur.fee.toLocaleString("en-IN")}` : "₹0 (GLC Internal)"}</strong>${payPillHTML(cur.payStatus)}</div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:4px;font-size:12px;color:#46484b;">${appPillHTML(cur.apps)} <span>${cur.slot}</span></div>
    </div>
    <div class="matrix-stack"><div class="detail-section-label">Performance</div><div class="funnel-mini-rows">${cur.funnel.map((f) => `<div class="fm-row"><span>${f.label}</span><div class="fm-track"><span style="width:${f.pct}%;background:${f.color};"></span></div><strong>${f.val}</strong></div>`).join("")}</div></div>
    <button class="btn-olive-pill" type="button" id="camp-view-details-btn">View analytics →</button>
  `;

  document.getElementById("camp-view-details-btn").onclick = () => window.switchPage("campaign-detail", { campaign: cur });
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
        const first = listEl.querySelector(".camp-menu button");
        if (first) first.focus();
      }
    });
  });

  listEl.querySelectorAll("[data-cact]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const target = CAMPAIGNS.find((c) => c.id === btn.dataset.cid);
      const act = btn.dataset.cact;
      pageState.openMenuId = null;
      if (!target) return;
      if (act === "view") window.switchPage("campaign-detail", { campaign: target });
      else if (act === "edit") window.switchPage("campaign-editor", { mode: "edit", campaign: target, returnTo: "campaigns" });
      else if (act === "renew") window.openRenewModal(target);
      else if (act === "pause") {
        window.toggleCampaignPause(target);
        renderCampaignsPage();
      } else if (act === "delete") {
        window.openDeleteModal(target.name, () => {
          window.deleteCampaignById(target.id);
          renderCampaignsPage();
          window.showToast(`Deleted "${target.name}"`);
        });
      }
    });
  });
}

// -------------------- REPORTS PAGE (Accurate Metrics, Templates & Honest Formats) --------------------
function buildFilteredReportRows(rep) {
  let rows = [...CAMPAIGNS];
  if (rep.startDate && rep.endDate) {
    rows = rows.filter((c) => c.startDate <= rep.endDate && c.endDate >= rep.startDate);
  }
  const metrics = Array.isArray(rep.metrics) && rep.metrics.length ? rep.metrics : ["Total Revenue (INR)", "User App Views", "Agent App Views"];
  // Include pre-publish & retained paidInvoices when exporting revenue metrics so totals match KPI
  if (metrics.includes("Total Revenue (INR)") || metrics.includes("GST Collected")) {
    const campPaidInvs = new Set(CAMPAIGNS.filter((c) => c.payStatus === "Paid").map((c) => c.invoice));
    paidInvoices.filter((p) => !campPaidInvs.has(p.invoice)).forEach((p) => {
      const base = Math.round(p.total / 1.18);
      const apps = Array.isArray(p.apps) ? p.apps : (p.apps === "Both Apps" ? ["User App", "Agent App"] : [p.apps || "Both Apps"]);
      rows.push({
        name: p.retainedFromDeleted ? `${p.retainedFromDeleted} (Deleted · Retained Invoice)` : `Paid Invoice ${p.invoice}`,
        landId: p.invoice,
        owner: p.confirmedBy || "Settled",
        apps,
        slot: p.slot || "—",
        baseFee: base,
        fee: p.total,
        payStatus: "Paid",
        viewsNum: 0,
        tapsNum: 0,
        inquiries: 0,
      });
    });
  }
  const cols = [
    { key: "Campaign", fn: (c) => c.name },
    { key: "Land ID", fn: (c) => c.landId },
    { key: "Owner", fn: (c) => c.owner },
  ];
  // Collected revenue = Paid fees only (#31)
  if (metrics.includes("Total Revenue (INR)")) cols.push({ key: "Collected Revenue (INR)", fn: (c) => c.payStatus === "Paid" ? c.fee : 0 });
  if (metrics.includes("GST Collected")) cols.push({ key: "GST 18% Collected (INR)", fn: (c) => c.payStatus === "Paid" ? (c.fee - (c.baseFee != null ? c.baseFee : Math.round(c.fee / 1.18))) : 0 });
  if (metrics.includes("Pending & Refunds")) cols.push({ key: "Pending Due (INR)", fn: (c) => c.payStatus === "Pending Payment" ? c.fee : 0 });
  if (metrics.includes("User App Views")) cols.push({ key: "Est. User App Views", fn: (c) => c.apps.includes("User App") ? (c.apps.length === 2 ? Math.round(c.viewsNum * 0.62) : c.viewsNum) : 0 });
  if (metrics.includes("Agent App Views")) cols.push({ key: "Est. Agent App Views", fn: (c) => c.apps.includes("Agent App") ? (c.apps.length === 2 ? c.viewsNum - Math.round(c.viewsNum * 0.62) : c.viewsNum) : 0 });
  if (metrics.includes("Buyer Inquiries")) cols.push({ key: "Buyer Inquiries", fn: (c) => c.inquiries });
  if (metrics.includes("Home Banner")) cols.push({ key: "Home Banner Active", fn: (c) => c.slot === "Home Banner" ? "Yes" : "No" });
  if (metrics.includes("Featured Listing")) cols.push({ key: "Featured Listing Active", fn: (c) => c.slot === "Featured Listing" ? "Yes" : "No" });
  if (metrics.includes("In-App Feed Card")) cols.push({ key: "Feed Card Active", fn: (c) => c.slot === "In-App Feed Card" ? "Yes" : "No" });
  return { cols, rows };
}
window.buildFilteredReportRows = buildFilteredReportRows;

function downloadByFormat(rep) {
  const slug = rep.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const { cols, rows } = buildFilteredReportRows(rep);
  const escCsv = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const rangeNote = rep.startDate && rep.endDate ? ` (${rep.startDate} to ${rep.endDate})` : "";

  if (rep.format === "Excel") {
    const groups = ["User App", "Agent App"].map((appName) => {
      const grp = rows.filter((r) => r.apps.includes(appName));
      const header = cols.map((c) => `<th>${c.key}</th>`).join("");
      const body = grp.length
        ? grp.map((r) => `<tr>${cols.map((c) => `<td>${c.fn(r)}</td>`).join("")}</tr>`).join("")
        : `<tr><td colspan="${cols.length}">No campaigns in ${appName} for this range.</td></tr>`;
      return `<h4>${appName}</h4><table border="1"><tr>${header}</tr>${body}</table>`;
    }).join("<br/>");
    window.downloadFile(`${slug}.xls`, `<html><body><h3>${rep.name}${rangeNote}</h3>${groups}</body></html>`, "application/vnd.ms-excel");
  } else if (rep.format === "PDF" || rep.format === "HTML") {
    const header = cols.map((c) => `<th>${c.key}</th>`).join("");
    const body = rows.length
      ? rows.map((r) => `<tr>${cols.map((c) => `<td>${c.fn(r)}</td>`).join("")}</tr>`).join("")
      : `<tr><td colspan="${cols.length}">No campaigns overlapped this date range${rangeNote}.</td></tr>`;
    const html = `<!doctype html><html><head><title>${rep.name}</title><style>body{font-family:sans-serif;padding:32px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px;text-align:left}</style></head><body><h1>${rep.name}</h1><p>Green Land Capital${rangeNote} · Printable HTML Report · Live snapshot ${new Date().toLocaleString()}</p><table><tr>${header}</tr>${body}</table></body></html>`;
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

function renderReportsPage() {
  const tbody = document.getElementById("reports-table-body");
  if (!tbody) return;
  const q = window.getSearchQuery();
  const visible = reportsList.filter((r) => !q || r.name.toLowerCase().includes(q) || r.format.toLowerCase().includes(q) || r.status.toLowerCase().includes(q));
  if (!visible.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#334155;padding:28px;">${q ? `No exports match "${q}". <button type="button" class="link-btn" data-clear-search>Clear search</button>` : `No scheduled or recent exports. Click <strong>+ Build Custom Report</strong> to generate one.`}</td></tr>`;
    const clr = tbody.querySelector("[data-clear-search]");
    if (clr) clr.onclick = window.clearActiveSearch;
    return;
  }
  tbody.innerHTML = visible.map((r) => {
    const realIdx = reportsList.indexOf(r);
    const fmtDisplay = ["PDF", "HTML"].includes(r.format) ? "HTML (Print)" : r.format === "Excel" ? "XLS (HTML)" : "CSV";
    return `
      <tr>
        <td data-label="Report"><strong>${r.name}</strong><div class="buyers-subtitle">${r.startDate && r.endDate ? `${r.startDate} → ${r.endDate}` : "All dates"}${r.email ? ` · ${r.email}` : ""}</div></td>
        <td data-label="Format"><span class="fmt-pill">${fmtDisplay}</span></td>
        <td data-label="Requested">${r.requested}</td>
        <td data-label="Status"><span class="report-status" style="color:${r.statusColor};">${r.icon === "edit" ? "↻" : "●"} <span style="color:#081021;">${r.status}${r.icon === "edit" ? " (Demo config)" : ""}</span></span></td>
        <td data-label="Action"><button class="action-icon-btn" type="button" data-rep-idx="${realIdx}" data-rep-act="${r.icon}" aria-label="${r.icon} ${r.name}">${SVG_ICONS[r.icon]}</button></td>
      </tr>`;
  }).join("");

  tbody.querySelectorAll("[data-rep-idx]").forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.repIdx);
      const rep = reportsList[idx];
      if (btn.dataset.repAct === "download") {
        downloadByFormat(rep);
        window.showToast(`Downloaded ${rep.name} (${rep.format})`);
      } else if (btn.dataset.repAct === "cancel") {
        reportsList.splice(idx, 1);
        window.persistState();
        renderReportsPage();
        window.showToast(`Cancelled "${rep.name}"`);
      } else {
        window.openReportWizardForEdit(idx, rep);
      }
    };
  });
}

function csvCell(v) {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

pageState.searchByPage = { dashboard: "", requests: "", reports: "" };
const SEARCH_PLACEHOLDERS = {
  dashboard: "Search promotion requests",
  requests: "Search requests and billing",
  reports: "Search export history",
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
  if (pageState.currentPage === "dashboard") renderDashboardPipelineTable();
  else if (pageState.currentPage === "requests") { renderRequestsQueue(); renderPaymentQueue(); renderBuyerInquiries(); renderRejectedQueue(); }
  else if (pageState.currentPage === "reports") renderReportsPage();
};

const PAGE_TITLES = {
  dashboard: "Dashboard",
  requests: "Requests & billing",
  campaigns: "Campaigns",
  reports: "Reports",
};

function switchPage(page, opts = {}) {
  pageState.currentPage = page;
  document.querySelectorAll(".page-view").forEach((v) => v.classList.toggle("active", v.id === `page-${page}`));
  document.querySelectorAll(".nav-item").forEach((btn) => {
    const active = btn.dataset.nav === page;
    btn.classList.toggle("active", active);
    if (active) btn.setAttribute("aria-current", "page");
    else btn.removeAttribute("aria-current");
  });
  document.getElementById("header-search-wrap").classList.toggle("hidden", page === "campaigns");
  document.getElementById("header-campaigns-actions").classList.toggle("hidden", page !== "campaigns");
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
    sInput.placeholder = SEARCH_PLACEHOLDERS[page];
    sInput.value = pageState.searchByPage[page] || "";
  }
  // URL hash history without breaking reload (#38)
  if (!opts.fromHistory && window.location.hash !== `#${page}`) {
    try { history.pushState({ page, subtab: opts.subtab || null }, "", `#${page}`); } catch { /* ignore */ }
  }

  if (page === "requests") {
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
  } else if (page === "campaigns") {
    renderCampaignsPage();
  } else if (page === "reports") {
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
  const hash = (window.location.hash || "#dashboard").slice(1);
  const valid = new Set(["dashboard", "requests", "campaigns", "reports"]);
  if (valid.has(hash)) window.switchPage(hash, { fromHistory: true, subtab: e.state && e.state.subtab });
});

document.querySelectorAll("[data-req-subtab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    pageState.reqTab = btn.dataset.reqSubtab;
    document.querySelectorAll("[data-req-subtab]").forEach((b) => {
      b.classList.toggle("active", b === btn);
      b.setAttribute("aria-selected", b === btn ? "true" : "false");
    });
    document.querySelectorAll(".leads-panel").forEach((p) => p.classList.toggle("active", p.id === `req-panel-${pageState.reqTab}`));
  });
});

document.querySelectorAll("[data-inq-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    pageState.inqAppFilter = btn.dataset.inqFilter; pageState.selectedInquiry = 0;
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

document.querySelectorAll("[data-cstatus]").forEach((btn) => {
  btn.addEventListener("click", () => {
    pageState.campaignStatusFilter = btn.dataset.cstatus; pageState.openMenuId = null;
    document.querySelectorAll("[data-cstatus]").forEach((b) => b.classList.toggle("active", b === btn));
    renderCampaignsPage();
  });
});

document.getElementById("camp-search-input").addEventListener("input", (e) => {
  pageState.campaignSearch = e.target.value;
  renderCampaignsPage();
});

function openOverviewQueue(subtab) {
  pageState.searchByPage.requests = subtab === "review" ? pageState.searchByPage.dashboard : "";
  if (subtab === "inquiries") document.querySelector('[data-inq-filter="all"]').click();
  window.switchPage("requests", { subtab });
}

function openCampaignGroup(status) {
  document.getElementById("camp-search-input").value = pageState.campaignSearch = "";
  document.querySelector('[data-camp-tab="all"]').click();
  document.querySelector(`[data-cstatus="${status}"]`).click();
  window.switchPage("campaigns");
}

document.querySelector('[data-overview="rev"]').onclick = () => {
  pageState.searchByPage.reports = "";
  window.switchPage("reports");
};
document.querySelector('[data-overview="active"]').onclick = () => openCampaignGroup("Live");
document.querySelector('[data-overview="conv"]').onclick = () => openOverviewQueue("inquiries");
document.querySelector('[data-overview="pending"]').onclick = () => openOverviewQueue("payment");
document.getElementById("dash-inactive").onclick = () => openCampaignGroup("inactive");
document.getElementById("dash-view-all-req").onclick = () => openOverviewQueue("review");
document.getElementById("open-create-camp").addEventListener("click", () => window.switchPage("campaign-editor", { mode: "create", resetDraft: true, returnTo: "campaigns" }));
document.getElementById("open-custom-report").addEventListener("click", () => window.openReportWizardForEdit(null, null));

document.querySelectorAll("[data-template-dl]").forEach((btn) => {
  btn.onclick = () => {
    const file = btn.dataset.templateDl;
    let csv = "";
    if (file.includes("revenue")) {
      const paidRows = CAMPAIGNS.map((c) => {
        const base = c.baseFee != null ? c.baseFee : Math.round(c.fee / 1.18);
        const gst = c.fee - base;
        return [c.invoice, c.owner, c.landId, base, gst, c.fee, c.payStatus, "Campaign"].map(csvCell).join(",");
      });
      const pendingRows = PAYMENT_QUEUE.map((p) => [p.invoice, p.owner, p.id, p.base, p.gst, p.total, "Pending Payment", "Invoice Queue"].map(csvCell).join(","));
      const refundRows = REJECTED_REQUESTS.filter((r) => r.refundStatus !== "No Refund Needed").map((r) => [r.invoice || r.id, r.owner, r.landId, "", "", r.fee, r.refundStatus, "Rejected Refund"].map(csvCell).join(","));
      csv = "Invoice,Landowner,Land ID,Base Fee INR,GST 18% INR,Total INR,Payment Status,Source\n" + [...paidRows, ...pendingRows, ...refundRows].join("\n");
    } else if (file.includes("user-vs-agent")) {
      csv = "Campaign,App,Slot,Est Views,Est Taps,Est Inquiries,CTR %,Conversion %\n" + CAMPAIGNS.flatMap((c) => c.apps.map((app) => {
        const share = c.apps.length === 2 ? (app === "User App" ? 0.62 : 0.38) : 1;
        const v = Math.round(c.viewsNum * share);
        const t = Math.round(c.tapsNum * share);
        const inq = Math.round(c.inquiries * share);
        const ctr = v ? ((t / v) * 100).toFixed(1) : "0.0";
        const conv = t ? ((inq / t) * 100).toFixed(1) : "0.0";
        return [c.name, app, c.slot, v, t, inq, ctr, conv].map(csvCell).join(",");
      })).join("\n");
    } else {
      const expiringOrEnded = CAMPAIGNS.filter((c) => c.status === "Expiring Soon" || c.endDate <= "2026-12-30");
      csv = "Campaign,Land ID,Owner,Status,End Date,Days Left\n" + expiringOrEnded.map((c) => [c.name, c.landId, c.owner, c.status, c.endDate, c.daysLeft].map(csvCell).join(",")).join("\n");
    }
    window.downloadFile(file, csv);
    window.showToast(`Downloaded ${file}`);
  };
});

document.addEventListener("click", () => { if (pageState.openMenuId) { pageState.openMenuId = null; renderCampaignsPage(); } });

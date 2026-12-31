// Catalog identity is stable across renames. Earlier demo invoices only have a name.
const packEl=id=>document.getElementById(id);
const packMoney=base=>Math.round(base*1.18);
const packDays=(start,end)=>Math.max(0,1+(Date.parse(end)-Date.parse(start))/86400000);
const packPct=(n,d)=>d?Math.round(100*n/d)+"%":"—";
const packSum=(items,key)=>items.reduce((s,item)=>s+(item[key] || 0),0);
const packAudience=p=>p.apps.length===2?"Both apps":p.apps[0];
const packTerms=p=>dayCount(p.days)+" · "+p.slot+" · "+packAudience(p);
const packColors=["#83991d","#537465","#a7bc1b","#ad7737","#546d95","#876580"];
function packageKeyFor(record) {
  return record.packageKey || record.originalReceipt?.packageKey ||
    defaultPackages.find(p=>p.pkg===(record.originalReceipt?.pkg || record.pkg))?.key || "legacy";
}
// Older purchases predate explicit version numbers. Match the paid snapshot, never the label alone.
function versionOf(plan) { return plan.version || (plan.history?.length || 0)+1; }
function catalogVersions() {
  return farmlandPackages.flatMap(p=>[p,...(p.history||[])].map((v,i)=>{
    const version=v.version || versionOf(p)-i;
    return {...v,key:p.key,color:p.color,version,archived:i>0,
      filterKey:p.history?.length?p.key+"@"+version:p.key,
      label:v.pkg+(p.history?.length?" · v"+version:"")};
  }));
}
function purchaseVersion(row,versions=catalogVersions()) {
  const key=packageKeyFor(row);
  if(key==="legacy") return key;
  const candidates=versions.filter(p=>p.key===key && (row.packageVersion?p.version===row.packageVersion:
    p.pkg===row.pkg && p.days===Number(row.days) && p.slot===row.slot &&
    p.apps.join()===row.apps.join() && p.base===row.baseFee));
  return candidates.length===1?candidates[0].filterKey:key+"@unknown";
}
const drillPeriods={};
function periodText([from,to]) { return from?displayDate(from)+" – "+displayDate(to):"Lifetime"; }
function inPeriod(date,[from,to]) { return date>=from && date<=to; }
function setDrill(id,period) {
  drillPeriods[id]=period?.[0]?period:null;
  const reset=packEl(id+"-period");
  reset.hidden=!drillPeriods[id];
  reset.textContent=reset.hidden?"":"Purchased "+periodText(period)+" · All dates ×";
  reset.onclick=()=>{setDrill(id,null);packEl(id).onchange();};
}
function matchesPackage(record,id) {
  const key=packEl(id).value,period=drillPeriods[id];
  if(!key && !period) return true;
  const row=billingRows().find(r=>r.invoice===record.invoice);
  if(period && (!row || !inPeriod(row.date,period) || row.refund?.refundStatus==="Refunded")) return false;
  return !key || (key.includes("@") ? row && purchaseVersion(row)===key : packageKeyFor(record)===key);
}
function paymentTime(r) {
  return r.paidAt?new Date(r.paidAt).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"})+" IST":r.time || "";
}
function recentFirst(a,b) { return b.date.localeCompare(a.date) || paymentTime(b).localeCompare(paymentTime(a)) || (b.paidAt||0)-(a.paidAt||0); }
function campaignLabel(c) {
  const labels=[c.originalReceipt?.pkg,c.pkg].filter(Boolean);
  return labels.length?[...new Set(labels)].join(" · ")+" · ":"";
}
function renewalRates(p) {
  if(p.renewals) return p.renewals;
  const factor=({"Home Banner":1.3,"In-App Feed Card":1.15}[p.slot] || 1)*(p.apps.length===2?1.25:1);
  return [7,14,30].map((days,i)=>({days,base:p.days===days && p.base?p.base:Math.round([100,180,300][i]*factor)*100}));
}
function renewalKey(c) {return c.slot+" · "+packAudience(c)}
function renewalOptions(c) {
  const current=farmlandPackages.find(p=>p.key===packageKeyFor(c));
  const rates=current?renewalRates(current):legacyRates[renewalKey(c)] || renewalRates({slot:c.slot,apps:c.apps});
  return rates.map(({days,base})=>({pkg:days+"-day renewal",days,base,apps:c.apps,slot:c.slot,key:packageKeyFor(c)}));
}

// A pending review does not reserve inventory. Project the delay if those requests launch first.
function firstOpening(r,days=r.days) {
  const quote=paidInvoices.find(p=>p.invoice===r.invoice && p.estimated);
  return availablePeriod(r,days,quote?.start);
}
function requestOpening(r) {
  const period=firstOpening(r);
  const reserved=availablePeriod(r,r.days).shifted;
  const competing=Boolean(queueWarning(r,r.days,true));
  const conflict=reserved || competing;
  const label=[reserved?"Placement busy":null,competing?"Competing requests":null,period.start>TODAY_ISO?"Next opening":"Available now"].filter(Boolean).join(" · ");
  return {period,label,conflict,line:`<small class="slot-note ${conflict?"busy":""}">${label} · ${displayDate(period.start)}</small>`};
}
// Simulate approvals without changing reservations. A later selected start can clear contention.
function queueWarning(item,days,admin=false,compact=false,selected="",links=false) {
  const others=PROMO_REQUESTS.filter(r=>r.invoice!==item.invoice && r.slot===item.slot &&
    r.apps.some(a=>item.apps.includes(a)) && r.payStatus==="Paid");
  if(!others.length) return "";
  const order=(a,b)=>submitted(a).key.localeCompare(submitted(b).key) ||
    (a.submittedAt||0)-(b.submittedAt||0) || PROMO_REQUESTS.indexOf(b)-PROMO_REQUESTS.indexOf(a);
  others.sort(order);
  const start=selected || firstOpening(item,days).start;
  const baseline=availablePeriod(item,days,start);
  const holds=[];
  for(const r of others) {
    const run=availablePeriod(r,r.days,firstOpening(r).start,holds);
    holds.push({...r,status:"Scheduled",startDate:run.start,endDate:run.end});
  }
  const projected=availablePeriod(item,days,start,holds);
  if(projected.start<=baseline.start) return "";
  const count=others.length+" paid request"+(others.length===1?"":"s")+" in review";
  if(compact) return `<span class="queue-risk">${count} · Possible start ${displayDate(projected.start)}</span>`;
  const warning=`<small class="pack-warning">${count} for this placement. If approved first, ${admin?"the":"your"} start could move to ${displayDate(projected.start)}.</small>`;
  if(!links) return warning;
  const queue=[item,...others].sort(order);
  const hold={...item,status:"Scheduled",startDate:baseline.start,endDate:baseline.end};
  return warning+`<small>Submission order · No automatic priority</small>`+queue.map((r,i)=>{
    const name=htmlText(r.property)+" · "+htmlText(r.id);
    if(r===item) return `<b>${i+1}. ${name} (selected)</b>`;
    const next=availablePeriod(r,r.days,firstOpening(r).start,[hold]);
    return `<button type="button" class="queue-peer" data-peer="${htmlText(r.id)}">${i+1}. ${name} ↗<small>If you approve the selected request first, this can start ${displayDate(next.start)}.</small></button>`;
  }).join("");
}

function packageStats(from="",to=TODAY_ISO,includeEarlier=false,byVersion=false) {
  const catalog=byVersion?catalogVersions():[...farmlandPackages];
  if(includeEarlier) catalog.push({key:"legacy",pkg:"Earlier plans"});
  const invoices=billingRows();
  if(byVersion) for(const p of farmlandPackages) {
    if(invoices.some(r=>r.record==="Invoice" && purchaseVersion(r,catalog)===p.key+"@unknown")) {
      catalog.push({...p,filterKey:p.key+"@unknown",archived:true,label:p.pkg+" · unversioned"});
    }
  }
  const groups=catalog.map(p=>({...p,sales:0,fee:0,active:0,runs:0,spend:0,viewsNum:0,tapsNum:0,inquiries:0,expired:0,renewed:0,refunds:0,refundValue:0,pending:0,waiting:0,scheduled:0,renewalFee:0}));
  const campaigns=new Map(campaignHistory().filter(c=>c.status!=="Draft").map(c=>[c.invoice,c]));
  for(const row of invoices) {
    if(row.record!=="Invoice" || row.date<from || row.date>to) continue;
    const key=byVersion?purchaseVersion(row,catalog):packageKeyFor(row);
    const group=groups.find(g=>(g.filterKey || g.key)===key);
    if(!group) continue;
    if(row.refund?.refundStatus==="Refunded") {
      group.refunds++;group.refundValue+=row.fee;continue;
    }
    group.sales++;
    group.fee+=row.fee;
    const c=campaigns.get(row.invoice);
    if(!c) {
      if(row.refund) group.pending++; else group.waiting++;
      continue;
    }
    if(["Live","Expiring Soon"].includes(c.status)) group.active++;
    const runs=campaignRuns(c);
    const first=runs[0];
    if(first.endDate<TODAY_ISO) group.expired++;
    if(runs.length>1) {
      group.renewed++;
      group.renewalFee+=packSum(runs.slice(1),"fee");
    }
    if(first.startDate>TODAY_ISO) {group.scheduled++;continue;}
    if(!first.stats) continue;
    group.runs++;group.spend+=row.fee;
    for(const key of ["viewsNum","tapsNum","inquiries"]) group[key]+=first.stats[key];
  }
  return groups;
}
function packageState(g) {
  if(!g.sales) return g.refunds?"Refunded":"No sales";
  const missing=g.sales-g.runs-g.pending-g.waiting-g.scheduled;
  return [g.runs+" of "+g.sales+" measured",g.pending && g.pending+" refund pending",g.waiting && g.waiting+" in review",g.scheduled && g.scheduled+" scheduled",missing && missing+" unavailable"].filter(Boolean).join(" · ");
}
let showAllPackages=false;
function packPeriod(prefix="pack") {
  const range=packEl(prefix+"-range").value;
  packEl(prefix+"-custom").hidden=range!=="custom";
  const start=packEl(prefix+"-from"),end=packEl(prefix+"-to");
  start.max=end.max=TODAY_ISO;
  const from=start.value,to=end.value;
  const valid=range!=="custom" || Boolean(from && to && to>=from && to<=TODAY_ISO);
  start.setAttribute("aria-invalid",String(!valid && (!from || from>TODAY_ISO)));
  end.setAttribute("aria-invalid",String(!valid && (!to || to<from || to>TODAY_ISO)));
  if(!valid) return null;
  if(range==="custom") return [from,to];
  return [range?shiftIso(TODAY_ISO,1-Number(range)):"",TODAY_ISO];
}
function storePeriod(prefix) {
  const values=["range","from","to"].map(s=>packEl(prefix+"-"+s).value);
  try { sessionStorage.setItem("glc-period-"+prefix,JSON.stringify(values)); } catch {}
}
function setPeriod(prefix,values) {
  ["range","from","to"].forEach((s,i)=>packEl(prefix+"-"+s).value=values[i] || "");
  storePeriod(prefix);
}
function dateError() {return "Choose a start date and an end date on or after it, through "+displayDate(TODAY_ISO)+".";}
const packDonutPalette=["#b8d327","#3d4a0d","#7a951c","#dce994","#537465","#ad7737"];
function packRoundPcts(values) {
  const sum=values.reduce((a,b)=>a+b,0);
  if(!sum) return values.map(()=>0);
  const raw=values.map((v,i)=>{const e=(v/sum)*100;return {i,floor:Math.floor(e),rem:e-Math.floor(e)};});
  let diff=100-raw.reduce((s,r)=>s+r.floor,0);
  [...raw].sort((a,b)=>b.rem-a.rem).forEach((r,k)=>{if(k<diff) r.floor+=1;});
  return raw.sort((a,b)=>a.i-b.i).map(r=>r.floor);
}
function buildPackDonutSVG(pcts, colors, ariaLabel) {
  const cx=133,cy=133,rOut=123,rIn=76;
  const active=pcts.map((p,i)=>({p,color:colors[i]})).filter(x=>x.p>0);
  const sum=active.reduce((s,x)=>s+x.p,0);
  let paths="";
  if(sum<=0) {
    paths=`<circle cx="${cx}" cy="${cy}" r="${(rOut+rIn)/2}" stroke="#e9ece6" stroke-width="${rOut-rIn}" fill="none" />`;
  } else if(active.length===1) {
    paths=`<circle cx="${cx}" cy="${cy}" r="${(rOut+rIn)/2}" stroke="${active[0].color}" stroke-width="${rOut-rIn}" fill="none" />`;
  } else {
    const maxIdx=active.reduce((bi,x,i)=>x.p>active[bi].p?i:bi,0);
    const maxSweep=(active[maxIdx].p/sum)*360;
    const sweepBefore=active.slice(0,maxIdx).reduce((s,x)=>s+(x.p/sum)*360,0);
    let angle=180-maxSweep/2-sweepBefore;
    const gap=3.8;
    const arcFn=window.roundedDonutArcPath;
    paths=active.map(seg=>{
      const sweep=(seg.p/sum)*360;
      const d=arcFn?arcFn(cx,cy,rIn,rOut,angle+gap/2,angle+sweep-gap/2,11):"";
      angle+=sweep;
      return d?`<path d="${d}" fill="${seg.color}" />`:"";
    }).join("");
  }
  return `<svg class="donut-svg" width="266" height="266" viewBox="0 0 266 266" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${htmlText(ariaLabel)}">
    <rect x="0.64" y="0.64" width="264.72" height="264.72" rx="132.36" stroke="black" stroke-opacity="0.16" stroke-width="1.28"/>
    <rect x="66.5" y="66.5" width="133" height="133" rx="66.5" fill="#3D4A0D" fill-opacity="0.08"/>
    ${paths}
  </svg>`;
}
function renderPackagePerformance() {
  const target=packEl("package-results"), period=packPeriod();
  packEl("pack-report-link").disabled=!period;
  const metric=packEl("package-metric").value;
  const outcomes=["inquiries","tapsNum"].includes(metric);
  packEl("package-views").querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.metric==="inquiries")===outcomes)));
  if(!period) {target.textContent=dateError();return;}
  const groups=packageStats(...period,false,true).filter(g=>(!g.archived && !g.disabled) || g.sales || g.refunds);
  if(!groups.length) {target.textContent="No offers on sale or purchases in this period.";return;}
  if(outcomes && !packSum(groups,"runs")) {
    target.innerHTML=`<div class="report-empty"><strong>No measured runs yet</strong><p>${packSum(groups,"sales")?"Clicks and leads appear once delivery starts.":"No purchases in this period."}</p></div>`+
      groups.filter(g=>g.sales).map(g=>`<button class="recent-receipt" data-open-pack="${g.filterKey}">${htmlText(g.label)} ↗<small>${packageState(g)}</small></button>`).join("");
    return;
  }
  const total=packSum(groups,metric);
  const format=n=>metric==="fee"?money(n):n.toLocaleString("en-IN");
  const title={fee:"Revenue from first sales",sales:"Packages sold",tapsNum:"Recorded clicks",inquiries:"Recorded leads"}[metric];
  const shortLabel={fee:"First sales",sales:"Packages sold",tapsNum:"Clicks",inquiries:"Leads"}[metric];
  const ranked=groups.sort((a,b)=>b[metric]-a[metric] || b.sales-a.sales);
  const pcts=packRoundPcts(ranked.map(g=>Math.max(0,g[metric]||0)));
  const sliceColors=ranked.map((_,i)=>packDonutPalette[i%packDonutPalette.length]);
  const visible=showAllPackages?ranked:ranked.slice(0,3);
  const hasAnyValue=total>0;
  target.innerHTML=`<div class="donut-visual package-donut-wrap">
      <div id="pack-donut-svg-host">${buildPackDonutSVG(pcts,sliceColors,"Packages breakdown by "+shortLabel.toLowerCase())}</div>
      <div class="donut-center-text package-total">
        <span class="donut-label">${shortLabel}</span>
        <strong class="donut-total">${outcomes&&!packSum(groups,"runs")?"—":format(total)}</strong>
      </div>
    </div>
    <div class="delivery-status" title="${title}">${packSum(groups,"runs")} of ${packSum(groups,"sales")} first runs measured${packSum(groups,"waiting")?" · "+packSum(groups,"waiting")+" in review":""}</div>
    <div class="donut-legend pack-rows" id="pack-donut-legend">${visible.map((g,i)=>`
    <button class="package-line legend-item" title="${htmlText(packTerms(g))} · View campaigns" data-open-pack="${g.filterKey}">
      <span class="legend-dot" style="background:${sliceColors[i]};"></span>
      <span class="legend-name"><strong>${htmlText(g.label)} ↗</strong><small>${[metric!=="sales"&&g.sales>0&&g.sales+" sold",metric!=="fee"&&money(g.fee),metric!=="inquiries"&&g.runs&&g.inquiries+" leads",packageState(g)].filter(Boolean).join(" · ")}</small></span>
      <span class="legend-amount">${outcomes&&!g.runs?"—":format(g[metric])}</span>
      <strong class="legend-pct">${hasAnyValue?pcts[i]+"%":"0%"}</strong>
    </button>`).join("")}</div>
    ${groups.length>3?`<button id="all-packages" class="btn-outline-pill" aria-expanded="${showAllPackages}">${showAllPackages?"Show top 3":"View all "+groups.length+" packages"}</button>`:""}
    <small>By purchase date · First runs only. Results to date. Completed refunds excluded.</small>`;
  if(packEl("all-packages")) packEl("all-packages").onclick=()=>{
    showAllPackages=!showAllPackages;renderPackagePerformance();packEl("all-packages").focus({preventScroll:true});
  };
  if(typeof window.animatePackDonut==="function") window.animatePackDonut();
}
function receiptBreakdown(rows) {
  const segment=(name,list)=>`<div><dt>${name} (${list.length})</dt><dd>${money(packSum(list,"fee"))}</dd></div>`;
  const pending=rows.filter(r=>r.refund?.refundStatus==="Refund Pending");
  return `<dl class="cash-lines">${segment("Gross",rows)}${segment("Refunded",rows.filter(r=>r.refund?.refundStatus==="Refunded"))}</dl>
    ${pending.length?`<button class="btn-outline-pill" data-pack-page="rejected">Review ${pending.length} pending · ${money(packSum(pending,"fee"))} ↗</button>`:""}
    <details><summary>Payment breakdown</summary><dl class="cash-lines">${["Invoice","Extension","Adjustment"].map((type,i)=>segment(["Purchases","Renewals","Adjustments"][i],rows.filter(r=>r.record===type))).join("")}</dl></details>`;
}
function deliveredDays(run) {
  if(run.pausedDays==null) return null;
  return Math.max(0,packDays(run.startDate,run.endDate<TODAY_ISO?run.endDate:TODAY_ISO)-run.pausedDays);
}
function campaignPackageInfo(c) {
  if(c.status==="Draft" || c.payStatus!=="Paid") return "";
  const runs=campaignRuns(c), total=runs.reduce((n,r)=>n+packDays(r.startDate,r.endDate),0);
  const current=runs.at(-1),delivered=deliveredDays(current);
  const state=c.status==="Ended"?(c.declinedInvoice===(c.termInvoice||c.invoice)?"Declined":"Awaiting decision"):runs.length>1?"Renewed":c.status;
  const invoices=new Map(billingRows().map(r=>[r.invoice,r]));
  const original=invoices.get(c.invoice);
  const version=original && purchaseVersion(original);
  const peers=campaignHistory().filter(other=>other!==c && other.status!=="Draft" && original &&
    version!=="legacy" && !version.endsWith("@unknown") && invoices.has(other.invoice) && purchaseVersion(invoices.get(other.invoice))===version)
    .map(other=>campaignRuns(other)[0]).filter(r=>r.endDate<TODAY_ISO && r.stats && deliveredDays(r)>0);
  const benchmark=peers.length?(peers.reduce((n,r)=>n+r.stats.inquiries,0)/peers.reduce((n,r)=>n+deliveredDays(r),0)).toFixed(2):null;
  const measured=runs[0].endDate<TODAY_ISO && runs[0].stats && deliveredDays(runs[0])>0;
  return `<div class="pack-history"><b>${htmlText(c.originalReceipt?.pkg || c.pkg || "Earlier plan")} · ${state}</b>
    <small>${dayCount(packDays(c.startDate,c.endDate))} reserved · ${delivered===null?"Pause and delivery unknown":current.pausedDays+" paused · "+delivered+" active"}</small>
    <details><summary>${runs.length-1} renewals · ${dayCount(total)} booked · ${money(packSum(runs,"fee"))}</summary>
    ${runs.map((r,i)=>`<p>${i?"Renewal "+i:"Original"} · ${displayDate(r.startDate)} – ${displayDate(r.endDate)}<br>${money(r.fee)} · ${r.startDate>TODAY_ISO?"Scheduled":r.stats?r.stats.tapsNum+" clicks · "+r.stats.inquiries+" leads":"Data unavailable"}</p>`).join("")}
    <small>${benchmark && measured?"Leads per active day · "+(runs[0].stats.inquiries/deliveredDays(runs[0])).toFixed(2)+" on the first run vs "+benchmark+" across "+peers.length+" completed first runs on this version.":"Comparison requires completed first runs on the same version with known active days."}</small></details></div>`;
}
function resetPackageFilters() {
  for(const id of ["camp-package","review-package","pack-range","pack-from","pack-to"]) packEl(id).value="";
  packEl("package-metric").value="fee";
  showAllPackages=false;
  for(const prefix of ["pack","report"]) setPeriod(prefix,[]);
  for(const id of ["camp-package","review-package"]) setDrill(id,null);
}
function refreshPackageViews() {
  for(const id of ["camp-package","review-package"]) {
    const el=packEl(id), saved=el.value;
    el.innerHTML='<option value="">All packages</option>'+farmlandPackages.map(p=>`<option value="${p.key}">${htmlText(p.pkg)}</option>`).join("")+'<option value="legacy">Earlier plans</option>';
    for(const version of packageStats("",TODAY_ISO,false,true)) {
      if(version.key!==version.filterKey) el.add(new Option(version.label,version.filterKey));
    }
    el.value=[...el.options].some(o=>o.value===saved)?saved:"";
  }
  for(const id of ["pack-from","pack-to"]) packEl(id).max=TODAY_ISO;
  renderPackagePerformance();
  const rows=netRows(), groups=packageStats(), fees=packSum(groups,"fee");
  const renewals=packSum(rows.filter(r=>r.record==="Extension"),"fee");
  const campaigns=campaignHistory().filter(c=>c.status!=="Draft"&&c.payStatus==="Paid");
  const expired=campaigns.filter(c=>campaignRuns(c)[0].endDate<TODAY_ISO);
  const renewed=expired.filter(c=>c.previousRuns?.length);
  const upcoming=CAMPAIGNS.filter(expiresThisWeek);
  const refunds=billingRows().filter(r=>r.refund?.refundStatus==="Refund Pending");
  packEl("pack-sold").textContent=packSum(groups,"sales");
  packEl("pack-sold-note").textContent=money(fees)+" in sales";
  packEl("pack-rate").textContent=packPct(renewed.length,expired.length);
  packEl("pack-rate-note").textContent=renewed.length+" of "+expired.length+" expired";
  packEl("pack-other").textContent=money(packSum(rows,"fee")-fees-renewals)+" other revenue";
  packEl("pack-refunds").textContent=money(packSum(refunds,"fee"))+" pending refunds";
  packEl("pack-refund-count").textContent=refunds.length+" awaiting confirmation";
  const section=(title,list)=>`<section><h3>${title}</h3>${list.join("") || "<p>None</p>"}</section>`;
  packEl("pack-operations").innerHTML=section("Expiring in 7 days",upcoming.map(c=>`<p>${htmlText(c.name)} · ${displayDate(c.endDate)}</p>`))+
    section("Earliest openings",farmlandPackages.filter(p=>!p.disabled).map(p=>`<p>${htmlText(p.pkg)} · ${displayDate(availablePeriod(p,p.days).start)}</p>`))+
    section("Recent payments",billingRows().sort(recentFirst).slice(0,4).map(r=>`<button class="recent-receipt" data-recent="${htmlText(r.invoice)}">${htmlText(r.name)} · ${money(r.fee)} ↗<small>${r.record==="Extension"?"Renewal":r.record} · ${htmlText(r.refund?.refundStatus || "Paid")} · ${displayDate(r.date)} ${htmlText(paymentTime(r))}</small></button>`));
  if(pageState.currentPage==="packages") renderCatalog();
  if(pageState.currentPage==="reports") renderPackageReport();
}


function packPreview(p) {
  const shape={"Featured Listing":"listing","In-App Feed Card":"feed","Home Banner":"banner"}[p.slot];
  return `<span class="slot-sketch ${shape}" aria-hidden="true"><i></i><i></i><i></i></span>`;
}
const ratesText=rates=>rates.map(r=>r.days+"d "+money(packMoney(r.base))).join(" · ");
function legacyTargets() {
  return [...new Map(campaignHistory().filter(c=>c.payStatus==="Paid" && packageKeyFor(c)==="legacy")
    .map(c=>[renewalKey(c),c])).values()];
}
function changeRecord(action) {
  return {action,at:new Date().toISOString(),by:[adminProfile.first,adminProfile.last].join(" ")};
}
function changeLine(h) {
  if(!h.at) return "Earlier record · time and reviewer unavailable";
  const time=new Date(h.at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"medium"});
  return htmlText(time+" IST · "+h.by+" · "+h.action);
}
function renderCatalog() {
  const feedback=packEl("catalog-feedback");
  feedback.replaceChildren();
  packEl("catalog-grid").before(feedback);
  const groups=packageStats();
  const versions=packageStats("",TODAY_ISO,false,true);
  packEl("catalog-sub").textContent=groups.filter(p=>!p.disabled).length+" available for new purchases · Prices include GST";
  packEl("catalog-grid").innerHTML=groups.map(p=>{
    const opening=availablePeriod(p,p.days);
    const current=versions.find(g=>g.key===p.key && !g.archived);
    const last=!p.disabled && groups.filter(g=>!g.disabled).length===1;
    return `<article class="pack-block pack-product" style="--pack:${p.color}">
      <header>${packPreview(p)}<div><small>${p.disabled?"Off sale":"On sale"} · ${dayCount(p.days)}</small><h2>${htmlText(p.pkg)}</h2></div></header>
      <p>${htmlText(p.benefit)}</p>
      <strong>${money(packMoney(p.base))}</strong>
      <p>${htmlText(p.slot)} · ${packAudience(p)}</p>
      <div class="pack-opening">Earliest run · ${displayDate(opening.start)} – ${displayDate(opening.end)}${queueWarning(p,p.days,true)}</div>
      <small>Version ${versionOf(p)} · Lifetime results for this offer</small>
      <dl>${[["Sold",current.sales],["Active",current.active],["Revenue",money(current.fee)],["Leads",current.runs?current.inquiries:"—"]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
      ${p.history?.length?`<details><summary>All versions · ${p.sales} sold · ${money(p.fee)}</summary>${versions.filter(g=>g.key===p.key).map(g=>`<button class="recent-receipt" data-open-pack="${g.filterKey}">${htmlText(g.label)} · ${g.sales} sold · ${money(g.fee)} ↗</button>`).join("")}</details>`:""}
      <details><summary>Renewals &amp; price history</summary><p>Current renewals · ${ratesText(renewalRates(p))}</p>
      <p>Current · ${displayDate(p.updated || "2026-12-23")} · ${money(packMoney(p.base))}</p>
      ${(p.changes||[]).map(h=>`<p>${changeLine(h)}</p>`).join("")}
      ${(p.history||[]).map(h=>`<p>${displayDate(h.updated || "2026-12-23")} · ${htmlText(h.pkg)} · ${money(packMoney(h.base))}<br>${htmlText(packTerms(h))}<br>${ratesText(renewalRates(h))}</p>`).join("")}</details>
      <small class="${last?"pack-warning":""}">${last?"Last package on sale. Disabling stops all new purchases.":p.disabled?"Off sale. Enable to accept purchases.":"Disable stops new purchases only."} Existing renewals remain available.</small>
      <footer><button class="btn-olive-pill" data-edit-pack="${p.key}">Edit</button>
      <button class="btn-outline-pill" data-toggle-pack="${p.key}">${p.disabled?"Enable":"Disable"}</button>
      <button class="link-btn" data-open-pack="${current.filterKey}">Campaigns ↗</button></footer>
    </article>`;
  }).join("");
  packEl("legacy-rates").innerHTML=`<h2>Earlier plans</h2><p>Renewal prices for campaigns purchased before packages. Disabling a package stops new sales only. Existing advertisers can still renew their approved placement.</p>`+
    legacyTargets().map((c,i)=>`<div class="pack-header"><p><b>${htmlText(renewalKey(c))}</b><br>${ratesText(renewalOptions(c))}</p><button class="btn-outline-pill" data-legacy-rate="${i}">Edit renewals</button></div>${legacyRates[renewalKey(c)+" history"]?`<details><summary>Previous renewal prices</summary>${legacyRates[renewalKey(c)+" history"].map(h=>`<p>${changeLine(h)}<br>Previous · ${ratesText(h.rates)}</p>`).join("")}</details>`:""}`).join("");
}
function saveCatalog(next,rates=legacyRates) {
  const original=farmlandPackages,previous=legacyRates;
  farmlandPackages=next;legacyRates=rates;
  if(!window.persistState()) {
    farmlandPackages=original;legacyRates=previous;
    return false;
  }
  refreshPackageViews();
  return true;
}
function editCatalog(plan,legacy) {
  const dialog=packEl("catalog-dialog"),form=packEl("pack-form");
  const p=plan || {pkg:"",benefit:"",apps:["User App"],slot:"Featured Listing",days:7,base:10000};
  const options=(items,value)=>items.map(v=>`<option ${v===value?"selected":""}>${v}</option>`).join("");
  const rates=legacy?renewalOptions(legacy):renewalRates(p);
  const numeric=(name,value,max=99999999)=>`<input required type="number" name="${name}" min="1" step="1" max="${max}" value="${value}">`;
  form.innerHTML=`<h2 id="pack-heading">${legacy?"Earlier plan renewals":plan?"Edit package":"Create package"}</h2>
    ${legacy?`<p>${htmlText(renewalKey(legacy))}</p>`:`
      <label>Package name<input name="pkg" maxlength="44" required value="${htmlText(p.pkg)}"></label>
      <label>Best suited for<input name="benefit" maxlength="100" required value="${htmlText(p.benefit)}"></label>
      <div class="pack-pair"><label>Placement<select name="slot">${options(defaultPackages.map(d=>d.slot),p.slot)}</select></label>
      <label>Audience<select name="audience">${options(["User App","Agent App","Both apps"],packAudience(p))}</select></label>
      <label>Paid days${numeric("days",p.days,365)}</label><label>Base price (₹)${numeric("base",p.base)}</label></div>
      <output id="pack-tax"></output>`}
    <fieldset><legend>Renewal prices before GST (₹)</legend>
    ${rates.map(r=>`<label>${r.days} days${numeric("rate"+r.days,r.base)}<small data-rate="${r.days}"></small></label>`).join("")}</fieldset>
    <small>These rates apply to future payments. New price differences of 25% or more require review. Renewals keep the originally approved placement and audience, even if the package changes.</small>
    <div id="pack-preview" aria-live="polite"></div>
    <label id="confirm-terms" hidden><input type="checkbox" name="confirm"> I reviewed the targeting and price differences for this offer.</label>
    <p id="pack-error" role="alert"></p>
    <footer><button type="button" class="btn-outline-pill">Cancel</button><button type="submit" class="btn-olive-pill">Save changes</button></footer>`;
  form.querySelector('[type="button"]').onclick=()=>dialog.close();
  const acknowledgement=form.elements.confirm;
  let contradictory=false;
  form.oninput=event=>{
    if(event?.target===acknowledgement) return;
    acknowledgement.checked=false;
    const input=form.elements;
    const days=Number(input.days?.value),base=Number(input.base?.value);
    const audience=input.audience?.value;
    const targeting=!legacy && (input.slot.value!==p.slot || audience!==packAudience(p));
    const copy=!legacy?(input.pkg.value+" "+input.benefit.value).toLowerCase():"";
    contradictory=!legacy && ((audience!=="Both apps" && /both (apps|home screens)|buyers and agents|users and agents/.test(copy)) ||
      (audience==="User App" && /agent app|reach agents/.test(copy)) ||
      (audience==="Agent App" && /user app|reach buyers/.test(copy)));
    const warnings=[];
    let equivalent="";
    form.querySelectorAll("[data-rate]").forEach(s=>{
      const n=Number(s.dataset.rate),amount=Number(input["rate"+n].value);
      s.textContent=amount?money(packMoney(amount))+" incl. GST":"";
      if(!amount) return;
      const earlier=rates.find(rate=>rate.days===n).base;
      const comparisons=[];
      const changed=!plan || amount!==earlier || base!==p.base || days!==p.days;
      if(!legacy && n===days && base) {
        if(changed) comparisons.push(["purchase",base]);
        equivalent="Purchase "+money(packMoney(base))+" · Same-duration renewal "+money(packMoney(amount));
      }
      if(!legacy && changed && days>0 && n!==days && base>0) {
        const daily=base/days, renewalDaily=amount/n;
        const delta=(renewalDaily/daily-1)*100;
        if(Math.abs(delta)>=25) {
          const dailyPrice=value=>money(packMoney(value));
          warnings.push(dayCount(n)+" renewal · "+dailyPrice(renewalDaily)+"/day vs "+dailyPrice(daily)+"/day at purchase ("+(delta>0?"+":"")+Math.round(delta)+"% incl. GST)");
        }
      }
      if((legacy || plan) && amount!==earlier) comparisons.push(["prior rate",earlier]);
      for(const [name,value] of comparisons) {
        const diff=(amount/value-1)*100;
        if(Math.abs(diff)>=25) warnings.push(dayCount(n)+" · "+name+" "+money(packMoney(value))+" → renewal "+money(packMoney(amount))+" ("+(diff>0?"+":"")+Math.round(diff)+"%)");
      }
    });
    if(!legacy) packEl("pack-tax").textContent=money(packMoney(base))+" including 18% GST";
    const preview=legacy?"":`<strong>${htmlText(input.pkg.value || "Advertiser preview")}</strong><br>${dayCount(days)} · ${htmlText(input.slot.value)} · ${htmlText(audience)}<br>${htmlText(input.benefit.value)}`;
    packEl("pack-preview").innerHTML=preview+(equivalent?`<small>${equivalent}</small>`:"")+warnings.map(t=>`<small class="pack-warning">${t}</small>`).join("")+
      (contradictory?'<small class="pack-warning">The package name or description conflicts with this audience. Update the wording.</small>':"");
    packEl("confirm-terms").hidden=!(targeting || warnings.length);
    acknowledgement.required=targeting || Boolean(warnings.length);
    packEl("pack-error").textContent="";
  };
  form.oninput();
  form.onsubmit=e=>{
    e.preventDefault();
    const error=packEl("pack-error"), data=Object.fromEntries(new FormData(form));
    if(contradictory) {error.textContent="Resolve the audience conflict before saving.";return;}
    const renewals=rates.map(r=>({days:r.days,base:Number(data["rate"+r.days])}));
    let ok;
    if(legacy) {
      const previous=legacyRates[renewalKey(legacy)];
      const history=legacyRates[renewalKey(legacy)+" history"] || [];
      ok=saveCatalog(farmlandPackages,{...legacyRates,[renewalKey(legacy)]:renewals,
        [renewalKey(legacy)+" history"]:[{...changeRecord("Renewal prices changed"),date:TODAY_ISO,rates:previous || rates},...history]});
    }
    else {
      const pkg=data.pkg.trim(),benefit=data.benefit.trim();
      if(!pkg || !benefit || farmlandPackages.some(other=>other!==plan && other.pkg.toLowerCase()===pkg.toLowerCase())) {
        error.textContent="Enter a unique name and a description.";return;
      }
      const {history=[],changes=[],...snapshot}=p;
      const next={...snapshot,key:p.key || "plan-"+Date.now().toString(36)+"-"+crypto.getRandomValues(new Uint32Array(1))[0].toString(36),pkg,benefit,slot:data.slot,
        color:p.color || packColors[farmlandPackages.length%packColors.length],
        apps:data.audience==="Both apps"?["User App","Agent App"]:[data.audience],
        days:Number(data.days),base:Number(data.base),updated:TODAY_ISO,renewals,history:plan?[snapshot,...history]:[]};
      const fields={pkg:"Name",benefit:"Description",slot:"Placement",apps:"Audience",days:"Duration",base:"Base price"};
      const changed=Object.entries(fields).filter(([k])=>String(p[k])!==String(next[k])).map(([k,label])=>label+" "+p[k]+" → "+next[k]);
      for(const rate of renewals) {
        const old=rates.find(r=>r.days===rate.days);
        if(rate.base!==old.base) changed.push(dayCount(rate.days)+" renewal "+money(old.base)+" → "+money(rate.base));
      }
      if(plan && !changed.length) {dialog.close();return;}
      next.version=plan?versionOf(p)+1:1;
      next.changes=[changeRecord("v"+next.version+" · "+(plan?changed.join(" · "):"Created")), ...changes];
      ok=saveCatalog(plan?farmlandPackages.map(item=>item===plan?next:item):[...farmlandPackages,next]);
    }
    if(ok) {dialog.close();window.showToast("Package settings saved");}
    else error.textContent="Could not save. Check storage or reload to see newer changes.";
  };
  dialog.showModal();
}

function inventoryUsage(){
  const rows=[];
  for(const slot of defaultPackages.map(p=>p.slot)) for(const app of ["User App","Agent App"]) {
    const dates=new Set();
    for(const c of campaignHistory()) {
      if(c.status==="Draft" || c.slot!==slot || !c.apps.includes(app)) continue;
      for(const run of campaignRuns(c)) {
        for(let i=0;i<30;i++) {
          const date=shiftIso(TODAY_ISO,-i);
          if(run.startDate<=date && date<=run.endDate) dates.add(date);
        }
      }
    }
    rows.push([slot,app,dates.size,packPct(dates.size,30)]);
  }
  return rows;
}
let reportView="Sales";
const reportColumns={
  Sales:[0,1,2,3,4,5,15,16],
  Performance:[0,6,7,8,9,10],
  Renewals:[0,11,12,13,14]
};
function renderPackageReport() {
  const period=packPeriod("report");
  if(!period) {packEl("pack-analysis").textContent=dateError();return;}
  const groups=packageStats(...period,true,true).filter(g=>!g.archived || g.sales || g.refunds);
  const payments=billingRows().filter(r=>r.record==="Extension" && inPeriod(r.date,period)).sort(recentFirst);
  const cash=[["Renewal paid","Invoice","Campaign","Amount ₹"],...payments.map(r=>[r.date,r.invoice,r.name,r.fee])];
  // Use the sold version. Earlier plans may combine different terms.
  const terms=g=>g.key==="legacy" || g.filterKey?.endsWith("@unknown")
    ? ["—","—","—"] : [dayCount(g.days),g.slot,packAudience(g)];
  const rows=[["Package","Sold","First sales ₹","Duration","Placement","Audience","Views","Clicks","Leads","Click → lead","Cost / lead ₹","Expired","Renewed","Renewal rate","Renewals ₹","Refunds","Refunded ₹"],
    ...groups.map(g=>[g.label || g.pkg,g.sales,g.fee,...terms(g),...["viewsNum","tapsNum","inquiries"].map(k=>g.runs?g[k]:"—"),packPct(g.inquiries,g.tapsNum),g.inquiries?Math.round(g.spend/g.inquiries):"—",g.expired,g.renewed,packPct(g.renewed,g.expired),g.renewalFee,g.refunds,g.refundValue])];
  const usage=[["Placement","Audience","Reserved days","Utilisation"],...inventoryUsage()];
  const table=([head,...data])=>`<div class="pack-scroll" tabindex="0"><table><thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${data.map(row=>`<tr>${row.map((v,i)=>i?`<td data-label="${htmlText(head[i])}">${htmlText(typeof v==="number"?v.toLocaleString("en-IN"):v)}</td>`:`<th scope="row">${htmlText(v)}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const label=period[0]?displayDate(period[0])+" – "+displayDate(period[1]):"Lifetime";
  const expired=packSum(groups,"expired"),renewed=packSum(groups,"renewed");
  const hasPurchases=groups.some(g=>g.sales || g.refunds);
  const results=hasPurchases?`
    <p>${expired?renewed+" of "+expired+" expired originals renewed at least once ("+packPct(renewed,expired)+").":"No completed first terms yet."} Results through ${displayDate(TODAY_ISO)}.</p>
    <div class="mode-switch" role="group" aria-label="Purchase metrics">${Object.keys(reportColumns).map(view=>`<button data-report-view="${view}" aria-pressed="${view===reportView}">${view}</button>`).join("")}</div>
    <div id="purchase-breakdown"></div>`:
    '<div class="report-empty"><strong>No purchases in this period</strong><p>Choose a wider purchase period to compare packages.</p><button class="link-btn" id="all-purchases">View lifetime purchases</button></div>';
  packEl("pack-analysis").innerHTML=`<div class="pack-header"><b>Purchases · ${label}</b><button class="btn-outline-pill" id="pack-export">Export CSV ↓</button></div>
  ${results}<h3>Renewal payments · ${label}</h3><p>By payment date · ${money(packSum(payments,"fee"))}</p>${payments.length?table(cash):"<p>No renewal payments in this period.</p>"}
  <section class="usage-period"><h3>Placement utilisation · ${displayDate(shiftIso(TODAY_ISO,-29))} – ${displayDate(TODAY_ISO)}</h3><p>Fixed last 30 days · Independent of purchase dates. Reserved days include pauses.</p>${table(usage)}</section>`;
  if(!hasPurchases) packEl("all-purchases").onclick=()=>{setPeriod("report",[]);renderPackageReport();};
  else {
    const buttons=packEl("pack-analysis").querySelectorAll("[data-report-view]");
    const draw=()=>{
      buttons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.reportView===reportView)));
      const columns=reportColumns[reportView];
      const [head,...records]=rows.map(row=>columns.map(i=>row[i]));
      const format=v=>htmlText(typeof v==="number"?v.toLocaleString("en-IN"):v);
      const cards=records.map(row=>{
        const primary=reportView==="Sales"?2:3;
        return `<details><summary>${format(row[0])} · ${head[primary]} ${format(row[primary])}</summary>
          <dl>${row.slice(1).map((v,i)=>`<div><dt>${head[i+1]}</dt><dd>${format(v)}</dd></div>`).join("")}</dl></details>`;
      }).join("");
      const note={Sales:"Sales exclude completed refunds.",Performance:"Measured first runs only. A dash means no data.",Renewals:"Renewals follow the original purchases through "+displayDate(TODAY_ISO)+"."};
      packEl("purchase-breakdown").innerHTML=`<p>${note[reportView]}</p>${table([head,...records])}<div class="purchase-cards">${cards}</div>`;
    };
    buttons.forEach(b=>b.onclick=()=>{reportView=b.dataset.reportView;draw();});
    draw();
  }
  packEl("pack-export").onclick=()=>window.downloadFile("packages-"+TODAY_ISO+".csv",
    [["Purchases",label,"Results through",TODAY_ISO],...rows,[],["Renewals by payment date",label],...cash,[],["Placement utilisation","Fixed last 30 days",shiftIso(TODAY_ISO,-29),TODAY_ISO],...usage].map(r=>r.map(csvCell).join(",")).join("\n"));
}
function openPackReport(lifetime=false) {
  if(!lifetime && !packPeriod()) return;
  const restore=packEl("restore-report-period");
  const previous=["range","from","to"].map(k=>packEl("report-"+k).value);
  if(lifetime && previous[0]) {
    restore.hidden=false;
    restore.onclick=()=>{
      setPeriod("report",previous);
      restore.hidden=true;
      reportView="Sales";
      renderPackageReport();
      packEl("report-range").focus();
    };
  } else if(!lifetime) restore.hidden=true;
  reportView=lifetime?"Renewals":"Sales";
  setPeriod("report",lifetime?[]:["range","from","to"].map(key=>packEl("pack-"+key).value));
  window.switchPage("reports");
  packEl("package-report").open=true;
}
packEl("new-pack").onclick=()=>editCatalog();
packEl("pack-report-link").onclick=()=>openPackReport();
packEl("review-package").onchange=()=>{pageState.selectedReqId=null;renderRequestsQueue()};
packEl("camp-package").onchange=()=>{pageState.selectedCampaignId=null;renderCampaignsPage()};
packEl("package-views").querySelectorAll("button").forEach(b=>b.onclick=()=>{
  packEl("package-metric").value=b.dataset.metric;
  showAllPackages=false;
  renderPackagePerformance();
});
packEl("package-metric").onchange=renderPackagePerformance;
for(const prefix of ["pack","report"]) {
  try {
    const saved=JSON.parse(sessionStorage.getItem("glc-period-"+prefix));
    if(Array.isArray(saved)) setPeriod(prefix,saved);
  } catch {}
  for(const part of ["range","from","to"]) packEl(prefix+"-"+part).oninput=()=>{
    if(part==="range") {
      if(!packEl(prefix+"-from").value) packEl(prefix+"-from").value=shiftIso(TODAY_ISO,-29);
      if(!packEl(prefix+"-to").value) packEl(prefix+"-to").value=TODAY_ISO;
    }
    storePeriod(prefix);
    if(prefix==="report") packEl("restore-report-period").hidden=true;
    if(prefix==="pack") renderPackagePerformance();else renderPackageReport();
  };
}
document.addEventListener("click",event=>{
  const receipt=event.target.closest("[data-recent]");
  if(receipt) return window.openInvoiceModal({invoice:receipt.dataset.recent});
  const btn=event.target.closest("[data-pack-page],[data-open-pack],[data-edit-pack],[data-toggle-pack],[data-legacy-rate]");
  if(!btn) return;
  const {packPage,openPack,editPack,togglePack,legacyRate}=btn.dataset;
  if(packPage==="reports") return openPackReport(true);
  if(packPage==="packages") return window.switchPage("packages");
  if(packPage) return window.switchPage("requests",{subtab:packPage,query:"",receiptType:packPage==="payment"?"other":""});
  if(openPack) {
    pageState.selectedCampaignId=null;
    applyCampaignFilters({...campaignFilters(),period:btn.closest("#package-results")?packPeriod():null,pack:openPack,query:"",status:"all",app:"all"});
    window.switchPage("campaigns");
    return;
  }
  if(legacyRate!==undefined) return editCatalog(null,legacyTargets()[Number(legacyRate)]);
  const plan=farmlandPackages.find(p=>p.key===(editPack || togglePack));
  if(editPack) return editCatalog(plan);
  if(saveCatalog(farmlandPackages.map(p=>p===plan?{...p,disabled:!p.disabled,changes:[changeRecord(p.disabled?"Enabled":"Disabled"),...(p.changes||[])]}:p))) {
    const focus=packEl("catalog-grid").querySelector(`[data-toggle-pack="${plan.key}"]`);
    focus?.focus();
    const feedback=packEl("catalog-feedback");
    focus?.closest("article").append(feedback);
    feedback.innerHTML=`${htmlText(plan.pkg)} · ${plan.disabled?"Enabled":"Disabled for new purchases"} <button class="btn-outline-pill">Undo</button>`;
    feedback.querySelector("button").onclick=()=>{
      const button=packEl("catalog-grid").querySelector(`[data-toggle-pack="${plan.key}"]`);
      if(button) button.click();
      if(farmlandPackages.find(p=>p.key===plan.key)?.disabled===plan.disabled) feedback.replaceChildren();
    };
    window.showToast(plan.disabled?"Package available":"New sales disabled. Existing purchases are unchanged.");
  }
});

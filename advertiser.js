// The demo keeps checkout local. The admin queue is updated only on success.
(() => {
  const dialog = document.getElementById("advertiser");
  const screen = document.getElementById("ad-screen");
  const el = id => document.getElementById(id);
  const plans = new Map([[7,10000],[14,18000],[30,30000]]);
  const slotFactor = {"Featured Listing":1,"In-App Feed Card":1.15,"Home Banner":1.3};
  const demoListings = [
    {
      property:"Moinabad Garden Plots", owner:"Neha Rao", initials:"NR", landId:"GLC-LAND-4250",
      phone:"+91 98XXX XXXXX", email:"neha@example.com", zone:"Hyderabad", creativeImg:"./assets/camp-hero.jpg",
      headline:"Garden plots near Moinabad", apps:["User App"], slot:"Featured Listing"
    },
    {
      property:"Kollur Villa Plots", owner:"Sravan Kumar", initials:"SK", landId:"GLC-LAND-4288",
      phone:"+91 99XXX XXXXX", email:"sravan@example.com", zone:"Hyderabad +50km", creativeImg:"./assets/camp-medchal.jpg",
      headline:"HMDA villa plots minutes from ORR", apps:["User App","Agent App"], slot:"Home Banner"
    },
  ];
  let listing;
  const esc = v => typeof window.htmlText === "function" ? window.htmlText(v) : String(v ?? "");
  function show(title, content) {
    screen.innerHTML = '<h2 id="ad-title" tabindex="-1"></h2>'+content;
    el("ad-title").textContent=title;
    if (!dialog.open) dialog.showModal();
    el("ad-title").focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  function button(text, action, primary=false) {
    const btn=document.createElement("button");
    btn.type="button";
    btn.className=primary?"ad-main":"ad-alt";
    btn.textContent=text;
    btn.onclick=action;
    screen.append(btn);
    return btn;
  }
  el("ad-close").onclick=()=>dialog.close();
  el("advertiser-demo").onclick=()=>{ listing=clone(demoListings[0]); home(); };
  function home() {
    show("My promotions",'<p>Choose a demo advertiser and listing to preview their experience.</p>');
    demoListings.forEach((dl, idx)=>{
      const req=PROMO_REQUESTS.find(r=>r.landId===dl.landId);
      const hasLive=CAMPAIGNS.some(c=>c.landId===dl.landId && c.status!=="Draft");
      if (hasLive) return;
      if (!req) button("Promote "+dl.property+" →",()=>{ listing=clone(dl); configure(null); },idx===0);
      else button(req.property+" · "+reviewStatus(req),()=>{
        const needsRev=req.status==="Changes Requested";
        show(req.property,`<p>Payment received · ${req.days} days · ${money(req.totalFee)} · ${esc(req.invoice)}</p>
          <p>${needsRev?"Changes requested by review team.":"Your promotion is under review."}</p>
          ${req.lastRevisionNote?`<p class="ad-rev-note">${esc(req.lastRevisionNote)}</p>`:""}
          ${needsRev?`<label>Updated headline<input type="text" id="ad-rev-headline" value="${esc(req.headline || "")}" /></label>`:""}`);
        if (needsRev) {
          button("Update & resubmit →",()=>{
            const val=el("ad-rev-headline").value.trim();
            if (!val) { el("ad-rev-headline").focus(); return; }
            req.headline=val;
            req.status="Under Review";
            req.lastRevisionNote="";
            req.timeline.unshift({time:displayDate(TODAY_ISO),head:"Revised & resubmitted",sub:val,active:true});
            if (!window.persistState()) return;
            window.pushNotification({title:"Revision submitted",tag:req.id,body:`${req.property} updated by ${req.owner}.`,nav:"requests",ref:req.id});
            refresh();
            home();
          },true);
        }
        button("Back to promotions",home);
      },idx===0 && !PROMO_REQUESTS.some(r=>r.landId===demoListings[0].landId));
    });
    for (const c of CAMPAIGNS.filter(c=>c.status!=="Draft" && c.payStatus==="Paid").sort((a,b)=>(b.status==="Ended")-(a.status==="Ended"))) {
      const row=button("",()=>results(c));
      row.className="ad-row";
      const img=document.createElement("img");
      img.alt="";
      img.src=c.hero;
      const info=document.createElement("span");
      info.textContent=c.name;
      const meta=document.createElement("small");
      meta.textContent=c.owner+" · "+(c.status==="Ended"?"Ended · View results":c.status);
      info.append(meta);
      row.append(img,info,"↗");
    }
  }
  function insights(c) {
    const runDays=Math.max(1,c.startDate && c.endDate ? Math.round((Date.parse(c.endDate)-Date.parse(c.startDate))/86400000)+1 : (c.paidDays || 7));
    const ctr=c.viewsNum?(100*c.tapsNum/c.viewsNum).toFixed(2)+"%":"No views";
    const c2l=c.tapsNum?(100*c.inquiries/c.tapsNum).toFixed(1)+"%":"—";
    const cpl=c.inquiries && c.fee?money(Math.round(c.fee/c.inquiries)):"—";
    const perDay=c.inquiries/runDays;
    const pace=perDay.toFixed(1)+"/day";
    const suggested=perDay>=2?30:perDay>=1?14:7;
    return {runDays,ctr,c2l,cpl,pace,suggested,hasLeads:c.inquiries>0};
  }
  function results(c) {
    const ended=c.status==="Ended";
    const m=insights(c);
    const invRef=c.termInvoice || c.invoice;
    const prevRuns=Array.isArray(c.previousRuns) && c.previousRuns.length
      ? `<p class="ad-meta-line">Previous run${c.previousRuns.length>1?"s":""}: ${c.previousRuns.map(r=>displayDate(r.startDate)+" – "+displayDate(r.endDate)).join(", ")}</p>` : "";
    show(c.name,`<p>${ended?"Prepaid period ended":"Current prepaid period"} · ${displayDate(c.startDate)} – ${displayDate(c.endDate)} (${m.runDays} days)</p>
      <p class="ad-meta-line">Latest receipt: ${esc(invRef)} · ${money(c.fee)}</p>${prevRuns}
      <div class="ad-results">${[["Views",c.viewsNum],["Clicks",c.tapsNum],["Leads",c.inquiries]].map(([k,n])=>`<div><strong>${n.toLocaleString("en-IN")}</strong>${k}</div>`).join("")}</div>
      <dl class="ad-insights"><div><dt>CTR</dt><dd>${m.ctr}</dd></div><div><dt>Click → Lead</dt><dd>${m.c2l}</dd></div><div><dt>Cost / Lead</dt><dd>${m.cpl}</dd></div><div><dt>Lead pace</dt><dd>${m.pace}</dd></div></dl>`);
    if (ended) {
      const basis=m.hasLeads
        ? `Based on your ${m.pace} lead pace (${m.cpl}/lead), a <strong>${m.suggested}-day</strong> extension is pre-selected.`
        : `No leads were recorded during this run — a shorter <strong>${m.suggested}-day</strong> extension is pre-selected.`;
      screen.insertAdjacentHTML("beforeend",`<h3>Would you like to extend?</h3><p>${basis} Your promotion stays off until you pay. No automatic charges or payment reminders.</p>`);
      button("Choose extra days →",()=>configure(c,m.suggested),true);
      button("No thanks",()=>dialog.close());
    } else {
      screen.insertAdjacentHTML("beforeend","<p>Once your prepaid days run out, you can review the results here and decide whether to extend.</p>");
      button("Back to promotions",home);
      button("Demo · Advance to "+displayDate(shiftIso(c.endDate,1)),()=>{
        show("Advance demo date?","<p>This moves the entire dashboard to the day after this campaign ends. Other campaigns may also end. Reset demo data to restore the original date.</p>");
        button("Advance demo date",()=>{
          const prior=TODAY_ISO;
          setDemoDate(shiftIso(c.endDate,1));
          window.syncDynamicCounts();
          if (!window.persistState()) {
            setDemoDate(prior);
            window.syncDynamicCounts();
            return results(c);
          }
          refresh();
          results(c);
        },true);
        button("Cancel",()=>results(c));
      });
    }
  }
  function schedule(c,days) {
    let start=TODAY_ISO;
    let end=shiftIso(start,days-1);
    let shifted=false;
    for (const other of [...CAMPAIGNS].sort((a,b)=>a.startDate.localeCompare(b.startDate))) {
      if (other===c || ["Ended","Draft"].includes(other.status) || other.slot!==c.slot ||
        !other.apps.some(a=>c.apps.includes(a)) || other.endDate<start || other.startDate>end) continue;
      start=shiftIso(other.endDate,1);
      end=shiftIso(start,days-1);
      shifted=true;
    }
    return {start,end,shifted};
  }
  function calcBase(days, item) {
    const exact=plans.get(days);
    const baseSingle=exact ?? Math.round((days*(days>=21?1000:days>=10?1286:1429))/100)*100;
    const sMult=slotFactor[item.slot] || 1;
    const aMult=item.apps.length===2?1.25:1;
    if (sMult===1 && aMult===1 && exact) return exact;
    return Math.round((baseSingle*sMult*aMult)/100)*100;
  }
  const price=(days,item)=>Math.round(calcBase(days,item)*1.18);
  function summary(days,item) {
    const base=calcBase(days,item), total=price(days,item);
    const sMult=slotFactor[item.slot] || 1;
    const aMult=item.apps.length===2?1.25:1;
    const parts=[];
    if (sMult!==1) parts.push(`${sMult}× ${item.slot}`);
    if (aMult!==1) parts.push(`${aMult}× Both apps`);
    const rateNote=parts.length?`Includes ${parts.join(" · ")} rate`:"Standard single-app Featured rate";
    const tier=item.slot+" · "+(item.apps.length===2?"Both apps":item.apps[0]);
    return `<dl class="ad-summary"><div><dt>Tier</dt><dd>${esc(tier)}<small>${esc(rateNote)}</small></dd></div><div><dt>${days} days</dt><dd>${money(base)}</dd></div><div><dt>GST (18%)</dt><dd>${money(total-base)}</dd></div><div><dt>Total</dt><dd>${money(total)}</dd></div></dl>`;
  }
  function configure(c, days=7) {
    show(c?"Extend promotion":"Promote listing",`<p id="ad-listing"></p>
      ${c?"":'<label>Audience<select id="ad-app"><option>User App</option><option>Agent App</option><option>Both apps</option></select></label><label>Placement<select id="ad-slot"><option>Featured Listing</option><option>Home Banner</option><option>In-App Feed Card</option></select></label>'}
      <fieldset><legend>${c?"Additional days":"Campaign duration"}</legend>
      <div class="ad-plans">${[...plans].map(([n])=>`<button type="button" data-days="${n}" aria-pressed="${days===n}">${n} days<small data-plan-price="${n}"></small></button>`).join("")}</div>
      <label class="ad-custom-days">Or custom days (1–90)<input type="number" id="ad-custom-days" min="1" max="90" step="1" value="${days}" inputmode="numeric" aria-describedby="ad-days-error" /></label>
      <p id="ad-days-error" role="alert"></p></fieldset>
      <p id="ad-period"></p><div id="ad-total" aria-live="polite"></div>`);
    const item=c || listing;
    let validDays=true;
    const reviewBtn=button("Review payment →",()=>{
      if (!validDays) { el("ad-custom-days").focus(); return; }
      checkout(c,days);
    },true);
    button("Back",()=>c?results(c):home());
    const refreshPlanLabels=()=>{
      screen.querySelectorAll("[data-plan-price]").forEach(s=>{
        s.textContent=money(calcBase(Number(s.dataset.planPrice),item));
      });
    };
    const update=()=>{
      refreshPlanLabels();
      const {start,end,shifted}=schedule(item,days);
      const periodEl=el("ad-period");
      if (c) {
        periodEl.textContent=(shifted?"Slot busy today · Next available run: ":"Next available run · ")+displayDate(start)+" – "+displayDate(end);
      } else {
        periodEl.textContent=shifted
          ? `Slot busy today · Earliest open run after approval: ${displayDate(start)} – ${displayDate(end)}.`
          : "Slot available right away · Prepaid days start when your approved promotion goes live.";
      }
      periodEl.className=shifted?"ad-warn-line":"";
      el("ad-total").innerHTML=summary(days,item);
      screen.querySelectorAll("[data-days]").forEach(t=>t.setAttribute("aria-pressed",String(validDays && Number(t.dataset.days)===days)));
      reviewBtn.disabled=!validDays;
    };
    el("ad-listing").textContent=item.owner+" · "+(c?c.name+" · "+c.slot+" · "+c.apps.join(" + "):item.property);
    if (!c) {
      el("ad-app").value=listing.apps.length===2?"Both apps":listing.apps[0];
      el("ad-slot").value=listing.slot;
      el("ad-app").onchange=e=>{ listing.apps=e.target.value==="Both apps"?["User App","Agent App"]:[e.target.value]; update(); };
      el("ad-slot").onchange=e=>{ listing.slot=e.target.value; update(); };
    }
    screen.querySelectorAll("[data-days]").forEach(b=>b.onclick=()=>{
      days=Number(b.dataset.days);
      validDays=true;
      el("ad-custom-days").value=String(days);
      el("ad-custom-days").removeAttribute("aria-invalid");
      el("ad-days-error").textContent="";
      update();
    });
    el("ad-custom-days").oninput=e=>{
      const raw=e.target.value.trim();
      const num=Number(raw);
      if (!raw || !Number.isInteger(num) || num<1 || num>90) {
        validDays=false;
        e.target.setAttribute("aria-invalid","true");
        el("ad-days-error").textContent="Enter a whole number of days from 1 to 90.";
        reviewBtn.disabled=true;
        screen.querySelectorAll("[data-days]").forEach(t=>t.setAttribute("aria-pressed","false"));
        return;
      }
      validDays=true;
      e.target.removeAttribute("aria-invalid");
      el("ad-days-error").textContent="";
      days=num;
      update();
    };
    update();
  }
  function checkout(c,days) {
    const item=c || listing;
    const period=schedule(item,days);
    const total=price(days,item);
    show("Review payment",`<p id="ad-confirm"></p>${summary(days,item)}<p>Simulated checkout · No real money will be charged.</p><p id="ad-error" role="alert"></p>`);
    el("ad-confirm").textContent=(c?c.name:listing.property)+" · "+item.slot+" · "+item.apps.join(" + ")+(c?" · "+displayDate(period.start)+" – "+displayDate(period.end):" · Subject to review");
    const pay=button("Pay "+money(total)+(c?" & extend":" & submit"),()=>{
      if (!pay.isConnected || pay.disabled) return;
      pay.disabled=true;
      if (!commit(c,days,period)) {
        el("ad-error").textContent="Payment not completed. No changes were made. Check browser storage and try again.";
        pay.disabled=false;
        return;
      }
      show(c?"Extension paid":"Request submitted",`<p>${money(total)} paid for ${days} days.</p><p>${c?"Your next run is "+displayDate(period.start)+" – "+displayDate(period.end)+".":"Your prepaid request is now with the review team."}</p>`);
      button("Done",()=>dialog.close(),true);
    },true);
    button("Change selection",()=>configure(c,days));
    button("Cancel payment",()=>dialog.close());
  }
  function commit(c,days,period) {
    if (!Number.isInteger(days) || days<1 || days>90) return false;
    if (c ? (!CAMPAIGNS.includes(c) || c.status!=="Ended" || c.endDate>=TODAY_ISO || c.payStatus!=="Paid")
      : PROMO_REQUESTS.some(r=>r.landId===listing.landId) || CAMPAIGNS.some(r=>r.landId===listing.landId)) return false;
    const before={CAMPAIGNS,PROMO_REQUESTS,paidInvoices,selected:pageState.selectedReqId};
    const id=Date.now().toString(36).toUpperCase();
    const invoice="INV-"+id;
    const item=c || listing;
    const base=calcBase(days,item), total=price(days,item);
    const receipt={invoice,total,base,days,date:TODAY_ISO,land:c?c.name:item.property,landId:item.landId,
      owner:item.owner,apps:[...item.apps],slot:item.slot,txnRef:"DEMO-"+id,confirmedBy:"Demo checkout"};
    if (c) {
      const next={...c,originalReceipt:c.originalReceipt || campaignReceipt(c),startDate:period.start,endDate:period.end,
        fee:total,baseFee:base,termInvoice:invoice,paidDays:days,previousRuns:[...(c.previousRuns || []),{startDate:c.startDate,endDate:c.endDate}]};
      refreshCampaignState(next);
      CAMPAIGNS=CAMPAIGNS.map(x=>x===c?next:x);
      Object.assign(receipt,{campaignId:c.id,renewDays:days});
    } else {
      PROMO_REQUESTS=[{...clone(listing),id:"PR-"+id,invoice,baseFee:base,totalFee:total,days,pkg:"Prepaid promotion",
        payStatus:"Paid",status:"Under Review",timeline:[
          {time:displayDate(TODAY_ISO),head:"Request submitted for review",sub:days+" prepaid days",active:true},
          {time:displayDate(TODAY_ISO),head:"Payment received",sub:money(total)+" · "+invoice} ]},...PROMO_REQUESTS];
      pageState.selectedReqId=PROMO_REQUESTS[0].id;
    }
    paidInvoices=[receipt,...paidInvoices];
    if (!window.persistState()) {
      ({CAMPAIGNS,PROMO_REQUESTS,paidInvoices}=before);
      pageState.selectedReqId=before.selected;
      return false;
    }
    window.pushNotification({title:c?"Extension paid":"New prepaid request",tag:invoice,body:receipt.land+" · "+days+" days · "+money(total),
      nav:c?"campaigns":"requests",ref:c?c.id:PROMO_REQUESTS[0].id});
    refresh();
    return true;
  }
  function refresh() {
    window.syncDynamicCounts();
    window.switchPage(pageState.currentPage,{fromHistory:true,keepFocus:true});
  }
})();

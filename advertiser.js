// The demo keeps checkout local. The admin queue is updated only on success.
(() => {
  const dialog = document.getElementById("advertiser");
  const screen = document.getElementById("ad-screen");
  const el = id => document.getElementById(id);
  const demoListings = [
    {
      property:"Moinabad Garden Plots", owner:"Neha Rao", initials:"NR", landId:"GLC-LAND-4250",
      phone:"+91 98XXX XXXXX", email:"neha@example.com", zone:"Hyderabad", creativeImg:"./assets/profile-banner.jpg",
      headline:"Garden plots near Moinabad", apps:["User App"], slot:"Featured Listing"
    },
    {
      property:"Kollur Villa Plots", owner:"Sravan Kumar", initials:"SK", landId:"GLC-LAND-4288",
      phone:"+91 99XXX XXXXX", email:"sravan@example.com", zone:"Hyderabad +50km", creativeImg:"./assets/ad-preview-building.jpg",
      headline:"HMDA villa plots minutes from ORR", apps:["User App","Agent App"], slot:"Home Banner"
    },
  ];
  let listing;
  const esc = v => typeof window.htmlText === "function" ? window.htmlText(v) : String(v ?? "");
  // A single overlay entry keeps browser Back inside the checkout journey.
  let previousScreen=null;
  const drafts=new Map();
  let advertiserFilter="";
  let closing=false;
  const markDialog=()=>history.pushState({...history.state,advertiser:true},"",location.href);
  function closeAdvertiser() {
    dialog.close();
    if (history.state?.advertiser) {
      closing=true;
      history.back();
    }
  }
  dialog.addEventListener("cancel",event=>{event.preventDefault();closeAdvertiser();});
  window.addEventListener("popstate",event=>{
    if (closing) {closing=false;event.stopImmediatePropagation();return;}
    if (!dialog.open) return;
    event.stopImmediatePropagation();
    if (!previousScreen) {dialog.close();return;}
    markDialog();
    previousScreen();
  },true);
  function show(title, content,back=null) {
    previousScreen=back;
    screen.classList.remove("promotion-list");
    screen.innerHTML = '<h2 id="ad-title" tabindex="-1"></h2>'+content;
    el("ad-title").textContent=title;
    if (!dialog.open) {markDialog();dialog.showModal();}
    el("ad-title").focus({preventScroll:true});
    dialog.scrollTop=0;
  }
  function splitPaymentActions(...actions) {
    const body=document.createElement("div");
    body.className="ad-body";
    const footer=document.createElement("div");
    footer.className="ad-footer";
    footer.append(...actions);
    body.append(...screen.children);
    const updateEdge=()=>body.classList.toggle("more-below",body.scrollTop+body.clientHeight<body.scrollHeight-3);
    body.addEventListener("scroll",updateEdge,{passive:true});
    body.addEventListener("toggle",updateEdge,true);
    requestAnimationFrame(updateEdge);
    screen.append(body,footer);
    el("ad-title").focus({preventScroll:true});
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
  el("ad-close").onclick=closeAdvertiser;
  el("advertiser-demo").onclick=()=>{
    drafts.clear();
    advertiserFilter="";
    try {
      if (stateChanged() && localStorage.getItem(STORE_KEY)) {
        window.loadPersistedState();
        refresh();
      }
    } catch {showSaveFailure(storageMessage);return;}
    listing=clone(demoListings[0]);
    home();
  };
  function home() {
    const paid=campaignHistory().filter(c=>c.status!=="Draft" && c.payStatus==="Paid");
    const owners=new Set([...demoListings,...PROMO_REQUESTS,...REJECTED_REQUESTS,...paid].map(item=>item.owner));
    const matches=item=>!advertiserFilter || item.owner===advertiserFilter;
    show("My promotions",`<label class="demo-owner">Demo advertiser<select id="ad-owner"><option value="">All demo advertisers</option>${[...owners].map(name=>`<option>${esc(name)}</option>`).join("")}</select></label>`);
    el("ad-owner").value=advertiserFilter;
    el("ad-owner").onchange=e=>{
      advertiserFilter=e.target.value;
      home();
      el("ad-owner").focus({preventScroll:true});
    };
    screen.classList.add("promotion-list");
    const available=demoListings.filter(matches).filter(dl=>!blocked(dl) &&
      !REJECTED_REQUESTS.some(r=>(r.checkoutLandId || r.landId)===dl.landId));
    const onSale=farmlandPackages.some(p=>!p.disabled);
    if (available.length) screen.insertAdjacentHTML("beforeend",onSale?"<h3>Available listings</h3>":"<h3>Listings</h3><p>New promotions are unavailable while all packages are off sale. Existing campaigns can still renew.</p>");
    available.forEach((dl,i)=>{
      const item=button("",()=>{const draft=drafts.get(dl.landId);listing=clone(draft?.listing || dl);configure(null,draft?.pkg);},i===0);
      promotionRow(item,dl.creativeImg,(onSale?"Promote ":"")+dl.property,dl.owner+(onSale?" · Choose a package":" · Packages unavailable"));
      item.disabled=!onSale;
      if(!onSale) item.lastChild.remove();
    });
    if (PROMO_REQUESTS.some(matches) || REJECTED_REQUESTS.some(matches)) screen.insertAdjacentHTML("beforeend","<h3>Requests</h3>");
    PROMO_REQUESTS.filter(matches).forEach(req=>requestButton(req));
    for (const r of REJECTED_REQUESTS.filter(matches)) {
      const rejected=button("",()=>{
        show("Rejected promotion",`<p>${esc(r.property)} · ${r.pkg?esc(r.pkg)+" · ":""}${esc(r.invoice)} · ${money(r.fee)}</p>
          <p>${esc(r.reason)} ${esc(r.note)}</p><strong>${esc(r.refundStatus)}</strong>
          <p>${r.refundStatus==="Refund Pending"?"Your payment is awaiting a refund. You can request a new promotion once it clears.":esc([r.refundRef,r.refundDate && displayDate(r.refundDate)].filter(Boolean).join(" · "))}</p>`);
        previousScreen=home;
        receiptLink(r.invoice);
        const dl=demoListings.find(d=>d.landId===(r.checkoutLandId || r.landId));
        if (farmlandPackages.some(p=>!p.disabled) && dl && r.refundStatus==="Refunded" && !blocked(dl)) {
          button("Start a separate paid promotion",()=>{listing=clone(dl);configure(null);},true);
        }
        button("Back to promotions",home);
      });
      promotionRow(rejected,r.creativeImg,r.property+" · Rejected · "+r.refundStatus,r.owner);
    }
    if (paid.some(matches)) screen.insertAdjacentHTML("beforeend","<h3>Campaigns</h3>");
    for (const c of paid.filter(matches).sort((a,b)=>(b.status==="Ended")-(a.status==="Ended"))) {
      const row=button("",()=>results(c));
      row.className="ad-row";
      promotionRow(row,c.hero,c.name,c.owner+" · "+campaignLabel(c)+(c.status==="Ended"?(c.declinedInvoice===(c.termInvoice||c.invoice)?"Renewal declined · View results":"Ended · View results"):c.status));
    }
  }
  function promotionRow(row,src,title,description) {
    row.classList.add("promotion-row");
    const image=document.createElement("img");
    image.alt="";
    image.src=src || "./assets/creative-sunset.jpg";
    const info=document.createElement("span");
    const meta=document.createElement("small");
    meta.textContent=description;
    info.append(document.createTextNode(title),meta);
    row.append(image,info,"›");
  }
  function blocked(item) {
    return PROMO_REQUESTS.some(r=>(r.landId===item.landId || r.checkoutLandId===item.landId)) ||
      campaignHistory().some(r=>(r.landId===item.landId || r.checkoutLandId===item.landId)) ||
      REJECTED_REQUESTS.some(r=>(r.landId===item.landId || r.checkoutLandId===item.landId) && r.refundStatus==="Refund Pending");
  }
  function receiptLink(invoice,parent=screen) {
    const inv=invoiceDetails({invoice});
    if (!inv.total) return;
    const details=document.createElement("details");
    details.className="ad-receipt";
    details.innerHTML=`<summary>View receipt · ${esc(invoice)}</summary><table><tbody>${invoiceTable(inv)}</tbody></table><button type="button">Download receipt</button>`;
    details.querySelector("button").onclick=()=>downloadReceipt(inv);
    parent.append(details);
  }
  function creativePreview(item) {
    return `<div class="ad-proof"><img alt="Placement preview" style="aspect-ratio:1080 / ${creativeHeight(item.slot)}" src="${esc(item.creativeImg || item.hero)}"><div><small>${esc(item.apps.join(" + "))} · ${esc(item.slot)}</small><strong>${esc(item.headline)}</strong></div></div>`;
  }
  function runSummary(run) {
    const {stats,fee,startDate,endDate}=run;
    const days=1+(Date.parse(endDate)-Date.parse(startDate))/86400000;
    const active=run.pausedDays==null?" · Active days unknown":` · ${days-run.pausedDays} active`;
    return `<div class="ad-run"><strong>${displayDate(startDate)} – ${displayDate(endDate)}</strong>
      <small>${money(fee)} · ${dayCount(days)}${active}</small>
      ${stats?`${stats.tapsNum} clicks · ${stats.inquiries} leads · ${stats.inquiries?money(Math.round(fee/stats.inquiries))+"/lead":"No cost per lead yet"}`:"Performance unavailable"}</div>`;
  }
  function requestButton(req,openNow=false) {
    const openRequest=()=>{
      const quoted=paidInvoices.find(row=>row.invoice===req.invoice && row.estimated);
      const run=availablePeriod(req,req.days,quoted?.start);
      const pending=req.status==="Changes Requested";
      const note = req.lastRevisionNote || "";
      const type = req.revisionType ?? (note.startsWith("Banner") ? 0 : note.startsWith("Missing") ? 2 : note.startsWith("Incorrect") ? 3 : 1);
      const fields=[
        `<label>Replacement image · ${esc(req.slot)}<small>1080 × ${creativeHeight(req.slot)} px or larger, same ratio · JPG, PNG or WebP up to 1.5 MB</small><input required id="ad-file" type="file" accept="image/jpeg,image/png,image/webp"></label><div id="ad-image-check"></div>`,
        `<label>Updated headline<input required maxlength="160" id="ad-rev-headline" value="${esc(req.headline)}"></label>`,
        '<label>Sample proof only (PDF or image, up to 1.5 MB)<input required id="ad-file" type="file" accept="application/pdf,image/png,image/jpeg,image/webp"></label>',
        `<label>Target zone<input id="ad-zone" required maxlength="60" value="${esc(req.zone)}"></label><label>Listing ID<input id="ad-land" required maxlength="60" value="${esc(req.landId)}"></label>`
      ];
      show(req.property,`<p>${esc(req.id)} · Payment received · ${esc(req.pkg)} · ${dayCount(req.days)} · ${money(req.totalFee)} · ${esc(req.invoice)}</p>
        <small>${esc(req.slot)} · ${esc(req.apps.join(" + "))}</small>
        <p>${pending?esc(req.lastRevisionNote):"Your promotion is under review."}</p>
        <p>Earliest run ${displayDate(run.start)} – ${displayDate(run.end)} · Subject to approval</p>
        ${queueWarning(req,req.days,false,true)}
        ${pending?fields[type]:""}<p role="alert" id="ad-error"></p>`);
      if (pending && type===0) el("ad-file").onchange=async event=>{
        const input=event.target,file=input.files[0];
        const box=el("ad-image-check");
        box.replaceChildren();
        el("ad-error").textContent="";
        if (!file || file.size>1.5*1024*1024 || !["image/jpeg","image/png","image/webp"].includes(file.type)) return;
        const url=URL.createObjectURL(file);
        const image=new Image();
        image.src=url;
        try {
          await image.decode();
          if (!box.isConnected || file!==input.files[0]) return;
          const error=creativeError(image,req.slot);
          if (error) { el("ad-error").textContent=error; input.value=""; return; }
          image.alt="Replacement preview";
          box.append(image);
        } catch { if (box.isConnected) el("ad-error").textContent="Choose a readable image."; }
        finally { URL.revokeObjectURL(url); }
      };
      previousScreen=home;
      receiptLink(req.invoice);
      if (pending) button("Update & resubmit →",async event=>{
        const submit=event.currentTarget;
        const error=el("ad-error");
        const change={};
        const file=el("ad-file")?.files[0];
        if (type===0 || type===2) {
          const types=["image/jpeg","image/png","image/webp"];
          if (type===2) types.push("application/pdf");
          if (!file || !types.includes(file.type) || !file.size || file.size>1.5*1024*1024) {
            error.textContent="Choose a supported file up to 1.5 MB.";return;
          }
          submit.disabled=true;
          try {
            const url=await new Promise((resolve,reject)=>{
              const reader=new FileReader();
              reader.onload=()=>resolve(reader.result);
              reader.onerror=reject;
              reader.readAsDataURL(file);
            });
            if (file.type!=="application/pdf") {
              const image=new Image();image.src=url;await image.decode();
              if (type===0 && creativeError(image,req.slot)) {error.textContent=creativeError(image,req.slot);return;}
            } else if (!(await file.slice(0,5).text()).startsWith("%PDF-")) throw Error();
            if (type===0 && url===req.creativeImg) throw Error();
            change[type===0?"creativeImg":"proof"]=url;
          } catch {error.textContent="Choose a valid replacement file.";return;}
          finally {submit.disabled=false;}
          if (!submit.isConnected || !dialog.open) return;
        } else if (type===1) {
          change.headline=el("ad-rev-headline").value.trim();
          if (!change.headline || change.headline===req.headline) {
            error.textContent="Enter a different headline.";return;
          }
        } else {
          change.zone=el("ad-zone").value.trim();
          change.landId=el("ad-land").value.trim();
          if (!change.zone || !change.landId || (req.zone===change.zone && req.landId===change.landId) ||
              (change.landId!==req.landId && (blocked(change) || demoListings.some(d=>d.landId===change.landId)))) {
            error.textContent="Correct the zone or use an available listing ID.";return;
          }
        }
        if (change.landId && change.landId!==req.landId) {
          change.amendments=[...(req.amendments || []),{from:req.landId,to:change.landId,date:TODAY_ISO}];
        }
        const index=PROMO_REQUESTS.indexOf(req);
        if (index<0 || req.status!=="Changes Requested") return;
        const revised={...req,...change,checkoutLandId:req.checkoutLandId || req.landId,
          revision:(req.revision || 0)+1,status:"Resubmitted",lastRevisionNote:"",
          timeline:[{time:displayDate(TODAY_ISO),head:"Revised & resubmitted",sub:change.amendments?req.landId+" → "+change.landId:["Banner updated","Headline updated","Proof attached","Listing corrected"][type]},...req.timeline]};
        PROMO_REQUESTS[index]=revised;
        if (!window.persistState()) {PROMO_REQUESTS[index]=req;return;}
        window.pushNotification({title:"Revision submitted",tag:req.id,body:req.property+" updated",nav:"requests",ref:req.id});
        refresh();home();
      },true);
      button("Back to promotions",home);
    };
    if(openNow) return openRequest();
    const pendingRow=button("",openRequest);
    promotionRow(pendingRow,req.creativeImg,req.property+" · "+reviewStatus(req),[req.owner,req.pkg,dayCount(req.days)].filter(Boolean).join(" · "));
  }
  function insights(c) {
    const runDays=Math.max(1,c.startDate && c.endDate ? Math.round((Date.parse(c.endDate)-Date.parse(c.startDate))/86400000)+1 : (c.paidDays || 7));
    const ctr=c.viewsNum?(100*c.tapsNum/c.viewsNum).toFixed(2)+"%":"No views";
    const c2l=c.tapsNum?(100*c.inquiries/c.tapsNum).toFixed(1)+"%":"—";
    const cpl=c.inquiries && c.fee?money(Math.round(c.fee/c.inquiries)):"—";
    const perDay=c.inquiries/runDays;
    const pace=perDay.toFixed(1);
    const suggested=perDay>=2?30:perDay>=1?14:7;
    return {runDays,ctr,c2l,cpl,pace,suggested,hasLeads:c.inquiries>0};
  }
  function results(c) {
    const ended=c.status==="Ended";
    const run=currentRunStats(c);
    const m=insights({...c,viewsNum:0,tapsNum:0,inquiries:0,...run});
    const elapsed=Math.max(0,Math.min(m.runDays,1+(Date.parse(TODAY_ISO)-Date.parse(c.startDate))/86400000));
    const paused=pausedDays(c);
    const active=paused===null?null:Math.max(0,elapsed-paused);
    const recommend=paused===0 && m.hasLeads && m.runDays>=7;
    if (run && active) m.pace=(run.inquiries/active).toFixed(1);
    const invRef=c.termInvoice || c.invoice;
    const downtime=paused!==0 || c.status==="Paused";
    show(c.name,`<p>${c.pkg?esc(c.pkg)+" · ":""}${ended?"Prepaid period ended":c.status} · ${displayDate(c.startDate)} – ${displayDate(c.endDate)} (${dayCount(m.runDays)})</p>
      ${downtime?`<p class="ad-warn-line">Admin pause · ${active===null?"Active days unknown":active+" active days · "+paused+" paused"}${!ended && m.runDays-elapsed>0?" · "+dayCount(m.runDays-elapsed)+" remaining after today":""}. Pausing stops delivery. The slot stays reserved and the prepaid end date stays fixed.</p>`:""}
      <div class="ad-results">${[["Views",run?.viewsNum],["Clicks",run?.tapsNum],["Leads",run?.inquiries]].map(([k,n])=>`<div><strong>${n?.toLocaleString("en-IN") ?? "—"}</strong>${k}</div>`).join("")}</div>
      <dl class="ad-insights"><div><dt>CTR</dt><dd>${m.ctr}</dd></div><div><dt>Click → Lead</dt><dd>${m.c2l}</dd></div><div><dt>Cost / Lead</dt><dd>${m.cpl}</dd></div><div><dt>Lead pace</dt><dd>${run && active?m.pace+"/day":"—"}</dd></div></dl>`);
    previousScreen=home;
    receiptLink(invRef);
    const previous=campaignRuns(c).slice(0,-1).reverse();
    if (previous.length) {
      const history=document.createElement("details");
      history.innerHTML=`<summary>Previous runs · ${previous.length}</summary>`;
      screen.append(history);
      previous.forEach(run=>{
        history.insertAdjacentHTML("beforeend",runSummary(run));
        receiptLink(run.invoice,history);
      });
    }
    if (ended) {
      if(c.declinedInvoice===invRef) {
        screen.querySelector(".ad-insights").insertAdjacentHTML("afterend","<h3>Renewal declined</h3><p>Your promotion is off. You can reconsider at any time.</p>");
        splitPaymentActions(button("Reconsider renewal",()=>configure(c,drafts.get(c.id)?.days ?? (recommend?m.suggested:7)),true),button("Back to promotions",home));
        return;
      }
      const basis=recommend
        ? `Suggested from lead volume only · ${m.pace} leads per day.`
        : downtime?"This run included downtime, so we cannot recommend a duration.": "Too little data from this run to recommend a duration. Choose a renewal package.";
      screen.querySelector(".ad-insights").insertAdjacentHTML("afterend",`<h3>Would you like to extend?</h3>${recommend?rateComparison(c,m.suggested):""}<p>${basis}</p>${recommend?"<details><summary>How we suggest a duration</summary>We use only the lead pace of the last run.<br>Under 1 lead per day → 7 days<br>1 to under 2 leads per day → 14 days<br>2 or more leads per day → 30 days<br>Past performance does not guarantee future leads.</details>":""}<small>Your promotion stays off until you pay. No automatic charges or payment reminders.</small>`);
      const selected=drafts.get(c.id)?.days;
      const choose=button(selected ? "Review "+dayCount(selected)+" · "+money(price(selected,c))+" →" : "Choose renewal package →",
        ()=>configure(c,selected ?? (recommend ? m.suggested : 7)),true);
      splitPaymentActions(choose,button("No thanks",()=>{
        const prior=c.declinedInvoice;
        c.declinedInvoice=c.termInvoice||c.invoice;
        if(!window.persistState()) {
          c.declinedInvoice=prior;
          screen.querySelector("h3").textContent="Decision not saved. Check storage or reload.";
          return;
        }
        if(pageState.currentPage==="campaigns") renderCampaignsPage();
        closeAdvertiser();
      }));
    } else {
      screen.insertAdjacentHTML("beforeend","<p>Once your prepaid days run out, you can review the results here and decide whether to extend.</p>");
      button("Back to promotions",home);
      button("Demo · Advance to "+displayDate(shiftIso(c.endDate,1)),()=>{
        show("Advance demo date?","<p>This moves the entire dashboard to the day after this campaign ends. Other campaigns may also end. Reset demo data to restore the original date.</p>");
        previousScreen=()=>results(c);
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
  function packagesFor(c) {
    return c?renewalOptions(c):farmlandPackages.filter(p=>!p.disabled);
  }
  function packageFor(days,item) {
    return packagesFor(item.id ? item : null).find(p=>p.days===days &&
      (item.id || p.key===item.packageKey) && p.slot===item.slot && p.apps.join()===item.apps.join());
  }
  const calcBase=(days,item)=>packageFor(days,item).base;
  const price=(days,item)=>Math.round(calcBase(days,item)*1.18);
  function rateComparison(c,days) {
    const previous=1+(Date.parse(c.endDate)-Date.parse(c.startDate))/86400000;
    const daily=n=>money(Math.round(n))+"/day";
    const prior=c.fee/previous, next=price(days,c)/days;
    const change=price(days,c)-c.fee;
    const difference=change?(change>0?"+":"−")+money(Math.abs(change))+(c.fee?" ("+(change>0?"+":"")+Math.round(100*change/c.fee)+"%)":""):"Same total";
    return `<div class="renewal-compare"><dl class="rate-compare"><div><dt>Last ${dayCount(previous)}</dt><dd>${money(c.fee)}</dd><dt>${daily(prior)}</dt></div><div><dt>Next ${dayCount(days)}</dt><dd>${money(price(days,c))}</dd><dt>${daily(next)}</dt></div></dl><b>${difference} · GST included</b></div><small>${packageKeyFor(c)==="legacy"?"Earlier plan · Current placement and audience rates apply.":"Current package renewal rates apply."}</small>`;
  }
  function summary(days,item) {
    const base=calcBase(days,item), total=price(days,item);
    const plan=packageFor(days,item);
    return `<dl class="ad-summary"><div><dt>Package</dt><dd>${esc(plan.pkg)}<small>${esc(plan.slot)} · ${esc(plan.apps.join(" + "))}</small></dd></div><div><dt>Before GST</dt><dd>${money(base)}</dd></div><div><dt>GST (18%)</dt><dd>${money(total-base)}</dd></div><div><dt>Total</dt><dd>${money(total)}<small>${dayCount(days)} · ≈ ${money(Math.round(total/days))}/day incl. GST</small></dd></div></dl>`;
  }
  function configure(c, selection) {
    const options=packagesFor(c);
    if(!options.length) {
      show("Promote listing","<p>There are no packages available for new purchases right now.</p>");
      previousScreen=home;
      button("Back to promotions",home,true);
      return;
    }
    const metrics=c && insights({...c,viewsNum:0,tapsNum:0,inquiries:0,...currentRunStats(c)});
    const suggested=c && pausedDays(c)===0 && metrics.hasLeads && metrics.runDays>=7 && metrics.suggested;
    let plan=options.find(p=>c?p.days===selection:p.pkg===selection) || options[0];
    let days=plan.days;
    show(c?"Extend promotion":"Promote listing",`<p id="ad-listing"></p>
      <fieldset><legend>${c?"Renewal packages":"Farmland packages"} · GST included</legend>
      ${c?`<small>Last run · ${currentRunStats(c)?.tapsNum??"—"} clicks · ${currentRunStats(c)?.inquiries??"—"} leads</small>`:""}
      <div class="bundle-options">${options.map(p=>`<button type="button" data-package="${esc(p.pkg)}" data-days="${p.days}" aria-pressed="${p===plan}" style="--pack:${p.color||"#829821"}">
        ${c?"":packPreview(p)}<strong>${esc(p.pkg)}</strong><b>${money(packMoney(p.base))}</b>
        ${c?`<span>${money(Math.round(packMoney(p.base)/p.days))}/day</span>`:`<span class="bundle-facts"><b>${dayCount(p.days)}</b><span>${esc(p.slot)}</span><span>${esc(packAudience(p))}</span></span>`}
        ${c?(p.days===suggested?"<em>Suggested from your results</em>":""):`<span>${esc(p.benefit)}</span>`}
        <span>Earliest start · ${displayDate(availablePeriod(p,p.days).start)}</span></button>`).join("")}</div>
      <div id="rate-change"></div></fieldset>
      <p id="ad-period"></p>
      ${c?runSummary(campaignRuns(c).at(-1)):`<div id="ad-preview"></div><details class="checkout-preview"><summary>Preview placement</summary><div id="placement-screens"></div></details><details><summary>Edit creative</summary><label>Headline<input type="text" maxlength="160" required id="ad-headline" value="${esc(listing.headline)}"></label><label>Replace photo<input type="file" id="ad-photo" accept="image/jpeg,image/png,image/webp"></label><small id="ad-spec"></small><p role="alert" id="photo-error"></p></details>`}
      <div id="ad-total" aria-live="polite"></div>`);
    previousScreen=()=>{
      if (c) { drafts.set(c.id,{days}); return results(c); }
      drafts.set(listing.landId,{listing:clone(listing),pkg:plan.pkg});
      home();
    };
    const item=c || listing;
    let loadingPhoto=false;
    const reviewBtn=button("Review payment →",()=>{
      if (!c && !listing.headline.trim()) {
        el("ad-headline").closest("details").open=true;
        el("ad-headline").focus();
        el("ad-headline").reportValidity();
        return;
      }
      checkout(c,days);
    },true);
    reviewBtn.classList.add("review-price");
    const backButton=button("Back",previousScreen);
    const previewPlacement=()=>{
      const host=el("placement-screens");
      if(!host || !host.parentElement.open) return;
      host.innerHTML=item.apps.map(app=>phoneMockupHTML(app==="Agent App"?"agent":"user",{...item,name:item.property})).join("");
    };
    if(!c) el("placement-screens").parentElement.ontoggle=previewPlacement;
    const update=()=>{
      if (!c) {
        Object.assign(listing,{packageVersion:versionOf(plan),packageKey:plan.key,pkg:plan.pkg,slot:plan.slot,apps:[...plan.apps]});
        el("ad-preview").innerHTML=creativePreview(item);
        previewPlacement();
        el("ad-spec").textContent="1080 × "+creativeHeight(item.slot)+" px or larger, same ratio · JPG, PNG or WebP up to 1.5 MB";
      }
      if(c) el("rate-change").innerHTML=rateComparison(c,days);
      const {start,end}=availablePeriod(item,days);
      const periodEl=el("ad-period");
      const risk=c?"":queueWarning(item,days,false,true);
      periodEl.innerHTML=risk?`Earliest ${displayDate(start)} · Subject to approval${risk}`:"";
      periodEl.className="pick-period";
      if(!risk) periodEl.textContent=(c?"Next run · ":"After approval · ")+displayDate(start)+" – "+displayDate(end);
      periodEl.hidden=false;
      el("ad-total").innerHTML=summary(days,item);
      reviewBtn.textContent="Review "+dayCount(days)+" · "+money(price(days,item))+" →";
      screen.querySelectorAll("[data-days]").forEach(t=>t.setAttribute("aria-pressed",String(t.dataset.package===plan.pkg)));
      reviewBtn.disabled=loadingPhoto;
    };
    el("ad-listing").textContent=item.owner+" · "+(c?c.name+" · "+c.slot+" · "+c.apps.join(" + "):item.property);
    if (!c) {
      el("ad-photo").onchange=async event=>{
        const input=event.target,file=input.files[0],error=el("photo-error"),slot=listing.slot;
        if (!file) return;
        error.textContent="";
        loadingPhoto=true;
        reviewBtn.disabled=true;
        input.disabled=true;
        try {
          if (file.size>MAX_IMG_BYTES || !["image/jpeg","image/png","image/webp"].includes(file.type))
            throw Error("Choose a JPG, PNG or WebP image up to 1.5 MB.");
          const url=await new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve(reader.result);
            reader.onerror=()=>reject(Error("Unable to read this photo."));
            reader.readAsDataURL(file);
          });
          const image=new Image();
          image.src=url;
          await image.decode();
          if (!input.isConnected || slot!==listing.slot) return;
          const message=creativeError(image,slot);
          if (message) throw Error(message);
          listing.creativeImg=url;
        } catch (e) {
          input.value="";
          error.textContent=e.message+" The previous photo is still selected.";
        } finally {
          loadingPhoto=false;
          input.disabled=false;
          if (input.isConnected) update();
        }
      };
      el("ad-headline").oninput=e=>{
        listing.headline=e.target.value.trim();
        e.target.setCustomValidity(listing.headline?"":"Enter a headline.");
        el("ad-preview").innerHTML=creativePreview(item);
        previewPlacement();
      };
    }
    screen.querySelectorAll("[data-package]").forEach((b,i)=>b.onclick=()=>{
      if (plan===options[i]) return;
      plan=options[i];
      days=plan.days;
      if (!c && listing.slot!==plan.slot) {
        el("photo-error").textContent="";
        if (listing.creativeImg.startsWith("data:")) {
          listing.creativeImg=demoListings.find(d=>d.landId===listing.landId).creativeImg;
          el("ad-photo").value="";
          el("ad-photo").closest("details").open=true;
          el("photo-error").textContent="Placement changed. The original listing image is selected. Choose a photo that fits the new placement.";
        }
      }
      update();
      requestAnimationFrame(()=>b.scrollIntoView({block:"nearest"}));
    });
    update();
    splitPaymentActions(el("ad-period"),reviewBtn,backButton);
  }
  function checkout(c,days) {
    const item=c || listing;
    const plan=packageFor(days,item);
    const period=availablePeriod(item,days);
    const total=price(days,item);
    const warning=c?"":queueWarning(item,days,false,true);
    const estimate=`${displayDate(period.start)} – ${displayDate(period.end)}`;
    const preview={...item,name:item.name || item.property,creativeImg:item.creativeImg || item.hero};
    const mockups=item.apps.map(app=>phoneMockupHTML(app==="Agent App"?"agent":"user",preview)).join("");
    show("Review payment",`<p id="ad-owner-info"><b>${esc(c?c.name:listing.property)}</b><br>${esc(item.owner)} · ${esc(item.landId)}</p>${creativePreview(item)}<small>Only two lines of headline appear in the app. Longer text may be cut off.</small><details class="checkout-preview"><summary>Preview in app</summary>${mockups}</details>${summary(days,item)}<small>${c?"":"Payment secures all paid days. Approval sets the start date. Rejections go to refund review. "}Pausing reserves the placement and does not extend the paid dates.</small><p id="ad-error" role="alert"></p>`);
    previousScreen=()=>configure(c,c?days:plan.pkg);
    const pay=button("Pay "+money(total)+(c?" & renew":" & submit request"),async ()=>{
      if (!pay.isConnected || pay.disabled) return;
      pay.disabled=true;
      pay.textContent="Processing payment…";
      el("ad-error").textContent="";
      let failure="",reopen=previousScreen;
      const stale=message=>{failure=message;return false;};
      const settle=()=>{
        if (!dialog.open || !pay.isConnected) return false;
        if (stateChanged()) {
          if (!localStorage.getItem(STORE_KEY)) {reopen=home;return stale("The demo was reset. Reopen promotions.");}
          window.loadPersistedState();
          window.syncDynamicCounts();
        }
        const current=c?historyCampaign(c.id):listing;
        if (!current || (c && (current.status!=="Ended" || c.endDate!==current.endDate || c.termInvoice!==current.termInvoice || c.invoice!==current.invoice)) || (!c && blocked(listing))) {
          reopen=home;return stale("This listing already has a request or the run changed. Check My promotions.");
        }
        const fresh=packageFor(days,current);
        reopen=()=>configure(c?current:null,c?days:plan.pkg);
        if(!fresh) return stale("This offer is unavailable or its terms changed. Select an available package.");
        if(price(days,current)!==total) return stale("Price changed from "+money(total)+" to "+money(price(days,current))+". Review before paying.");
        if(!c && versionOf(fresh)!==versionOf(plan)) return stale("The package was edited. Review its new terms.");
        const latest=availablePeriod(current,days);
        if(latest.start!==period.start || latest.end!==period.end || (!c && warning!==queueWarning(current,days,false,true))) {
          return stale("Availability changed. Earliest run "+displayDate(latest.start)+" – "+displayDate(latest.end)+". Review the updated schedule.");
        }
        return commit(c?current:null,days,latest);
      };
      try {
        const ok=navigator.locks ? await navigator.locks.request(STORE_KEY,settle) : settle();
        if (!ok) throw Error();
      } catch {
        if (!pay.isConnected) return;
        el("ad-error").textContent="Payment not completed. "+(failure || "Could not save this payment. Check browser storage and retry.");
        el("ad-error").scrollIntoView({block:"nearest"});
        if(failure) {
          pay.textContent=reopen===home?"My promotions":"Review updated options";
          pay.onclick=reopen;
          previousScreen=reopen;
          edit.hidden=true;
          notice.hidden=true;
        } else pay.textContent="Retry · "+money(total);
        pay.disabled=false;
        return;
      }
      show(c?"Extension paid":"Request submitted",`<p>${money(total)} paid for ${dayCount(days)} · ${esc(plan.pkg)}.</p><p>${c?"Your next run is "+displayDate(period.start)+" – "+displayDate(period.end)+".":"Earliest run "+estimate+" · Subject to approval. Your full prepaid term starts at launch."}</p>${warning}`);
      drafts.delete(c?.id ?? item.landId);
      if(c) {
        screen.insertAdjacentHTML("beforeend",`<div class="ad-run"><strong>${esc(c.name)}</strong>${esc(c.slot)} · ${esc(c.apps.join(" + "))}</div>`);
        button("View current run",()=>results(historyCampaign(c.id)));
      } else {
        const req=PROMO_REQUESTS[0];
        screen.insertAdjacentHTML("beforeend",`<div class="ad-run"><strong>${esc(req.property)}</strong>${esc(req.id)} · Under review</div>`);
        button("View request",()=>requestButton(req,true));
      }
      receiptLink(paidInvoices[0].invoice);
      button("Done",closeAdvertiser,true);
    },true);
    const edit=button("Change selection",()=>configure(c,c?days:plan.pkg));
    const cancel=button("Cancel payment",closeAdvertiser);
    const notice=document.createElement("strong");
    notice.className="demo-payment";
    notice.id="ad-confirm";
    notice.innerHTML=`<span>${esc(plan.pkg)}</span><span>${c?"Run":"Earliest"} · ${estimate}</span>${warning}<span>${money(calcBase(days,item))} + ${money(total-calcBase(days,item))} GST · ${dayCount(days)}</span>Demo · No charge`;
    splitPaymentActions(notice,pay,edit,cancel);
  }
  function commit(c,days,period) {
    const plan=packageFor(days,c || listing);
    if (!plan || (!c && listing.pkg!==plan.pkg)) return false;
    if (c ? (!campaignHistory().includes(c) || c.status!=="Ended" || c.endDate>=TODAY_ISO || c.payStatus!=="Paid")
      : blocked(listing)) return false;
    const before={CAMPAIGNS,archivedCampaigns,PROMO_REQUESTS,paidInvoices,selected:pageState.selectedReqId};
    const id=Date.now().toString(36).toUpperCase()+"-"+crypto.getRandomValues(new Uint16Array(1))[0].toString(16).padStart(4,"0").toUpperCase();
    const invoice="INV-"+id;
    if (billingRows().some(row=>row.invoice===invoice)) return false;
    const item=c || listing;
    const base=calcBase(days,item), total=price(days,item);
    const receipt={paidAt:Date.now(),packageVersion:c?c.packageVersion:versionOf(plan),packageKey:plan.key,pkg:plan.pkg,invoice,total,base,days,start:period.start,end:period.end,estimated:!c,date:TODAY_ISO,land:c?c.name:item.property,landId:item.landId,
      owner:item.owner,apps:[...item.apps],slot:item.slot,txnRef:"DEMO-"+id,confirmedBy:"Demo checkout"};
    if (c) {
      const next={...c,packageKey:plan.key,pkg:plan.pkg,originalReceipt:c.originalReceipt || campaignReceipt(c),startDate:period.start,endDate:period.end,
        fee:total,baseFee:base,termInvoice:invoice,paidDays:days,pausedDays:0,pauseStart:null,pauseUnknown:false,previousRuns:[...(c.previousRuns || []),{startDate:c.startDate,endDate:c.endDate,invoice:c.termInvoice || c.invoice,fee:c.fee,pausedDays:pausedDays(c),totals:{viewsNum:c.viewsNum,tapsNum:c.tapsNum,inquiries:c.inquiries}}]};
      if (c.savedEdit) next.archivedEdits=[...(c.archivedEdits || []),{...c.savedEdit,runInvoice:c.termInvoice || c.invoice}];
      delete next.savedEdit;
      delete next.overlaps;
      delete next.slotOverride;
      refreshCampaignState(next);
      if (isArchived(c)) {
        archivedCampaigns=archivedCampaigns.filter(x=>x!==c);
        CAMPAIGNS=[next,...CAMPAIGNS];
      } else CAMPAIGNS=CAMPAIGNS.map(x=>x===c?next:x);
      Object.assign(receipt,{campaignId:c.id,renewDays:days});
    } else {
      PROMO_REQUESTS=[{...clone(listing),id:"PR-"+id,submittedOn:TODAY_ISO,submittedAt:Date.now(),submittedTime:new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Kolkata"}),invoice,baseFee:base,totalFee:total,days,pkg:plan.pkg,
        payStatus:"Paid",status:"Under Review",timeline:[
          {time:displayDate(TODAY_ISO),head:"Request submitted for review",sub:days+" prepaid days",active:true},
          {time:displayDate(TODAY_ISO),head:"Payment received",sub:money(total)+" · "+invoice} ]},...PROMO_REQUESTS];
      pageState.selectedReqId=PROMO_REQUESTS[0].id;
    }
    paidInvoices=[receipt,...paidInvoices];
    if (!window.persistState()) {
      ({CAMPAIGNS,archivedCampaigns,PROMO_REQUESTS,paidInvoices}=before);
      pageState.selectedReqId=before.selected;
      return false;
    }
    window.pushNotification({title:c?"Extension paid":"New prepaid request",tag:invoice,body:receipt.land+" · "+dayCount(days)+" · "+money(total),
      nav:c?"campaigns":"requests",ref:c?c.id:PROMO_REQUESTS[0].id});
    refresh();
    return true;
  }
  function refresh() {
    window.syncDynamicCounts();
    window.switchPage(pageState.currentPage,{fromHistory:true,keepFocus:true});
  }
})();

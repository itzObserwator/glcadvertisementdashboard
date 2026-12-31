const {test, before, after} = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const fs = require("node:fs/promises");
const {chromium} = require("playwright-core");

let browser;
before(async () => {
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_EXECUTABLE_PATH});
});
after(async () => browser?.close());

function scenario(name, run) {
  test(name, async t => {
    const context=await browser.newContext({reducedMotion: process.env.TEST_MOTION || "reduce"});
    const page=await context.newPage();
    t.after(() => context.close());
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("https://**", route => route.abort());
    await page.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
    page.setDefaultTimeout(5500);
    await run(page);
    assert.deepEqual(errors, []);
  });
}

scenario("Only successful checkout submits a prepaid request and publishing counts it once",async p=>{
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.click('[data-days="14"]');
  await p.click("#ad-screen .ad-main");
  assert.equal(await p.evaluate(()=>PROMO_REQUESTS.length),2);
  await p.getByText("Cancel payment",{exact:true}).click();
  assert.equal(await p.evaluate(()=>getCollectedRevenue()),88500);
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.click('[data-days="14"]');
  await p.click("#ad-screen .ad-main");
  await p.click("#ad-screen .ad-main");
  await p.click("#ad-screen .ad-main");
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,PROMO_REQUESTS[0].days,getCollectedRevenue()]),[3,14,112100]);
  assert.equal(await p.textContent(".package-total strong"),"₹59,000");
  await p.click('[data-nav="requests"]');
  const requestId=await p.evaluate(()=>PROMO_REQUESTS[0].id);
  await p.click('[data-req-id="'+requestId+'"]');
  await p.click("#req-approve-btn");
  assert.equal(await p.inputValue("#ed-start"),await p.evaluate(()=>paidInvoices[0].start));
  for(const id of ["ed-budget","ed-end","ed-pay-status","ed-slot","ed-type"]) assert.ok(await p.isDisabled("#"+id));
  await p.fill("#ed-start","2026-12-30");
  assert.equal(await p.inputValue("#ed-end"),"2027-01-12");
  await p.click("#ed-preview-btn");
  await p.click("#pv-launch-btn");
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,CAMPAIGNS[0].duration,getCollectedRevenue()]),[2,"14 Days",112100]);
  assert.deepEqual(await p.evaluate(()=>{
    const c=CAMPAIGNS[0];
    const receipt=billingRows().find(r=>r.invoice===c.invoice);
    return [c.pkg,receipt.pkg,c.slot,c.apps,receipt.days];
  }),["Both Apps Bundle","Both Apps Bundle","Home Banner",["User App","Agent App"],14]);
  await p.evaluate(()=>{
    setDemoDate("2026-12-30");
    Object.assign(CAMPAIGNS[0],{tapsNum:17,inquiries:3});
    syncDynamicCounts();
  });
  await p.click("[data-nav=dashboard]");
  await p.selectOption("#package-metric","inquiries");
  assert.equal(await p.textContent(".package-total strong"),"3");
  await p.selectOption("#package-metric","tapsNum");
  assert.equal(await p.textContent(".package-total strong"),"17");
});

scenario("Only ended campaigns offer extensions, and paying starts exactly the purchased days",async p=>{
  await p.setViewportSize({width:390,height:844});
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Medchal"}).click();
  assert.equal(await p.locator("#ad-screen .ad-main").count(),0);
  await p.click("#ad-close");
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  assert.match(await p.textContent(".ad-results"),/490Clicks24Leads/);
  await p.getByText("No thanks",{exact:true}).click();
  assert.equal(await p.evaluate(()=>CAMPAIGNS[1].status),"Ended");
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  await p.click("#ad-screen .ad-main");
  await p.click('[data-days="30"]');
  await p.click("#ad-screen .ad-main");
  assert.equal(await p.evaluate(()=>CAMPAIGNS[1].status),"Ended");
  await p.click("#ad-screen .ad-main");
  await p.waitForSelector("#ad-screen .ad-main:has-text(\"Done\")");
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[CAMPAIGNS[1].status,CAMPAIGNS[1].endDate,getCollectedRevenue(),billingRows().filter(r=>r.record==="Extension").length]),["Live","2027-01-21",123900,1]);
  await p.click('[data-overview="pending"]');
  await p.click("[data-pay-idx]");
  await p.click("#view-receipt");
  assert.match(await p.textContent("#invoice-modal"),/35,400/);
});

for (const source of ["inventory","analytics"]) {
  scenario("Failed deletion rolls back and can be retried from "+source, async p => {
    await p.click('[data-nav="campaigns"]');
    await p.click('[data-menu-id="vikarabad"]');
    if (source==="analytics") {
      await p.click('[data-cact="view"]');
      await p.click("#cd-delete-btn");
    } else await p.click('[data-cact="delete"]');
    const snapshot = () => p.evaluate(()=>JSON.stringify([CAMPAIGNS,paidInvoices,IN_APP_INQUIRIES]));
    const initial = await snapshot();
    await p.evaluate(()=>{
      window.originalWrite=Storage.prototype.setItem;
      Storage.prototype.setItem=()=>{throw new Error("Simulated quota failure")};
    });
    await p.click("#delete-confirm");
    assert.equal(await snapshot(), initial);
    assert.equal(await p.textContent("#delete-confirm"),"Retry deletion");
    await p.evaluate(()=>Storage.prototype.setItem=window.originalWrite);
    await p.click("#delete-confirm");
    await p.reload();
    assert.deepEqual(await p.evaluate(()=>[CAMPAIGNS.length,getCollectedRevenue()]),[3,88500]);
  });
}

scenario("An admin cannot change prepaid terms or issue reminders", async p=>{
  await p.evaluate(()=>switchPage("campaign-editor",{mode:"edit",campaign:CAMPAIGNS[0]}));
  for (const id of ["ed-budget","ed-start","ed-end","ed-invoice","ed-pay-status"]) assert.ok(await p.isDisabled("#"+id));
  assert.equal(await p.evaluate(()=>{flowState.draft.endDate="2027-01-01";return saveCampaignFromDraft("Live");}),false);
  assert.equal(await p.locator("#remind-pay-btn,#mark-paid-btn,#cd-renew-btn").count(),0);
});

scenario("Corrected validation, draft details and keyboard focus", async p => {
  await p.click('[data-nav="campaigns"]');
  await p.click('[data-menu-id="medchal"]');
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.menuId),"medchal");
  await p.click("#open-create-camp");
  await p.click("#ed-preview-btn");
  await p.fill("#ed-name","Draft test");
  assert.equal(await p.getAttribute("#ed-name","aria-invalid"),null);
  assert.equal(await p.getAttribute("#ed-owner","aria-invalid"),"true");
  await p.click("#ed-draft-btn");
  await p.click('[data-menu-id^="camp-"]');
  await p.click('[data-cact="view"]');
  assert.ok(await p.isHidden("#cd-invoice-btn"));
  assert.equal(await p.textContent("#campaign-fee-label"),"Estimated fee");
});

scenario("Request searches are scoped and URLs restore tabs", async p => {
  await p.click('[data-nav="requests"]');
  await p.fill("#search-input","Keesara");
  await p.click('[data-req-subtab="payment"]');
  assert.equal(await p.inputValue("#search-input"),"");
  await p.reload();
  assert.equal(await p.evaluate(()=>pageState.reqTab),"payment");
  await p.goBack();
  assert.equal(await p.evaluate(()=>pageState.reqTab),"review");
  await p.click('[data-req-subtab="inquiries"]');
  await p.click('[data-inq-filter="Agent App"]');
  await p.evaluate(()=>switchPage("campaign-detail",{campaign:CAMPAIGNS[0]}));
  await p.locator("[data-cd-inq]").first().click();
  assert.equal(await p.textContent("[data-inq-filter].active"),"All");
});

scenario("Mobile back control is reachable and restores the list", async p => {
  await p.setViewportSize({width:390,height:844});
  await p.click('[data-nav="requests"]');
  assert.ok(await p.isHidden("#request-detail-panel"));
  await p.click('[data-req-id="PR-1088"]');
  await p.waitForSelector(".return-list");
  assert.ok(await p.evaluate(()=>{
    const button=document.querySelector(".return-list");
    const rect=button.getBoundingClientRect();
    return document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)===button;
  }));
  await p.click(".return-list");
  assert.ok(await p.isHidden("#request-detail-panel"));
});

scenario("Agent estimates reconcile and demo reset clears filters", async p => {
  await p.click('[data-nav="campaigns"]');
  await p.click('[data-camp-tab="agent"]');
  assert.match(await p.textContent("#inventory-scope"),/10,716/);
  assert.equal(await p.evaluate(()=>appTraffic(CAMPAIGNS[0],25,"User App")+appTraffic(CAMPAIGNS[0],25,"Agent App")),25);
  await p.fill("#camp-search-input","Medchal");
  await p.evaluate(()=>{resetDemoData();switchPage("campaigns")});
  assert.equal(await p.locator("[data-camp-id]").count(),4);
});

scenario("Report step shortcuts validate dates and generated files identify run metrics", async p => {
  await p.click('[data-nav="reports"]');
  await p.click("#open-custom-report");
  await p.fill("#wiz-start-input","");
  await p.locator("#wiz-start-input").dispatchEvent("change");
  await p.click('[data-wstep="3"]');
  assert.equal(await p.evaluate(()=>flowState.wizardStep),1);
  await p.fill("#wiz-start-input","2026-12-01");
  await p.locator("#wiz-start-input").dispatchEvent("change");
  await p.click('[data-wstep="3"]');
  await p.fill("#report-name","Sales & views");
  await p.click("#wizard-next-btn");
  const [file]=await Promise.all([p.waitForEvent("download"),p.locator("[data-rep-act=download]").first().click()]);
  assert.match(await fs.readFile(await file.path(),"utf8"),/run User App views/);
  assert.match(file.suggestedFilename(),/2-metrics/);
});

scenario("Profile exit offers discard and save", async p => {
  await p.click(".profile-info");
  await p.fill("#prof-first","Different");
  await p.click("[data-goto=dashboard]");
  await p.click("#profile-exit [value=discard]");
  await p.waitForSelector("#page-dashboard.active");
  await p.click(".profile-info");
  assert.equal(await p.inputValue("#prof-first"),"Yashwant");
  await p.fill("#prof-first","Revised");
  await p.click("[data-goto=dashboard]");
  await p.click("#profile-exit [value=save]");
  await p.waitForSelector("#page-dashboard.active");
  assert.equal(await p.evaluate(()=>adminProfile.first),"Revised");
});

scenario("Storage failure leaves checkout retryable without creating a request or receipt",async p=>{
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.click("#ad-screen .ad-main");
  await p.evaluate(()=>{
    window.save=Storage.prototype.setItem;
    Storage.prototype.setItem=()=>{throw new Error("Quota exceeded");};
  });
  await p.click("#ad-screen .ad-main");
  await p.waitForSelector("#ad-error:not(:empty)");
  assert.match(await p.textContent("#ad-error"),/not completed/);
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,getCollectedRevenue()]),[2,88500]);
  await p.evaluate(()=>Storage.prototype.setItem=window.save);
  await p.click("#ad-screen .ad-main");
  await p.waitForSelector("#ad-screen .ad-main:has-text(\"Done\")");
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,getCollectedRevenue()]),[3,100300]);
});

scenario("Legacy unpaid requests, reminders and old quotes cannot enter the prepaid workflow",async p=>{
  await p.evaluate(()=>{
    const pending={...PROMO_REQUESTS[0],id:"PR-old",invoice:"old",payStatus:"Pending Payment"};
    localStorage.setItem(STORE_KEY,JSON.stringify({PROMO_REQUESTS:[pending,...PROMO_REQUESTS],
      PAYMENT_QUEUE:[pending],NOTIFICATIONS:[{title:"Pending Payment Reminder",body:"old"}],
      CAMPAIGNS:[{...CAMPAIGNS[0],id:"old",invoice:"old",payStatus:"Pending Payment"},...CAMPAIGNS]}));
  });
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,CAMPAIGNS.length,NOTIFICATIONS.length,getCollectedRevenue()]),[2,4,0,88500]);
});

scenario("Advancing past the last paid day stops delivery and a failed extension leaves it stopped",async p=>{
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Medchal"}).click();
  await p.getByText(/Demo · Advance to/).click();
  await p.click("#ad-screen .ad-main");
  assert.equal(await p.evaluate(()=>CAMPAIGNS[0].status),"Ended");
  await p.click("#ad-screen .ad-main");
  await p.click("#ad-screen .ad-main");
  await p.evaluate(()=>Storage.prototype.setItem=()=>{throw new Error("Quota exceeded");});
  await p.click("#ad-screen .ad-main");
  await p.waitForSelector("#ad-error:not(:empty)");
  assert.deepEqual(await p.evaluate(()=>[CAMPAIGNS[0].status,getCollectedRevenue()]),["Ended",88500]);
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[TODAY_ISO,CAMPAIGNS[0].status,getCollectedRevenue()]),["2026-12-29","Ended",88500]);
});

async function openCheckout(p, extension=false, days=7) {
  await p.click("#advertiser-demo");
  if (extension) await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  await p.click("#ad-screen .ad-main");
  await p.locator(`[data-days="${days}"]`).first().click();
  await p.click("#ad-screen .ad-main");
}
async function payAndClose(p) {
  await p.click("#ad-screen .ad-main");
  await p.locator('#ad-screen .ad-main',{hasText:"Done"}).click();
}
async function blockStorage(p) {
  await p.evaluate(()=>{
    window.originalWrite=Storage.prototype.setItem;
    Storage.prototype.setItem=()=>{throw new Error("Quota exceeded")};
  });
}
async function restoreStorage(p) {
  await p.evaluate(()=>Storage.prototype.setItem=window.originalWrite);
}

for (const extensionFirst of [false,true]) {
  scenario("Two checkouts preserve both receipts when "+(extensionFirst?"extension":"listing")+" pays first",async p=>{
    const second=await p.context().newPage();
    await second.route("https://**",r=>r.abort());
    second.setDefaultTimeout(5500);
    await second.goto(p.url());
    await openCheckout(p,extensionFirst,extensionFirst?14:7);
    if (extensionFirst) {
      await second.click("#advertiser-demo");
      await second.getByText(/Promote Kollur/).click();
      await second.click('[data-package="Agent Spotlight"]');
      await second.click("#ad-screen .ad-main");
    } else await openCheckout(second,true,14);
    await payAndClose(p);
    await payAndClose(second);
    await p.reload();
    assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,billingRows().length,billingRows().filter(r=>r.record==="Extension").length]),[3,7,1]);
  });
}

scenario("Extension results start at zero and performance exports name the matching receipt",async p=>{
  await openCheckout(p,true,7);
  await payAndClose(p);
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  assert.match(await p.textContent(".ad-results"),/0Views0Clicks0Leads/);
  await p.getByText(/Demo · Advance/).click();
  await p.click("#ad-screen .ad-main");
  assert.match(await p.innerText("#ad-screen"),/Too little data/);
  assert.equal(await p.evaluate(()=>buildFilteredReportRows({startDate:"2026-12-23",endDate:"2026-12-23",metrics:["User App Views"]}).rows.find(r=>r.id==="vikarabad").invoice===CAMPAIGNS[1].termInvoice),true);
});

scenario("Reject and refund roll back, retry once and retain the original dated payment",async p=>{
  await openCheckout(p);await payAndClose(p);
  await p.click('[data-nav=requests]');
  await p.click("#req-reject-btn");
  await p.selectOption("#reject-form select",{index:1});
  await blockStorage(p);
  await p.click("#reject-form [type=submit]");
  assert.equal(await p.evaluate(()=>REJECTED_REQUESTS.length),0);
  assert.ok(await p.isVisible("#reject-form .save-error"));
  await restoreStorage(p);
  await p.click("#reject-form [type=submit]");
  await p.click("#advertiser-demo");
  assert.equal(await p.getByText(/Promote Moinabad/).count(),0);
  await p.locator("#ad-screen").getByText(/Moinabad.*Refund Pending/).click();
  assert.match(await p.innerText("#ad-screen"),/awaiting a refund/);
  await p.click("#ad-close");
  await p.evaluate(()=>setDemoDate("2026-12-24"));
  await p.click("[data-req-subtab=rejected]");
  await p.click("[data-refund-idx]");
  await p.click("#billing-confirm-submit");
  assert.ok(await p.isVisible("#billing-ref-input"));
  await p.fill("#billing-ref-input","R-123");
  await blockStorage(p);
  await p.click("#billing-confirm-submit");
  assert.deepEqual(await p.evaluate(()=>[REJECTED_REQUESTS[0].refundStatus,getCollectedRevenue()]),["Refund Pending",100300]);
  assert.equal(await p.inputValue("#billing-ref-input"),"R-123");
  await restoreStorage(p);
  await p.click("#billing-confirm-submit");
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>{
    const net=date=>{
      const {cols,rows}=buildFilteredReportRows({startDate:date,endDate:date,metrics:["Total Revenue (INR)"]});
      return rows.filter(r=>r.invoice===REJECTED_REQUESTS[0].invoice).map(cols.find(c=>c.key.startsWith("Net revenue")).fn);
    };
    return [getCollectedRevenue(),net("2026-12-23"),net("2026-12-24")];
  }),[88500,[11800],[-11800]]);
  assert.equal(await p.textContent(".package-total strong"),"₹35,400");
});

scenario("Revision holds publishing and the saved draft must be reconciled",async p=>{
  await openCheckout(p);await payAndClose(p);
  await p.click("[data-nav=requests]");
  await p.click("#req-approve-btn");
  await p.click("#ed-draft-btn");
  await p.click("[data-nav=requests]");
  await p.click("#req-changes-btn");
  await p.selectOption("#changes-reason",{index:1});
  await p.fill("#changes-note","Update the headline");
  await p.click("#changes-form [type=submit]");
  assert.ok(await p.isDisabled("#req-approve-btn"));
  assert.match(await p.innerText("#scope-review"),/1 revision/);
  await p.click("#advertiser-demo");
  await p.locator("#ad-screen").getByText(/Moinabad.*Changes Requested/).click();
  await p.fill("#ad-rev-headline","Revised headline");
  await p.click("#ad-screen .ad-main");
  await p.click("#ad-close");
  await p.click("#req-approve-btn");
  assert.equal(await p.inputValue("#ed-headline"),"Revised headline");
  await p.click("#ed-preview-btn");
  assert.ok(await p.isVisible("#revision-compare"));
  assert.ok(await p.locator("#revision-compare button").last().isDisabled());
  await p.locator("#revision-compare button").first().click();
  await p.click("#ed-preview-btn");
  await p.click("#pv-launch-btn");
  assert.deepEqual(await p.evaluate(()=>[CAMPAIGNS[0].headline,getCollectedRevenue()]),["Revised headline",100300]);
});

scenario("Trend periods, conversion and mobile review shortcut keep their scope",async p=>{
  await p.setViewportSize({width:390,height:844});
  await p.selectOption("#month-count","3");
  assert.equal(await p.locator(".funnel-bar").count(),3);
  await p.selectOption("#month-count","12");
  await p.click("#trend-data summary");
  assert.equal(await p.locator("#trend-data tbody tr").count(),12);
  await p.click('[data-overview="conv"]');
  assert.match(await p.textContent("#performance-plot"),/85/);
  await p.click("#mobile-review");
  await p.click('[data-req-subtab="inquiries"]');
  await p.click('[data-inq-filter="Agent App"]');
  assert.ok(await p.isHidden("#assign-buyer-btn"));
});

scenario("Failed assignment and preference updates restore their original state",async p=>{
  await p.click("[data-nav=requests]");
  await p.click("[data-req-subtab=inquiries]");
  await blockStorage(p);
  await p.click("#assign-buyer-btn");
  assert.ok(await p.isEnabled("#assign-buyer-btn"));
  assert.ok(await p.isHidden("#confirm-overlay"));
  await p.click(".profile-info");
  await p.click("#admin-alerts-toggle");
  assert.equal(await p.getAttribute("#admin-alerts-toggle","aria-checked"),"true");
});

scenario("Banner, proof and listing changes need an appropriate advertiser response",async p=>{
  for(const type of [0,2,3]){
    await p.evaluate(()=>switchPage("requests",{subtab:"review",reqId:"PR-1090"}));
    await p.click("#req-changes-btn");
    await p.selectOption("#changes-reason",{index:type});
    await p.fill("#changes-note","Update the requested field");
    await p.click("#changes-form [type=submit]");
    await p.click("#advertiser-demo");
    await p.locator("#ad-screen").getByText(/Keesara.*Changes Requested/).click();
    await p.click("#ad-screen .ad-main");
    assert.ok(await p.isVisible("#ad-error"));
    if (type===3) await p.fill("#ad-zone","Updated zone");
    else if (type===0) {
      await p.setInputFiles("#ad-file",path.resolve("assets/avatar.jpg"));
      await p.waitForFunction(()=>document.querySelector("#ad-error").textContent.includes("1080 × 540"));
      assert.equal(await p.evaluate(()=>PROMO_REQUESTS[0].status),"Changes Requested");
      const png=await p.evaluate(()=>{
        const canvas=document.createElement("canvas");
        canvas.width=1080;canvas.height=540;
        return canvas.toDataURL().split(",")[1];
      });
      await p.setInputFiles("#ad-file",{name:"banner.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
      await p.waitForSelector("#ad-image-check img");
    } else await p.setInputFiles("#ad-file",path.resolve("assets/camp-kyc.jpg"));
    await p.click("#ad-screen .ad-main");
    await p.waitForSelector('#ad-title:has-text("My promotions")');
    await p.click("#ad-close");
    assert.equal(await p.evaluate(()=>PROMO_REQUESTS[0].status),"Resubmitted");
  }
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS[0].zone,!!PROMO_REQUESTS[0].proof,PROMO_REQUESTS[0].revision]),["Updated zone",true,3]);
});

scenario("Fixed packages and reserved slots are consistent through checkout",async p=>{
  await p.evaluate(()=>{CAMPAIGNS[0].status="Paused";syncDynamicCounts()});
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  assert.equal(await p.locator("#ad-custom-days,#ad-slot,#ad-app").count(),0);
  await p.click('[data-package="Agent Spotlight"]');
  assert.match(await p.innerText("#ad-total"),/In-App Feed Card.*Agent App/);
  await p.click('[data-days="14"]');
  assert.match(await p.innerText("#ad-total"),/23,600/);
  assert.match(await p.textContent("#ad-period"),/29 Dec 2026/);
  await p.click("#ad-screen .ad-main");
  assert.match(await p.textContent("#ad-confirm"),/29 Dec 2026/);
  await p.click("#ad-close");
  await p.evaluate(()=>prefillAndOpenEditor(PROMO_REQUESTS[0]));
  assert.equal(await p.inputValue("#ed-start"),"2026-12-29");
  await p.fill("#ed-start","2026-12-23");
  assert.match(await p.innerText("#slot-status-banner"),/Paused/);
});

scenario("Receipt details match across queues and ended analytics cannot open the editor",async p=>{
  await p.click('[data-nav=requests]');
  await p.click('#req-inv-btn');
  const details=await p.innerText('#inv-table');
  assert.match(details,/14 days/);
  await p.click('#inv-close');
  await p.click('[data-req-subtab=payment]');
  await p.fill('#search-input','Keesara');
  await p.click('#view-receipt');
  assert.equal(await p.innerText('#inv-table'),details);
  await p.click('#inv-close');
  await p.evaluate(()=>switchPage("campaign-detail",{campaign:CAMPAIGNS[1]}));
  assert.ok(await p.isHidden("#cd-edit-btn"));
});

scenario("Unexpired paid placements survive deletion attempts and paused runs skip duration advice",async p=>{
  await p.click("[data-nav=campaigns]");
  await p.click("[data-menu-id=medchal]");
  assert.ok(await p.isDisabled("[data-cact=delete]"));
  assert.ok(await p.isHidden("#delete-modal"));
  assert.equal(await p.evaluate(()=>deleteCampaignById("medchal")),null);
  await p.click("[data-cact=pause]");
  await p.reload();
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Medchal"}).click();
  assert.match(await p.innerText("#ad-screen"),/Paused.*14 Dec/);
  await p.getByText(/Demo · Advance/).click();
  await p.click("#ad-screen .ad-main");
  assert.match(await p.innerText("#ad-screen"),/9 active days · 6 paused/);
  assert.doesNotMatch(await p.innerText("#ad-screen"),/we suggest/);
});

scenario("A campaign edit preserves reported lead sources and notifications clear incompatible filters",async p=>{
  await p.click("[data-nav=campaigns]");
  await p.click("[data-menu-id=medchal]");
  await p.click("[data-cact=edit]");
  await p.click("#ed-preview-btn");
  await p.click("#pv-launch-btn");
  await p.click("#confirm-done-btn");
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>CAMPAIGNS[0].appSplit.map(a=>a.count)),[27,15]);
  await p.fill("#camp-search-input","Chevella");
  await p.click("#notif-btn");
  const notice=p.getByRole("button",{name:/Unread, Payment Confirmed/});
  await notice.press("Enter");
  assert.equal(await p.inputValue("#camp-search-input"),"");
  assert.equal(await p.getAttribute("[data-camp-id=medchal]","aria-pressed"),"true");
});

scenario("Receipts are downloadable, searchable by reference and filtered by record type",async p=>{
  await openCheckout(p);
  assert.ok(await p.isVisible(".ad-proof"));
  await p.click("#ad-screen .ad-main");
  await p.click(".ad-receipt summary");
  const [file]=await Promise.all([p.waitForEvent("download"),p.click(".ad-receipt button")]);
  const ref=await p.evaluate(()=>paidInvoices[0].txnRef);
  assert.ok((await fs.readFile(await file.path(),"utf8")).includes(ref));
  await p.click("#ad-close");
  await p.evaluate(()=>CAMPAIGNS[0].name="Extension Homes");
  await p.click('[data-overview=pending]');
  assert.equal(await p.innerText("#pay-kpi-total"),"₹0");
  await p.click("#extension-filter");
  assert.ok(await p.isHidden("#extension-filter"));
  await p.fill("#search-input",ref);
  assert.equal(await p.innerText("#pay-kpi-count"),"1");
});

scenario("Run reports pair each invoice and reference and exclude lifetime data for partial periods",async p=>{
  await openCheckout(p,true,7);
  await payAndClose(p);
  const result=await p.evaluate(()=>{
    const rows=startDate=>buildFilteredReportRows({metrics:["Buyer Inquiries"],startDate}).rows.filter(r=>r.id==="vikarabad");
    const full=rows("2026-12-09");
    return [full.length,full[0].inquiries,full[1].inquiries,full[1].txnRef===paidInvoices[0].txnRef,rows("2026-12-11")[0].coverage];
  });
  assert.deepEqual(result,[2,24,0,true,"Partial period · unavailable"]);
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  await p.getByText(/Previous runs/).click();
  assert.match(await p.innerText(".ad-run"),/490 clicks · 24 leads/);
  await p.click("#ad-close");
  await p.evaluate(()=>switchPage("campaign-detail",{campaign:CAMPAIGNS[1]}));
  assert.equal(await p.locator("[data-tbar]").count(),0);
  await p.click("#trend-sample");
  assert.equal(await p.locator("[data-tbar]").count(),7);
});

scenario("Reports follow the demo month, retain email edits and roll back failed removal",async p=>{
  await p.evaluate(()=>{setDemoDate("2027-01-22");syncDynamicCounts()});
  await p.click("#notif-btn");
  assert.match(await p.innerText(".notif-pop-list"),/Expiry notice resolved/);
  await p.click("#notif-btn");
  await p.click("[data-nav=reports]");
  await p.click("#open-custom-report");
  assert.equal(await p.inputValue("#wiz-start-input"),"2027-01-01");
  assert.equal(await p.inputValue("#wiz-end-input"),"2027-01-22");
  await p.click('[data-wstep="3"]');
  await p.click("#wiz-edit-email");
  await p.fill("#wiz-email-input","test@example.com");
  await p.click("[data-fmt=CSV]");
  assert.equal(await p.inputValue("#wiz-email-input"),"test@example.com");
  await p.click("#wizard-cancel-btn");
  await p.click("#show-demo-jobs");
  await blockStorage(p);
  await p.click("[data-rep-act=cancel]");
  assert.equal(await p.evaluate(()=>reportsList.length),3);
  assert.match(await p.innerText("#persist-error-banner"),/Removal failed/);
});

scenario("Advertiser checks the headline and placement photo before making a payment",async p=>{
  await p.setViewportSize({width:375,height:812});
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.getByText("Edit creative").click();
  await p.fill("#ad-headline","Plots near the garden");
  await p.setInputFiles("#ad-photo",path.resolve("assets/avatar.jpg"));
  await p.waitForSelector("#photo-error:not(:empty)");
  const png=await p.evaluate(()=>{
    const canvas=document.createElement("canvas");
    canvas.width=1080;canvas.height=720;
    return canvas.toDataURL().split(",")[1];
  });
  await p.setInputFiles("#ad-photo",{name:"listing.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  await p.waitForSelector('.ad-proof img[src^="data:"]');
  await p.click("#ad-screen .ad-main");
  assert.match(await p.innerText(".ad-proof"),/Plots near the garden/);
  await payAndClose(p);
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS[0].headline,PROMO_REQUESTS[0].creativeImg.startsWith("data:")]),["Plots near the garden",true]);
});

async function campaignAction(page,id,action) {
  await page.click('[data-menu-id="'+id+'"]');
  await page.click('[data-cact="'+action+'"]');
}

scenario("Archive preserves lifetime metrics, linked leads, payments and optional extensions",async p=>{
  await p.click("[data-nav=campaigns]");
  await campaignAction(p,"vikarabad","delete");
  assert.equal(await p.innerText("#delete-confirm"),"Archive campaign");
  await p.click("#delete-confirm");
  await p.reload();
  await p.selectOption("#camp-status-select","Archived");
  assert.equal(await p.locator("[data-camp-id=vikarabad]").count(),1);
  await p.click("#camp-view-details-btn");
  assert.equal(await p.locator("[data-cd-inq]").count(),1);
  await p.evaluate(()=>switchPage("dashboard"));
  assert.match(await p.innerText("#dash-kpi-conv-delta"),/85 leads/);
  assert.equal(await p.evaluate(()=>buildFilteredReportRows({metrics:["Buyer Inquiries"]}).rows.find(r=>r.id==="vikarabad").inquiries),24);
  await openCheckout(p,true,14);
  await payAndClose(p);
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[archivedCampaigns.length,historyCampaign("vikarabad").status,getCollectedRevenue()]),[0,"Live",109740]);
  await p.evaluate(()=>switchPage("campaign-detail",{campaign:historyCampaign("vikarabad")}));
  assert.equal(await p.innerText("#cd-inquiries"),"0");
  assert.match(await p.innerText("#lifetime-stats"),/24 leads/);
});

scenario("A previous term's unpublished draft cannot replace the extended creative",async p=>{
  await p.click("[data-nav=campaigns]");
  await campaignAction(p,"medchal","edit");
  const live=await p.inputValue("#ed-headline");
  await p.fill("#ed-headline","Previous private draft");
  await p.click("#ed-draft-btn");
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Medchal"}).click();
  await p.getByText(/Demo · Advance/).click();
  await p.click("#ad-screen .ad-main");
  await p.click("#ad-screen .ad-main");
  await p.click("#ad-screen .ad-main");
  await payAndClose(p);
  await p.reload();
  await campaignAction(p,"medchal","edit");
  assert.equal(await p.inputValue("#ed-headline"),live);
  assert.equal(await p.evaluate(()=>historyCampaign("medchal").archivedEdits.at(-1).headline),"Previous private draft");
});

scenario("Shared placements identify both runs and support resume after reload",async p=>{
  await p.click("[data-nav=requests]");
  await p.click("#req-approve-btn");
  await p.fill("#ed-start","2026-12-23");
  await p.check("#ed-conflict-override");
  await p.fill("#ed-conflict-reason","Approved rotation");
  await p.click("#ed-preview-btn");
  assert.match(await p.innerText("#pv-overlap"),/Medchal Launch.*Approved rotation/);
  await p.click("#pv-launch-btn");
  await p.click("#confirm-done-btn");
  await p.reload();
  for (const id of ["medchal",await p.evaluate(()=>CAMPAIGNS.find(c=>c.name.includes("Keesara")).id)]) {
    await campaignAction(p,id,"pause");
    await campaignAction(p,id,"pause");
    assert.equal(await p.evaluate(id=>historyCampaign(id).status,id),"Live");
  }
});

scenario("Report history, preview, calendar and saved configuration management",async p=>{
  await p.click("[data-nav=reports]");
  await p.click("#open-custom-report");
  await p.click("#cal-prev-m");
  assert.equal(await p.evaluate(()=>document.activeElement.id),"cal-prev-m");
  await p.click('[data-lens="7d"]');
  await p.click('[data-wstep="3"]');
  await p.click(".wizard-export-summary summary");
  assert.match(await p.innerText(".wizard-export-summary"),/unavailable performance/);
  assert.ok(await p.locator(".wizard-export-summary dl").count()>=2);
  await p.fill("#report-name","Quarterly");
  await p.click("#wizard-next-btn");
  await p.goBack();
  assert.equal(await p.evaluate(()=>pageState.currentPage),"reports");
  await p.locator('[data-rep-act=edit]').first().click();
  await p.click('[data-wstep="3"]');
  await p.fill("#report-name","Renamed");
  await p.click("#wizard-next-btn");
  const [f]=await Promise.all([p.waitForEvent("download"),p.locator("[data-rep-act=download]").first().click()]);
  const html=await fs.readFile(await f.path(),"utf8");
  assert.match(html,/Performance is per run/);
  assert.doesNotMatch(html,/Lifetime performance/);
  await p.locator("[data-rep-act=delete]").first().click();
  await p.click("#delete-confirm");
  assert.equal(await p.evaluate(()=>reportsList.length),3);
});

scenario("Mobile history restores the selected duration, receipt scope and queue",async p=>{
  await p.setViewportSize({width:390,height:844});
  await p.click("[data-overview=pending]");
  await p.reload();
  assert.equal(await p.innerText("#pay-kpi-total"),"₹0");
  await p.click("[data-req-subtab=review]");
  await p.click("[data-req-id=PR-1088]");
  await p.goBack();
  await p.waitForSelector("#requests-list:not(.detail-open)");
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.reqId),"PR-1088");
  await openCheckout(p,false,14);
  assert.match(await p.innerText("#ad-owner-info"),/Neha Rao.*GLC-LAND-4250/);
  await p.goBack();
  assert.equal(await p.getAttribute('[data-package][aria-pressed=true]',"data-days"),"14");
  assert.equal(await p.evaluate(()=>[pageState.currentPage,PROMO_REQUESTS.length].join("-")),"requests-2");
});

scenario("Campaign publication clears conflicting filters and lets the reviewer restore them",async p=>{
  await p.click("[data-nav=campaigns]");
  await p.fill("#camp-search-input","Chevella");
  await p.click("[data-nav=requests]");
  await openCheckout(p);
  await payAndClose(p);
  await p.click("#req-approve-btn");
  await p.click("#ed-preview-btn");
  await p.click("#pv-launch-btn");
  await p.click("#confirm-done-btn");
  assert.match(await p.innerText("#camp-detail-panel"),/Moinabad/);
  await p.click("#restore-filters");
  assert.equal(await p.inputValue("#camp-search-input"),"Chevella");
});

scenario("Search follows campaign identity, original invoice and lead age",async p=>{
  await p.click("[data-nav=campaigns]");
  await campaignAction(p,"medchal","edit");
  await p.fill("#ed-name","Revised property");
  await p.click("#ed-preview-btn");
  await p.click("#pv-launch-btn");
  await p.click("#confirm-done-btn");
  await p.evaluate(()=>{setDemoDate("2027-01-22");syncDynamicCounts()});
  await p.click("[data-nav=requests]");
  await p.click("[data-req-subtab=inquiries]");
  await p.fill("#search-input"," INQ-9012 ");
  assert.match(await p.innerText("#inquiries-strip"),/23 Dec 2026/);
  assert.match(await p.innerText("#inquiries-strip"),/Revised property/);
  await p.click("[data-req-subtab=payment]");
  for (const term of ["Medchal","Revised property","GLC-LAND-4092"]) {
    await p.fill("#search-input",term);
    assert.equal(await p.innerText("#pay-kpi-count"),"1");
  }
});

scenario("A listing amendment connects the original invoice, reviewer and corrected ID",async p=>{
  await p.click("[data-nav=requests]");
  await p.click("#req-changes-btn");
  await p.selectOption("#changes-reason",{index:3});
  await p.fill("#changes-note","Correct the listing ID");
  await p.click("#changes-form [type=submit]");
  await p.click("#advertiser-demo");
  await p.locator("#ad-screen").getByText(/Keesara.*Changes Requested/).click();
  await p.fill("#ad-land","GLC-LAND-7777");
  await p.click("#ad-screen .ad-main");
  await p.waitForSelector('#ad-title:has-text("My promotions")');
  await p.click("#ad-close");
  await p.click("#req-inv-btn");
  assert.match(await p.innerText("#inv-table"),/GLC-LAND-4201 → GLC-LAND-7777/);
  await p.click("#inv-close");
  await p.click("#req-approve-btn");
  assert.equal(await p.inputValue("#ed-start"),"2026-12-29");
  await p.fill("#ed-start","2026-12-23");
  await p.click("#slot-status-banner button");
  await p.click("#ed-preview-btn");
  await p.click("#pv-launch-btn");
  await p.click("#confirm-done-btn");
  await p.reload();
  await p.click("[data-nav=requests]");
  await p.click("[data-req-subtab=payment]");
  for (const term of ["GLC-LAND-4201","GLC-LAND-7777"]) {
    await p.fill("#search-input",term);
    assert.equal(await p.innerText("#pay-kpi-count"),"1");
    assert.match(await p.innerText("#req-panel-payment"),/Reviewed by Yashwant/);
  }
});

scenario("Refund references resolve in both queues and GST is marked gross",async p=>{
  await p.click("[data-nav=requests]");
  await p.click("#req-reject-btn");
  await p.selectOption("#reject-form select",{index:1});
  await p.click("#reject-form [type=submit]");
  await p.click("[data-req-subtab=rejected]");
  await p.click("[data-refund-idx]");
  await p.fill("#billing-ref-input","REFUND-521");
  await p.click("#billing-confirm-submit");
  await p.fill("#search-input","refund-521");
  assert.match(await p.innerText("#rejected-list"),/Keesara/);
  await p.click("[data-req-subtab=payment]");
  await p.fill("#search-input","REFUND-521");
  assert.equal(await p.innerText("#pay-kpi-count"),"1");
  assert.equal(await p.innerText("#pay-kpi-total"),"₹0 net");
  assert.ok(await p.evaluate(()=>buildFilteredReportRows({metrics:["GST Collected"]}).cols.some(c=>c.key.startsWith("Gross GST"))));
});

scenario("Mobile checkout keeps pricing scrollable above both footer actions",async p=>{
  await p.setViewportSize({width:320,height:568});
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.getByText("Edit creative").click();
  await p.fill("#ad-headline","Garden plots near Moinabad ".repeat(5));
  for (const selector of [".review-price","#ad-screen .ad-main"]) {
    const result=await p.evaluate(()=>{
      const content=document.querySelector(".ad-body");
      content.scrollTop=content.scrollHeight;
      const box=content.getBoundingClientRect(), footer=document.querySelector(".ad-footer").getBoundingClientRect();
      return box.height>80 && box.bottom<=footer.top && footer.bottom<=innerHeight &&
        document.querySelector(".ad-summary").getBoundingClientRect().bottom<=footer.top;
    });
    assert.equal(result,true);
    if(selector===".review-price") await p.click(selector);
  }
  await p.getByText("Change selection").click();
  assert.equal(await p.getAttribute('[data-package][aria-pressed=true]',"data-days"),"7");
});

scenario("Saved report removal can be cancelled or retried after storage failure",async p=>{
  await p.click("[data-nav=reports]");
  await p.click("[data-rep-act=delete]");
  await p.click("#delete-cancel");
  assert.equal(await p.evaluate(()=>reportsList.length),3);
  await p.click("[data-rep-act=delete]");
  await blockStorage(p);
  await p.click("#delete-confirm");
  assert.equal(await p.evaluate(()=>reportsList.length),3);
  await restoreStorage(p);
  await p.click("#delete-confirm");
  await p.reload();
  assert.equal(await p.evaluate(()=>reportsList.length),2);
});

scenario("Run activity, new performance metrics and lifetime spend stay aligned after extension",async p=>{
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  await p.click("#ad-screen .ad-main");
  assert.deepEqual(await p.locator("#rate-change dd").allTextContents(),["₹11,800","₹21,240"]);
  assert.match(await p.innerText("#rate-change"),/₹843\/day[\s\S]*₹1,517\/day/);
  assert.match(await p.innerText("#rate-change"),/\+₹9,440 \(\+80%\)/);
  await p.click("#ad-screen .ad-main");
  await p.click("#ad-screen .ad-main");
  await p.waitForSelector("#ad-screen .ad-main:has-text('Done')");
  await p.click("#ad-close");
  const values=await p.evaluate(()=>{
    const {rows,cols}=buildFilteredReportRows({metrics:["Clicks","CTR","Click to lead","Cost per lead","Featured Listing"]});
    return rows.filter(r=>r.name==="Vikarabad Plots").map(r=>cols.slice(-5).map(c=>c.fn(r)));
  });
  assert.deepEqual(values,[[490,"4.38","4.90","491.67","No"],[0,"—","—","—","Yes"]]);
  await p.click("[data-nav=campaigns]");
  await p.fill("#camp-search-input","Vikarabad");
  assert.match(await p.innerText("#campaign-cards-list"),/33,040/);
  assert.match(await p.innerText("#camp-detail-panel"),/Day 1 of 14/);
  const [file]=await Promise.all([p.waitForEvent("download"),p.click("#export-inventory")]);
  assert.match(await fs.readFile(await file.path(),"utf8"),/33040/);
  await p.click("#camp-view-details-btn");
  await p.click("#receipt-list summary");
  assert.match(await p.innerText("#receipt-list"),/21,240[\s\S]*11,800/);
  await p.click("#cd-invoice-btn");
});

scenario("Mobile package selection reprices, shows the demo notice and links the paid request",async p=>{
  await p.setViewportSize({width:320,height:568});
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.click('[data-days="14"]');
  await p.click(".review-price");
  assert.match(await p.innerText("#ad-confirm"),/11 Jan 2027/);
  assert.match(await p.innerText(".ad-main"),/23,600/);
  assert.equal(await p.evaluate(()=>document.querySelector(".demo-payment").getBoundingClientRect().top>0 &&
    document.querySelector(".ad-main").getBoundingClientRect().bottom<=innerHeight),true);
  await p.click("#ad-screen .ad-main");
  await p.getByText("View request",{exact:true}).click();
  assert.match(await p.innerText("#ad-screen"),/Moinabad[\s\S]*PR-.*14 days/);
});

scenario("Summary cards retain inventory filters and the queue sorts by submission",async p=>{
  await p.click("[data-nav=campaigns]");
  await p.click("[data-camp-tab=user]");
  await p.fill("#camp-search-input","Vikarabad");
  await p.click("[data-summary=active]");
  assert.equal(await p.inputValue("#camp-search-input"),"Vikarabad");
  assert.equal(await p.getAttribute("[data-camp-tab=user]","aria-selected"),"true");
  assert.equal(await p.innerText("#inventory-total"),"0");
  await p.click("[data-nav=requests]");
  await p.selectOption("#review-order","old");
  assert.match(await p.locator(".desk-request").first().innerText(),/10:15 IST/);
});

scenario("Previewing a chart bar preserves the pin and search jumps to the matching section",async p=>{
  await p.locator(".funnel-bar").first().focus();
  assert.equal(await p.locator(".funnel-bar").last().getAttribute("aria-pressed"),"true");
  await p.keyboard.press("Enter");
  assert.equal(await p.locator(".funnel-bar").first().getAttribute("aria-pressed"),"true");
  for(const section of [".buyers-card",".reports-table-wrap"]){
    if(section.includes("reports")) await p.click("[data-nav=reports]");
    await p.fill("#search-input","nomatches123");
    assert.match(await p.innerText("#search-result-link"),/^0 matching/);
    await p.press("#search-input","Enter");
    assert.ok(await p.evaluate(s=>document.activeElement.matches(s),section));
  }
});

scenario("Decision forms clear canceled notes and Back stays on the reviewed request",async p=>{
  await p.click("[data-nav=requests]");
  await p.click("#req-reject-btn");
  await p.selectOption("#reject-form select",{index:2});
  await p.fill("#reject-form input","Private note");
  await p.click("#reject-cancel");
  await p.click("[data-req-id=PR-1088]");
  await p.click("#req-reject-btn");
  assert.equal(await p.inputValue("#reject-form input"),"");
  assert.equal(await p.inputValue("#reject-form select"),"");
  await p.goBack();
  await p.waitForSelector("#reject-modal.hidden",{state:"attached"});
  assert.equal(await p.evaluate(()=>[pageState.selectedReqId,document.querySelector(".dashboard-canvas").inert].join("/")),"PR-1088/false");
  assert.equal(await p.evaluate(()=>pageState.currentPage),"requests");
  await p.setViewportSize({width:844,height:390});
  await p.click("[data-req-id=PR-1088]");
  await p.click("#req-changes-btn");
  assert.ok(await p.evaluate(()=>document.querySelector("#changes-form button[type=submit]").getBoundingClientRect().bottom<=innerHeight));
  await p.fill("#changes-note","  ");
  await p.click("#changes-form button[type=submit]");
  assert.ok(await p.innerText("#revision-error"));
});

scenario("Mobile campaign filters survive reload and temporary changes",async p=>{
  await p.setViewportSize({width:390,height:844});
  await p.click("[data-nav=campaigns]");
  await p.fill("#camp-search-input","Chevella");
  await p.locator("[data-camp-id]").first().click();
  await p.reload();
  await p.click(".return-list");
  await p.waitForURL("**#campaigns");
  assert.equal(await p.inputValue("#camp-search-input"),"Chevella");
  await p.evaluate(()=>revealCampaign("medchal"));
  await p.reload();
  await p.click("#restore-filters");
  assert.equal(await p.inputValue("#camp-search-input"),"Chevella");
  assert.equal(await p.locator("[data-camp-id]:visible").count(),1);
});

scenario("Mobile reviewer returns from the editor to the selected request",async p=>{
  await p.setViewportSize({width:390,height:844});
  await p.click("[data-nav=requests]");
  await p.click("[data-req-id=PR-1088]");
  await p.click("#req-approve-btn");
  await p.click("#ed-back-btn");
  await p.waitForSelector("#request-detail-panel:visible");
  assert.match(await p.innerText("#request-detail-panel"),/PR-1088/);
  await p.goBack();
  await p.waitForSelector("[data-req-id=PR-1088]:visible");
});

scenario("Checkout Back keeps the listing draft and the payment review shows the app preview",async p=>{
  await p.setViewportSize({width:390,height:844});
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.getByText("Edit creative",{exact:true}).click();
  await p.fill("#ad-headline","Plot for sale ".repeat(10).trim());
  await p.click('[data-days="14"]');
  await p.locator("#ad-screen").getByText("Back",{exact:true}).click();
  await p.click("#ad-screen .ad-main");
  assert.equal(await p.getAttribute('[data-package][aria-pressed=true]',"data-days"),"14");
  assert.equal(await p.inputValue("#ad-headline"),"Plot for sale ".repeat(10).trim());
  await p.click(".review-price");
  await p.click(".checkout-preview summary");
  assert.ok(await p.locator(".checkout-preview .phone-frame:visible").count());
});

scenario("Wizard focus and error recovery work on narrow screens with all metrics",async p=>{
  await p.setViewportSize({width:390,height:844});
  await p.click("[data-nav=reports]");
  await p.click("#open-custom-report");
  await p.click("#wizard-next-btn");
  assert.equal(await p.evaluate(()=>document.activeElement.textContent),"Choose metrics");
  await p.click("#wiz-clear-all");
  await p.click("#wizard-next-btn");
  assert.ok(await p.evaluate(()=>document.querySelector("#wizard-error").getBoundingClientRect().bottom<innerHeight));
  await p.click("#wiz-select-all");
  await p.click("#wizard-next-btn");
  await p.click("#wizard-next-btn");
  assert.ok(await p.evaluate(()=>reportsList[0].name.length<=80));
  const [file]=await Promise.all([p.waitForEvent("download"),p.locator("[data-rep-act=download]").first().click()]);
  const report=await fs.readFile(await file.path(),"utf8");
  await p.setContent(report);
  await p.emulateMedia({media:"print"});
  assert.ok(await p.locator("table").count()>1);
  assert.ok(await p.evaluate(()=>[...document.querySelectorAll("table")].every(t=>t.scrollWidth<=document.body.clientWidth)));
});

scenario("Invalid phones and unreadable photos remain actionable with confirmations off",async p=>{
  await p.click(".profile-info");
  await p.click("#admin-alerts-toggle");
  await p.setInputFiles("#prof-avatar-input",{name:"broken.png",mimeType:"image/png",buffer:Buffer.from("invalid")});
  await p.waitForSelector("#photo-alert:visible");
  await p.fill("#prof-phone","x1234567890");
  await p.click("#prof-save-btn");
  assert.equal(await p.evaluate(()=>document.activeElement.id),"prof-phone");
  assert.equal(await p.getAttribute("#prof-phone","aria-invalid"),"true");
  await p.fill("#prof-phone","+91 98765 43210");
  await p.fill("#prof-first","Asha");
  await p.click("#prof-save-btn");
  assert.equal(await p.getAttribute(".profile-avatar","alt"),"Asha Singh");
});

scenario("Narrow checkout shows paid terms beside confirmation before any scroll",async p=>{
  await p.setViewportSize({width:320,height:568});
  await p.click("#advertiser-demo");
  await p.selectOption("#ad-owner","Neha Rao");
  assert.equal(await p.locator(".promotion-row").count(),1);
  await p.click("#ad-screen .ad-main");
  assert.match(await p.innerText(".review-price"),/7 days.*11,800/);
  assert.ok(await p.evaluate(()=>document.querySelector(".bundle-options").getBoundingClientRect().bottom<document.querySelector(".ad-footer").getBoundingClientRect().top));
  await p.click(".review-price");
  assert.match(await p.innerText(".ad-footer"),/23 Dec 2026.*29 Dec 2026[\s\S]*1,800 GST[\s\S]*7 days[\s\S]*Pay ₹11,800/);
  assert.ok(await p.evaluate(()=>document.querySelector(".ad-footer").getBoundingClientRect().bottom<=innerHeight));
});

scenario("Ended run keeps selected days when the advertiser reopens extension options",async p=>{
  await p.setViewportSize({width:320,height:568});
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  assert.ok(await p.evaluate(()=>document.querySelector(".ad-footer").getBoundingClientRect().bottom<=innerHeight));
  await p.click("#ad-screen .ad-main");
  await p.click('[data-days="30"]');
  await p.click("#ad-screen .ad-alt");
  await p.click("#ad-screen .ad-main");
  assert.equal(await p.getAttribute('[data-package][aria-pressed=true]',"data-days"),"30");
  await p.click(".review-price");
  assert.match(await p.innerText(".ad-footer"),/30 days/);
  await p.getByText("Cancel payment",{exact:true}).click();
  assert.equal(await p.evaluate(()=>historyCampaign("vikarabad").status),"Ended");
});

scenario("Buyer deep links clear incompatible filters and restore the previous queue",async p=>{
  await p.click("[data-nav=requests]");
  await p.click("[data-req-subtab=inquiries]");
  await p.selectOption("#inq-order","old");
  assert.match(await p.locator(".new-lead-chip").first().innerText(),/Sneha/);
  await p.selectOption("#inq-status-filter","assigned");
  await p.selectOption("#inq-campaign-filter","vikarabad");
  await p.click("[data-nav=campaigns]");
  await p.click("#camp-view-details-btn");
  await p.click("[data-cd-inq]");
  assert.match(await p.innerText("#inquiry-detail-grid"),/Aditi/);
  await p.click("#restore-inquiries");
  assert.equal(await p.inputValue("#inq-status-filter"),"assigned");
  assert.equal(await p.inputValue("#inq-campaign-filter"),"vikarabad");
  await p.click("[data-nav=campaigns]");
  await p.click("#camp-view-details-btn");
  await p.click("#cd-view-all-inq");
  assert.equal(await p.locator(".new-lead-chip").count(),3);
});

scenario("Scheduled analytics and campaign exports preserve rate and lead semantics",async p=>{
  await p.click("[data-nav=campaigns]");
  await p.click("[data-sort=endDate]");
  assert.equal(await p.locator("[data-camp-id]").first().getAttribute("data-camp-id"),"vikarabad");
  await p.click("[data-camp-tab=agent]");
  assert.match(await p.innerText("#campaign-cards-list"),/Sample split/);
  await p.click("[data-camp-id=shadnagar]");
  await p.click("#camp-view-details-btn");
  assert.match(await p.innerText("#run-scope"),/Scheduled/);
  assert.equal(await p.innerText("#cd-ctr"),"—");
  assert.equal(await p.innerText("#cd-inq-rate"),"—");
  assert.equal(await p.locator("#run-metrics dd").count(),6);
  await p.goBack();
  await p.click("[data-nav=reports]");
  const [file]=await Promise.all([p.waitForEvent("download"),p.click("[data-template-dl^=user-vs-agent]")]);
  assert.match(await fs.readFile(await file.path(),"utf8"),/Medchal Launch.*Sample split/);
});

scenario("Prepaid review has a placement preview and survives editor refresh",async p=>{
  await p.click("[data-nav=requests]");
  await p.click(".placement-proof summary");
  assert.equal(await p.locator(".placement-proof .phone-frame:visible").count(),2);
  assert.match(await p.innerText(".review-window"),/29 Dec 2026/);
  await p.click("#req-approve-btn");
  assert.equal(await p.inputValue("#ed-start"),"2026-12-29");
  await p.reload();
  assert.match(await p.innerText("#request-detail-panel"),/PR-1090/);
});

scenario("Report draft restores the selected metrics, recipient edit and name on refresh",async p=>{
  await p.click("[data-nav=reports]");
  await p.fill("#search-input","GST");
  assert.ok(await p.isHidden("#report-templates"));
  await p.click("#open-custom-report");
  await p.click("#wizard-next-btn");
  await p.click("#wiz-select-all");
  await p.click("#wizard-next-btn");
  await p.fill("#report-name","Retained name");
  await p.click("#wiz-edit-email");
  assert.equal(await p.evaluate(()=>document.activeElement.id),"wiz-email-input");
  await p.fill("#wiz-email-input","invalid");
  await p.click("#wiz-edit-email");
  assert.equal(await p.getAttribute("#wiz-email-input","aria-invalid"),"true");
  await p.reload();
  assert.equal(await p.inputValue("#report-name"),"Retained name");
  assert.equal(await p.inputValue("#wiz-email-input"),"invalid");
  assert.ok(await p.evaluate(()=>flowState.wizardMetrics.size>5));
  await p.click("#wizard-cancel-btn");
  await p.click("#open-custom-report");
  assert.equal(await p.evaluate(()=>flowState.wizardStep),1);
});

scenario("Generated names are previewed and unique for repeated saved reports",async p=>{
  await p.click("[data-nav=reports]");
  for(let i=0;i<2;i++){
    await p.click("#open-custom-report");
    await p.click('[data-wstep="3"]');
    const preview=await p.innerText("#name-preview");
    await p.click("#wizard-next-btn");
    const name=await p.evaluate(()=>reportsList[0].name);
    assert.ok(preview.endsWith(name));
    if(i) assert.match(name,/\(2\)$/);
  }
});

scenario("A rejected invoice links to the receipt and a recorded refund reconciles to zero",async p=>{
  await p.click("[data-nav=requests]");
  await p.click("#req-reject-btn");
  await p.selectOption("#reject-form select",{index:1});
  await p.click("#reject-form [type=submit]");
  await p.click("[data-req-subtab=rejected]");
  await p.click("[data-rejected-invoice]");
  assert.match(await p.innerText("#inv-title"),/INV-2026-0421/);
  await p.click("#inv-close");
  await p.click("[data-refund-idx]");
  await p.fill("#billing-ref-input","REV-432");
  await p.click("#billing-confirm-submit");
  await p.click("[data-req-subtab=payment]");
  await p.selectOption("#receipt-type","refunds");
  assert.equal(await p.innerText("#pay-kpi-count"),"1");
  assert.match(await p.innerText("#payment-detail-panel"),/Refunded · 23 Dec 2026[\s\S]*−₹23,600[\s\S]*Net payment[\s\S]*₹0/);
  await p.reload();
  assert.equal(await p.inputValue("#receipt-type"),"refunds");
});

scenario("Phone navigation, notification controls and filtered results stay in view",async p=>{
  await p.setViewportSize({width:320,height:568});
  await p.click("#notif-btn");
  assert.ok(await p.evaluate(()=>{
    const panel=document.querySelector("#notif-popover").getBoundingClientRect();
    return panel.top>=document.querySelector(".navbar").getBoundingClientRect().bottom &&
      panel.bottom<=innerHeight && panel.left>=0 && panel.right<=innerWidth;
  }));
  await p.click("#notif-close");
  assert.equal(await p.evaluate(()=>document.activeElement.id),"notif-btn");
  await p.fill("#search-input","Keesara");
  assert.ok(await p.evaluate(()=>document.querySelector(".buyers-card").getBoundingClientRect().top<
    document.querySelector(".overview-charts").getBoundingClientRect().top));
  await p.fill("#search-input","");
  await p.selectOption("#month-count","3");
  await p.click("#view-toggle");
  assert.match(await p.innerText("#performance-title"),/Lifetime/);
  await p.click("#view-toggle");
  assert.equal(await p.inputValue("#month-count"),"3");
});

scenario("A renewal in another tab invalidates a stale package reservation before payment",async p=>{
  const second=await p.context().newPage();
  await second.route("https://**",r=>r.abort());
  await second.goto(p.url());
  await openCheckout(p,true,14);
  await openCheckout(second);
  await payAndClose(p);
  await second.click("#ad-screen .ad-main");
  await second.waitForSelector("#ad-error:not(:empty)");
  assert.deepEqual(await second.evaluate(()=>[PROMO_REQUESTS.length,billingRows().length]),[2,6]);
});

scenario("Package creation, same-placement pricing, edits and disabling preserve earlier purchases",async p=>{
  await p.click("[data-nav=packages]");
  await p.click("#new-pack");
  await p.fill("#pack-form [name=pkg]","Buyer week");
  await p.fill("#pack-form [name=benefit]","Buyers seeking managed plots");
  await p.fill("#pack-form [name=base]","2500");
  await p.check("#confirm-terms input");
  await p.click("#pack-form [type=submit]");
  await p.reload();
  assert.equal(await p.locator(".pack-product").count(),4);
  await p.click("[data-nav=dashboard]");
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.click('[data-package="Buyer week"]');
  await p.click(".review-price");
  assert.match(await p.innerText("#ad-total, .ad-summary"),/2,950/);
  await payAndClose(p);
  await p.click("[data-nav=packages]");
  await p.locator("[data-edit-pack]").last().click();
  await p.fill("#pack-form [name=pkg]","Buyer launch");
  await p.fill("#pack-form [name=base]","3500");
  await p.fill("#pack-form [name=rate14]","4000");
  await p.check("#confirm-terms input");
  await p.click("#pack-form [type=submit]");
  await p.locator("[data-toggle-pack]").last().click();
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>{
    const r=PROMO_REQUESTS[0],g=packageStats().at(-1);
    return [r.pkg,r.totalFee,g.pkg,g.sales,g.fee,g.history[0].base,renewalOptions(r)[1].base,g.disabled];
  }),["Buyer week",2950,"Buyer launch",1,2950,2500,4000,true]);
  await p.click("[data-nav=dashboard]");
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  assert.equal(await p.locator('[data-package="Buyer launch"]').count(),0);
});
scenario("Package filters link paid requests to availability and reconcile the report",async p=>{
  await p.click("[data-open-pack=both]");
  assert.equal(await p.inputValue("#camp-package"),"both");
  await p.click("#camp-pack-pending");
  assert.equal(await p.locator("[data-req-id]").count(),1);
  assert.match(await p.innerText("#request-detail-panel"),/Both Apps Bundle/);
  await p.click("[data-nav=dashboard]");
  await p.selectOption("#pack-range","custom");
  await p.fill("#pack-from","2026-12-22");
  await p.fill("#pack-to","2026-12-22");
  assert.equal(await p.textContent(".package-total strong"),"₹0");
  await p.selectOption("#pack-range","1");
  assert.equal(await p.textContent(".package-total strong"),"₹35,400");
  await p.click("#pack-report-link");
  assert.match(await p.innerText("#pack-analysis"),/23,600/);
  await p.evaluate(()=>window.downloadFile=(_,data)=>window.packCsv=data);
  await p.click("#pack-export");
  assert.match(await p.evaluate(()=>window.packCsv),/"Both Apps Bundle","1","23600"/);
  await p.click("[data-nav=dashboard]");
  await openCheckout(p,false,14);
  assert.match(await p.textContent("#ad-confirm"),/1 paid request.*12 Jan 2027/);
});
scenario("Disabled sales prevent stale checkout, and catalog storage failure can be retried",async p=>{
  await openCheckout(p);
  const admin=await p.context().newPage();
  await admin.route("https://**",r=>r.abort());
  await admin.goto(p.url().split("#")[0]+"#packages");
  await admin.click("[data-edit-pack=field]");
  await admin.fill("[name=base]","17000");
  await admin.check("#confirm-terms input");
  await blockStorage(admin);
  await admin.click("#pack-form [type=submit]");
  assert.equal(await admin.evaluate(()=>farmlandPackages[0].base),10000);
  await restoreStorage(admin);
  await admin.click("#pack-form [type=submit]");
  await admin.click("[data-toggle-pack=field]");
  await p.click("#ad-screen .ad-main");
  await p.waitForSelector("#ad-error:not(:empty)");
  assert.equal(await p.evaluate(()=>PROMO_REQUESTS.length),2);
});
scenario("Renewal decisions, legacy prices and dashboard results use recorded run totals",async p=>{
  assert.equal(await p.evaluate(()=>getFilteredMonthlySeries("5","All Apps").bars5.at(-1)[2]),1680);
  await p.click("[data-nav=packages]");
  await p.locator("#legacy-rates .pack-header",{hasText:"Featured Listing"}).locator("button").click();
  await p.fill("[name=rate14]","11000");
  await p.check("#confirm-terms input");
  await p.click("#pack-form [type=submit]");
  await p.click("[data-nav=dashboard]");
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  assert.match(await p.innerText("#ad-screen"),/12,980/);
  await p.getByText("No thanks",{exact:true}).click();
  await p.reload();
  assert.match(await p.evaluate(()=>campaignPackageInfo(historyCampaign("vikarabad"))),/Declined/);
  await p.click("#advertiser-demo");
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  assert.match(await p.innerText("#ad-screen"),/Renewal declined/);
  assert.equal(await p.innerText("#ad-screen .ad-main"),"Reconsider renewal");
  await p.click("#ad-close");
  await openCheckout(p,true,14);
  await payAndClose(p);
  assert.equal(await p.innerText("#pack-rate"),"100%");
  assert.equal(await p.textContent(".package-total strong"),"₹35,400");
  assert.equal(await p.evaluate(()=>getFilteredMonthlySeries("5","All Apps").bars5.at(-1)[2]),1680);
});

scenario("Invalid package dates block exports and report dates persist independently",async p=>{
  await p.selectOption("#pack-range","custom");
  await p.fill("#pack-from","2026-12-23");
  await p.fill("#pack-to","2026-12-22");
  assert.ok(await p.isDisabled("#pack-report-link"));
  assert.equal(await p.getAttribute("#pack-to","aria-invalid"),"true");
  await p.fill("#pack-from","2026-12-21");
  await p.click('[data-open-pack=both]');
  assert.ok(await p.isHidden("#camp-pack-pending"));
  await p.click("#camp-package-period");
  await p.click("#camp-pack-pending");
  assert.equal(await p.locator("[data-req-id]").count(),1);
  await p.click("[data-nav=dashboard]");
  await p.click("#pack-report-link");
  assert.equal(await p.inputValue("#report-to"),"2026-12-22");
  await p.fill("#report-from","2026-12-23");
  assert.equal(await p.locator("#pack-export").count(),0);
  await p.fill("#report-to","2026-12-23");
  await p.reload();
  assert.equal(await p.inputValue("#report-to"),"2026-12-23");
  await p.click("[data-nav=dashboard]");
  assert.equal(await p.inputValue("#pack-to"),"2026-12-22");
  await p.click("[data-pack-page=reports]");
  assert.equal(await p.inputValue("#report-range"),"");
  assert.match(await p.innerText("#pack-analysis"),/0 of 1 expired/);
});
scenario("Reviewed package edits split historical sales and prevent contradictory copy",async p=>{
  await p.click("[data-nav=packages]");
  await p.click("[data-edit-pack=both]");
  await p.selectOption("[name=audience]","Agent App");
  await p.fill("[name=days]","7");
  await p.fill("[name=base]","3000");
  assert.match(await p.innerText("#pack-preview"),/conflicts/);
  await p.check("#confirm-terms input");
  await p.click("#pack-form [type=submit]");
  assert.ok(await p.isVisible("#catalog-dialog"));
  await p.fill("#pack-form [name=pkg]","Agent banner");
  await p.fill("#pack-form [name=benefit]","Connect with brokers");
  assert.ok(!(await p.isChecked("#confirm-terms input")));
  await p.check("#confirm-terms input");
  await p.click("#pack-form [type=submit]");
  await p.reload();
  const versions=await p.evaluate(()=>packageStats("",TODAY_ISO,false,true).filter(g=>g.key==="both").map(g=>[g.label,g.sales,g.fee]));
  assert.deepEqual(versions,[["Agent banner · v2",0,0],["Both Apps Bundle · v1",1,23600]]);
  await p.click("[data-toggle-pack=both]");
  await p.click("#catalog-feedback button");
  assert.ok(await p.evaluate(()=>!farmlandPackages.at(-1).disabled));
  await p.click("[data-nav=dashboard]");
  await p.click('[data-open-pack="both@1"]');
  await p.click("#camp-pack-pending");
  assert.match(await p.innerText("#requests-list"),/Both Apps Bundle/);
  await p.reload();
  assert.equal(await p.inputValue("#review-package"),"both@1");
});
scenario("Other revenue and adjustments reconcile to distinct receipt groups",async p=>{
  await p.click("#pack-other");
  assert.equal(await p.innerText("#pay-kpi-total"),"₹53,100");
  assert.equal(await p.locator("[data-pay-idx]").count(),3);
  await p.evaluate(()=>{
    paidInvoices.push({...paidInvoices[0],invoice:"ADJ-900",adjustmentFor:paidInvoices[0].invoice,total:1180,base:1000});
    syncDynamicCounts();
  });
  await p.selectOption("#receipt-type","adjustments");
  assert.equal(await p.innerText("#pay-kpi-total"),"₹1,180");
  await p.selectOption("#receipt-type","originals");
  assert.equal(await p.innerText("#pay-kpi-total"),"₹88,500");
  await p.selectOption("#receipt-type","other");
  assert.equal(await p.innerText("#pay-kpi-total"),"₹54,280");
});
scenario("Competing starts stay beside mobile payment and preview and filters remain accessible",async p=>{
  await p.setViewportSize({width:320,height:568});
  await p.click("#advertiser-demo");
  await p.click("#ad-screen .ad-main");
  await p.click('[data-days="14"]');
  await p.getByText("Preview placement",{exact:true}).click();
  await p.waitForSelector("#placement-screens .phone-frame");
  assert.equal(await p.locator("#placement-screens .phone-frame:visible").count(),2);
  await p.click(".review-price");
  assert.match(await p.innerText(".ad-footer"),/29 Dec 2026[\s\S]*12 Jan 2027/);
  assert.ok(await p.evaluate(()=>document.querySelector(".ad-footer").getBoundingClientRect().bottom<=innerHeight));
  await p.click("#ad-close");
  await p.click("[data-nav=campaigns]");
  await p.click("#inventory-filter-toggle");
  assert.ok(await p.isHidden("#camp-package"));
  await p.click("#inventory-filter-toggle");
  assert.ok(await p.isVisible("#camp-package"));
  await p.click("[data-nav=requests]");
  await p.selectOption("#review-filter","Slot conflicts");
  assert.equal(await p.locator(".slot-note.busy").count(),2);
});

scenario("Purchase dates survive package changes until explicitly cleared", async p=>{
  await p.selectOption("#pack-range","custom");
  await p.fill("#pack-from","2026-12-21");
  await p.fill("#pack-to","2026-12-22");
  await p.click("[data-open-pack=both]");
  await p.selectOption("#camp-package","agent");
  assert.ok(await p.isVisible("#camp-package-period"));
  assert.ok(await p.isHidden("#camp-pack-pending"));
  await p.selectOption("#camp-package","");
  assert.ok(await p.isVisible("#camp-package-period"));
  await p.click("#clear-campaign-scope");
  assert.ok(await p.isHidden("#camp-package-period"));
});
scenario("Mobile checkout retains package and queue estimate through request details",async p=>{
  await p.setViewportSize({width:320,height:568});
  await openCheckout(p,false,14);
  assert.match(await p.innerText("#ad-confirm"),/Both Apps Bundle/);
  await p.click("#ad-screen .ad-main");
  assert.match(await p.innerText("#ad-screen"),/Possible start 12 Jan 2027/);
  await p.getByRole("button",{name:"View request",exact:true}).click();
  assert.match(await p.innerText("#ad-screen"),/Possible start 12 Jan 2027/);
});
scenario("Variable terms trigger daily rate review and exports include purchased terms",async p=>{
  await p.click("#pack-report-link");
  await p.evaluate(()=>window.downloadFile=(_,data)=>window.packCsv=data);
  await p.click("#pack-export");
  assert.match(await p.evaluate(()=>window.packCsv),/"14 days","Home Banner","Both apps"/);
  await p.click("[data-nav=packages]");
  await p.click("[data-edit-pack=both]");
  await p.fill("#pack-form [name=days]","8");
  await p.fill("#pack-form [name=base]","3000");
  assert.match(await p.innerText("#pack-preview"),/day vs/);
  assert.ok(await p.isVisible("#confirm-terms"));
});

scenario("Competing approvals show the peer, update for a later start and compare checkout dates",async p=>{
  await openCheckout(p,false,14);
  await payAndClose(p);
  await p.click('[data-nav=requests]');
  const first=p.locator("[data-req-id]").first();
  await first.click();
  assert.match(await first.innerText(),/Competing requests/);
  assert.match(await p.innerText(".queue-peer"),/Keesara Farm Plot.*PR-1090/);
  await p.click(".queue-peer");
  assert.match(await p.innerText("#request-detail-panel h2"),/Keesara/);
  await p.click(".queue-peer");
  assert.match(await p.innerText("#request-detail-panel h2"),/Moinabad/);
  await p.click("#req-approve-btn");
  assert.match(await p.innerText("#paid-terms"),/12 Jan 2027/);
  await p.fill("#ed-start","2027-01-26");
  assert.doesNotMatch(await p.innerText("#paid-terms"),/12 Jan 2027/);
  await p.click("#ed-preview-btn");
  assert.match(await p.innerText("#pv-comparison"),/Both Apps Bundle.*29 Dec 2026.*dates changed/);
  assert.match(await p.innerText("#pv-dates"),/26 Jan 2027/);
});
scenario("Package pricing review only blocks changes and off-sale listings disclose availability",async p=>{
  await p.click("[data-nav=packages]");
  await p.click("[data-edit-pack=both]");
  assert.ok(await p.isHidden("#confirm-terms"));
  await p.keyboard.press("Escape");
  for(const key of ["agent","both","field"]) await p.click("[data-toggle-pack="+key+"]");
  await p.click("[data-nav=dashboard]");
  await p.click("#advertiser-demo");
  assert.match(await p.innerText("#ad-screen"),/Packages unavailable/);
  assert.ok(await p.isDisabled("#ad-screen .ad-main"));
  await p.locator(".ad-row",{hasText:"Vikarabad"}).click();
  assert.ok(await p.isEnabled("#ad-screen .ad-main"));
});
scenario("Package views separate delivery from sales and restore custom dates after lifetime renewal review",async p=>{
  await p.click("#package-views [data-metric=inquiries]");
  assert.match(await p.innerText("#package-results"),/No measured runs yet/);
  await p.click("#pack-report-link");
  await p.selectOption("#report-range","custom");
  await p.fill("#report-from","2026-12-20");
  await p.fill("#report-to","2026-12-22");
  assert.match(await p.innerText("#pack-analysis"),/No purchases in this period/);
  await p.click("[data-nav=dashboard]");
  await p.click("#pack-rate");
  assert.equal(await p.getAttribute("[data-report-view=Renewals]","aria-pressed"),"true");
  await p.click("#restore-report-period");
  assert.equal(await p.inputValue("#report-to"),"2026-12-22");
  await p.click("#all-purchases");
  await p.setViewportSize({width:390,height:844});
  await p.click("[data-report-view=Performance]");
  await p.locator(".purchase-cards summary").first().click();
  assert.match(await p.locator(".purchase-cards details").first().innerText(),/Clicks/);
  await p.click("[data-nav=dashboard]");
  await p.click("#dash-expiring");
  assert.equal(await p.inputValue("#camp-status-select"),"week");
  assert.equal(await p.locator("[data-camp-id]").count(),await p.evaluate(()=>CAMPAIGNS.filter(expiresThisWeek).length));
});

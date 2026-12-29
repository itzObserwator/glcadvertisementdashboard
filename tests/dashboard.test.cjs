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
    const page = await browser.newPage({reducedMotion: process.env.TEST_MOTION || "reduce"});
    t.after(() => page.close());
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
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,PROMO_REQUESTS[0].days,getCollectedRevenue()]),[3,14,109740]);
  await p.click('[data-nav="requests"]');
  await p.click("#req-approve-btn");
  for(const id of ["ed-budget","ed-end","ed-pay-status","ed-slot","ed-type"]) assert.ok(await p.isDisabled("#"+id));
  await p.fill("#ed-start","2026-12-24");
  assert.equal(await p.inputValue("#ed-end"),"2027-01-06");
  await p.click("#ed-preview-btn");
  await p.click("#pv-launch-btn");
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,CAMPAIGNS[0].duration,getCollectedRevenue()]),[2,"14 Days",109740]);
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
    await p.click('[data-menu-id="medchal"]');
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

scenario("Report step shortcuts validate dates and generated files identify lifetime metrics", async p => {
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
  assert.match(await fs.readFile(await file.path(),"utf8"),/lifetime User App views/);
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
  assert.match(await p.textContent("#ad-error"),/not completed/);
  assert.deepEqual(await p.evaluate(()=>[PROMO_REQUESTS.length,getCollectedRevenue()]),[2,88500]);
  await p.evaluate(()=>Storage.prototype.setItem=window.save);
  await p.click("#ad-screen .ad-main");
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
  assert.deepEqual(await p.evaluate(()=>[CAMPAIGNS[0].status,getCollectedRevenue()]),["Ended",88500]);
  await p.reload();
  assert.deepEqual(await p.evaluate(()=>[TODAY_ISO,CAMPAIGNS[0].status,getCollectedRevenue()]),["2026-12-29","Ended",88500]);
});

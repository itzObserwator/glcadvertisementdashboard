# GLC Advertisement Dashboard

Manage promotion requests, campaigns, billing and reports using local demo data. Changes are stored in the browser.

## Run locally

Install dependencies with Node.js and npm, then start a local web server from the repository root.

```sh
npm ci
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [the dashboard](http://127.0.0.1:8080/). The page loads GSAP from the installed dependencies. No build step is required.

## Prepaid promotion demo

Open **Advertiser demo** to choose a listing and a fixed farmland package. Use **Packages** to create or edit bundles, set renewal prices, review price history and toggle new sales. The default catalog is in `pages.js`. Prices in the editor are before GST. Saving a change creates a new version. The catalog separates current results from all-version totals. Reports and dashboard rows use the purchased version. Older sales without an unambiguous match appear as unversioned. Disabling sales leaves renewals available. The review queue receives a request only after simulated checkout. Reviewers can choose a launch date, request a correction or reject the promotion. A pending refund blocks another purchase for that listing. Refund confirmation records an externally completed refund with a unique manual reference. It never transfers money.

**Vikarabad Plots** starts with an ended promotion. Choose a 7, 14 or 30 day renewal on the same placement and audience, or decline. New runs start with zero attributed leads. The optional demo suggestion uses only the completed run’s daily lead pace and requires at least seven days and one lead. Legacy runs without a known starting count show unavailable metrics. Pausing reserves the placement and leaves the prepaid dates unchanged. Advancing the demo date changes every campaign.

All transactions, sample proofs, reports and profile changes stay in this browser. Use fictitious records only. In supported browsers checkout uses Web Locks to serialize purchases across tabs. A stale admin edit requires a reload. This local prototype has no server-side payment verification or refund processing. Scheduled delivery and notifications are simulated. There are no payment reminders.

## Reading the package dashboard

The dashboard reconciles lifetime revenue across original package purchases, earlier plans and adjustments, and renewals. Pending refunds stay in revenue until confirmed. The dashboard renewal rate counts paid campaigns that renewed at least once divided by all paid campaigns whose first term ended.

The package period selects original purchase dates. **Full report** carries the purchase period into Reports. There you can change it independently. Date choices persist in this browser tab. The renewal KPI opens lifetime results including earlier plans. Use **Restore previous dates** to return to your prior report range. The Sales, Performance and Renewals views share one CSV export containing all columns. Results cover measured first runs to date, even for purchases made earlier. Renewals are reported separately. Placement utilisation counts unique reserved days for each app and placement in the last 30 days, including pauses.

The monthly chart groups recorded views, clicks and leads by each run’s start month. It cannot determine event dates from aggregate counters. A dash indicates no measured runs. The dual-app split is estimated. Availability includes booked campaigns and shows a separate estimate if competing paid requests are approved first. Review alone does not reserve a slot. The request panel lists competing bookings in submission order and shows the effect of approving each one first. The editor recalculates the projected delay after a start date change.

## Catalog safeguards

The demo requires acknowledgement for targeting changes and renewal price changes of at least 25%. New or edited rates also trigger review if the daily price differs from the purchase rate by at least 25%, even for different durations. Unchanged prices do not require repeat acknowledgement. The preview catches common contradictory audience phrases. Review the wording manually as well. Change history uses the local admin profile and the actual edit time in India. Existing entries without these details retain their original information.

Campaign comparisons use completed first runs on the same package version with known active days. The active-day count subtracts recorded pauses from elapsed reserved days. It does not verify that an impression occurred on each day.

## Dashboard regression tests

Run `npm ci`, then `npx playwright-core install chromium --only-shell` and `npm test`. To use an existing compatible browser instead of downloading Chromium, set `CHROMIUM_EXECUTABLE_PATH` to its executable. Set `TEST_MOTION=no-preference` to repeat the tests with animation enabled. Each scenario uses a fresh browser context with local demo data.

## Review and reporting rules

- Preview or replace the photo and headline before checkout. Uploaded photos must match the placement ratio and be at least 1080 pixels wide. Banner, listing and feed images use heights of 540, 720 and 1080 pixels respectively at that width.
- During a correction, a previous draft is available for comparison only. Confirm the resubmission before publishing.
- Unexpired prepaid campaigns cannot be deleted. Pause days count against the reservation. A resumed day counts as active, and a run with recorded or unknown downtime receives no suggested extension duration.
- The advertiser can open and download receipts from confirmation, request status and campaign history. The example listings share a demo selector.
- Custom performance reports use separate run rows. Billing uses transaction dates. A date range cutting through a run shows unavailable performance when the saved snapshots cannot isolate that range. The app split for views is estimated.

## Campaign history and billing

Choose **Archived** in the Campaigns status filter to inspect completed campaigns removed from the inventory. Archiving preserves inquiries, performance totals, receipts and the advertiser’s ability to extend. A paid extension restores the placement to inventory. Earlier unpublished edits are read-only and are never applied automatically. Previously deleted records cannot be reconstructed from receipts alone.

Slot-sharing approvals apply to specific runs, dates, apps and placements. Both campaigns can resume during that approved overlap. Recheck conflicts when changing placement or dates. Corrected listing IDs are shown alongside the original payment identity, with review information on publication.

Use **Reports → Edit** to rename a saved configuration. Deleting a configuration leaves downloaded reports alone. Custom previews show an example of each record type. A dash means the field does not apply. Unavailable indicates missing performance coverage. Gross GST represents the original payment. Refunds reduce net revenue separately. The demo records no GST adjustments.

## Reading campaign performance

Campaign inventory and its CSV pair lifetime spend with lifetime traffic. Spend covers all targeted apps, even when viewing an individual app. The app selector filters the list. Summary cards keep the existing app and search selection when filtering the list by status or sorting by views.

In a custom report, an active placement must include the demo date within that specific run. A paid extension starts a separate run. CTR uses clicks divided by views, click-to-lead conversion uses leads divided by clicks, and cost per lead uses the prepaid run fee including GST divided by recorded leads so far. A zero denominator displays a dash. The report marks missing run snapshots as unavailable.

Checkout shows GST-inclusive prices and refreshes availability for the selected package. For older demo requests, the submission time falls back to the original payment date when a timestamp was never saved. New demo submissions use the demo calendar date and the current time in India.

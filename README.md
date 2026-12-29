# GLC Advertisement Dashboard

Manage promotion requests, campaigns, billing and reports using local demo data. Changes are stored in the browser.

## Run locally

Install dependencies with Node.js and npm, then start a local web server from the repository root.

```sh
npm ci
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [the dashboard](http://127.0.0.1:8080/). The page loads GSAP from the installed dependencies. No build step is required.

## Dashboard regression tests

Run `npm ci`, then `npx playwright-core install chromium --only-shell` and `npm test`. To use an existing compatible browser instead of downloading Chromium, set `CHROMIUM_EXECUTABLE_PATH` to its executable. Set `TEST_MOTION=no-preference` to repeat the tests with animation enabled. Each scenario uses a fresh browser context with local demo data.

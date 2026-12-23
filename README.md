# GLC Advertisement Dashboard

Manage promotion requests, campaigns, billing and reports using local demo data. Changes are stored in the browser.

## Run locally

Install dependencies with Node.js and npm, then start a local web server from the repository root.

```sh
npm ci
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [the dashboard](http://127.0.0.1:8080/). The page loads GSAP from the installed dependencies. No build step is required.

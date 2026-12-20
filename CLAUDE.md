# Leads app for Mike Pagan

A property leads app for Mike, a real estate investor around Downey, CA. He uses it on an **Android phone**. It lists foreclosures (trustee sale notices), tax-defaulted vacant land and investor parcels within 30 miles of Downey, with owner phone numbers and a fix and flip calculator. Jasmine (repo owner) builds it with Claude.

**Goal:** a reusable app that eventually fetches new foreclosures every night and adds any new ones automatically. See `docs/data-and-roadmap.md`.

## Stack
- Vite + React 19 + react-admin 5 (MUI 9), with data from static JSON in `public/data/` through `ra-data-fakerest`. There's no backend.
- `src/App.jsx`: lists, record pages, dashboard, layout. `src/Calculator.jsx`: fix and flip calculator. `src/theme.js`: colors and MUI theme.
- `scripts/`: data pipeline, run during every Vercel build (see `vercel.json` buildCommand):
  `env-check` → `pull-parcels` (investor parcels) → `build-land` (from `data/land-distressed.psv`) → `parse-notices` (from `data/notices.psv` / `notices.txt`) → `add-phones` (Tracerfy) → `vite build`.
  `scripts/la-parcels.mjs` is the only place that queries the LA County parcel service.
- `middleware.js`: password protection (Basic auth, `APP_PASSWORD`).

## Deploys: be careful
- **Pushing or merging to `main` redeploys Mike's live app** (Vercel). Work on a branch, open a pull request, and don't merge unless Jasmine says so. Vercel builds a preview for each PR. A failed production build leaves the previous version live.
- Vercel env vars: `APP_PASSWORD`, `TRACERFY_API_KEY`, `PHONE_LIMIT`.
  - `PHONE_LIMIT=0` means: reuse saved phone numbers and spend no credits. Above 0, it caps how many **new** lookups a build may pay for.
  - Saved numbers live only in Vercel's build cache (`node_modules/.cache/phones.json`). Redeploying without the build cache loses them.

## Rules
- **The repo is public.** Never commit phone numbers, owner contact data, keys, or data files built with phones. Don't commit `public/data/*.json` changes made while testing: run `git checkout public/data` before committing.
- Phone lookups only for leads that can become deals (see the README "Data rules"): upcoming or likely-postponed foreclosures, and land 5+ years tax-defaulted. Never investor parcels.
- **Phone first.** Every UI change must work at 360–412px wide with no sideways scrolling. Phones (below the `md` breakpoint, 900px) get cards and a bottom tab bar instead of tables. Tap targets should be large, and Call buttons full width.
- Write for Mike and Jasmine: plain words, no jargon in the UI or in summaries.

## How to test locally
- The data scripts need the LA County GIS and capublicnotice.com hosts. Some sandboxes block them, so they may fail there. `node scripts/build-land.mjs` works offline.
- For UI checks, write sample records into `public/data/foreclosures.json` (fields as in `scripts/parse-notices.mjs`), run `npx vite`, then use Playwright with `devices['Pixel 7']`. Check `document.documentElement.scrollWidth` equals the viewport width. Restore `public/data` afterwards.
- `npx vite build` must pass.

## Docs
- `docs/calculator.md`: what the fix and flip calculator does and its exact formulas.
- `docs/data-and-roadmap.md`: data sources (county assessor, notices, phones), sold comp options, and the nightly-fetch plan.
- `README.md`: setup, env vars, data rules.

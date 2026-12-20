# Mike-Pagan: property leads starter

```
npm install
npm run data          # pulls LA County parcels within 30 mi of Downey into public/data/
npm run dev           # foreclosure / investor app
VITE_DATASET=land npm run dev   # land app
```

Vercel: import the repo (framework: Vite). Make two projects; set VITE_DATASET=land on the second.
Commit public/data/*.json after `npm run data` so the deploy includes it.

Notes
- These are parcel records, NOT foreclosure notices. Notices are the next data source to add.
- LA parcel data has no owner names or phones.
- LA County only. Orange and other counties within 30 miles still need adding.
- Anything deployed this way is public to anyone with the link unless you turn on access protection.
- Vercel Hobby is for non-commercial use.

## Password and phone numbers (Vercel environment variables)
- Site access: set APP_PASSWORD in Vercel (Production). Any username works. If it is not set, the whole site, data files included, is locked.
- `TRACERFY_API_KEY` and `PHONE_LIMIT`: optional phone lookup during the build. Numbers already found are saved in Vercel's build cache and put back on every build. Lookups for leads not yet looked up run only when `PHONE_LIMIT` is above 0 (it caps how many new ones, and each costs credits). Set `PHONE_LIMIT=0` to keep the saved numbers without spending credits.
- The saved numbers live only in Vercel's build cache. Redeploying with "Use existing Build Cache" unticked, or clearing the cache, loses them and they must be looked up again.
- Never commit data files that contain phone numbers. This repo is public.

## Data rules (what the app keeps)
**Foreclosures** (trustee sale notices, LA + Orange County, last 12 months, from capublicnotice.com)
- KEEP: auction date still ahead.
- KEEP: auction passed, and LA County Assessor shows no new owner recorded since (likely postponed).
- DROP: sold at auction (new owner recorded on/after the auction date).
- DROP: auction passed but status can't be confirmed yet (too recent, or Orange County).

**Distressed land** (LA County vacant parcels)
- KEEP: vacant parcel whose property taxes are in default (LA County Assessor `TaxDefaultedYear`).
- Flag: in default 5+ years = eligible for the county tax sale.
- DROP: plain vacant land with taxes paid.

**Phone numbers** (Tracerfy, owner fallback): 1) upcoming auctions soonest first, 2) postponed auctions, 3) land 5+ years tax-defaulted. Never investor parcels, sold, or non-home uses. Business contacts (trustee, listing agent) come first when available.

## Fix and flip calculator
Tap any property's address (or "Fix and flip calculator" on its record) to open it. Entries are saved in that phone's browser per property until Reset. Zillow, Redfin and "Recent sales nearby" buttons open those sites in a new tab. They are links only: nothing is fetched or scraped. Redfin has no public address-search link, so its button runs a web search limited to redfin.com.

## Property facts (LA County Assessor)
`scripts/la-parcels.mjs` is the one place that talks to the county's free parcel service (no key). Both `pull-parcels.mjs` and `parse-notices.mjs` use it. Records get use, units, year built, square feet, land and building value and, when the county service returns them, beds (`Bedrooms1`) and baths (`Bathrooms1`). If the service ever rejects those two fields, the build logs one line and carries on without them. Lot size is only in the distressed land list for now.

## Sold comps: options (none added yet)
- **LA County Assessor recent sales (free):** the Assessor's map has a "Recent Sales Parcels" layer. Its prices are approximate on purpose: they are worked out from the transfer tax, and the last digits are scrambled. They are missing when the buyer kept the tax off the public record. Next step: confirm the sales layer's fields, then show nearby sales on the calculator.
- **RentCast API:** value estimate plus comparable sales by address. Free developer plan of 50 requests a month; paid plans cost more.
- **ATTOM, BatchData and similar:** full sales history and comps. Prices are quoted on request, often hundreds to thousands of dollars a month.
- **MLS (CRMLS) data feed:** the most accurate, but needs a broker or agent MLS membership.

## Nightly refresh (plan, not built)
Every Vercel build already re-pulls county data and rebuilds the lists. A nightly refresh means:
1. Make a Deploy Hook in Vercel (Project → Settings → Git → Deploy Hooks) and call it once a night, either from a Vercel Cron Job or a scheduled GitHub Action that POSTs to the hook URL (kept as a secret).
2. Add `node scripts/scrape-notices.mjs` to the build command in `vercel.json` before `parse-notices.mjs`, so new trustee sale notices are picked up. It isn't in the build today, so check how long it takes first.
3. Remember which notices were seen before, in the build cache the same way `add-phones.mjs` saves phone numbers, so the app can mark new foreclosures.
4. Phone lookups then only run for new leads (saved numbers are reused), capped by `PHONE_LIMIT`.

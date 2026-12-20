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


## More docs
- `CLAUDE.md`: project context, deploy rules and how to test, for Claude sessions and developers.
- `docs/calculator.md`: the fix and flip calculator and its formulas.
- `docs/data-and-roadmap.md`: data sources, beds/baths and sold comps findings, and the nightly-fetch plan.

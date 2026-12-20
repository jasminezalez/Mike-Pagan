# Data sources and roadmap

## Where the data comes from today
| Data | Source | Script | Notes |
|---|---|---|---|
| Foreclosures | Notice of Trustee Sale text: `data/notices.psv` and `data/notices.txt` (from capublicnotice.com) | `parse-notices.mjs` | Keeps upcoming and likely-postponed auctions. Sold ones are dropped using Assessor ownership changes. |
| Property facts | LA County parcel service (free, no key): `public.gis.lacounty.gov/.../LACounty_Parcel/MapServer/0` | `la-parcels.mjs` | Use, units, year built, sq ft, land/building value, lat/lon, and beds (`Bedrooms1`) / baths (`Bathrooms1`). |
| Investor parcels | Same parcel service, 30 mi of Downey | `pull-parcels.mjs` | Apartments 5+ and industrial. |
| Distressed land | Assessor portal `TaxDefaultedYear`, snapshot in `data/land-distressed.psv` | `build-land.mjs` | Snapshot taken 2026-12-10, not refreshed automatically. |
| Phone numbers | Tracerfy API | `add-phones.mjs` | Results cached in the Vercel build cache. `PHONE_LIMIT` caps new paid lookups (0 = none). |

**Beds/baths status (Dec 2026):** these field names appear in other copies of the LA County assessor parcel data, but couldn't be checked against the live service from the sandbox. `la-parcels.mjs` asks for them and, if the service rejects them, retries without them and logs `Parcels: county service rejected Bedrooms1/Bathrooms1`. Check the Vercel build log for that line. Lot size isn't in the parcel layer as a field: land has it from the Assessor snapshot. For houses it is blank and Mike types it in.

## Sold comps: options researched (Dec 2026), nothing added yet
- **LA County Assessor recent sales (free).** The Assessor map has a "Recent Sales Parcels" layer, and there's a sales service at `assessor.gis.lacounty.gov/oota/rest/services/PAIS/pais_sales_parcels/MapServer`. Its field list hasn't been checked yet. Prices are *indicated* prices, worked out from the documentary transfer tax, and the county deliberately copies the first digits over the last ones, so they're approximate. Prices are missing when the buyer kept the transfer tax off the public record. Single-parcel sales only. Best free option. Next step: read the layer schema (`/0?f=pjson`) and show nearby recent sales on the calculator.
- **RentCast API.** Value estimate and comparable sales by address. Free developer plan of 50 requests a month; paid tiers above that (third-party listings say about $74–$449 a month, unconfirmed).
- **ATTOM.** Sales history and comps API, with a 30-day trial. Production pricing is quoted on request (reports suggest hundreds a month, or annual contracts).
- **BatchData, RealEstateAPI and similar.** Property data and comps. Mostly quote-based. BatchData lists about $1,000 a month for 100K records.
- **MLS (CRMLS) data feed.** The most accurate source, with active and sold listings, but needs an agent or broker membership and IDX/RESO approval.
- **Zillow / Redfin.** No usable free API for comps. The calculator links to them instead.

## Goal: reusable app with a nightly foreclosure fetch (plan, not built)
Every Vercel build already rebuilds all data, so "nightly" means "trigger a build every night" plus a few additions:
1. **Trigger:** create a Vercel Deploy Hook (Project → Settings → Git → Deploy Hooks). Call it nightly from a Vercel Cron Job or a scheduled GitHub Action that POSTs to the hook URL, stored as a secret. It needs Jasmine's Vercel account.
2. **Fetch new notices:** add `node scripts/scrape-notices.mjs` to the build before `parse-notices.mjs`. It isn't in `vercel.json` today. Check its run time against Vercel's build limit first (`SCAN_LIMIT` controls how many pages it scans).
3. **Mark new ones:** save the IDs seen before in the build cache, the same way `add-phones.mjs` caches phones, and set `firstSeen` / `isNew` on records so the app can highlight new foreclosures.
4. **Phones:** with `PHONE_LIMIT` > 0, only leads not looked up before cost credits. Keep the priority rules in `add-phones.mjs`.
5. **Keep it reusable:** keep each data source in its own script with one shared helper per external service (like `la-parcels.mjs`). Cache paid results in the build cache. Make every outside call fail soft, so one bad source doesn't break the build.

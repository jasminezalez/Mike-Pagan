# Fix and flip calculator

**Why:** Mike asked for a deal calculator modeled on a ChatGPT fix-and-flip analysis he liked. Most leads are foreclosures that may not be on the MLS, so everything works from numbers he types in. There are no comps or outside APIs yet.

**Where:** `src/Calculator.jsx`, route `/calc/:resource/:id` (registered with `CustomRoutes` in `src/App.jsx`). It opens when Mike taps a property's address in any list (cards or table) or on a record page, or taps the record page's "Fix and flip calculator" button.

## What's on the page
- **Header:** address, city/ZIP, type. Links back to the record. Quick links to Zillow (`/homes/<address>_rb/`), Redfin (a web search limited to redfin.com, because Redfin has no public address-search URL) and "Recent sales nearby" (Redfin sold homes in the ZIP, last 6 months). These are links only: nothing is fetched or scraped.
- **Property:** square feet, beds, baths and lot size. Filled from county data when available (`sqft`, `beds`, `baths`, `lotSqft` on the record). Always editable. Year built is shown if known.
- **Deal inputs:** purchase price (defaults to the unpaid loan balance rounded to $1,000, for foreclosures), after-repair value (ARV; shows $/sq ft), rehab budget, holding period (default 6 months) and target profit (default $50,000).
- **Assumptions (editable):** interest 12%/yr, loan 75% of purchase price, 1 point on the loan, buying closing costs 2% of price, property tax 1.2%/yr of price, insurance $150/mo, utilities $250/mo, resale costs 6% of ARV.
- **Rehab breakdown (optional switch):** kitchen, bathrooms, flooring, paint, electrical/plumbing, ADU, landscaping, misc, plus contingency (% of those lines, default 10%). When on, it replaces the rehab budget.
- **Results:** projected pre-tax profit, return on total cost, total investment, maximum offer for the target profit, a line-by-line cost breakdown, and cash needed before the sale.
- **Price vs profit:** the purchase price ±$100K in $25K steps, with profit and return. The current price is highlighted.
- **Rent (optional):** main unit and ADU monthly rent, giving monthly and annual gross.
- **Due diligence checklist:** permits/final inspection; legal sq ft and bed/bath count; separate utilities and access; sewer, foundation, roof and electrical inspections; delivered vacant.
- **Reset:** clears this property's entries back to defaults (asks first).

## Formulas
With P = purchase price, ARV, R = rehab, m = months:
```
loan       = P × LTV%
interest   = loan × rate% / 12 × m
points     = loan × points%
closing    = P × closing%
holding    = (P × tax% / 12 + insurance + utilities) × m     # CA reassesses taxes on purchase
resale     = ARV × resale%
total investment = P + closing + R + interest + points + holding + resale
profit     = ARV − total investment
return on total cost = profit / total investment
cash needed before sale = total − resale − loan
```
**Maximum offer:** profit falls in a straight line as P rises, so the code solves `profit(P) = target` with
`MAO = (profit(0) − target) / (profit(0) − profit(1))`.
Check: P $400K, ARV $600K, R $80K, 6 months, default assumptions → total $549,800, profit $50,200, 9.1% return, MAO $400,185 for $50K profit.

## Saving
State is saved in `localStorage` under `flip:<resource>:<id>`, one entry per property, on that device only (no sync). Saved blank property fields are filled from county data when it becomes available. State carries a `_key`, so moving between two properties never copies entries across.

## Ideas not built
- Sold comps and an ARV suggestion (see `docs/data-and-roadmap.md`).
- Saving deals somewhere shared, so Mike and Jasmine see the same numbers.

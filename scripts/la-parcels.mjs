// Shared access to LA County Assessor parcel records (public ArcGIS service, free, no key).
// Used by pull-parcels.mjs and parse-notices.mjs, and meant for any future nightly job.
//
// Beds and baths are "extra" fields: if the county service ever rejects them, the query is
// retried once without them, so a schema change can't break the build. It just loses beds/baths.
export const PARCELS = 'https://public.gis.lacounty.gov/public/rest/services/LACounty_Cache/LACounty_Parcel/MapServer/0/query';
export const FACT_FIELDS = 'UseDescription,Units1,YearBuilt1,SQFTmain1,Roll_LandValue,Roll_ImpValue,CENTER_LAT,CENTER_LON';
const EXTRA = ['Bedrooms1', 'Bathrooms1'];
let extrasOk = true;

const withExtras = fields => extrasOk ? `${fields},${EXTRA.join(',')}` : fields;

// POST a query to the parcel layer. `params.outFields` gets beds/baths added when they work.
export async function queryParcels(params, { timeout = 120000 } = {}) {
  const send = async p => {
    const res = await fetch(PARCELS, { method: 'POST', body: new URLSearchParams({ f: 'json', ...p }), signal: AbortSignal.timeout(timeout) });
    return { res, json: await res.json() };
  };
  const p = params.outFields ? { ...params, outFields: withExtras(params.outFields) } : params;
  let { res, json } = await send(p);
  if (json.error && params.outFields && extrasOk) {
    extrasOk = false;
    console.log(`Parcels: county service rejected ${EXTRA.join('/')} (${json.error.message || 'error'}); continuing without beds/baths.`);
    ({ res, json } = await send(params));
  }
  if (!res.ok || json.error) throw new Error(JSON.stringify(json.error || res.status));
  return json;
}

// One parcel by its 10-digit AIN, or null.
export async function parcelByAin(ain) {
  if (!/^\d{10}$/.test(ain)) return null;
  try {
    const json = await queryParcels({ where: `AIN='${ain}'`, outFields: FACT_FIELDS, returnGeometry: 'false' }, { timeout: 20000 });
    return json.features?.[0]?.attributes || null;
  } catch { return null; }
}

// The property facts the app shows, from a parcel record (any field may be missing).
export const facts = p => ({
  use: p?.UseDescription || '', units: p?.Units1 || null, yearBuilt: Number(p?.YearBuilt1) || null,
  sqft: p?.SQFTmain1 || null, beds: p?.Bedrooms1 || null, baths: p?.Bathrooms1 || null,
  landValue: p?.Roll_LandValue ?? null, improvementValue: p?.Roll_ImpValue ?? null,
});

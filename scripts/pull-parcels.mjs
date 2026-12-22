// Pulls real LA County parcel records (investor + land) within 30 miles of Downey into public/data/*.json
// Run: npm run data   (MAX=5000 npm run data for more rows per group)
import { writeFile } from 'node:fs/promises';

const URL = 'https://public.gis.lacounty.gov/public/rest/services/LACounty_Cache/LACounty_Parcel/MapServer/0/query';
const DOWNEY = { x: -118.1332, y: 33.9401 };
const MILES = 30;
const MAX = Number(process.env.MAX || 2000);
const FIELDS = 'AIN,SitusAddress,SitusFullAddress,SitusCity,SitusZIP,UseCode,UseDescription,YearBuilt1,Units1,SQFTmain1,Roll_Year,Roll_LandValue,Roll_ImpValue,CENTER_LAT,CENTER_LON';

// LA County use codes: 05 = apartments 5+, 3 = industrial, trailing V = vacant
const SETS = {
  investor: [
    ['Apartments 5+', "UseCode LIKE '05%' AND UseCode NOT LIKE '%V'"],
    ['Industrial', "UseCode LIKE '3%' AND UseCode NOT LIKE '%V'"],
  ],
  // Vacant land is NOT pulled here: only distressed land is shown (see scripts/build-land.mjs)
};

async function query(where, extra) {
  const body = new URLSearchParams({
    where, f: 'json', geometry: `${DOWNEY.x},${DOWNEY.y}`, geometryType: 'esriGeometryPoint',
    inSR: '4326', spatialRel: 'esriSpatialRelIntersects', distance: String(MILES),
    units: 'esriSRUnit_StatuteMile', ...extra,
  });
  const res = await fetch(URL, { method: 'POST', body });
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(JSON.stringify(json.error || res.status));
  return json;
}

const miles = (lat, lon) => {
  const r = Math.PI / 180;
  const a = Math.sin((lat - DOWNEY.y) * r / 2) ** 2 +
    Math.cos(lat * r) * Math.cos(DOWNEY.y * r) * Math.sin((lon - DOWNEY.x) * r / 2) ** 2;
  return Math.round(7917.5 * Math.asin(Math.sqrt(a)) * 10) / 10;
};

for (const [name, groups] of Object.entries(SETS)) {
  const rows = new Map();
  for (const [type, where] of groups) {
    const { count } = await query(where, { returnCountOnly: 'true' });
    let got = 0;
    while (got < Math.min(count, MAX)) {
      const { features = [] } = await query(where, {
        outFields: FIELDS, returnGeometry: 'false', orderByFields: 'AIN',
        resultOffset: String(got), resultRecordCount: String(Math.min(1000, MAX - got)),
      });
      if (!features.length) break;
      got += features.length;
      for (const { attributes: p } of features) {
        if (!/^[1-9]/.test(p.SitusAddress?.trim() || '')) continue; // no usable street address
        const lat = Number(p.CENTER_LAT), lon = Number(p.CENTER_LON);
        rows.set(p.AIN, {
          id: p.AIN, type, address: p.SitusFullAddress?.trim() || '(no street address)',
          street: p.SitusAddress?.trim() || '', city: (p.SitusCity || '').replace(/\s+CA\s*$/, '').trim(), zip: (p.SitusZIP || '').slice(0, 5),
          use: p.UseDescription, yearBuilt: Number(p.YearBuilt1) || null, units: p.Units1 || null,
          sqft: p.SQFTmain1 || null, landValue: p.Roll_LandValue, improvementValue: p.Roll_ImpValue,
          rollYear: p.Roll_Year, lat: lat || null, lon: lon || null,
          miles: lat && lon ? miles(lat, lon) : null,
          owner: '', phone: '', phones: [], hasPhone: false, phoneSource: '',
        });
      }
    }
    console.log(`${name} / ${type}: saved ${got} of ${count} matching${got < count ? '  <-- capped, raise MAX' : ''}`);
  }
  await writeFile(`public/data/${name}.json`, JSON.stringify([...rows.values()]));
}

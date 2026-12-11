// Builds public/data/land.json from data/land-distressed.psv: vacant LA County parcels whose
// property taxes are in default (from LA County Assessor records). Plain vacant land is excluded.
import { readFile, writeFile } from 'node:fs/promises';
const DOWNEY = { lat: 33.9401, lon: -118.1332 };
const miles = (lat, lon) => { const r = Math.PI / 180, a = Math.sin((lat - DOWNEY.lat) * r / 2) ** 2 +
  Math.cos(lat * r) * Math.cos(DOWNEY.lat * r) * Math.sin((lon - DOWNEY.lon) * r / 2) ** 2;
  return Math.round(7917.5 * Math.asin(Math.sqrt(a)) * 10) / 10; };
const lines = (await readFile('data/land-distressed.psv', 'utf8').catch(() => '')).split('\n').filter(l => l.trim() && !l.startsWith('#'));
const thisYear = new Date().getFullYear();
const rows = lines.map(l => {
  const [ain, taxYear, lot, land, lat, lon, street, c, zip] = l.split('|');
  const use = 'Vacant land', city = c === 'LA' ? 'LOS ANGELES' : c;
  const la = Number(lat) || null, lo = Number(lon) || null, yrs = taxYear ? thisYear - Number(taxYear) : null;
  return { id: ain, apn: `${ain.slice(0, 4)}-${ain.slice(4, 7)}-${ain.slice(7)}`, type: 'Vacant land', distressed: true,
    distress: `Property taxes in default since ${taxYear}`, taxDefaultYear: Number(taxYear) || null, yearsInDefault: yrs,
    powerToSell: yrs !== null && yrs >= 5, use, lotSqft: Number(lot) || null, acres: lot ? Math.round(Number(lot) / 435.6) / 100 : null,
    landValue: Number(land) || null, street: street || '', city: city || '', zip: zip || '',
    address: street ? `${street}, ${city} CA ${zip}` : '(no street address)', lat: la, lon: lo, miles: la ? miles(la, lo) : null,
    owner: '', phone: '', phones: [], hasPhone: false, phoneSource: '' };
});
await writeFile('public/data/land.json', JSON.stringify(rows));
console.log(`Distressed land: ${rows.length} tax-defaulted vacant parcels (${rows.filter(r => r.powerToSell).length} defaulted 5+ years)`);

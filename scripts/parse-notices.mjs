// Turns pasted Notice of Trustee Sale text (data/notices.txt) into public/data/foreclosures.json.
// Keeps only upcoming sales within 30 miles of Downey (when the parcel can be located).
import { readFile, writeFile } from 'node:fs/promises';

const PARCELS = 'https://public.gis.lacounty.gov/public/rest/services/LACounty_Cache/LACounty_Parcel/MapServer/0/query';
const DOWNEY = { lat: 33.9401, lon: -118.1332 };
const read = f => readFile(f, 'utf8').catch(() => '');
const raw = (await read('data/notices.txt')) + '\n---\n' + (await read('data/notices-scraped.txt'));
const text = raw.split('\n').filter(l => !l.startsWith('#')).join('\n');
const blocks = text.split(/^\s*---\s*$/m).map(b => b.replace(/\s+/g, ' ').trim()).filter(b => b.length > 80);

const pick = (b, ...res) => { for (const re of res) { const m = b.match(re); if (m) return m[1].trim(); } return ''; };
const toDate = s => { const d = new Date(s.replace(/\bat\b.*$/i, '').trim()); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
const miles = (lat, lon) => {
  const r = Math.PI / 180, a = Math.sin((lat - DOWNEY.lat) * r / 2) ** 2 +
    Math.cos(lat * r) * Math.cos(DOWNEY.lat * r) * Math.sin((lon - DOWNEY.lon) * r / 2) ** 2;
  return Math.round(7917.5 * Math.asin(Math.sqrt(a)) * 10) / 10;
};
async function parcel(ain) {
  if (!/^\d{10}$/.test(ain)) return null;
  try {
    const res = await fetch(`${PARCELS}?${new URLSearchParams({ where: `AIN='${ain}'`, outFields: 'UseDescription,Units1,YearBuilt1,SQFTmain1,Roll_LandValue,Roll_ImpValue,CENTER_LAT,CENTER_LON', returnGeometry: 'false', f: 'json' })}`, { signal: AbortSignal.timeout(20000) });
    return (await res.json()).features?.[0]?.attributes || null;
  } catch { return null; }
}

const today = new Date().toISOString().slice(0, 10);
const out = [];
for (const b of blocks) {
  const addr = pick(b, /(?:street address or other common designation[^:]*|purported (?:street )?address[^:]*|property address[^:]*|common designation[^:]*):\s*(.+?\b(?:CA|California),?\s*\d{5})/i);
  const m = addr.match(/^(.+?),\s*([A-Za-z .'-]+?),?\s*(?:CA|California),?\s*(\d{5})/i);
  const apn = pick(b, /\bA\.?P\.?N\.?(?: No\.?| Number)?\s*[:#]?\s*([\d-]{10,14})/i);
  const sale = toDate(pick(b, /date (?:and time )?of sale:?\s*([A-Za-z0-9, /]+?\d{4})/i, /on\s+(\w+ \d{1,2}, \d{4}|\d{1,2}\/\d{1,2}\/\d{4})\s*,?\s*at\s+\d/i));
  const balance = Number(pick(b, /unpaid balance[^$]{0,80}\$\s*([\d,]+(?:\.\d\d)?)/i).replace(/,/g, '')) || null;
  const ts = pick(b, /T\.?\s?S\.?\s*(?:No\.?|#|Number)\s*:?\s*([\w-]+)/i);
  const trustee = (pick(b, /([A-Za-z0-9&.,' ]{3,90}?),?\s+as (?:the )?(?:duly appointed )?(?:successor )?trustee/i)
    .split(/\b\d{5}\b|[:;]/).pop().replace(/^[\s,.]+/, '').trim().split(/\s+/).slice(-6).join(' '));
  const trustor = pick(b, /trustor(?:\(s\))?:?\s*([A-Z][^:]{2,80}?)(?=\s+(?:duly appointed|recorded|deed|trustee|beneficiary|the|date)\b)/i);
  if (!m || !sale) { console.log(`Skipped a notice (could not read ${!m ? 'address' : 'sale date'}): ${b.slice(0, 70)}…`); continue; }
  if (sale < today) { console.log(`Dropped completed/past sale ${sale}: ${m[1]}`); continue; }
  const ain = apn.replace(/\D/g, '');
  const p = await parcel(ain);
  const lat = Number(p?.CENTER_LAT) || null, lon = Number(p?.CENTER_LON) || null;
  const dist = lat ? miles(lat, lon) : null;
  if (dist !== null && dist > 30) { console.log(`Dropped (over 30 mi): ${m[1]}`); continue; }
  out.push({
    id: ts || ain || `${m[1]}-${sale}`, type: 'Foreclosure', address: `${m[1]}, ${m[2]} CA ${m[3]}`,
    street: m[1].toUpperCase(), city: m[2].toUpperCase(), zip: m[3], apn, saleDate: sale,
    daysToSale: Math.round((new Date(sale) - new Date(today)) / 864e5), unpaidBalance: balance,
    trustee, trustor, use: p?.UseDescription || '', units: p?.Units1 || null,
    yearBuilt: Number(p?.YearBuilt1) || null, sqft: p?.SQFTmain1 || null,
    landValue: p?.Roll_LandValue ?? null, improvementValue: p?.Roll_ImpValue ?? null,
    lat, lon, miles: dist, owner: trustor, phone: '', phones: [], hasPhone: false, phoneSource: '',
  });
}
// Pre-extracted notices (data/notices.json), scraped from capublicnotice.com
const STATUS = { U: 'Upcoming auction', R: 'Auction passed, result not recorded yet', P: 'Auction passed, no sale recorded (likely postponed)' };
const pre = (await read('data/notices.psv')).split('\n').filter(l => l.trim() && !l.startsWith('#')).map(l => {
  const [src, c, ts, apn, street, city, zip, saleDate, bal, trustee, trustor, st] = l.split('|');
  return { src, county: c === 'L' ? 'Los Angeles' : 'Orange', ts, apn, street, city, zip, saleDate, unpaidBalance: Number(bal) || null,
    trustee, trustor, status: STATUS[st], source: `https://www.capublicnotice.com/advert/-Notices_${src}` };
});
for (const n of pre) {
  // RULES: keep (1) auctions still ahead and (2) auctions that passed with no sale recorded (likely postponed).
  // Drop anything sold at auction, and any auction that has passed without a confirmed status.
  if (!n.saleDate) continue;
  if (n.status === STATUS.U && n.saleDate < today) continue;
  if (n.status !== STATUS.U && n.status !== STATUS.P) continue;
  const ain = (n.apn || '').replace(/\D/g, '');
  const p = n.county === 'Los Angeles' ? await parcel(ain) : null;
  const lat = Number(p?.CENTER_LAT) || null, lon = Number(p?.CENTER_LON) || null;
  const dist = lat ? miles(lat, lon) : null;
  if (dist !== null && dist > 30) continue;
  out.push({
    id: n.ts || ain || n.src, type: 'Foreclosure', address: `${n.street}, ${n.city} CA ${n.zip}`,
    street: n.street.toUpperCase(), city: n.city.toUpperCase(), zip: n.zip, county: n.county, apn: n.apn,
    saleDate: n.saleDate, daysToSale: Math.round((new Date(n.saleDate) - new Date(today)) / 864e5),
    unpaidBalance: n.unpaidBalance, status: n.status, upcoming: n.saleDate >= today, trustee: n.trustee, trustor: n.trustor, source: n.source,
    use: p?.UseDescription || '', units: p?.Units1 || null, yearBuilt: Number(p?.YearBuilt1) || null,
    sqft: p?.SQFTmain1 || null, landValue: p?.Roll_LandValue ?? null, improvementValue: p?.Roll_ImpValue ?? null,
    lat, lon, miles: dist, owner: n.trustor, phone: '', phones: [], hasPhone: false, phoneSource: '',
  });
}
const uniq = [...new Map(out.map(r => [r.id, r])).values()];
await writeFile('public/data/foreclosures.json', JSON.stringify(uniq));
console.log(`Foreclosures: ${uniq.length} saved (${uniq.filter(r => r.upcoming).length} upcoming)`);

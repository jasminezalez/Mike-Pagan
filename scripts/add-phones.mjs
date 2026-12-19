// Puts saved owner phones back on the data, and looks up new ones with Tracerfy when allowed.
// Saved numbers are always applied. New lookups (which cost credits) run only when
// TRACERFY_API_KEY is set and PHONE_LIMIT is above 0. Set PHONE_LIMIT=0 to keep the
// numbers you have without spending anything.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

// Past results are kept in Vercel's build cache so redeploys don't pay twice (best effort)
const CACHE = 'node_modules/.cache/phones.json';

const { TRACERFY_API_KEY: key, APP_PASSWORD, PHONE_LIMIT } = process.env;
const limit = Number(PHONE_LIMIT || 0);
const lookup = Boolean(key) && limit > 0;
if (!lookup) console.log('New phone lookups off (PHONE_LIMIT is 0 or TRACERFY_API_KEY is unset). Applying saved numbers only.');

// Foreclosures get looked up first, then investor properties (or land), up to PHONE_LIMIT in total
// RULES: phones only for foreclosures (upcoming or likely postponed) and distressed land. Never plain parcels.
const files = ['public/data/foreclosures.json', 'public/data/land.json'];
const sets = await Promise.all(files.map(f => readFile(f, 'utf8').then(JSON.parse).catch(() => [])));
sets.forEach((rows, i) => rows.forEach(r => { r._key = `${i ? 'p' : 'f'}:${r.id}`; }));
// PRIORITY (only spend credits on leads that can turn into a deal):
//  1. upcoming auctions, soonest first   2. postponed auctions (likely still available)
//  3. distressed land in default 5+ years   Never: investor parcels, sold, non-home uses.
const NON_HOME = /institutional|commercial|industrial|vacant|church|school/i;
const rank = r => r.type === 'Foreclosure'
  ? (r.daysToSale >= 0 ? 0 : /postponed/i.test(r.status || '') ? 1 : 9)
  : r.distressed && r.powerToSell ? 2 : 9;
const targets = sets.flat()
  .filter(r => /^[1-9]/.test(r.street || '') && r.city && rank(r) < 9 && !(r.type === 'Foreclosure' && NON_HOME.test(r.use || '')))
  .sort((a, b) => rank(a) - rank(b) || (a.daysToSale ?? 0) - (b.daysToSale ?? 0) || (a.miles ?? 99) - (b.miles ?? 99))
  .slice(0, limit);
if (lookup) console.log(`Phone targets: ${targets.length} (limit ${limit})`);

const cache = await readFile(CACHE, 'utf8').then(JSON.parse).catch(() => ({}));
const pending = lookup ? targets.filter(r => !(r._key in cache)) : [];

let tried = 0, hits = 0, callable = 0, credits = 0;
for (const r of pending) {
  try {
    const res = await fetch('https://tracerfy.com/v1/api/trace/lookup/', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ address: r.street, city: r.city, state: 'CA', zip: r.zip, find_owner: true }),
      signal: AbortSignal.timeout(30000),
    });
    if ([401, 402, 403].includes(res.status)) { console.log(`Tracerfy stopped: HTTP ${res.status}`); break; }
    if (!res.ok) { console.log(`Lookup failed: HTTP ${res.status}`); continue; }
    const json = await res.json();
    tried++;
    credits += json.credits_deducted || 0;
    cache[r._key] = {};
    if (!json.hit) continue;
    hits++;
    r.owner = r.owner || json.persons.map(p => p.full_name).filter(Boolean).join(', ');
    r.phones = json.persons.flatMap(p => (p.phones || []).map(n => ({
      number: n.number, type: n.type, name: p.full_name,
      doNotCall: Boolean(n.dnc || n.tcpa || p.litigator || p.deceased),
    })));
    r.phone = r.phones.find(n => !n.doNotCall)?.number || '';
    r.hasPhone = Boolean(r.phone);
    r.phoneSource = 'Tracerfy';
    cache[r._key] = { owner: r.owner, phones: r.phones, phone: r.phone, hasPhone: r.hasPhone, phoneSource: r.phoneSource };
    if (r.hasPhone) callable++;
  } catch (e) { console.log(`Lookup error: ${e.name}`); }
}
for (const [i, rows] of sets.entries()) {
  for (const r of rows) { Object.assign(r, cache[r._key]); delete r._key; }
  await writeFile(files[i], JSON.stringify(rows));
}
await mkdir('node_modules/.cache', { recursive: true });
await writeFile(CACHE, JSON.stringify(cache));
const applied = sets.flat().filter(r => r.hasPhone).length;
console.log(`Saved lookups on file: ${Object.keys(cache).length}. Leads with a callable number: ${applied}`);
if (!Object.keys(cache).length) console.log('No saved phone numbers found in the build cache.');
console.log(`Phones: ${tried} looked up, ${hits} matched, ${callable} with a callable number, ${credits} credits used`);

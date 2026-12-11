// Scrapes recent Notice of Trustee Sale pages from capublicnotice.com during the build.
// Notice pages are numbered (/advert/-notices_<id>); we find the newest id, then walk backwards.
// Output: data/notices-scraped.txt, read by parse-notices.mjs. Env: SCAN_LIMIT (default 4000), START_ID.
import { writeFile } from 'node:fs/promises';

const BASE = 'https://www.capublicnotice.com/advert/-notices_';
const LIMIT = Number(process.env.SCAN_LIMIT || 4000);
const CONCURRENCY = 6;
const KEEP_ZIP = /\b9(0[0-8]\d\d|17\d\d|2[6-8]\d\d)\b/; // LA basin + Orange County ZIPs

const strip = html => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ');
async function get(id) {
  try {
    const res = await fetch(BASE + id, { headers: { 'User-Agent': 'Mozilla/5.0 (property-leads research)' }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const text = strip(await res.text());
    return /refcode/i.test(text) ? text : null;
  } catch { return null; }
}
const exists = async id => !!(await get(id) || await get(id + 1) || await get(id + 2));

// 1) find newest id: gallop up, then binary search
let lo = Number(process.env.START_ID || 1016911), step = 2048;
if (!(await exists(lo))) { console.log('Scraper: start id not found, skipping'); process.exit(0); }
while (await exists(lo + step)) { lo += step; step *= 2; if (step > 1 << 20) break; }
let hi = lo + step;
while (hi - lo > 3) { const mid = Math.floor((lo + hi) / 2); (await exists(mid)) ? lo = mid : hi = mid; }
console.log(`Scraper: newest notice id ≈ ${lo}`);

// 2) walk backwards, keep trustee sales near Downey
const found = [];
let next = lo + 3, scanned = 0;
async function worker() {
  while (scanned < LIMIT) {
    const id = next--; scanned++;
    const t = await get(id);
    if (!t || !/notice of trustee'?s? sale/i.test(t)) continue;
    const body = t.slice(t.search(/(T\.?\s?S\.?|Trustee Sale) No/i) >= 0 ? t.search(/(T\.?\s?S\.?|Trustee Sale) No/i) : 0);
    if (!KEEP_ZIP.test(body) || !/los angeles|orange/i.test(t)) continue;
    found.push(`# source: ${BASE}${id}\n${body.slice(0, 12000)}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
await writeFile('data/notices-scraped.txt', found.join('\n---\n'));
console.log(`Scraper: scanned ${scanned} notices, kept ${found.length} LA/OC trustee sales`);

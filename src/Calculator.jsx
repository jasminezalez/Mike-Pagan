// Fix and flip calculator for one property. Opens from a property's address.
// Everything typed here is kept in this browser (per property) until Reset.
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useGetOne, Title, Link, useCreatePath } from 'react-admin';
import { Box, Card, CardContent, Typography, TextField, InputAdornment, Grid, Stack, Button, Switch,
  FormControlLabel, Checkbox, Divider, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { C } from './theme';

const usd = v => !isFinite(v) ? '—' : (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const pct = v => !isFinite(v) ? '—' : `${(v * 100).toFixed(1)}%`;
const num = v => Number(String(v ?? '').replace(/[,$%\s]/g, '')) || 0;
const has = v => String(v ?? '').trim() !== '';

const REHAB = [['kitchen', 'Kitchen'], ['baths', 'Bathrooms'], ['flooring', 'Flooring'], ['paint', 'Paint'],
  ['systems', 'Electrical / plumbing'], ['adu', 'ADU'], ['landscaping', 'Landscaping'], ['misc', 'Misc']];
const CHECKS = [
  ['permits', 'Permits pulled and final inspection signed off'],
  ['legal', 'Legal square footage and bed/bath count match the county record'],
  ['utilities', 'Separate utilities and access (main unit and ADU)'],
  ['sewer', 'Sewer line inspection'], ['foundation', 'Foundation inspection'], ['roof', 'Roof inspection'],
  ['electrical', 'Electrical inspection'], ['vacant', 'Delivered vacant'],
];

// Quick links to look the property up elsewhere. Links only: nothing is fetched or scraped.
// Redfin has no public address-search link, so its button runs a web search limited to redfin.com.
const research = r => {
  if (!r?.street) return [];
  const full = [r.street, r.city, 'CA', r.zip].filter(Boolean).join(' ');
  const slug = full.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return [
    ['Zillow', `https://www.zillow.com/homes/${slug}_rb/`],
    ['Redfin', `https://www.google.com/search?q=${encodeURIComponent(`${full} site:redfin.com`)}`],
    r.zip && ['Recent sales nearby', `https://www.redfin.com/zipcode/${r.zip}/filter/include=sold-6mo`],
  ].filter(Boolean);
};

const defaults = r => ({
  sqft: r?.sqft ?? '', beds: r?.beds ?? '', baths: r?.baths ?? '', lot: r?.lotSqft ?? '',
  price: r?.unpaidBalance ? String(Math.round(r.unpaidBalance / 1000) * 1000) : '', arv: '', rehab: '', months: '6', target: '50000',
  rate: '12', ltv: '75', points: '1', closing: '2', taxRate: '1.2', insurance: '150', utilities: '250', resale: '6',
  useBreakdown: false, items: {}, contingency: '10', rentMain: '', rentAdu: '', checks: {},
});

// All costs for a given purchase price. Taxes follow the purchase price (California reassesses on sale).
const costs = (s, price, rehab) => {
  const arv = num(s.arv), m = num(s.months), loan = price * num(s.ltv) / 100;
  const c = {
    price, rehab, closing: price * num(s.closing) / 100,
    interest: loan * num(s.rate) / 100 / 12 * m, points: loan * num(s.points) / 100,
    holding: (price * num(s.taxRate) / 100 / 12 + num(s.insurance) + num(s.utilities)) * m,
    resale: arv * num(s.resale) / 100, loan,
  };
  c.total = c.price + c.rehab + c.closing + c.interest + c.points + c.holding + c.resale;
  c.profit = arv - c.total;
  c.roi = c.profit / c.total;
  c.cash = c.total - c.resale - loan; // paid before the sale: down payment, rehab, fees, holding
  return c;
};

// Dollar amounts show thousands separators while typing (400,000), but are stored as plain numbers.
const commas = v => { const [i, d] = String(v ?? '').split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d !== undefined ? '.' + d : ''); };
const Money = ({ label, value, onChange, unit = '$', help, readOnly, id }) => (
  <TextField id={id} label={label} value={unit === '$' && !readOnly ? commas(value) : value} fullWidth size="small" helperText={help}
    onChange={e => onChange(e.target.value.replace(/[^\d.]/g, ''))}
    slotProps={{
      htmlInput: { inputMode: 'decimal', readOnly, style: { fontSize: 16 } },
      input: unit === '$' ? { startAdornment: <InputAdornment position="start">$</InputAdornment> }
        : { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> },
    }} />
);
const Section = ({ title, sub, children, action }) => (
  <Card><CardContent sx={{ p: { xs: 2, sm: 3 } }}>
    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: sub ? 0.25 : 1.5 }}>
      <Typography variant="h6">{title}</Typography>{action}</Stack>
    {sub && <Typography variant="body2" color={C.sub} sx={{ mb: 1.5 }}>{sub}</Typography>}
    {children}
  </CardContent></Card>
);
const Stat = ({ label, value, color = C.ink, sub }) => (
  <Box><Typography variant="caption" color={C.sub} fontWeight={600}>{label}</Typography>
    <Typography sx={{ fontSize: { xs: 22, sm: 26 }, fontWeight: 750, color, lineHeight: 1.2 }}>{value}</Typography>
    {sub && <Typography variant="caption" color={C.mute}>{sub}</Typography>}</Box>
);
const Row = ({ label, value, bold }) => (
  <Stack direction="row" sx={{ justifyContent: 'space-between', py: 0.4 }}>
    <Typography variant="body2" color={bold ? C.ink : C.sub} fontWeight={bold ? 700 : 400}>{label}</Typography>
    <Typography variant="body2" fontWeight={bold ? 700 : 550}>{value}</Typography></Stack>
);

export default function Calculator() {
  const { resource, id } = useParams();
  const createPath = useCreatePath();
  const { data: r, isPending } = useGetOne(resource, { id });
  const key = `flip:${resource}:${id}`;
  const [s, setS] = useState(null);

  useEffect(() => {
    if (isPending) return;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* storage unavailable */ }
    const merged = { ...defaults(r), ...saved };
    // County facts fill any blank saved field (e.g. beds/baths added to the data later)
    for (const k of ['sqft', 'beds', 'baths', 'lot']) if (!has(merged[k])) merged[k] = defaults(r)[k];
    setS({ ...merged, _key: key });
  }, [isPending, key, r?.id]);
  // Save only state that belongs to this property (the page can switch properties without remounting)
  useEffect(() => { if (s?._key === key) try { const { _key, ...v } = s; localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }, [s, key]);

  const set = k => v => setS(p => ({ ...p, [k]: v }));
  const setItem = k => v => setS(p => ({ ...p, items: { ...p.items, [k]: v } }));
  const subtotal = s ? REHAB.reduce((t, [k]) => t + num(s.items[k]), 0) : 0;
  const rehab = s ? (s.useBreakdown ? subtotal * (1 + num(s.contingency) / 100) : num(s.rehab)) : 0;
  const price = s ? num(s.price) : 0;
  const c = useMemo(() => s && costs(s, price, rehab), [s, price, rehab]);
  const ready = s && price > 0 && num(s.arv) > 0;
  // Maximum allowable offer: profit falls in a straight line as price rises, so solve for the target.
  const mao = useMemo(() => {
    if (!ready) return NaN;
    const p0 = costs(s, 0, rehab).profit, slope = p0 - costs(s, 1, rehab).profit;
    return (p0 - num(s.target)) / slope;
  }, [s, rehab, ready]);
  const steps = ready ? [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(k => price + k * 25000).filter(p => p > 0) : [];

  if (isPending || !s || s._key !== key) return <Box sx={{ p: 4, color: C.sub }}>Loading…</Box>;
  if (!r) return <Box sx={{ p: 4 }}>Property not found.</Box>;
  const reset = () => { if (window.confirm('Clear everything you entered for this property?')) setS({ ...defaults(r), _key: key }); };
  const place = [r.city, 'CA', r.zip].filter(Boolean).join(' ');

  return (
    <Box sx={{ maxWidth: 1200 }}>
      <Title title="Fix and flip" />
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="caption" color={C.sub} fontWeight={600}>Fix and flip calculator</Typography>
          <Typography variant="h5" sx={{ wordBreak: 'break-word' }}>{r.street || r.address}</Typography>
          <Typography color={C.sub}>{place}{r.type && ` · ${r.type}`}</Typography>
          <Link to={createPath({ resource, id, type: 'show' })} style={{ fontSize: 14 }}>Open the property record</Link>
          {research(r).length > 0 && <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
            {research(r).map(([label, href]) => <Button key={label} size="small" variant="outlined" href={href} target="_blank" rel="noreferrer"
              sx={{ py: 0.75, bgcolor: '#fff' }}>{label} ↗</Button>)}
          </Stack>}
        </Box>
        <Button variant="outlined" color="inherit" onClick={reset} sx={{ borderColor: C.line }}>Reset</Button>
      </Stack>

      <Grid container spacing={2}>
        {/* Results first on phones so the answer is on screen while editing below */}
        <Grid size={{ xs: 12, md: 5 }} sx={{ order: { xs: 1, md: 2 } }}>
          <Box sx={{ position: { md: 'sticky' }, top: { md: 72 } }}>
            <Stack spacing={2}>
              <Section title="Results">
                {!ready ? <Typography variant="body2" color={C.sub}>Enter a purchase price and an after-repair value to see the numbers.</Typography> : <>
                  <Grid container spacing={2} sx={{ mb: 1.5 }}>
                    <Grid size={6}><Stat label="Projected profit (pre-tax)" value={usd(c.profit)} color={c.profit >= 0 ? C.green : C.red} /></Grid>
                    <Grid size={6}><Stat label="Return on total cost" value={pct(c.roi)} color={c.roi >= 0 ? C.green : C.red} /></Grid>
                    <Grid size={6}><Stat label="Total investment" value={usd(c.total)} sub="All costs, including resale" /></Grid>
                    <Grid size={6}><Stat label="Maximum offer" value={mao > 0 ? usd(mao) : 'None'} color={C.brand}
                      sub={`For ${usd(num(s.target))} profit`} /></Grid>
                  </Grid>
                  <Divider sx={{ mb: 1 }} />
                  <Row label="Purchase price" value={usd(c.price)} />
                  <Row label="Closing costs (buying)" value={usd(c.closing)} />
                  <Row label="Rehab" value={usd(c.rehab)} />
                  <Row label={`Loan interest (${usd(c.loan)} loan)`} value={usd(c.interest)} />
                  <Row label="Loan points" value={usd(c.points)} />
                  <Row label="Taxes, insurance, utilities" value={usd(c.holding)} />
                  <Row label="Resale costs" value={usd(c.resale)} />
                  <Row label="Total investment" value={usd(c.total)} bold />
                  <Row label="After-repair value" value={usd(num(s.arv))} />
                  <Row label="Projected profit" value={usd(c.profit)} bold />
                  <Typography variant="caption" color={C.mute} sx={{ display: 'block', mt: 1 }}>
                    Cash needed before the sale: about {usd(c.cash)} (down payment, rehab, fees and holding costs).</Typography>
                </>}
              </Section>
              {ready && <Section title="Price vs profit" sub="What the profit would be at other purchase prices.">
                <Table size="small" sx={{ '& td, & th': { px: 1, fontSize: 14 } }}>
                  <TableHead><TableRow><TableCell>Purchase price</TableCell><TableCell align="right">Profit</TableCell><TableCell align="right">Return</TableCell></TableRow></TableHead>
                  <TableBody>{steps.map(p => {
                    const x = costs(s, p, rehab);
                    return (
                      <TableRow key={p} sx={p === price ? { bgcolor: C.brandSoft, '& td': { fontWeight: 700 } } : {}}>
                        <TableCell>{usd(p)}{p === price && ' (yours)'}</TableCell>
                        <TableCell align="right" sx={{ color: x.profit < 0 ? C.red : 'inherit' }}>{usd(x.profit)}</TableCell>
                        <TableCell align="right" sx={{ color: x.roi < 0 ? C.red : 'inherit' }}>{pct(x.roi)}</TableCell>
                      </TableRow>);
                  })}</TableBody>
                </Table>
              </Section>}
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, md: 7 }} sx={{ order: { xs: 2, md: 1 } }}>
          <Stack spacing={2}>
            <Section title="Property" sub="From county records where available. Fill in anything missing.">
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 6, sm: 3 }}><Money id="sqft" label="Square feet" unit="sq ft" value={s.sqft} onChange={set('sqft')} /></Grid>
                <Grid size={{ xs: 3, sm: 3 }}><Money id="beds" label="Beds" unit="" value={s.beds} onChange={set('beds')} /></Grid>
                <Grid size={{ xs: 3, sm: 3 }}><Money id="baths" label="Baths" unit="" value={s.baths} onChange={set('baths')} /></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Money id="lot" label="Lot size" unit="sq ft" value={s.lot} onChange={set('lot')} /></Grid>
                {r.yearBuilt && <Grid size={{ xs: 6, sm: 3 }}><Typography variant="caption" color={C.sub}>Year built</Typography>
                  <Typography fontWeight={600}>{r.yearBuilt}</Typography></Grid>}
              </Grid>
            </Section>

            <Section title="Deal">
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 12, sm: 6 }}><Money id="price" label="Purchase price" value={s.price} onChange={set('price')}
                  help={r.unpaidBalance ? `Unpaid loan balance: ${usd(r.unpaidBalance)}` : undefined} /></Grid>
                <Grid size={{ xs: 12, sm: 6 }}><Money id="arv" label="After-repair value (ARV)" value={s.arv} onChange={set('arv')}
                  help={num(s.arv) && num(s.sqft) ? `${usd(num(s.arv) / num(s.sqft))} per sq ft` : undefined} /></Grid>
                <Grid size={{ xs: 12, sm: 6 }}><Money id="rehab" label="Rehab budget" value={s.useBreakdown ? Math.round(rehab).toLocaleString() : s.rehab}
                  onChange={set('rehab')} readOnly={s.useBreakdown} help={s.useBreakdown ? 'Total of the rehab breakdown below' : undefined} /></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Money id="months" label="Holding period" unit="months" value={s.months} onChange={set('months')} /></Grid>
                <Grid size={{ xs: 6, sm: 3 }}><Money id="target" label="Target profit" value={s.target} onChange={set('target')} /></Grid>
              </Grid>
            </Section>

            <Section title="Rehab breakdown" sub="Optional. When on, these lines add up to the rehab budget."
              action={<FormControlLabel sx={{ mr: 0 }} label="Use" control={<Switch checked={s.useBreakdown} onChange={e => set('useBreakdown')(e.target.checked)} />} />}>
              {s.useBreakdown && <Grid container spacing={1.5}>
                {REHAB.map(([k, label]) => <Grid key={k} size={{ xs: 6, sm: 4 }}><Money id={`rehab-${k}`} label={label} value={s.items[k] ?? ''} onChange={setItem(k)} /></Grid>)}
                <Grid size={{ xs: 6, sm: 4 }}><Money id="contingency" label="Contingency" unit="%" value={s.contingency} onChange={set('contingency')}
                  help={usd(subtotal * num(s.contingency) / 100)} /></Grid>
                <Grid size={12}><Row label="Rehab total" value={usd(rehab)} bold /></Grid>
              </Grid>}
            </Section>

            <Section title="Assumptions" sub="Financing, buying, holding and selling costs.">
              <Grid container spacing={1.5}>
                <Grid size={{ xs: 6, sm: 4 }}><Money id="rate" label="Interest rate" unit="% / yr" value={s.rate} onChange={set('rate')} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><Money id="ltv" label="Loan amount" unit="% of price" value={s.ltv} onChange={set('ltv')} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><Money id="points" label="Points" unit="% of loan" value={s.points} onChange={set('points')} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><Money id="closing" label="Closing costs (buying)" unit="% of price" value={s.closing} onChange={set('closing')} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><Money id="taxRate" label="Property tax" unit="% / yr" value={s.taxRate} onChange={set('taxRate')} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><Money id="insurance" label="Insurance" unit="/ mo" value={s.insurance} onChange={set('insurance')} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><Money id="utilities" label="Utilities" unit="/ mo" value={s.utilities} onChange={set('utilities')} /></Grid>
                <Grid size={{ xs: 6, sm: 4 }}><Money id="resale" label="Resale costs" unit="% of ARV" value={s.resale} onChange={set('resale')} /></Grid>
              </Grid>
            </Section>

            <Section title="Rent" sub="Optional. Gross rent if you hold it instead of selling.">
              <Grid container spacing={1.5}>
                <Grid size={6}><Money id="rentMain" label="Main unit" unit="/ mo" value={s.rentMain} onChange={set('rentMain')} /></Grid>
                <Grid size={6}><Money id="rentAdu" label="ADU" unit="/ mo" value={s.rentAdu} onChange={set('rentAdu')} /></Grid>
              </Grid>
              {(has(s.rentMain) || has(s.rentAdu)) && <Box sx={{ mt: 1 }}>
                <Row label="Monthly gross" value={usd(num(s.rentMain) + num(s.rentAdu))} bold />
                <Row label="Annual gross" value={usd((num(s.rentMain) + num(s.rentAdu)) * 12)} bold />
              </Box>}
            </Section>

            <Section title="Due diligence" sub={`${CHECKS.filter(([k]) => s.checks[k]).length} of ${CHECKS.length} done`}>
              <Stack>{CHECKS.map(([k, label]) => (
                <FormControlLabel key={k} label={label} sx={{ py: 0.25, alignItems: 'flex-start', '& .MuiCheckbox-root': { pt: 0.75 } }}
                  control={<Checkbox checked={Boolean(s.checks[k])} onChange={e => setS(p => ({ ...p, checks: { ...p.checks, [k]: e.target.checked } }))} />} />
              ))}</Stack>
            </Section>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
}

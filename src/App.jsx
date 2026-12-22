import { useEffect, useMemo, useState } from 'react';
import { Admin, Resource, Layout, Menu, AppBar, TitlePortal, Title, List, Datagrid, TextField, NumberField,
  FunctionField, Show, TextInput, SelectInput, NumberInput, BooleanInput, TopToolbar, ExportButton,
  FilterButton, Link, useRecordContext, useCreatePath, useListContext, useResourceContext, CustomRoutes } from 'react-admin';
import { useLocation, useNavigate, Route } from 'react-router-dom';
import Calculator from './Calculator';
import fakeDataProvider from 'ra-data-fakerest';
import { MapContainer, TileLayer, CircleMarker, Popup, LayersControl, LayerGroup } from 'react-leaflet';
import { Box, Card, CardContent, Chip, Stack, Typography, Button, Divider, Grid, Avatar, Paper, BottomNavigation, BottomNavigationAction, CardActionArea, useMediaQuery } from '@mui/material';
import '@fontsource-variable/inter';
import 'leaflet/dist/leaflet.css';
import { theme, C } from './theme';

const LAND = false;
const USER = { first: 'Mike', full: 'Mike Pagan', initials: 'MP' };
const RADIUS = 30;
const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const PROP_LABEL = 'Investor properties';
const usd = v => v == null ? '—' : v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const fmtDate = d => d ? new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const fmtPhone = n => { const d = String(n).replace(/\D/g, '').slice(-10); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : n; };
const TYPE = { 'Apartments 5+': [C.brand, C.brandSoft], Industrial: [C.violet, C.violetSoft], 'Vacant land': [C.green, C.greenSoft], Foreclosure: [C.red, C.redSoft] };

const useMobile = () => useMediaQuery(theme.breakpoints.down('md'));

const TypeChip = ({ type }) => { const [c, bg] = TYPE[type] || [C.sub, C.line]; return <Chip label={type} size="small" sx={{ color: c, bgcolor: bg }} />; };
const SaleChip = ({ days, status }) => days != null && days < 0 ? (
  <Chip size="small" label={/postponed/.test(status || '') ? 'Passed, likely postponed' : 'Passed, result pending'} sx={{ color: C.sub, bgcolor: C.line }} />
) : days == null ? null : (
  <Chip size="small" label={days === 0 ? 'Auction today' : `${days} day${days === 1 ? '' : 's'} to auction`}
    sx={days <= 14 ? { color: C.red, bgcolor: C.redSoft } : { color: C.amber, bgcolor: C.amberSoft }} />
);
const CallButton = ({ r, full }) => r.phone
  ? <Button size={full ? 'large' : 'small'} variant={full ? 'contained' : 'outlined'} fullWidth={full} href={`tel:${r.phone}`} onClick={e => e.stopPropagation()}
      sx={{ whiteSpace: 'nowrap', minWidth: 0, ...(full && { py: 1.25, fontSize: 16 }) }}>Call {fmtPhone(r.phone)}</Button>
  : <Typography variant="body2" color={C.mute}>No number yet</Typography>;
/* Tapping an address opens the fix and flip calculator for that property. */
const calcPath = (resource, id) => `/calc/${resource}/${encodeURIComponent(id)}`;
const Address = ({ r, apn }) => {
  const resource = useResourceContext();
  return (
    <Box sx={{ minWidth: { xs: 0, md: 200 } }}>
      <Typography component={Link} to={calcPath(resource, r.id)} onClick={e => e.stopPropagation()} variant="body2" fontWeight={600}
        sx={{ display: 'inline-block', py: 0.25, color: C.brand, textDecoration: 'underline', textDecorationColor: 'rgba(11,92,255,.35)', textUnderlineOffset: 3 }}>
        {r.street || (apn ? r.apn : r.address)}</Typography>
      <Typography variant="caption" color={C.sub} sx={{ display: 'block' }}>{[r.city, r.zip].filter(Boolean).join(' ') || (apn && `APN ${r.apn}`)}{r.miles != null && ` · ${r.miles} mi`}</Typography>
    </Box>
  );
};

/* ---------- lists ---------- */
const propFilters = [
  <TextInput key="q" source="q" label="Search address, city, owner" alwaysOn sx={{ minWidth: { xs: '100%', sm: 300 } }} />,
  <BooleanInput key="p" source="hasPhone" label="Has phone number" alwaysOn />,
  <SelectInput key="t" source="type" choices={(LAND ? ['Vacant land'] : ['Apartments 5+', 'Industrial']).map(v => ({ id: v, name: v }))} />,
  <TextInput key="z" source="zip" label="ZIP" />,
  <NumberInput key="m" source="miles_lte" label="Max miles from Downey" />,
  <NumberInput key="u" source="units_gte" label="Min units" />,
];
const fcFilters = [
  <TextInput key="q" source="q" label="Search address, trustee, owner" alwaysOn sx={{ minWidth: { xs: '100%', sm: 300 } }} />,
  <BooleanInput key="p" source="hasPhone" label="Has phone number" alwaysOn />,
  <SelectInput key="s" source="status" label="Status" alwaysOn choices={['Upcoming auction', 'Auction passed, no sale recorded (likely postponed)', 'Auction passed, result not recorded yet'].map(v => ({ id: v, name: v }))} />,
  <NumberInput key="d" source="daysToSale_lte" label="Auction within (days)" />,
  <SelectInput key="c" source="county" choices={['Los Angeles', 'Orange'].map(v => ({ id: v, name: v }))} />,
  <TextInput key="z" source="zip" label="ZIP" />,
];
/* On phones, each record is a tappable card with a full-width Call button instead of a wide table row. */
const MobileCards = ({ render }) => {
  const { data, isPending, resource } = useListContext();
  const navigate = useNavigate(); const createPath = useCreatePath();
  if (isPending || !data) return null;
  return (
    <Stack spacing={1.5} sx={{ p: 1.5, bgcolor: C.bg }}>
      {data.map(r => (
        <Card key={r.id}>
          <CardActionArea component="div" onClick={() => navigate(createPath({ resource, id: r.id, type: 'show' }))} sx={{ p: 2 }}>
            {render(r)}
          </CardActionArea>
          <Box sx={{ px: 2, pb: 2 }}><CallButton r={r} full /></Box>
        </Card>
      ))}
    </Stack>
  );
};
const Line = ({ label, children }) => (
  <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', py: 0.25 }}>
    <Typography variant="body2" color={C.sub}>{label}</Typography>
    <Typography variant="body2" fontWeight={600} sx={{ textAlign: 'right', minWidth: 0 }}>{children ?? '—'}</Typography>
  </Stack>
);
const Rows = ({ desktop, mobile }) => useMobile() ? <MobileCards render={mobile} /> : desktop;
const Toolbar = () => <TopToolbar><FilterButton /><ExportButton maxResults={100000} /></TopToolbar>;
const PageHead = ({ title, sub }) => (
  <Box sx={{ mb: 1 }}><Typography variant="h5">{title}</Typography><Typography variant="body2" color={C.sub}>{sub}</Typography></Box>
);

const PropertyList = ({ anyPhones }) => (
  <Box>
    <PageHead title={PROP_LABEL} sub="Apartment and industrial buildings within 30 miles of Downey (LA County assessor records). Not distressed: no phone lookups run here." />
    <List filters={propFilters} perPage={25} sort={{ field: 'miles', order: 'ASC' }} actions={<Toolbar />} title={PROP_LABEL}
      filterDefaultValues={anyPhones ? { hasPhone: true } : {}}>
      <Rows mobile={r => <>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}><Address r={r} /><TypeChip type={r.type} /></Stack>
        {!LAND && <Line label="Units">{r.units}</Line>}
        <Line label="Assessed value">{usd((r.landValue || 0) + (r.improvementValue || 0))}</Line>
        <Line label="Owner">{r.owner || '—'}</Line>
      </>} desktop={
      <Datagrid rowClick="show" bulkActionButtons={false}>
        <FunctionField label="Property" sortBy="street" render={r => <Address r={r} />} />
        <FunctionField label="Type" sortBy="type" render={r => <TypeChip type={r.type} />} />
        {!LAND && <NumberField source="units" />}
        {!LAND && <TextField source="yearBuilt" label="Built" />}
        <FunctionField label="Assessed value" sortBy="landValue" render={r => usd((r.landValue || 0) + (r.improvementValue || 0))} />
        <TextField source="owner" emptyText="—" />
        <FunctionField label="Contact" render={r => <CallButton r={r} />} />
      </Datagrid>} />
    </List>
  </Box>
);

const ForeclosureList = ({ anyPhones }) => (
  <Box>
    <PageHead title="Foreclosures" sub="Trustee sale notices from the last 12 months. Properties that sold at auction are removed; LA sale status comes from County Assessor records." />
    <List filters={fcFilters} perPage={25} sort={{ field: 'daysToSale', order: 'DESC' }} actions={<Toolbar />} title="Foreclosures"
      filterDefaultValues={anyPhones ? { hasPhone: true } : {}}
      empty={<EmptyState text="No upcoming foreclosures loaded yet. Paste trustee sale notices into data/notices.txt and redeploy." />}>
      <Rows mobile={r => <>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
          <Address r={r} /><SaleChip days={r.daysToSale} status={r.status} /></Stack>
        <Line label="Auction">{fmtDate(r.saleDate)}</Line>
        <Line label="Unpaid balance">{usd(r.unpaidBalance)}</Line>
        <Line label="Owner">{r.owner || '—'}</Line>
      </>} desktop={
      <Datagrid rowClick="show" bulkActionButtons={false}>
        <FunctionField label="Property" sortBy="street" render={r => <Address r={r} />} />
        <FunctionField label="Auction" sortBy="saleDate" render={r => <Stack sx={{ alignItems: 'flex-start' }} spacing={0.5}>
          <Typography variant="body2" fontWeight={600}>{fmtDate(r.saleDate)}</Typography><SaleChip days={r.daysToSale} status={r.status} /></Stack>} />
        <FunctionField label="Unpaid balance" sortBy="unpaidBalance" render={r => <b>{usd(r.unpaidBalance)}</b>} />
        <TextField source="trustee" emptyText="—" />
        <TextField source="owner" label="Borrower / owner" emptyText="—" />
        <FunctionField label="Contact" render={r => <CallButton r={r} />} />
      </Datagrid>} />
    </List>
  </Box>
);
const landFilters = [
  <TextInput key="q" source="q" label="Search address, city, parcel" alwaysOn sx={{ minWidth: { xs: '100%', sm: 300 } }} />,
  <BooleanInput key="p" source="hasPhone" label="Has phone number" alwaysOn />,
  <BooleanInput key="s" source="powerToSell" label="Defaulted 5+ years" />,
  <NumberInput key="m" source="miles_lte" label="Max miles from Downey" />,
  <TextInput key="z" source="zip" label="ZIP" />,
];
const LandList = ({ anyPhones }) => (
  <Box>
    <PageHead title="Distressed land" sub="Vacant LA County parcels with property taxes in default, from County Assessor records. Plain vacant land is excluded." />
    <List filters={landFilters} perPage={25} sort={{ field: 'taxDefaultYear', order: 'ASC' }} actions={<Toolbar />} title="Distressed land"
      filterDefaultValues={anyPhones ? { hasPhone: true } : {}}
      empty={<EmptyState text="No distressed land loaded yet." />}>
      <Rows mobile={r => <>
        <Box sx={{ mb: 1 }}><Address r={r} apn /></Box>
        <Chip size="small" label={`Taxes unpaid since ${r.taxDefaultYear}${r.powerToSell ? ' · county can sell' : ''}`} sx={{ mb: 1, ...(r.powerToSell ? { color: C.red, bgcolor: C.redSoft } : { color: C.amber, bgcolor: C.amberSoft }) }} />
        <Line label="Lot">{r.lotSqft ? `${r.lotSqft.toLocaleString()} sq ft` : '—'}</Line>
        <Line label="Land value">{usd(r.landValue)}</Line>
        <Line label="Owner">{r.owner || '—'}</Line>
      </>} desktop={
      <Datagrid rowClick="show" bulkActionButtons={false}>
        <FunctionField label="Parcel" sortBy="street" render={r => <Address r={r} apn />} />
        <FunctionField label="Distress" sortBy="taxDefaultYear" render={r => <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
          <Chip size="small" label={`Taxes unpaid since ${r.taxDefaultYear}`} sx={r.powerToSell ? { color: C.red, bgcolor: C.redSoft } : { color: C.amber, bgcolor: C.amberSoft }} />
          {r.powerToSell && <Typography variant="caption" color={C.red}>5+ years: county can sell it</Typography>}</Stack>} />
        <FunctionField label="Lot" sortBy="lotSqft" render={r => r.lotSqft ? `${r.lotSqft.toLocaleString()} sq ft` : '—'} />
        <FunctionField label="Land value" sortBy="landValue" render={r => usd(r.landValue)} />
        <TextField source="owner" emptyText="—" />
        <FunctionField label="Contact" render={r => <CallButton r={r} />} />
      </Datagrid>} />
    </List>
  </Box>
);
const EmptyState = ({ text }) => (
  <Card sx={{ p: 6, textAlign: 'center', mt: 2 }}><Typography variant="h6" gutterBottom>Nothing here yet</Typography>
    <Typography variant="body2" color={C.sub}>{text}</Typography></Card>
);

/* ---------- record page ---------- */
const Field = ({ label, children }) => (
  <Box sx={{ py: 1.25 }}><Typography variant="caption" color={C.mute} fontWeight={600} sx={{ textTransform: 'uppercase', letterSpacing: '.04em' }}>{label}</Typography>
    <Typography variant="body2" fontWeight={550} component="div">{children ?? '—'}</Typography></Box>
);
const Detail = () => {
  const r = useRecordContext(); const resource = useResourceContext(); if (!r) return null;
  const fc = r.type === 'Foreclosure';
  return (
    <Grid container spacing={{ xs: 2, md: 3 }} sx={{ mt: 0 }}>
      <Grid size={{ xs: 12, md: 8 }} sx={{ order: { xs: 2, md: 1 } }}>
        <Card><CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 1, flexWrap: 'wrap' }}><TypeChip type={r.type} />{fc && <SaleChip days={r.daysToSale} status={r.status} />}</Stack>
          <Typography variant="h5" component={Link} to={calcPath(resource, r.id)}
            sx={{ display: 'block', wordBreak: 'break-word', color: 'inherit', textDecoration: 'underline', textDecorationColor: C.line, textUnderlineOffset: 5 }}>{r.street || r.address || r.apn}</Typography>
          <Typography color={C.sub}>{[r.city, 'CA', r.zip].filter(Boolean).join(' ')}{r.miles != null && ` · ${r.miles} miles from Downey`}</Typography>
          <Button component={Link} to={calcPath(resource, r.id)} variant="outlined" sx={{ mt: 1.5, py: 1 }}>Fix and flip calculator</Button>
          <Divider sx={{ my: 2 }} />
          <Grid container columnSpacing={3}>
            {fc && <><Grid size={{ xs: 12 }}><Field label="Status">{r.status}</Field></Grid>
              <Grid size={{ xs: 6, sm: 4 }}><Field label="Auction date">{fmtDate(r.saleDate)}</Field></Grid>
              <Grid size={{ xs: 6, sm: 4 }}><Field label="Unpaid balance">{usd(r.unpaidBalance)}</Field></Grid>
              <Grid size={{ xs: 6, sm: 4 }}><Field label="Trustee">{r.trustee || '—'}</Field></Grid></>}
            {r.distressed && <Grid size={{ xs: 12 }}><Field label="Distress">{r.distress}{r.powerToSell ? ' · 5+ years in default, eligible for county tax sale' : ''}</Field></Grid>}
            {r.lotSqft && <Grid size={{ xs: 6, sm: 4 }}><Field label="Lot size">{r.lotSqft.toLocaleString()} sq ft ({r.acres} ac)</Field></Grid>}
            <Grid size={{ xs: 6, sm: 4 }}><Field label="Use">{r.use || r.type}</Field></Grid>
            <Grid size={{ xs: 6, sm: 4 }}><Field label="Units">{r.units ?? '—'}</Field></Grid>
            <Grid size={{ xs: 6, sm: 4 }}><Field label="Beds / baths">{r.beds || r.baths ? `${r.beds ?? '—'} / ${r.baths ?? '—'}` : '—'}</Field></Grid>
            <Grid size={{ xs: 6, sm: 4 }}><Field label="Building sq ft">{r.sqft?.toLocaleString() ?? '—'}</Field></Grid>
            <Grid size={{ xs: 6, sm: 4 }}><Field label="Year built">{r.yearBuilt ?? '—'}</Field></Grid>
            <Grid size={{ xs: 6, sm: 4 }}><Field label="Land value">{usd(r.landValue)}</Field></Grid>
            <Grid size={{ xs: 6, sm: 4 }}><Field label="Building value">{usd(r.improvementValue)}</Field></Grid>
            <Grid size={{ xs: 6, sm: 4 }}><Field label="Parcel number">{r.apn || r.id}</Field></Grid>
            {r.source && <Grid size={{ xs: 12 }}><Field label="Source"><a href={r.source} target="_blank" rel="noreferrer">Read the published notice</a></Field></Grid>}
          </Grid>
        </CardContent></Card>
      </Grid>
      <Grid size={{ xs: 12, md: 4 }} sx={{ order: { xs: 1, md: 2 } }}>
        <Card><CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" gutterBottom>Contact</Typography>
          <Field label={fc ? 'Borrower / owner' : 'Owner'}>{r.owner || 'Not found yet'}</Field>
          <Stack spacing={1} sx={{ mt: 1 }}>
            {r.phones?.length ? r.phones.map((n, i) => (
              <Box key={i} sx={{ p: 1.5, border: `1px solid ${C.line}`, borderRadius: 2, opacity: n.doNotCall ? 0.6 : 1 }}>
                <Stack sx={{ justifyContent: 'space-between', alignItems: 'center' }} direction="row">
                  <Box sx={{ minWidth: 0, mr: 1 }}><Typography fontWeight={650}>{fmtPhone(n.number)}</Typography>
                    <Typography variant="caption" color={C.sub}>{[n.type, n.name].filter(Boolean).join(' · ')}</Typography></Box>
                  {n.doNotCall ? <Chip size="small" label="Do not call" sx={{ color: C.red, bgcolor: C.redSoft }} />
                    : <Button variant="contained" href={`tel:${n.number}`} sx={{ minWidth: 88, py: 1 }}>Call</Button>}
                </Stack>
              </Box>
            )) : <Typography variant="body2" color={C.mute}>No phone numbers found yet.</Typography>}
          </Stack>
          {r.phoneSource && <Typography variant="caption" color={C.mute} sx={{ display: 'block', mt: 2 }}>Source: {r.phoneSource}. Check numbers before calling.</Typography>}
        </CardContent></Card>
      </Grid>
    </Grid>
  );
};
const RecordShow = () => <Show actions={false} component="div"><Detail /></Show>;

/* ---------- dashboard ---------- */
/* Opens a list with exactly these filters (an empty filter also turns off the list's default "Has phone number"). */
const listLink = (resource, filter = {}, sort) => ({ pathname: `/${resource}`,
  search: '?' + new URLSearchParams({ filter: JSON.stringify(filter), ...(sort && { sort: sort[0], order: sort[1] }) }) });
const Kpi = ({ label, value, sub, color = C.ink, to }) => (
  <Card sx={{ height: '100%' }}><CardActionArea component={Link} to={to} sx={{ height: '100%', '&:hover .kpi-go': { color: C.brand } }}><CardContent sx={{ p: { xs: 1.75, sm: 2.5 }, '&:last-child': { pb: { xs: 1.75, sm: 2.5 } } }}>
    <Typography variant="caption" color={C.sub} fontWeight={600}>{label}</Typography>
    <Typography variant="h4" sx={{ color, my: 0.5 }}>{value}</Typography>
    <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
      <Typography variant="caption" color={C.mute}>{sub}</Typography>
      <Typography className="kpi-go" aria-hidden sx={{ color: C.mute, fontSize: 20, lineHeight: 1 }}>›</Typography></Stack>
  </CardContent></CardActionArea></Card>
);
const Dashboard = ({ props, fcs, land }) => {
  const createPath = useCreatePath();
  const all = useMemo(() => [...fcs, ...land, ...props], [props, fcs, land]);
  const leads = [...fcs, ...land];
  const phones = leads.filter(r => r.hasPhone).length;
  const fcPhones = fcs.filter(r => r.hasPhone).length, landPhones = phones - fcPhones;
  const soon = fcs.filter(r => r.daysToSale >= 0 && r.daysToSale <= 14).length;
  const mobile = useMobile();
  const upcoming = fcs.filter(r => r.daysToSale >= 0).sort((a, b) => a.saleDate.localeCompare(b.saleDate)).slice(0, 6);
  return (
    <Box>
      <Title title="Overview" />
      <Box sx={{ mb: { xs: 2, md: 3 } }}><Typography variant="h4" sx={{ fontSize: { xs: 26, sm: 34 } }}>{greeting()}, {USER.first}</Typography>
        <Typography color={C.sub}>Here's what's on the board within {RADIUS} miles of Downey.</Typography></Box>
      <Grid container spacing={{ xs: 1.5, md: 2 }} sx={{ mb: { xs: 2, md: 3 } }}>
        <Grid size={{ xs: 6, md: 3 }}><Kpi label="Foreclosures" value={fcs.length} sub={`${fcs.filter(r => r.daysToSale >= 0).length} upcoming · ${fcs.filter(r => r.daysToSale < 0).length} passed, not sold`} color={C.red} to={listLink('foreclosures')} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><Kpi label="Auctions in 14 days" value={soon} sub="Act on these first" color={C.amber}
          to={listLink('foreclosures', { status: 'Upcoming auction', daysToSale_lte: 14 }, ['daysToSale', 'ASC'])} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><Kpi label="Distressed land" value={land.length.toLocaleString()} sub="Vacant, taxes in default" color={C.green} to={listLink('land')} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><Kpi label="Leads with a phone" value={phones.toLocaleString()} sub={`${fcPhones.toLocaleString()} foreclosures · ${landPhones.toLocaleString()} land`} color={C.brand}
          to={listLink(fcPhones || !landPhones ? 'foreclosures' : 'land', { hasPhone: true })} /></Grid>
      </Grid>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }} sx={{ order: { xs: 2, lg: 1 } }}>
          <Card sx={{ overflow: 'hidden' }}>
            <Box sx={{ px: 2.5, py: 2, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="h6" sx={{ mr: 'auto' }}>Map</Typography>
              {Object.entries(TYPE).map(([t, [c]]) => <Stack sx={{ alignItems: 'center' }} key={t} direction="row" spacing={0.75}>
                <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: c }} /><Typography variant="caption" color={C.sub}>{t}</Typography></Stack>)}
            </Box>
            <MapContainer center={[33.9401, -118.1332]} zoom={12} minZoom={9} preferCanvas style={{ height: mobile ? 340 : 520 }} scrollWheelZoom={false}>
              <LayersControl position="topright">
                <LayersControl.BaseLayer checked name="Map">
                  <LayerGroup>
                    <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}" maxZoom={16}
                      attribution="Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors" />
                    <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}" maxZoom={16} />
                  </LayerGroup>
                </LayersControl.BaseLayer>
                <LayersControl.BaseLayer name="Satellite">
                  <LayerGroup>
                    <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}" maxZoom={19}
                      attribution="Tiles &copy; Esri, Maxar, Earthstar Geographics" />
                    <TileLayer url="https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}" maxZoom={19} />
                  </LayerGroup>
                </LayersControl.BaseLayer>
              </LayersControl>
              {all.filter(r => r.lat).map(r => {
                const fc = r.type === 'Foreclosure';
                return (
                  <CircleMarker key={r.type + r.id} center={[r.lat, r.lon]} radius={fc ? 7 : 4}
                    pathOptions={{ color: '#fff', weight: 1, fillColor: (TYPE[r.type] || [C.sub])[0], fillOpacity: 0.9 }}>
                    <Popup><b>{r.street || r.address}</b><br />{r.type}{r.phone && <> · {fmtPhone(r.phone)}</>}<br />
                      <Link to={createPath({ resource: fc ? 'foreclosures' : r.distressed ? 'land' : 'properties', id: r.id, type: 'show' })}>Open record</Link></Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }} sx={{ order: { xs: 1, lg: 2 } }}>
          <Card sx={{ height: '100%' }}><CardContent sx={{ p: 2.5 }}>
            <Typography variant="h6" gutterBottom>Next auctions</Typography>
            {!upcoming.length && <Typography variant="body2" color={C.mute}>No upcoming foreclosures loaded yet.</Typography>}
            <Stack divider={<Divider />}>
              {upcoming.map(r => (
                <Box key={r.id} component={Link} to={createPath({ resource: 'foreclosures', id: r.id, type: 'show' })}
                  sx={{ py: 1.5, display: 'flex', gap: 1.5, alignItems: 'center', textDecoration: 'none', color: 'inherit' }}>
                  <Avatar variant="rounded" sx={{ bgcolor: C.redSoft, color: C.red, width: 44, height: 44, fontSize: 12, fontWeight: 700, lineHeight: 1.1, textAlign: 'center' }}>
                    {new Date(`${r.saleDate}T12:00`).toLocaleDateString('en-US', { month: 'short' })}<br />{Number(r.saleDate.slice(8))}</Avatar>
                  <Box sx={{ minWidth: 0, flex: 1 }}><Typography variant="body2" fontWeight={600} noWrap>{r.street}</Typography>
                    <Typography variant="caption" color={C.sub}>{r.city} · {usd(r.unpaidBalance)} owed</Typography></Box>
                  {r.hasPhone && <Chip size="small" label="Phone" sx={{ color: C.green, bgcolor: C.greenSoft }} />}
                </Box>
              ))}
            </Stack>
          </CardContent></Card>
        </Grid>
      </Grid>
    </Box>
  );
};

/* ---------- shell ---------- */
const Brand = () => (
  <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flex: 1 }}>
    <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: C.ink, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 14 }}>L</Box>
    <Typography fontWeight={750} letterSpacing="-0.01em">Leads</Typography>
  </Stack>
);
const AppMenu = () => (
  <Menu>
    <Menu.DashboardItem primaryText="Overview" />
    <Menu.ResourceItem name="foreclosures" />
    <Menu.ResourceItem name="land" />
    <Menu.ResourceItem name="properties" />
  </Menu>
);
const UserChip = () => (
  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mr: 1 }}>
    <Typography variant="body2" color={C.sub} sx={{ display: { xs: 'none', sm: 'block' } }}>{USER.full}</Typography>
    <Avatar sx={{ width: 32, height: 32, fontSize: 13, fontWeight: 700, bgcolor: C.brandSoft, color: C.brand }}>{USER.initials}</Avatar>
  </Stack>
);
/* Phones: tab bar at the bottom so sections are one thumb-tap away. */
const TABS = [['/', 'Overview', '◎'], ['/foreclosures', 'Foreclosures', '⚑'], ['/land', 'Land', '▦'], ['/properties', 'Investor', '▤']];
const BottomTabs = () => {
  const { pathname } = useLocation(); const navigate = useNavigate();
  const path = pathname.replace(/^\/calc/, '');
  const cur = TABS.findLastIndex(([p]) => p === '/' ? path === '/' : path.startsWith(p));
  return (
    <Paper square sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 1200, borderTop: `1px solid ${C.line}`, pb: 'env(safe-area-inset-bottom)' }}>
      <BottomNavigation showLabels value={cur} onChange={(_, i) => navigate(TABS[i][0])} sx={{ height: 64 }}>
        {TABS.map(([p, label, icon]) => <BottomNavigationAction key={p} label={label} icon={<Box component="span" sx={{ fontSize: 20, lineHeight: 1 }}>{icon}</Box>}
          sx={{ minWidth: 0, px: 0.5, '& .MuiBottomNavigationAction-label': { fontSize: 12, '&.Mui-selected': { fontSize: 12, fontWeight: 700 } } }} />)}
      </BottomNavigation>
    </Paper>
  );
};
const AppLayout = ({ children }) => {
  const mobile = useMobile();
  return (
    <Layout menu={AppMenu} appBar={() => <AppBar color="inherit" userMenu={false} toolbar={<UserChip />}><Brand /></AppBar>}>
      {children}{mobile && <><Box sx={{ height: 80 }} /><BottomTabs /></>}
    </Layout>
  );
};

export default function App() {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const get = f => fetch(`/data/${f}.json`).then(r => r.ok ? r.json() : []).catch(() => []);
    Promise.all([get('investor'), get('foreclosures'), get('land')])
      .then(([props, fcs, land]) => setState({ props, fcs, land, provider: fakeDataProvider({ properties: props, foreclosures: fcs, land }) }))
      .catch(e => setError(String(e)));
  }, []);
  if (error) return <p>Could not load data: {error}</p>;
  if (!state) return <Box sx={{ p: 6, fontFamily: 'system-ui', color: C.sub }}>Loading leads…</Box>;
  const anyP = state.props.some(r => r.hasPhone), anyF = state.fcs.some(r => r.hasPhone), anyL = state.land.some(r => r.hasPhone);
  return (
    <Admin title="Leads" theme={theme} dataProvider={state.provider} layout={AppLayout} disableTelemetry
      dashboard={() => <Dashboard props={state.props} fcs={state.fcs} land={state.land} />}>
      <Resource name="foreclosures" options={{ label: 'Foreclosures' }} list={() => <ForeclosureList anyPhones={anyF} />} show={RecordShow} />
      <Resource name="land" options={{ label: 'Distressed land' }} list={() => <LandList anyPhones={anyL} />} show={RecordShow} />
      <Resource name="properties" options={{ label: PROP_LABEL }} list={() => <PropertyList anyPhones={false} />} show={RecordShow} />
      <CustomRoutes><Route path="/calc/:resource/:id" element={<Calculator />} /></CustomRoutes>
    </Admin>
  );
}

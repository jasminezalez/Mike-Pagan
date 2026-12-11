import { useEffect, useState } from 'react';
import { Admin, Resource, CustomRoutes, Layout, Menu, Title, List, DatagridConfigurable, TextField,
  NumberField, FunctionField, Show, SimpleShowLayout, TextInput, SelectInput, NumberInput, BooleanInput,
  TopToolbar, ExportButton, SelectColumnsButton, FilterButton, Link } from 'react-admin';
import { Route } from 'react-router-dom';
import fakeDataProvider from 'ra-data-fakerest';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

// One codebase, two apps: set VITE_DATASET=land for the land app
const DATASET = import.meta.env.VITE_DATASET === 'land' ? 'land' : 'foreclosures';
const LABEL = DATASET === 'land' ? 'Land parcels' : 'Investor properties';
const money = { style: 'currency', currency: 'USD', maximumFractionDigits: 0 };

const filters = [
  <TextInput key="q" source="q" label="Search" alwaysOn />,
  <SelectInput key="t" source="type" choices={['Apartments 5+', 'Industrial', 'Vacant land'].map(v => ({ id: v, name: v }))} />,
  <TextInput key="c" source="city" label="City (exact)" />,
  <BooleanInput key="p" source="hasPhone" label="Has a callable number" />,
  <TextInput key="z" source="zip" label="ZIP" />,
  <NumberInput key="m" source="miles_lte" label="Max miles from Downey" />,
];
const phone = r => r.phone ? <a href={`tel:${r.phone}`}>{r.phone}</a> : 'Not found yet';
const allPhones = r => !r.phones?.length ? 'Not found yet' : r.phones.map((n, i) => (
  <div key={i}>{n.doNotCall ? `${n.number} (DO NOT CALL)` : <a href={`tel:${n.number}`}>{n.number}</a>} {n.type} {n.name}</div>
));

const PropertyList = () => (
  <List filters={filters} perPage={25} sort={{ field: 'miles', order: 'ASC' }}
    actions={<TopToolbar><FilterButton /><SelectColumnsButton /><ExportButton maxResults={100000} /></TopToolbar>}>
    <DatagridConfigurable rowClick="show" bulkActionButtons={false}>
      <TextField source="address" /><TextField source="type" /><NumberField source="miles" />
      <NumberField source="units" /><TextField source="yearBuilt" />
      <NumberField source="landValue" options={money} /><NumberField source="improvementValue" options={money} />
      <TextField source="owner" emptyText="-" /><FunctionField label="Phone" render={phone} />
    </DatagridConfigurable>
  </List>
);
const PropertyShow = () => (
  <Show><SimpleShowLayout>
    <TextField source="id" label="Parcel number (AIN)" /><TextField source="address" /><TextField source="use" />
    <NumberField source="miles" label="Miles from Downey" /><NumberField source="units" /><NumberField source="sqft" />
    <TextField source="yearBuilt" /><TextField source="rollYear" />
    <NumberField source="landValue" options={money} /><NumberField source="improvementValue" options={money} />
    <TextField source="owner" emptyText="Not found yet" /><FunctionField label="Phone numbers" render={allPhones} />
  </SimpleShowLayout></Show>
);

const MapPage = ({ data }) => {
  const shown = data.filter(r => r.lat && r.lon);
  return (
    <div style={{ paddingTop: 16 }}>
      <Title title={`${LABEL} map`} />
      <p>{data.length.toLocaleString()} records within 30 miles of Downey (LA County only).
        {!data.length && ' No data yet: run "npm run data".'}</p>
      <MapContainer center={[33.9401, -118.1332]} zoom={10} preferCanvas style={{ height: '75vh' }}>
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
        {shown.map(r => (
          <CircleMarker key={r.id} center={[r.lat, r.lon]} radius={4}
            color={r.type === 'Industrial' ? '#6a1b9a' : r.type === 'Vacant land' ? '#2e7d32' : '#c62828'}>
            <Popup><b>{r.address}</b><br />{r.type}<br /><Link to={`/properties/${r.id}/show`}>Open record</Link></Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
};

const AppMenu = () => (
  <Menu><Menu.Item to="/" primaryText="Map" /><Menu.ResourceItem name="properties" /></Menu>
);
const AppLayout = props => <Layout {...props} menu={AppMenu} />;

export default function App() {
  const [state, setState] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch(`/data/${DATASET}.json`).then(r => r.json())
      .then(data => setState({ data, provider: fakeDataProvider({ properties: data }) }))
      .catch(e => setError(String(e)));
  }, []);
  if (error) return <p>Could not load data: {error}</p>;
  if (!state) return <p>Loading…</p>;
  return (
    <Admin title={LABEL} dataProvider={state.provider} layout={AppLayout} dashboard={() => <MapPage data={state.data} />}>
      <Resource name="properties" options={{ label: LABEL }} list={PropertyList} show={PropertyShow} />
    </Admin>
  );
}

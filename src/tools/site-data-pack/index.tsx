import { useState } from 'react';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { FileDrop, readGeoFile } from '../../components/FileDrop';
import { FeatureMap } from '../../components/FeatureMap';
import { featureArea, featureLength, bbox, toUTM, toDMS, haversine, type Feature, type LngLat } from '../../calc/geo';
import { useSettings } from '../../store/settings';
import { fmt } from '../../lib/format';

export default function SiteDataPack() {
  const marla = useSettings((s) => s.marlaSqft);
  const [feats, setFeats] = useState<Feature[]>([]);
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const load = (t: string, n: string, b: Uint8Array) => {
    try { const f = readGeoFile(n, t, b); const poly = f.filter((x) => x.type === 'Polygon').sort((a, c) => featureArea(c) - featureArea(a)); if (!poly.length) throw new Error('The file needs a site boundary polygon.'); setFeats([poly[0], ...f.filter((x) => x !== poly[0])]); setName(n); setErr(null); }
    catch (e) { setErr((e as Error).message); setFeats([]); }
  };
  const site = feats[0];
  const ring = site ? (site.coords as LngLat[][])[0] : [];
  const a = site ? featureArea(site) : 0;
  const sqft = a * 10.7639104;
  const c: LngLat = ring.length ? [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length] : [0, 0];
  const bb = site ? bbox([site]) : [0, 0, 0, 0];
  const ew = site ? haversine([bb[0], c[1]], [bb[2], c[1]]) : 0, ns = site ? haversine([c[0], bb[1]], [c[0], bb[3]]) : 0;
  const u = site ? toUTM(c[0], c[1]) : null;
  const others = feats.slice(1).filter((f) => f.type === 'Point');
  const near = others.map((p) => ({ name: p.name, d: haversine(c, (p.coords as LngLat[])[0]) })).sort((x, y) => x.d - y.d);

  return (
    <ToolPage id="site-data-pack" wide
      intro="Turn a site boundary into the facts a report starts with: area in every unit, perimeter, extent, centroid in latitude/longitude, UTM and DMS, and distances to any points (schools, chowks, landmarks) saved in the same file. Draw the boundary in Google Earth, save as KML/KMZ and open it here."
      inputs={null}
      result={<div className="space-y-6">
        <FileDrop accept=".kml,.kmz,.geojson,.json" onText={load} hint="The largest polygon is taken as the site; points in the file are treated as nearby places" />
        {site && <FeatureMap features={feats} title={site.name} note="site boundary and nearby points" highlight={(_, i) => (i === 0 ? 'mark' : undefined)} />}
        <ResultCard title="Site data pack" fileName="fpro-site-data" error={err} empty={site ? null : 'Open a site boundary file.'}
          inputs={[{ label: 'File', value: name || '-' }, { label: 'Site', value: site?.name ?? '-' }]}
          results={site && u ? [
            { label: 'Site area', value: a / 4046.8564224, unit: 'acres', digits: 3, primary: true },
            { label: 'Site area', value: sqft / (marla * 20), unit: `kanal · ${fmt(sqft / marla, 1)} marla`, digits: 2, primary: true },
            { label: 'Site area', value: a / 10000, unit: 'ha', digits: 3 },
            { label: 'Perimeter', value: featureLength(site), unit: 'm', digits: 1 },
            { label: 'Extent east-west x north-south', value: `${fmt(ew, 0)} x ${fmt(ns, 0)}`, unit: 'm' },
            { label: 'Centroid (lat, lon)', value: `${c[1].toFixed(6)}, ${c[0].toFixed(6)}` },
            { label: 'Centroid (DMS)', value: `${toDMS(c[1], true)}  ${toDMS(c[0], false)}` },
            { label: `Centroid UTM ${u.zone}${u.hemisphere}`, value: `E ${fmt(u.easting, 1)}  N ${fmt(u.northing, 1)}`, unit: 'm' },
            { label: 'Boundary vertices', value: ring.length, digits: 0 },
            ...near.slice(0, 20).map((n) => ({ label: `Distance to ${n.name}`, value: n.d >= 1000 ? n.d / 1000 : n.d, unit: n.d >= 1000 ? 'km (straight line)' : 'm (straight line)', digits: n.d >= 1000 ? 2 : 0 })),
          ] : []}
          method="Geodesic area and length on WGS84; centroid as vertex average; UTM by Transverse Mercator"
          formula={['area: spherical polygon area', 'distances: haversine (straight line, not road distance)']}
          sources={[formulaSource('Spherical area, haversine, UTM (Snyder 1987)')]}
          assumptions={['Centroid is the average of the boundary vertices; for very irregular sites it can lie outside the site.', 'Straight-line distances understate travel distance; multiply by about 1.3 for a rough road distance.', 'Context data such as roads, land use and services must come from your survey; FPro does not download maps.']}
        />
      </div>}
    />
  );
}

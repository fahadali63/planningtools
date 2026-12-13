import { useState } from 'react';
import { Download } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource } from '../../components/SourceBadge';
import { FileDrop, readGeoFile, download } from '../../components/FileDrop';
import { FeatureMap } from '../../components/FeatureMap';
import { featureArea, featureLength, toGeoJSON, toKML, toCSV, type Feature } from '../../calc/geo';
import { useSettings } from '../../store/settings';
import { fmt } from '../../lib/format';

export default function GisConverter() {
  const marla = useSettings((s) => s.marlaSqft);
  const [feats, setFeats] = useState<Feature[]>([]);
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const load = (text: string, n: string, bytes: Uint8Array) => {
    try { const f = readGeoFile(n, text, bytes); if (!f.length) throw new Error('No points, lines or polygons found in this file.'); setFeats(f); setName(n.replace(/\.[^.]+$/, '')); setErr(null); }
    catch (e) { setErr((e as Error).message); setFeats([]); }
  };
  const areaM2 = feats.reduce((s, f) => s + featureArea(f), 0);
  const sqft = areaM2 * 10.7639104;
  const counts = { Polygon: 0, LineString: 0, Point: 0 };
  feats.forEach((f) => counts[f.type]++);
  const btn = 'inline-flex h-9 items-center gap-1.5 rounded-full border border-navy-950/[0.1] bg-white px-3 text-sm hover:bg-slate-100';

  return (
    <ToolPage id="gis-converter" wide
      intro="Open a KML, KMZ (Google Earth), GeoJSON or CSV file. FPro reads it in the browser, draws it, measures every polygon (acres, kanal, marla) and line, and converts it to the other formats. Nothing leaves your computer."
      inputs={null}
      result={<div className="space-y-6">
        <FileDrop accept=".kml,.kmz,.geojson,.json,.csv" onText={load} hint="KML / KMZ / GeoJSON / CSV with lat, lon columns" />
        {feats.length > 0 && (
          <>
            <FeatureMap features={feats} title={name} note={`${counts.Polygon} polygons · ${counts.LineString} lines · ${counts.Point} points`} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => download(`${name}.geojson`, toGeoJSON(feats), 'application/geo+json')}><Download size={15} strokeWidth={1.5} /> GeoJSON</button>
              <button type="button" className={btn} onClick={() => download(`${name}.kml`, toKML(feats, name), 'application/vnd.google-earth.kml+xml')}><Download size={15} strokeWidth={1.5} /> KML</button>
              <button type="button" className={btn} onClick={() => download(`${name}.csv`, toCSV(feats), 'text/csv')}><Download size={15} strokeWidth={1.5} /> CSV with WKT</button>
            </div>
          </>
        )}
        <ResultCard title="Features and areas" fileName={`fpro-${name || 'gis'}`} error={err} empty={feats.length ? null : 'Open a file to see its features.'}
          inputs={[{ label: 'File', value: name || '-' }, { label: 'Features', value: feats.length }]}
          results={feats.length ? [
            { label: 'Total polygon area', value: areaM2 / 4046.8564224, unit: 'acres', digits: 3, primary: true },
            { label: 'Total polygon area', value: sqft / (marla * 20), unit: 'kanal', digits: 2, primary: true },
            { label: 'Total polygon area', value: areaM2 / 10000, unit: 'ha', digits: 3 },
            ...feats.slice(0, 200).map((f) => f.type === 'Polygon'
              ? { label: f.name, value: featureArea(f) / 4046.8564224, unit: `acres · ${fmt((featureArea(f) * 10.7639104) / marla, 1)} marla · perimeter ${fmt(featureLength(f), 0)} m`, digits: 3 }
              : f.type === 'LineString' ? { label: f.name, value: featureLength(f), unit: 'm long', digits: 1 }
              : { label: f.name, value: `${(f.coords as [number, number][])[0][1].toFixed(6)}, ${(f.coords as [number, number][])[0][0].toFixed(6)}` }),
          ] : []}
          extraSheets={feats.length ? [{ name: 'Features', rows: [['Name', 'Type', 'Area (sq m)', 'Area (acres)', 'Area (kanal)', 'Length / perimeter (m)'], ...feats.map((f) => [f.name, f.type, featureArea(f), featureArea(f) / 4046.8564224, (featureArea(f) * 10.7639104) / (marla * 20), featureLength(f)])] }] : undefined}
          method="Geodesic (ellipsoid-free spherical) polygon area and great-circle length on WGS84 coordinates"
          formula={['area = |sum (lon2 - lon1) x (2 + sin lat1 + sin lat2)| x R² / 2 (spherical excess, R = 6,378,137 m)', 'length = haversine distance between vertices', '1 acre = 4,046.86 sq m; 1 kanal = 20 marla']}
          sources={[formulaSource('Chamberlain & Duquette (2007) spherical polygon area; haversine')]}
          assumptions={['Coordinates must be WGS84 longitude/latitude (as in Google Earth). Projected shapefiles must be exported to KML or GeoJSON first.', 'Spherical area is within about 0.5% of the ellipsoidal area at Pakistan latitudes.', 'Holes in polygons are subtracted.']}
        />
      </div>}
    />
  );
}

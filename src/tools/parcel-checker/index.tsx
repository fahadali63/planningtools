import { useState } from 'react';
import { ToolPage } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { ResultCard } from '../../components/ResultCard';
import { formulaSource, typicalSource } from '../../components/SourceBadge';
import { FileDrop, readGeoFile } from '../../components/FileDrop';
import { FeatureMap } from '../../components/FeatureMap';
import { checkParcels, type Feature } from '../../calc/geo';
import { usePersisted } from '../../lib/storage';
import { useSettings } from '../../store/settings';
import { fmt, num } from '../../lib/format';

export default function ParcelChecker() {
  const marla = useSettings((s) => s.marlaSqft);
  const [feats, setFeats] = useState<Feature[]>([]);
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [s, set] = usePersisted('parcel-checker', { ratio: '0.2' });
  const polys = feats.filter((f) => f.type === 'Polygon');
  const res = polys.length ? checkParcels(polys, num(s.ratio) || 0.2) : [];
  const land = res.filter((r) => r.landlocked), narrow = res.filter((r) => r.narrow);
  const load = (text: string, n: string, bytes: Uint8Array) => {
    try { const f = readGeoFile(n, text, bytes).filter((x) => x.type === 'Polygon'); if (!f.length) throw new Error('No polygons found. Parcels must be polygons.'); setFeats(f); setName(n); setErr(null); }
    catch (e) { setErr((e as Error).message); setFeats([]); }
  };
  return (
    <ToolPage id="parcel-checker" wide
      intro="Find problem parcels in a subdivision or land-pooling layer: landlocked parcels that do not touch the outer edge of the layer, and narrow parcels whose short side is a small fraction of the long side. The logic follows the parcel analysis tools in your Spatio project (ArcGIS toolbox), rebuilt to run offline in the browser."
      inputs={null}
      result={<div className="space-y-6">
        <FileDrop accept=".kml,.kmz,.geojson,.json" onText={load} hint="Parcels as polygons that share vertices along common edges" />
        <div className="max-w-xs"><NumberField label="Narrow if short / long side below" unit="ratio" value={s.ratio} onChange={(v) => set({ ratio: v })} help="0.2 as in the original tool" /></div>
        {polys.length > 0 && <FeatureMap features={polys} title={name} note="red = landlocked or narrow" highlight={(_, i) => (res[i]?.landlocked || res[i]?.narrow ? 'bad' : undefined)} />}
        <ResultCard title="Parcel checks" fileName="fpro-parcel-check" error={err} empty={polys.length ? null : 'Open a parcel layer.'}
          inputs={[{ label: 'File', value: name || '-' }, { label: 'Parcels', value: polys.length }, { label: 'Narrow ratio', value: s.ratio }]}
          results={polys.length ? [
            { label: 'Landlocked parcels', value: land.length, digits: 0, primary: true, tone: land.length ? 'bad' : 'good', note: land.slice(0, 12).map((r) => r.name).join(', ') },
            { label: 'Narrow parcels', value: narrow.length, digits: 0, primary: true, tone: narrow.length ? 'bad' : 'good', note: narrow.slice(0, 12).map((r) => r.name).join(', ') },
            ...res.filter((r) => r.landlocked || r.narrow).slice(0, 100).map((r) => ({ label: r.name, value: `${r.landlocked ? 'landlocked' : ''}${r.landlocked && r.narrow ? ', ' : ''}${r.narrow ? `narrow (${fmt(r.ratio, 2)})` : ''}`, unit: `${fmt((r.areaM2 * 10.7639) / marla, 1)} marla`, tone: 'bad' as const })),
          ] : []}
          extraSheets={res.length ? [{ name: 'Parcels', rows: [['Parcel', 'Area (sq m)', 'Area (marla)', 'Landlocked', 'Short/long ratio', 'Narrow'], ...res.map((r) => [r.name, r.areaM2, (r.areaM2 * 10.7639) / marla, r.landlocked ? 'yes' : 'no', r.ratio, r.narrow ? 'yes' : 'no'])] }] : undefined}
          method="Boundary-edge test for landlocked parcels; bounding-box ratio for narrow parcels"
          formula={['an edge used by only one parcel lies on the outer boundary; a parcel with no such edge is landlocked', 'ratio = short side / long side of the parcel bounding box; narrow if ratio < threshold']}
          sources={[formulaSource('Topological edge count; bounding-box shape ratio'), typicalSource('Narrow threshold 0.2 (from the project toolbox)')]}
          assumptions={['Treats roads as outside the parcel layer: a parcel touching the layer edge is assumed to touch a road. Include road polygons in the layer if roads run inside it, or results will flag road-side parcels as landlocked.', 'Neighbouring parcels must share exact vertices; snap the layer first in GIS.', 'Bounding box is axis-aligned, so long diagonal parcels can look wider than they are.']}
        />
      </div>}
    />
  );
}

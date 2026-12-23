// Joins the GIS and the CAD: a shape on the map becomes a site, and a finished plan comes back as map layers.
// The CAD engine draws in feet from the south-west corner of the site (site.py). The two functions below are the same projection.
import { featureArea, type Feature, type LngLat } from '../calc/geo';
import { clip } from '../calc/gisOps';
import { cad, type Design, type Plan, type Pt, type Site } from './cad';

const FT = (Math.PI / 180) * 6371008.8 * 3.280839895;
const place = (s: Site) => { if (!s.origin) throw new Error('This site has no place on the map yet. Put it on the map first.'); return s.origin; };
export const toFeet = (s: Site, [lon, lat]: LngLat): Pt => { const o = place(s); return [(lon - o[0]) * FT * Math.cos((o[1] * Math.PI) / 180), (lat - o[1]) * FT]; };
export const toMap = (s: Site, [x, y]: Pt): LngLat => { const o = place(s); return [o[0] + x / (FT * Math.cos((o[1] * Math.PI) / 180)), o[1] + y / FT]; };

/** The largest area of the shape becomes the site. */
export async function siteFrom(name: string, shape: Feature[]): Promise<{ site: Site; notes: string[] }> {
  const a = shape.filter((f) => f.type === 'Polygon').sort((p, q) => featureArea(q) - featureArea(p)); if (!a.length) throw new Error('Choose an area on the map. Lines and points cannot be a site.');
  const rings = a[0].coords as LngLat[][], site = await cad<Site>('trace', { name, lonlat: rings[0] });
  return { site, notes: [...(a.length > 1 ? [`Only the largest of ${a.length} parts is used.`] : []), ...(rings.length > 1 ? ['Holes in the boundary are filled. Mark land that must stay free as a site line or a locked area.'] : [])] };
}
/** Drains, power lines, gas lines and road widening on the map become strips that the plan keeps clear. */
export function keepClear(site: Site, lines: Feature[], kind: 'nala' | 'ht' | 'gas' | 'road', ft: number): NonNullable<Design['site_lines']> {
  if (!(ft >= 0)) throw new Error('Enter the width to keep clear in feet.'); const ring = site.ft.map((p) => toMap(site, p)), near = clip(lines.filter((f) => f.type === 'LineString'), [{ name: '', type: 'Polygon', coords: [ring], props: {} }]);
  return near.map((f) => ({ kind, ft, line: (f.coords as LngLat[]).map((p) => toFeet(site, p)) }));
}
/** The plan as map layers, with the plan's own numbers as fields. */
export function planLayers(site: Site, plan: Plan, title = plan.name): { name: string; feats: Feature[] }[] {
  const ring = (r: Pt[]) => r.map((p) => toMap(site, p)), area = (name: string, g: Pt[][], props: Feature['props']): Feature => ({ name, type: 'Polygon', coords: g.map(ring), props });
  return [
    { name: `${title}: plots`, feats: plan.plots.map((p) => area(`Plot ${p.n}`, [p.g], { plot: p.n, block: p.b, marla: p.s, area_sqft: p.a, width_ft: p.w, depth_ft: p.d, price_rs: p.p, remarks: p.t.join(', ').replace(/_/g, ' ') })) },
    { name: `${title}: shops`, feats: plan.shops.map((p) => area(p.n, [p.g], { shop: p.n, area_sqft: p.a, price_rs: p.p })) },
    { name: `${title}: land use`, feats: plan.zones.flatMap((z) => z.g.map((g) => area(z.l, g, { use: z.c, kanal: z.k }))) },
    { name: `${title}: roads`, feats: Object.entries(plan.roads).flatMap(([k, v]) => v.map((g) => area(k, g, { road: k }))) },
    { name: `${title}: footpaths and verges`, feats: [...(plan.street?.walk ?? []).map((g) => area('Footpath', g, { part: 'footpath' })), ...(plan.street?.green ?? []).map((g) => area('Verge', [g], { part: 'verge' }))] },
    { name: `${title}: street trees`, feats: (plan.street?.tree ?? []).map((q, i): Feature => ({ name: `Tree ${i + 1}`, type: 'Point', coords: [toMap(site, q)], props: {} })) },
    { name: `${title}: site`, feats: plan.site.map((g) => area(site.name, g, { kanal: plan.kanal })) },
  ].filter((l) => l.feats.length);
}

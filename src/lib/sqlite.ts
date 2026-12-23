// GeoPackage and MBTiles files are SQLite databases. sql.js (MIT) reads them in the browser; its engine is part of FPro and is not downloaded from anywhere else.
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import proj4 from 'proj4';
import type { Feature, LngLat } from '../calc/geo';
import { bbox } from '../calc/geo';
import { readWkb, writeWkb } from './wkb';
let engine: Promise<SqlJsStatic> | null = null;
/** Tests give the engine its bytes; in the browser Vite serves them from FPro itself. */
export const sql = (wasmBinary?: ArrayBuffer) => (engine ??= wasmBinary ? initSqlJs({ wasmBinary }) : import('sql.js/dist/sql-wasm.wasm?url').then((u) => initSqlJs({ locateFile: () => u.default })));
const rows = (d: Database, q: string, p: (string | number)[] = []) => { const s = d.prepare(q), out: Record<string, unknown>[] = []; s.bind(p); while (s.step()) out.push(s.getAsObject()); s.free(); return out; }, q = (s: string) => `"${s.replace(/"/g, '""')}"`;
const open = async (b: Uint8Array) => { const S = await sql(); try { const d = new S.Database(b); rows(d, 'select name from sqlite_master limit 1'); return d; } catch { throw new Error('This file is damaged, or it is not the type its name says.'); } };

export async function readGeoPackage(b: Uint8Array): Promise<{ name: string; feats: Feature[] }[]> {
  const d = await open(b); try {
    if (!rows(d, "select 1 from sqlite_master where name = 'gpkg_geometry_columns'").length) throw new Error('This GeoPackage has no shape layers. It may hold only pictures.');
    return rows(d, 'select g.table_name t, g.column_name c, g.srs_id s, r.definition def, r.organization_coordsys_id code from gpkg_geometry_columns g left join gpkg_spatial_ref_sys r on r.srs_id = g.srs_id').map((l) => {
      const t = String(l.t), c = String(l.c), code = Number(l.code ?? l.s); let to = (p: LngLat): LngLat => p; if (![4326, 0, -1].includes(code)) { let f: proj4.Converter; try { f = proj4(code === 3857 ? 'EPSG:3857' : code > 32600 && code <= 32660 ? `+proj=utm +zone=${code - 32600} +datum=WGS84 +units=m` : code > 32700 && code <= 32760 ? `+proj=utm +zone=${code - 32700} +south +datum=WGS84 +units=m` : String(l.def), 'WGS84'); } catch { throw new Error(`The layer "${t}" uses the map system EPSG:${code}, which FPro cannot read. Save it in WGS 84.`); } to = (p) => f.forward(p) as LngLat; }
      const feats = rows(d, `select * from ${q(t)}`).flatMap((r): Feature[] => { const g = r[c]; if (!(g instanceof Uint8Array) || g[0] !== 0x47 || g[1] !== 0x50) return []; const env = [0, 32, 48, 48, 64][(g[3] >> 1) & 7] ?? 0; const props = Object.fromEntries(Object.entries(r).flatMap(([k, v]) => (k === c || v === null || v instanceof Uint8Array ? [] : [[k, v as string | number]]))), name = String(r.name ?? r.NAME ?? r.Name ?? ''); return readWkb(g, 8 + env).map((s) => ({ name, type: s.type, coords: s.type === 'Polygon' ? (s.coords as LngLat[][]).map((x) => x.map(to)) : (s.coords as LngLat[]).map(to), props })); }); return { name: t, feats };
    }).filter((l) => l.feats.length);
  } finally { d.close(); }
}
const WGS = 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433],AUTHORITY["EPSG","4326"]]';
export async function writeGeoPackage(layers: { name: string; feats: Feature[] }[]): Promise<Uint8Array> {
  const S = await sql(), d = new S.Database(); try {
    d.run('PRAGMA application_id = 1196444487; PRAGMA user_version = 10300;'); d.run('create table gpkg_spatial_ref_sys (srs_name text not null, srs_id integer not null primary key, organization text not null, organization_coordsys_id integer not null, definition text not null, description text)');
    for (const r of [['WGS 84', 4326, 'EPSG', 4326, WGS, ''], ['Undefined Cartesian', -1, 'NONE', -1, 'undefined', ''], ['Undefined Geographic', 0, 'NONE', 0, 'undefined', '']]) d.run('insert into gpkg_spatial_ref_sys values (?,?,?,?,?,?)', r);
    d.run("create table gpkg_contents (table_name text not null primary key, data_type text not null, identifier text unique, description text default '', last_change datetime not null default (strftime('%Y-%m-%dT%H:%M:%fZ','now')), min_x double, min_y double, max_x double, max_y double, srs_id integer, constraint fk foreign key (srs_id) references gpkg_spatial_ref_sys(srs_id))"); d.run('create table gpkg_geometry_columns (table_name text not null, column_name text not null, geometry_type_name text not null, srs_id integer not null, z tinyint not null, m tinyint not null, constraint pk primary key (table_name, column_name), constraint fk1 foreign key (table_name) references gpkg_contents(table_name), constraint fk2 foreign key (srs_id) references gpkg_spatial_ref_sys(srs_id))');
    const used = new Set<string>(); for (const l of layers) for (const type of ['Point', 'LineString', 'Polygon'] as const) { const fs = l.feats.filter((f) => f.type === type); if (!fs.length) continue; const base = l.name.replace(/[^\p{L}\p{N}_ -]/gu, '_').slice(0, 50) || 'layer', plain = l.feats.every((f) => f.type === type) ? base : `${base} ${{ Point: 'points', LineString: 'lines', Polygon: 'areas' }[type]}`; let name = plain; for (let i = 2; used.has(name.toLowerCase()) || /^(gpkg_|sqlite_)/i.test(name); i++) name = `${/^(gpkg_|sqlite_)/i.test(plain) ? 'layer ' : ''}${plain} ${i}`; used.add(name.toLowerCase());
      const keys: string[] = []; const low = new Set(['fid', 'geom', 'name']); for (const f of fs) for (const k of Object.keys(f.props)) if (!low.has(k.toLowerCase())) { low.add(k.toLowerCase()); keys.push(k); } const num = (k: string) => fs.every((f) => f.props[k] === undefined || typeof f.props[k] === 'number'), b = bbox(fs);
      d.run(`create table ${q(name)} (fid integer primary key autoincrement not null, geom ${type.toUpperCase()}, name text${keys.map((k) => `, ${q(k)} ${num(k) ? 'double' : 'text'}`).join('')})`); d.run('insert into gpkg_contents (table_name, data_type, identifier, min_x, min_y, max_x, max_y, srs_id) values (?,?,?,?,?,?,?,4326)', [name, 'features', name, ...b]); d.run('insert into gpkg_geometry_columns values (?,?,?,4326,0,0)', [name, 'geom', type.toUpperCase()]);
      d.run('begin'); const s = d.prepare(`insert into ${q(name)} (geom, name${keys.map((k) => `, ${q(k)}`).join('')}) values (${['?', '?', ...keys.map(() => '?')].join()})`); for (const f of fs) { const w = writeWkb(f), g = new Uint8Array(8 + w.length); g.set([0x47, 0x50, 0, 1, 0xe6, 0x10, 0, 0]); g.set(w, 8); s.run([g, f.name, ...keys.map((k) => f.props[k] ?? null)]); } s.free(); d.run('commit'); }
    return d.export();
  } finally { d.close(); }
}

export interface Tiles { name: string; min: number; max: number; box: [number, number, number, number] | null; get: (z: number, x: number, y: number) => Uint8Array | null; close: () => void }
/** A map of picture tiles for use without internet. Vector tiles are refused with a clear message. */
export async function openTiles(b: Uint8Array): Promise<Tiles> {
  const d = await open(b); try {
    if (!rows(d, "select 1 from sqlite_master where name = 'tiles'").length) throw new Error('This file has no map tiles.'); const m = new Map(rows(d, "select * from sqlite_master where name = 'metadata'").length ? rows(d, 'select name, value from metadata').map((r) => [String(r.name), String(r.value)]) : []), z = rows(d, 'select min(zoom_level) a, max(zoom_level) b from tiles')[0]; if (z.a === null) throw new Error('This file has no map tiles.');
    if (/^(pbf|mvt)$/i.test(m.get('format') ?? '')) throw new Error('These are vector tiles. FPro opens MBTiles with pictures (PNG, JPG or WebP).'); const box = (m.get('bounds') ?? '').split(',').map(Number), s = d.prepare('select tile_data t from tiles where zoom_level = ? and tile_column = ? and tile_row = ?');
    return { name: m.get('name') || 'Offline map', min: Number(z.a), max: Number(z.b), box: box.length === 4 && box.every(Number.isFinite) ? (box as [number, number, number, number]) : null, get: (Z, x, y) => { s.bind([Z, x, 2 ** Z - 1 - y]); const t = s.step() ? (s.get()[0] as Uint8Array) : null; s.reset(); return t; }, close: () => d.close() };
  } catch (e) { d.close(); throw e; }
}

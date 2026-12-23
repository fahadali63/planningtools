import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { onLand } from './land.js';
import { onRequest } from './mcp.js';

const land = (q, get) => onLand(new Request(`https://x.test/api/land?${q}`), get);
describe('land cover pass-through', () => {
  it('asks only for the named ESA file and piece', async () => {
    let seen;
    const res = await land('year=2021&tile=N30E072&from=0&to=99', async (u, o) => { seen = [u, o.headers.Range]; return new Response('ab', { status: 206, headers: { 'content-range': 'bytes 0-99/500' } }); });
    expect(seen).toEqual(['https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N30E072_Map.tif', 'bytes=0-99']);
    expect(res.status).toBe(200); expect(res.headers.get('x-range')).toBe('bytes 0-99/500');
  });
  it('refuses anything else', async () => {
    const never = () => { throw new Error('must not fetch'); };
    for (const q of ['', 'year=2019&tile=N30E072&from=0&to=9', 'year=2021&tile=../../x&from=0&to=9', 'year=2021&tile=N31E072&from=0&to=9', 'year=2021&tile=N30E072&from=0&to=9999999', 'year=2021&tile=N30E072&from=0', 'year=toString&tile=N30E072&from=0&to=9']) expect((await land(q, never)).status).toBe(400);
    for (const q of ['people=99_60&from=0&to=9', 'people=toString&from=0&to=9', 'people=30_70&from=0&to=9999999']) expect((await land(q, never)).status).toBe(400);
    let asked = ''; const ok = async (u) => { asked = u; return new Response('x', { status: 206, headers: { 'content-range': 'bytes 0-0/9' } }); };
    expect((await land('people=30_70&from=0&to=0', ok)).headers.get('x-range')).toBe('bytes 0-0/9'); expect(asked).toMatch(/hrsl_general\/v1\.5\/cog_globallat_30_lon_70_general-v1\.5\.2\.tif$/);
  });
});

const env = { ASSETS: { fetch: async (r) => new Response(await readFile(`public${new URL(r.url).pathname}`)) } };
const rpc = async (method, params) => (await onRequest({ request: new Request('https://x.test/mcp', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env })).json();
describe('housing map connector', () => {
  it('lists its tools and answers a search', async () => {
    const { result } = await rpc('tools/list');
    expect(result.tools.length).toBeGreaterThan(0);
    const out = await rpc('tools/call', { name: result.tools[0].name, arguments: {} });
    expect(out.result.isError).toBeFalsy();
    expect(JSON.stringify(out)).toContain('/housing-map/');
  });
});

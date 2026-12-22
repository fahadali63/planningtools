// Passes small pieces of ESA WorldCover (free, CC BY 4.0) to the browser. The files are public on Amazon,
// but that server does not let web pages read them directly. Nothing is stored and no key is needed.
const YEARS = { 2020: ['v100', '2020_v100'], 2021: ['v200', '2021_v200'] };
const MAX = 4 * 1024 * 1024; // bytes in one piece, to stay under the function size limits

const say = (status, text) => new Response(text, { status, headers: { 'content-type': 'text/plain', 'access-control-allow-origin': '*' } });

/** GET /api/land?year=2021&tile=N30E072&from=0&to=65535 */
export async function onLand(request, get = fetch) {
  if (request.method !== 'GET') return say(405, 'Use GET.');
  const q = new URL(request.url).searchParams;
  const y = YEARS[q.get('year')], tile = q.get('tile') ?? '', from = Number(q.get('from')), to = Number(q.get('to'));
  const m = /^([NS])(\d{2})([EW])(\d{3})$/.exec(tile);
  if (!Object.hasOwn(YEARS, q.get('year') ?? '') || !m || m[2] % 3 || m[4] % 3) return say(400, 'Unknown year or tile.');
  if (!q.get('to') || !Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < from || to - from >= MAX) return say(400, 'Ask for a piece of up to 4 MB.');
  const res = await get(`https://esa-worldcover.s3.eu-central-1.amazonaws.com/${y[0]}/${q.get('year')}/map/ESA_WorldCover_10m_${y[1]}_${tile}_Map.tif`, { headers: { Range: `bytes=${from}-${to}` } });
  if (res.status === 404 || res.status === 403) return say(404, 'ESA WorldCover has no land here.');
  if (res.status !== 206) return say(502, 'The land cover server did not answer. Try again.');
  return new Response(res.body, { headers: { 'content-type': 'application/octet-stream', 'x-range': res.headers.get('content-range') ?? '', 'cache-control': 'public, max-age=604800', 'access-control-allow-origin': '*' } });
}

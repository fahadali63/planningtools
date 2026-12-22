// Netlify function: the Housing Map connector for Claude, at /mcp. The code is in server/mcp.js.
import { onRequest } from '../../server/mcp.js';

export default async (request) => onRequest({ request, env: { ASSETS: { fetch: (req) => fetch(req) } } });
export const config = { path: '/mcp' };

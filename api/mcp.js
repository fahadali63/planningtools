// Vercel function: the Housing Map connector for Claude. vercel.json sends /mcp here. The code is in server/mcp.js.
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { onRequest } from '../server/mcp.js';

const ASSETS = { fetch: async (req) => new Response(await readFile(join(process.cwd(), 'public', 'housing-map', 'data', basename(new URL(req.url).pathname)))) };
const handle = (request) => onRequest({ request, env: { ASSETS } });
export const GET = handle;
export const POST = handle;
export const OPTIONS = handle;

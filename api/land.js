// Vercel function: ESA land cover for the LULC Generator. The code is in server/land.js.
import { onLand } from '../server/land.js';

export const GET = (request) => onLand(request);

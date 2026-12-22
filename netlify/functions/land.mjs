// Netlify function: ESA land cover for the LULC Generator, at /api/land. The code is in server/land.js.
import { onLand } from '../../server/land.js';

export default async (request) => onLand(request);
export const config = { path: '/api/land' };

// What every FPro engine speaks. An answer always carries what a ResultCard needs: inputs, result, method, source and assumptions.
import type { Feature } from '../calc/geo';
import type { Raster } from '../calc/raster';

export interface Layer { id: string; name: string; feats: Feature[] }
export interface GridLayer { id: string; name: string; unit: string; raster: Raster }
export interface Source { kind: 'library' | 'formula' | 'data' | 'typical' | 'input'; text: string }
export interface Fact { label: string; value: number | string; unit?: string }
export interface Answer {
  /** New layers and rasters, not yet in the project. */
  layers?: { name: string; feats: Feature[] }[];
  grids?: { name: string; unit: string; raster: Raster }[];
  /** A line drawn under the result, such as heights along a road. */
  chart?: { x: string; y: string; at: number[]; values: number[] };
  facts: Fact[]; inputs: Fact[]; method: string; sources: Source[]; notes: string[];
}
export type Say = (text: string) => void;
export const ADVISORY = 'Advisory. Planning-level estimate. Confirm with the relevant authority.';

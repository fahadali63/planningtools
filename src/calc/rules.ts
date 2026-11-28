// Helpers for matching library rules to a plot. Pure functions, no UI.
import type { Rule } from '../data/types';

export interface PlotQuery {
  plotMarla: number; // in LDA marla (225 sq ft)
  roadWidthFt?: number | null;
  landUse?: string | null;
  areaType?: string | null;
  topic?: string | null;
}

export function plotMatches(r: Rule, marla: number): boolean {
  const a = r.applies_to;
  if (a.plot_size_min_marla !== null && a.plot_size_min_marla !== undefined) {
    if (a.plot_min_exclusive ? marla <= a.plot_size_min_marla : marla < a.plot_size_min_marla) return false;
  }
  if (a.plot_size_max_marla !== null && a.plot_size_max_marla !== undefined) {
    if (a.plot_max_inclusive ? marla > a.plot_size_max_marla : marla >= a.plot_size_max_marla) return false;
  }
  return true;
}

export function roadMatches(r: Rule, roadFt: number | null | undefined): boolean {
  const a = r.applies_to;
  if (roadFt === null || roadFt === undefined || !Number.isFinite(roadFt)) return true;
  if (a.road_width_ft !== null && a.road_width_ft !== undefined && roadFt < a.road_width_ft) return false;
  if (a.road_width_max_ft !== null && a.road_width_max_ft !== undefined && roadFt > a.road_width_max_ft) return false;
  return true;
}

export function filterRules(rules: Rule[], q: PlotQuery): Rule[] {
  return rules.filter((r) => {
    if (q.landUse && r.applies_to.land_use && r.applies_to.land_use !== q.landUse) return false;
    if (q.areaType && r.applies_to.area_type && r.applies_to.area_type !== q.areaType) return false;
    if (q.topic && !r.topic.toLowerCase().includes(q.topic.toLowerCase())) return false;
    if (!plotMatches(r, q.plotMarla)) return false;
    if (!roadMatches(r, q.roadWidthFt)) return false;
    return true;
  });
}

export interface EnvelopeValues {
  building_line_ft?: number | null;
  building_line_note?: string;
  rear_ft?: number | null;
  side_ft?: number | null;
  side_note?: string;
  max_coverage_pct?: number | null;
  max_far?: number | string | null;
  max_height_ft?: number | null;
  max_storeys?: number | string | null;
  parking?: string;
  zone?: string;
}

export interface EnvelopeResult {
  setbackRule?: Rule;
  envelopeRule?: Rule;
  heightRule?: Rule;
  values: EnvelopeValues;
  maxGroundFloorSqft: number | null;
  maxTotalFloorSqft: number | null;
  floorsByFar: number | null;
  notes: string[];
  related: Rule[];
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Picks the setback rule and the coverage/FAR/height rule that apply to a plot.
 * Land uses: residential | apartment | commercial | public_building | industrial.
 * Area types: approved_scheme | established_built_up | predominantly_open | converted_or_commercial_road | civic_commercial_centre.
 */
export function buildingEnvelope(rules: Rule[], plotSqft: number, plotMarla: number, roadFt: number | null, landUse: string, areaType: string): EnvelopeResult {
  const notes: string[] = [];
  const candidates = rules.filter((r) => r.rule_type === 'table' && isObj(r.value) && r.applies_to.land_use === landUse && plotMatches(r, plotMarla));
  const byArea = (r: Rule) => !r.applies_to.area_type || r.applies_to.area_type === areaType;

  let setbackRule: Rule | undefined;
  let envelopeRule: Rule | undefined;
  let effectiveArea = areaType;

  if (landUse === 'residential') {
    if (areaType === 'established_built_up') {
      setbackRule = candidates.find((r) => r.applies_to.area_type === 'established_built_up' && 'building_line_ft' in (r.value as object) && roadMatches(r, roadFt));
      if (roadFt !== null && roadFt <= 25) {
        envelopeRule = candidates.find((r) => r.applies_to.area_type === 'established_built_up' && 'max_coverage_pct' in (r.value as object));
        setbackRule = undefined;
        notes.push('Road ROW is 25 ft or less: the front building line follows existing buildings on the street (clause 2.1.1a); side and rear spaces follow table 2.1.1(b).');
        setbackRule = candidates.find((r) => r.applies_to.area_type === 'established_built_up' && 'building_line_ft' in (r.value as object));
      } else {
        effectiveArea = 'approved_scheme';
        envelopeRule = candidates.find((r) => r.applies_to.area_type === 'approved_scheme' && 'max_coverage_pct' in (r.value as object));
        notes.push('Built-up area on a road wider than 25 ft: coverage, FAR and height follow the approved-scheme table 2.2.3 (clauses 2.1.2b, 2.1.3).');
      }
    } else {
      if (areaType === 'predominantly_open') notes.push('Predominantly open area: building line, coverage and FAR as approved schemes (2.3.1, 2.3.3); rear/side spaces depend on frontage (table 2.3.1).');
      effectiveArea = 'approved_scheme';
      setbackRule = candidates.find((r) => r.applies_to.area_type === 'approved_scheme' && 'building_line_ft' in (r.value as object));
      envelopeRule = candidates.find((r) => r.applies_to.area_type === 'approved_scheme' && 'max_coverage_pct' in (r.value as object));
    }
  } else if (landUse === 'apartment' || (landUse === 'commercial' && areaType !== 'civic_commercial_centre') || landUse === 'public_building') {
    const zoneRules = candidates.filter((r) => typeof r.applies_to.zone === 'string' && byArea(r));
    const fitting = zoneRules.filter((r) => roadMatches(r, roadFt));
    envelopeRule = fitting.length ? fitting[fitting.length - 1] : undefined;
    if (!envelopeRule && zoneRules.length) notes.push(`Road is narrower than the minimum ROW (${zoneRules[0].applies_to.road_width_ft} ft) for this plot size's zone.`);
    if (landUse === 'commercial') setbackRule = candidates.find((r) => r.applies_to.area_type === 'converted_or_commercial_road' && 'rear_ft' in (r.value as object));
    if (landUse === 'public_building') setbackRule = candidates.find((r) => 'building_line_ft' in (r.value as object));
    if (landUse === 'apartment') {
      const aptSet = rules.find((r) => r.id.startsWith('lda-bzr-2019-apt') && r.clause === '2.5(a)');
      if (aptSet && Array.isArray(aptSet.value)) {
        const row = (aptSet.value as Record<string, unknown>[])[plotMarla >= 80 ? 1 : 0];
        setbackRule = { ...aptSet, value: row };
      }
      if (plotMarla < 40) notes.push('Apartment buildings need a plot of at least 2 kanal (clause 2.5).');
    }
  } else if (landUse === 'commercial' && areaType === 'civic_commercial_centre') {
    envelopeRule = candidates.filter((r) => r.applies_to.area_type === 'civic_commercial_centre').pop();
    notes.push('No mandatory open spaces in main civic/commercial centres and the CBD (clauses 3.2.1, 3.3.1).');
  } else if (landUse === 'industrial') {
    const a = areaType === 'established_built_up' ? 'established_built_up' : 'approved_scheme';
    envelopeRule = candidates.find((r) => r.applies_to.area_type === a);
    setbackRule = envelopeRule;
  }

  const values: EnvelopeValues = { ...((setbackRule?.value as object) || {}), ...((envelopeRule?.value as object) || {}) };
  if (setbackRule && isObj(setbackRule.value)) {
    const sv = setbackRule.value as EnvelopeValues;
    values.building_line_ft = sv.building_line_ft ?? values.building_line_ft;
    values.rear_ft = sv.rear_ft;
    values.side_ft = sv.side_ft;
    values.side_note = sv.side_note;
  }
  if (landUse === 'residential' && areaType === 'established_built_up' && roadFt !== null && roadFt <= 25) {
    values.building_line_ft = null;
    values.building_line_note = 'As established by existing buildings';
  }

  const cov = typeof values.max_coverage_pct === 'number' ? values.max_coverage_pct : null;
  let far: number | null = typeof values.max_far === 'number' ? values.max_far : null;
  if (typeof values.max_far === 'string' && values.max_far.includes('0.04') && typeof values.max_height_ft === 'number') {
    far = 0.04 * values.max_height_ft;
  }
  const maxGroundFloorSqft = cov !== null ? (plotSqft * cov) / 100 : null;
  const maxTotalFloorSqft = far !== null ? plotSqft * far : null;
  const floorsByFar = maxGroundFloorSqft && maxTotalFloorSqft ? maxTotalFloorSqft / maxGroundFloorSqft : null;

  const related = rules.filter((r) => {
    if (r === setbackRule || r === envelopeRule) return false;
    if (r.applies_to.land_use && r.applies_to.land_use !== landUse) return false;
    if (r.rule_type === 'table' && isObj(r.value) && ('max_coverage_pct' in (r.value as object) || 'building_line_ft' in (r.value as object))) return false;
    return plotMatches(r, plotMarla) && roadMatches(r, roadFt) && !!r.applies_to.land_use;
  });

  void effectiveArea;
  return { setbackRule, envelopeRule, values, maxGroundFloorSqft, maxTotalFloorSqft, floorsByFar, notes, related };
}

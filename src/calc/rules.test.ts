import { describe, it, expect } from 'vitest';
import rulesJson from '../data/rules.json';
import type { Rule } from '../data/types';
import { buildingEnvelope, filterRules, plotMatches } from './rules';
import { parseQuery, searchRules } from './search';

const rules = rulesJson as unknown as Rule[];

describe('rules.json integrity', () => {
  it('every rule has source fields and a short quote', () => {
    for (const r of rules) {
      expect(r.document, r.id).toBeTruthy();
      expect(r.clause, r.id).toBeTruthy();
      expect(r.quote.split(/\s+/).length, r.id).toBeLessThan(25);
    }
  });
  it('ids are unique', () => {
    expect(new Set(rules.map((r) => r.id)).size).toBe(rules.length);
  });
});

describe('building envelope', () => {
  it('10 marla house in approved scheme: 70% coverage, FAR 1:2.8, 45 ft, BL 10 / rear 7 / side 5', () => {
    const e = buildingEnvelope(rules, 2250, 10, 30, 'residential', 'approved_scheme');
    expect(e.values.max_coverage_pct).toBe(70);
    expect(e.values.max_far).toBe(2.8);
    expect(e.values.max_height_ft).toBe(45);
    expect(e.values.building_line_ft).toBe(10);
    expect(e.values.rear_ft).toBe(7);
    expect(e.values.side_ft).toBe(5);
    expect(e.maxGroundFloorSqft).toBeCloseTo(1575, 6);
    expect(e.maxTotalFloorSqft).toBeCloseTo(6300, 6);
    expect(e.envelopeRule?.clause).toBe('2.2.3');
  });
  it('1 kanal (20 marla) falls in "1 Kanal to 30 Marla" band: 65%, FAR 2.6', () => {
    const e = buildingEnvelope(rules, 4500, 20, 40, 'residential', 'approved_scheme');
    expect(e.values.max_coverage_pct).toBe(65);
    expect(e.values.max_far).toBe(2.6);
  });
  it('30 marla is still in the 1 kanal to 30 marla band (inclusive)', () => {
    const e = buildingEnvelope(rules, 6750, 30, 40, 'residential', 'approved_scheme');
    expect(e.values.max_coverage_pct).toBe(65);
  });
  it('5 marla in built-up area on 20 ft road: 80% coverage, FAR 1:1.6, 38 ft, BL as existing', () => {
    const e = buildingEnvelope(rules, 1125, 5, 20, 'residential', 'established_built_up');
    expect(e.values.max_coverage_pct).toBe(80);
    expect(e.values.max_far).toBe(1.6);
    expect(e.values.max_height_ft).toBe(38);
    expect(e.values.building_line_ft).toBeNull();
  });
  it('commercial 2 kanal on 40 ft road: Medium Rise-2, 120 ft, FAR 1:6', () => {
    const e = buildingEnvelope(rules, 9000, 40, 40, 'commercial', 'converted_or_commercial_road');
    expect(e.values.zone).toBe('Medium Rise-2');
    expect(e.values.max_height_ft).toBe(120);
    expect(e.values.max_far).toBe(6);
    expect(e.values.rear_ft).toBe(10);
  });
  it('commercial 2 kanal on 30 ft road gets no zone (needs 40 ft)', () => {
    const e = buildingEnvelope(rules, 9000, 40, 30, 'commercial', 'converted_or_commercial_road');
    expect(e.envelopeRule).toBeUndefined();
    expect(e.notes.join(' ')).toMatch(/narrower/);
  });
  it('industrial 2 kanal approved scheme: front 20, FAR 2, 55%', () => {
    const e = buildingEnvelope(rules, 9000, 40, 40, 'industrial', 'approved_scheme');
    expect(e.values.building_line_ft).toBe(20);
    expect(e.values.max_far).toBe(2);
    expect(e.values.max_coverage_pct).toBe(55);
  });
  it('plotMatches respects inclusive/exclusive bounds', () => {
    const r = rules.find((x) => x.clause === '2.2.3' && x.applies_to.plot_size_min_marla === 30)!;
    expect(plotMatches(r, 30)).toBe(false);
    expect(plotMatches(r, 31)).toBe(true);
  });
  it('filterRules finds parking rules', () => {
    expect(filterRules(rules, { plotMarla: 10, topic: 'parking' }).length).toBeGreaterThan(0);
  });
});

describe('Ask FPro search', () => {
  it('parses "10 marla plot on 30 ft road height"', () => {
    const p = parseQuery('10 marla plot on 30 ft road height');
    expect(p.plotMarla).toBe(10);
    expect(p.roadFt).toBe(30);
    expect(p.topics).toContain('building height');
  });
  it('parses kanal', () => {
    expect(parseQuery('2 kanal apartment').plotMarla).toBe(40);
  });
  it('finds the 10 marla height rule first among table rules', () => {
    const { hits } = searchRules(rules, '10 marla plot on 30 ft road height');
    expect(hits.length).toBeGreaterThan(0);
    const top = hits.slice(0, 5).map((h) => h.rule.clause);
    expect(top).toContain('2.2.3');
  });
  it('returns nothing for nonsense', () => {
    expect(searchRules(rules, 'zzqx blorp').hits.length).toBe(0);
  });
});

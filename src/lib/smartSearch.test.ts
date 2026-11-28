import { describe, it, expect } from 'vitest';
import { searchTools, understand, blend } from './smartSearch';

const top = (q: string, n = 3) => searchTools(q, n).map((h) => h.tool.id);

describe('phrase search', () => {
  it('understands "how tall can I build"', () => {
    expect(top('how tall can I build on my 10 marla plot')).toEqual(expect.arrayContaining(['building-envelope']));
  });
  it('understands Roman Urdu for houses', () => {
    expect(top('kitne ghar chahiye 2035 tak', 4)).toContain('housing-demand');
  });
  it('understands rain water standing', () => {
    expect(top('barish ka pani khara ho jata hai', 5).some((id) => ['flood-inundation', 'flood-screener', 'stormwater'].includes(id))).toBe(true);
  });
  it('finds smog', () => { expect(top('smog in lahore')[0]).toBe('air-quality'); });
  it('finds a glossary term', () => { expect(top('what is khasra', 5)).toContain('glossary'); });
  it('tolerates a typo', () => { expect(top('populaton projection')[0]).toBe('population'); });
  it('reports what it understood', () => { expect(understand('sarak ki chaurai').notes.join(' ')).toMatch(/road/); });
  it('blend keeps keyword results when no model is installed', () => {
    const kw = searchTools('parking', 5);
    expect(blend(kw, null, 5)).toEqual(kw);
  });
});

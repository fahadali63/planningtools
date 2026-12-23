import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { RULES, STANDARDS } from './library';
import { STAGES, TOOLS } from './tools';

// The banner docs/readme/hero.webp carries the same three numbers: change it too when this fails.
it('README names every tool and the real counts', () => {
  const t = readFileSync('README.md', 'utf8');
  expect(t).toContain(`${TOOLS.length} tools, ${STAGES.length} stages, ${RULES.length + STANDARDS.length} rules and standards`);
  expect(t).toContain(`## ${TOOLS.length} tools in ${STAGES.length} stages`);
  expect(TOOLS.filter((x) => !t.includes(x.name)).map((x) => x.name)).toEqual([]);
  for (const s of STAGES) expect(t).toContain(`**${s.title}** | ${TOOLS.filter((x) => x.stage === s.id).length} |`);
});

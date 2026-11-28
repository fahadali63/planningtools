// Writes docs/library-report.md from rules.json and standards.json.
import fs from 'node:fs';
const rules = JSON.parse(fs.readFileSync(new URL('../src/data/rules.json', import.meta.url)));
const standards = JSON.parse(fs.readFileSync(new URL('../src/data/standards.json', import.meta.url)));
const all = [...rules, ...standards];

const FILES = [
  ['09-02-2026-amended-building-regulations-2019-with-amendment.pdf', 113, 'Text PDF', 'Read fully (zoning chapters 1-5, 11 extracted).'],
  ['17.LDA Building Regulations.pdf', 25, 'Text PDF', 'Read. It is a "Existing regulations vs Proposed amendments" comparison of the older LDA regulations, superseded by the 2019 regulations. No rules extracted to avoid using proposals as law.'],
  ['2.LDA Landuse Rules_2020.pdf', 206, 'Scanned with low-quality OCR text layer', 'Read. Key fee, building line and farm house provisions extracted; quotes normalised where the OCR text has typos.'],
  ['21.LDA_MASTER_PLAN_RULES_2014.pdf', 8, 'Scanned (no text, pages upside-down)', 'OCR run in this session (rotation corrected). Extracted.'],
  ['22.LDA LAND USE RULES_2014.pdf', 21, 'Scanned (no text)', 'OCR run. Same document as lahore-development-authority-land-use-rules-2014-pdf.pdf (duplicate); rules cited from the text version.'],
  ['3.LDA Land Use Regulations 2020.pdf', 53, 'Text PDF', 'Read. Marked DRAFT in the document; extracted rules are labelled DRAFT.'],
  ['lahore-development-authority-land-use-rules-2014-pdf.pdf', 21, 'Text PDF', 'Read fully.'],
  ['lahore-development-authority-land-use-rules-2020-pdf.pdf', 213, 'Scanned (no text)', 'OCR of first pages confirms it is the same LDA Land Use Rules 2020 as file 2 (duplicate); rules cited from file 2.'],
  ['lahore-development-authority-private-housing-schemes-rules-2014-pdf.pdf', 53, 'Text PDF', 'Read fully.'],
  ['National Refrence Manual.pdf', 416, 'Scanned (no text)', 'OCR run on all 416 pages (average confidence about 77%). Standards tables read from the page images: facilities, PCU, road hierarchy, water, solid waste.'],
  ['punjab-private-housing-schemes-rules-2022-pdf.pdf', 43, 'Text PDF', 'Read fully.'],
  ['The_PLG_LAND_USE_PLAN_RULES_2020.pdf', 36, 'Scanned (no text)', 'OCR run (average confidence about 82%; last 3 pages are maps/annexures with poor OCR). Extracted.'],
  ['Time-saver Standards for Building Types.pdf', 1297, 'Text PDF (193 MB)', 'Not extracted. It is a general (mainly US) architectural design reference, not a Pakistani regulation or planning standard. Can be mined later for design dimensions if wanted.'],
];

const byFile = {};
for (const r of all) byFile[r.source_file] = (byFile[r.source_file] || 0) + 1;

let md = `# FPro library report\n\nGenerated from \`src/data/rules.json\` (${rules.length} rules) and \`src/data/standards.json\` (${standards.length} standards). Run \`node scripts/build-rules.mjs && node scripts/build-standards.mjs && node scripts/build-report.mjs\` to rebuild.\n\n`;
md += `## Files read\n\n| File | Pages | Type | Rules + standards extracted | Notes |\n|---|---:|---|---:|---|\n`;
for (const [f, p, t, n] of FILES) md += `| ${f} | ${p} | ${t} | ${byFile[f] || 0} | ${n} |\n`;
md += `\n**Total:** ${all.length} entries (${rules.length} rules, ${standards.length} standards).\n\n`;
md += `## How values were checked\n\n- Every quote was checked automatically against the text of the cited PDF page (script in the session scratchpad). Mismatches were fixed or are explained in the entry's \`note\`: table cells split across lines, low-quality OCR text, or values read from scanned page images.\n- Page numbers are PDF page numbers (as a PDF reader counts them). Where the printed page number differs, it is given in the clause field.\n- Plot sizes use the LDA marla of 225 sq ft (Lahore). Ranges: \`plot_size_min_marla\` is inclusive and \`plot_size_max_marla\` is exclusive unless \`plot_max_inclusive\` / \`plot_min_exclusive\` say otherwise.\n\n`;
md += `## Unreadable or partly readable content\n\n- 5 PDFs had no text layer (scanned). They were OCR'd locally with Tesseract in this session. OCR text is good for prose but weak for tables; all table values from scanned documents were read from page images.\n- PLG Land Use Plan Rules 2020: last pages (maps/annexures) did not OCR usefully.\n- LDA Land Use Rules 2020 (file 2): the embedded text layer is old OCR with many typos; values were cross-checked.\n- Several LDA BZR tables (2.3.1 predominantly open areas, 3.9.1/3.9.2 public buildings) have misaligned columns in the PDF text; entries carry a "verify against printed table" note.\n\n`;
md += `## Duplicates\n\n- \`22.LDA LAND USE RULES_2014.pdf\` = \`lahore-development-authority-land-use-rules-2014-pdf.pdf\` (scan vs text).\n- \`lahore-development-authority-land-use-rules-2020-pdf.pdf\` = \`2.LDA Landuse Rules_2020.pdf\`.\n\n`;
md += `## Conflicts between documents (both kept, flagged in the data)\n\n`;
for (const r of all.filter((x) => x.conflict)) md += `- **${r.topic}** - ${r.document}, ${r.clause} (p. ${r.page ?? '-'}): ${r.conflict} \`${r.id}\`\n`;
md += `\n## Not in the library (tools show "Not in library: enter value")\n\n- Trip generation rates for Pakistani land uses.\n- Signal LOS delay thresholds and road LOS v/c bands (editable typical values, HCM-style).\n- Runoff coefficients, Manning's n, septic tank design factors, construction material ratios (editable typical values).\n- PCU for auto/chingchi rickshaw (NRM Table 7.13 does not list it).\n- Rainfall intensity / IDF data for any city (user enters).\n- Construction and land rates (user enters).\n- Parking norms for plain residential houses (BZR says optional).\n`;
fs.mkdirSync(new URL('../docs/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../docs/library-report.md', import.meta.url), md);
console.log('report written,', all.filter((x) => x.conflict).length, 'conflicts');

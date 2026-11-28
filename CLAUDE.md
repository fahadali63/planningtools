# FPro: rules for future sessions

FPro is an offline planning toolkit for urban, regional and rural planners and planning students in Pakistan. The owner is a city planning student and a beginner programmer: explain each step in simple words before running commands, and ask before deleting files.

## Hard rules

- No backend, no database server, no API keys, no paid services, no internet calls at runtime. Everything runs in the browser. No online fonts: the brand fonts are bundled from npm (@fontsource-variable).
- No external data downloads. Only built-in formulas and rules extracted from `./library`.
- Never invent regulatory values. Every rule, bylaw or standard value comes from `./library` with document, clause and page. If a value is not in the library, show the field as "Not in library: enter value" with an empty editable input.
- Textbook formulas are allowed; label them "Standard formula" and name the method.
- Non-regulatory defaults (PCU for rickshaw, runoff coefficients, material ratios, etc.) live only in `src/data/defaults.json`, are editable on the Settings page and are labelled "Typical value, verify for your project".
- Every result screen shows inputs, result, formula/method, source, assumptions and the line "Advisory. Planning-level estimate. Confirm with the relevant authority." Use `ResultCard` (it does this).

## Where things are

- `library/` the source PDFs (read-only).
- `scripts/build-rules.mjs`, `scripts/build-standards.mjs` generate `src/data/rules.json` and `src/data/standards.json`; `scripts/build-report.mjs` writes `docs/library-report.md`. Edit the scripts, not the JSON, then run all three.
- `src/calc/` pure calculation functions with Vitest tests. `src/sim/` simulator engine. No UI code in either.
- `src/components/` shared UI: `ResultCard`, `InputField`, `SourceBadge`, `ExportBar`, `ToolPage`, `Accordion`, `Sidebar`, `CommandPalette`, `motion` (hover headings, CTA button, spotlight card).
- `src/tools/<id>/index.tsx` one folder per tool (104 tools); registered in `src/data/tools.ts` (order of operations: 12 workflow steps). Routes load tools lazily by folder name. A folder without a registry entry, or the reverse, is a bug.
- Tool factories in `src/components/`: `makeCalc` (fields + compute + optional drawing), `makeRegister` (editable trackers/registers saved in the browser), `makeIndex` (weighted multi-criteria index). Prefer them for new simple tools.
- Drawings: `src/components/Drawing.tsx` (Figure, Dim, North, ScaleBar, Person, TreeElev, CarElev, hatch). Every drawing is computed from the tool's own values, like `PlotPlan`.
- GIS: `src/calc/geo.ts` (KML/KMZ/GeoJSON/CSV/DXF parsing, geodesic area, UTM, parcel checks); `FileDrop` reads files in the browser only.
- Simulations: `src/sim/models.ts` (corridor CA, crowd floor field, urban growth CA, BPR/MSA assignment), seeded and tested.
- Search: `src/lib/smartSearch.ts` phrase and Roman Urdu synonym layer (always on) + optional local semantic model (`npm run setup:ai`, files in `public/models`, never fetched at runtime).
- `docs/formulas.md` every formula with method and variables. `docs/catalogue.md` maps the PlanKit 98-tool catalogue to FPro tools. `docs/project-scan.md` records which project files were used and which were flagged as personal.
- Suggestions page `/suggestions` keeps user suggestions in localStorage (copy, Excel, mailto with no preset address).

## Conventions

- Plot sizes in rules use the LDA marla (225 sq ft). `plot_size_min_marla` inclusive, `plot_size_max_marla` exclusive unless `plot_max_inclusive` / `plot_min_exclusive` are set. `page` is the PDF page number.
- Conflicts between documents are kept and flagged in the `conflict` field; never silently pick one.
- Inputs persist with `usePersisted` (localStorage wrapped in try/catch).


## Commands

- `npm install` then `npm run dev` (http://localhost:5173)
- `npm test` (Vitest), `npm run build` (type check + production build)
- `npm run setup:ai` one-time, optional: downloads the 23 MB search model into `public/models` (internet needed once). Ask the owner before running it.
- Privacy: never read or import files flagged in `docs/project-scan.md` (credentials, CNIC/phone lists, contracts, chats).

## Design (Fahad Ali brand kit, unslop pass)

- Brand: logo is the F symbol in `public/brand/` (copied from the brand kit; `symbol-on-dark.svg` on ink, `symbol-color.svg` on light). Do not redraw it.
- Colours: Night Ink #0b0b0c (sidebar, hero, text), paper #faf6ec, warm graphite neutrals for the work surface, Lahore Mustard #f2b92b as the one accent (primary button with ink text, selection, the plan footprint). Signal Red #c8102e only in the logo stroke and errors. In code: `navy-*` = ink ramp, `gold-*` = mustard, `slate-*` = graphite.
- Type: Bricolage Grotesque for page titles and the hero (`font-display`), Instrument Sans for the interface, mono for units, refs and meta. Weights 400 to 500. Sentence case; no tracked uppercase labels.
- Signature: the clause reference (`§ 2.2.3 · p 13`) next to library values. The moment: the dimensioned plot plan (`src/components/PlotPlan.tsx`) drawn from rule values.
- No gradients, glows, emoji, pill badges, looping or hover-wiggle animations. Icons: lucide, 16 px, stroke 1.5, muted colour. Motion: one ease `cubic-bezier(0.22, 1, 0.36, 1)`, 150 ms hovers, one entrance per page. Respect `prefers-reduced-motion`.
- Spacing on a 4 px grid; inputs 40 px, nav rows 32 px.

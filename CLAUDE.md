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

## Design (monochrome dashboard)

- Look: one translucent window on soft grey forms (`public/bg-forms.svg`), a floating white sidebar, white cards (radius 24 to 28) and near-black cards for the figures that lead. Greys only; red is for errors and limits. Maps, simulations and standard legends keep the colours that carry meaning.
- Brand: logo is the F symbol in `public/brand/`. Do not redraw it. It is the only brand colour on screen.
- Colours in code: `navy-*` = ink ramp (#1c1c1e), `gold-*` = quiet grey marks (the old accent role), `slate-*` = neutral greys. All set in `src/index.css`.
- Dark mode: `src/lib/theme.ts` (light, dark, device, after sunset). The ramps flip in `src/index.css`, on screen only; prints stay white. Use `.lead` for cards that stay dark, `text-bad` / `text-good` for status, and give drawings `role="img"` (or `.ink-mark`) so they flip; `.paper` opts out.
- Type: Instrument Sans everywhere, mono for units, refs and meta. Weights 400 to 500. Sentence case; no tracked uppercase labels.
- Buttons are pills: ink fill with white text for the main action. Inputs 40 px with 14 px radius, nav rows 36 px, the active row is an ink fill.
- Home (`src/pages/Home.tsx`) shows only real values: library counts, rule limits by plot size, and the planner's own recent tools and ticked steps. Never add sample data.
- Signature: the clause reference (`§ 2.2.3 · p 13`) next to library values, and the dimensioned plot plan (`src/components/PlotPlan.tsx`).
- Desktop scrolls inside `main`, phones scroll the page. Icons: lucide, 16 to 18 px, stroke 1.5. One ease `cubic-bezier(0.22, 1, 0.36, 1)`, 150 ms hovers, one entrance per page. Respect `prefers-reduced-motion`.

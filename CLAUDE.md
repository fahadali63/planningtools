# FPro: rules for future sessions

FPro Tools is a planning toolkit (offline apart from the online tools listed below) for urban, regional and rural planners and planning students in Pakistan. The owner is a city planning student and a beginner programmer: explain each step in simple words before running commands, and ask before deleting files.

## Hard rules

- No database server, no API keys, no paid services. Tools run in the browser and work offline, with the exceptions the owner asked for:
  - Online tools (`online: true` in `src/data/tools.ts`): Housing Map, LULC Generator, Satellite Monitor, Map Data Extractor, Crop and Drought, Map Image, Map Poster, FPro GIS, and the optional basemaps of the GeoTIFF Map Maker. They use free public sources without keys. Do not add other internet calls without asking.
  - Two small server functions, `/mcp` and `/api/land` (see Backend). Neither stores anything.
- The user's files are never uploaded. An online tool may send only the map area.
- No online fonts: the fonts are bundled from npm (@fontsource-variable).
- Regulatory values come only from `./library`. Never take one from the internet.
- Never invent regulatory values. Every rule, bylaw or standard value comes from `./library` with document, clause and page. If a value is not in the library, show the field as "Not in library: enter value" with an empty editable input.
- Textbook formulas are allowed; label them "Standard formula" and name the method.
- Non-regulatory defaults (PCU for rickshaw, runoff coefficients, material ratios, etc.) live only in `src/data/defaults.json`, are editable on the Settings page and are labelled "Typical value, verify for your project".
- Every result screen shows inputs, result, formula/method, source, assumptions and the line "Advisory. Planning-level estimate. Confirm with the relevant authority." Use `ResultCard` (it does this).

## Where things are

- `library/` the source PDFs (read-only).
- `scripts/build-rules.mjs`, `scripts/build-standards.mjs` generate `src/data/rules.json` and `src/data/standards.json`; `scripts/build-report.mjs` writes `docs/library-report.md`. Edit the scripts, not the JSON, then run all three.
- `src/calc/` pure calculation functions with Vitest tests. `src/sim/` simulator engine. No UI code in either.
- Pages: `/` is the public website (`src/site/Site.tsx`), `/app` the overview (`src/pages/Home.tsx`), `/tools/<id>` the tools. `housing-map/` and `map-maker/` are separate Vite pages in plain JavaScript that share `src/standalone/` (tokens, icons).
- Housing Map is based on gharmap by Abdullah Ibn Talha (MIT, `housing-map/LICENSE`). Keep the licence and the thanks line at the bottom of its panel. Its data is in `public/housing-map/data/`.
- Land tools: `src/calc/landcover.ts` (classes, random forest, agreement, change, slope), `src/calc/geoWrite.ts` (GeoTIFF and shapefile writers), `src/lib/landData.ts` (downloads), `src/lib/landOutput.ts` (pictures, files, hand-over), `src/components/LandMap.tsx` (area picker). `src/lib/handoff.ts` passes files and class colours to the Map Maker.
- Satellite Monitor: `src/calc/sat.ts` (products, dates, radar placing), `src/lib/satData.ts` (downloads), `src/lib/satSheet.ts` (map sheet, PDF). A new map is a new row in `PRODUCTS` plus its reader in `makeMap`.
- Paper sizes A4 to A0 and the one-picture PDF are in `src/lib/print.ts`. The Map Maker keeps its own list in `map-maker/engine.js` and `desk.js`.
- Tender documents (EOI, TOR, pre-qualification): `src/calc/tender.ts` builds the text and the Word file, `src/data/tenderTemplates.ts` holds starting text without any numbers. Real tender files of the owner are layout references only: never commit them.
- Backend: `server/mcp.js` (lets an AI assistant query the Housing Map data) and `server/land.js` (reads parts of the ESA WorldCover and population files, which browsers may not read directly). `netlify/functions`, `api/` (Vercel) and `vite.config.ts` (dev and preview) all call the same two files.
- Engines (`src/engine/`, process in `docs/how-it-works.md`): `index.ts` is the one door, `run(project, action)`. `gis.ts` lists every GIS tool, `cad.ts` talks to the CAD engine, `bridge.ts` joins them, `project.ts` is the `.fpro` file. Screens must call `run` and do no map or plan work. All GIS work stays in FPro: do not hand it to RustGIS or another program.
- FPro GIS screen: `src/gis/Gis.tsx` (map, layers, rasters) and `Tools.tsx`, which builds its forms from `OPS` in `src/engine/gis.ts`, so a new tool there appears on the screen by itself. It calls `gis()` directly and not `run`, because importing `engine/index.ts` would put the CAD worker into the public website.
- CAD engine: Python from the private FYP repository, run in the browser with Pyodide. `npm run setup:cad` puts it in `public/cad`, which Git ignores. Never commit FYP code here (this repository is public) and never edit the engine here: fix it in FYP and run the setup again. Its AI part stays off (it needs a key). The owner decided that the CAD code stays private: no visitor may be able to download it. `npm run build` removes it from `dist` (`keepCadPrivate` in `vite.config.ts`). Do not remove that step or publish the engine another way without the owner's yes.
- FPro GIS helpers: `src/gis/style.ts` (colours, labels, heights, time), `Look.tsx` (its form), `pen.ts` (drawing, snapping, corner handles), `files.ts` (open and save), `src/engine/steps.ts` (repeatable steps), `src/calc/gisStats.ts` and `travel.ts`, `src/lib/{sqlite,wkb,pbf,moreFiles}.ts` (file readers). In 3D the terrain must be set before the camera moves, or MapLibre stops drawing.
- FPro CAD (public, own code, no Python): `src/calc/cad.ts` and `cadFiles.ts` (shapes, DXF, SVG, map), `src/draft/` (screen, tool list, canvas, PDF), at `/cad`. giscraft and RustGIS are not bundled: their features are written here.
- `src/data/workspaces.ts` holds what the website says about both. Its test fails when a tool is added, so update it. The website pictures are `public/site/*.webp`.
- Scheme Planner screen (private): `src/cad/` (`Cad` page, `Drawing` SVG in feet, `SiteMap`, `fields` words and lists), at `/cad/plan`. It exists only with `npm run dev` and in the private app: the route, the link on the dashboard and the button in FPro GIS are behind `import.meta.env.DEV` or the build mode `cad`, so normal builds do not contain it. The mode `cad` (`npm run build:private`) makes the owner's private Windows app in `desktop/release-private`: never upload, publish or commit it. It is not in `src/data/tools.ts`.
- Windows app on the website: `src/data/app.ts` (version, links, `ready`). The files come from the GitHub release `desktop-v<version>`, filled by `.github/workflows/desktop.yml`. Set `ready` or a new version only after the files are on the release: a push goes live on Netlify at once.
- `src/components/` shared UI: `Shell` (top bar, page header, footer), `ui` (pills, chips, toggles), `brand`, `Search` (Ctrl K), `ResultCard`, `InputField`, `SourceBadge`, `ExportBar`, `ToolPage`, `Accordion`, `motion`.
- `src/tools/<id>/index.tsx` one folder per tool (112 React tools; Housing Map, Map Maker, FPro GIS and FPro CAD are separate pages, set with `href`, 116 in all); registered in `src/data/tools.ts` (order of operations: 12 workflow steps). Routes load tools lazily by folder name. A folder without a registry entry, or the reverse, is a bug.
- Tool factories in `src/components/`: `makeCalc` (fields + compute + optional drawing), `makeRegister` (editable trackers/registers saved in the browser), `makeIndex` (weighted multi-criteria index). Prefer them for new simple tools.
- Drawings: `src/components/Drawing.tsx` (Figure, Dim, North, ScaleBar, Person, TreeElev, CarElev, hatch). Every drawing is computed from the tool's own values, like `PlotPlan`.
- GIS: `src/calc/geo.ts` (KML/KMZ/GeoJSON/CSV/DXF parsing, geodesic area, UTM, parcel checks); `FileDrop` reads files in the browser only.
- Simulations: `src/sim/models.ts` (corridor CA, crowd floor field, urban growth CA, BPR/MSA assignment), seeded and tested.
- Search: `src/lib/smartSearch.ts` phrase and Roman Urdu synonym layer (always on) + optional local semantic model (`npm run setup:ai`, files in `public/models`, never fetched at runtime).
- `README.md` is the GitHub front page, with pictures in `docs/readme/`. Its test (`src/data/readme.test.ts`) fails when tools or counts change.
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

## Design (FPro Tools rebrand, from the owner's Figma file)

- Look: white page, near-black panels with a raised tab for the navigation, light grey cards, one coral accent. Coral is for the main action, step labels and the active mark. Red (`text-bad`) is for errors and limits. Maps, simulations and standard legends keep the colours that carry meaning.
- Logo: the F with the coral dot, `src/components/brand.tsx` and `public/brand/`. Do not redraw it.
- Tokens are in `src/index.css` (and `src/standalone/base.css` for the two separate pages): ink #0F0F11, panel #1C1C20, raised #2A2A30, mist #F3F4F6, line #E3E5E8, coral #F25C54. In code: `navy-*` is the ink ramp, `slate-*` the greys, `coral`, `coral-press`, `coral-soft`, `coral-text`.
- Dark mode: `src/lib/theme.ts` (light, dark, device, after sunset). The ramps flip on screen only; prints stay white. Use `.lead` or `.panel` for cards that stay dark, `text-bad` / `text-good` for status, `role="img"` (or `.ink-mark`) so drawings flip, `.paper` to opt out.
- Type: Plus Jakarta Sans, and JetBrains Mono for units, references and figures in tables. Sentence case. Heading classes: `head-1`, `head-3`, `eyebrow`. Never name a class `h-1` or `h-3`: Tailwind uses those for height.
- Buttons are pills (`Pill`), 48 px or 40 px. Radii 8, 14, 20, 24, 32.
- Home and the website show only real values: counts, library rules, the planner's own recent tools. Never add sample data, prices or partner logos.
- Signature: the clause reference (`§ 2.2.3 · p 13`) next to library values, and the dimensioned plot plan (`src/components/PlotPlan.tsx`).
- Icons: lucide, stroke 1.75. One ease `cubic-bezier(0.22, 1, 0.36, 1)`, 150 ms hovers. Respect `prefers-reduced-motion`.

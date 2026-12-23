# How FPro works: GIS, CAD and the project file

This page describes the logic behind FPro GIS, FPro CAD and the private Scheme Planner. FPro GIS and FPro CAD are in every version. Where this page says "CAD engine", it means the plan generator used by the Scheme Planner (`/cad/plan`), which stays on the owner's computer.

## The idea in one picture

```mermaid
flowchart LR
  F[Your files] --> P[Project]
  W[Free public map data] --> G
  P <--> R[run: one door]
  R --> G[GIS engine, TypeScript]
  R --> B[Bridge]
  B --> C[CAD engine, Python in the browser]
  G --> A[Answer: result, method, source, notes]
  C --> A
  L[library rules] --> C
```

Everything in the picture runs on the user's own device. There is no FPro server that does map or plan work.

## The steps of a job

1. **Start a project.** It holds map layers, rasters (pictures made of numbers), plans and a list of steps.
2. **Add layers.** Open a KML, shapefile, GeoJSON, DXF or CSV, or get data for an area.
3. **Study the land with GIS.** For example: heights, slope, streams, flood zones, distance to roads, satellite layers.
4. **Turn a boundary into a site.** The bridge gives the shape to the CAD engine, which works in feet.
5. **Mark land to keep clear.** A drain, power line, gas line or road widening on the map becomes a strip without plots. The user enters the width.
6. **Draw the plan.** Roads first, then blocks, amenities and plots. The scheme limits come from the library.
7. **Change it.** Edit any setting, ask in plain words ("parks 12% karo"), or let the engine try other designs.
8. **Bring the plan back to the map.** Plots, shops, roads, land use, footpaths and trees become normal layers, so every GIS tool works on them.
9. **Export.** DXF, PDF sheet, Excel, KML, shapefile, GeoJSON, reports and more.
10. **Save.** One `.fpro` file on the device. Opening it gives the same project back.

Every step is recorded with its settings, the layers it read, the layers it made and its sources. A failed step changes nothing. Undo and redo work on whole projects.

## The parts

| Part | File | Job |
|---|---|---|
| One door | `src/engine/index.ts` | `run(project, action)` gives the next project and an answer |
| GIS engine | `src/engine/gis.ts` | The list of tools (`OPS`), checks the inputs, runs one tool |
| GIS maths | `src/calc/gisOps.ts`, `gisMore.ts`, `raster.ts`, `expr.ts`, `indicators.ts`, `drought.ts` | Pure functions with tests |
| CAD client | `src/engine/cad.ts` | Sends requests, adds sources, runs the design search |
| CAD runner | `src/engine/python.ts`, `cad.worker.ts` | Starts Python (Pyodide) in the background and runs the FYP engine without changing it |
| Bridge | `src/engine/bridge.ts` | Map to feet, feet to map, lines to strips, plan to layers |
| Project file | `src/engine/project.ts` | Layers, plans, steps, undo, save and open |

## Actions

| Action | What it does |
|---|---|
| `add` | Adds shapes as a layer |
| `area` | Sets the study area from a layer or a box |
| `gis` | Runs one GIS tool: `{ do: 'gis', op: 'buffer', a: 'L1', params: { metres: 500 } }` |
| `site` | Makes a CAD site from a layer (5 to 4,000 kanal) |
| `file` | Opens a DXF, KML or GeoJSON file as a site |
| `put` | Gives a DXF site a place on the map |
| `copy`, `drop` | Copies a design to compare, or deletes it |
| `clear` | Keeps a strip along a drain, power line, gas line or road free |
| `plan` | Draws the plan with the design given |
| `ask` | Changes the design from a sentence in English or Roman Urdu |
| `improve` | Tries other designs for a goal: profit, homes, balanced or green |
| `show` | Puts the plan on the map as layers |

`planFile(project, plan, format)` makes the export files. Pass `{ stop: signal }` to end a long step, and `{ say }` to hear its progress.

## Where the rules come from

- Scheme limits are read from `src/data/standards.json`, which is made from the `library` folder. The choice is LDA Private Housing Schemes Rules 2014 (Rule 10(1)(a), p. 8) or Punjab Private Housing Schemes Rules 2022 (p. 12). The two differ, and the answer says so.
- A test compares the CAD engine's own LDA table with the library for every size group. If one changes, the test fails.
- The approval steps and fees in the approval export come from the CAD project's own data file, not from the FPro library. Check them before use.
- Prices, costs, plot sizes and street details are typical values. Verify them for your project.

## What needs the internet

| Needs it | Works without it |
|---|---|
| Heights, land cover, OpenStreetMap, satellite layers, background maps | All other GIS tools, Pakistan boundaries, all CAD work, exports, save and open |

An online tool sends only the map area. The boundary, the plan and the files stay on the device.

## Setting up the CAD engine

The engine lives in the private FYP repository. It is **not** stored in this public repository.

1. Clone the FYP repository next to this folder.
2. Run `npm run setup:cad` once. It downloads Python for the browser (337 MB, of which about 29 MB is kept), checks every file and puts the engine in `public/cad`.
3. Run it again whenever the FYP engine changes. `public/cad/about.json` says which version is in use.

`public/cad` is ignored by Git. Without it FPro still works, and CAD actions say that the engine is not installed. The CAD tests are skipped in that case.

**The engine stays private.** Code that runs in a visitor's browser can always be downloaded by that visitor. So `npm run build` leaves the engine out of the website and the desktop app. The Scheme Planner works only with `npm run dev` on a computer where the setup was run.

## Using the GIS tools

Open **FPro GIS** and choose the **Tools** tab. The list has every tool in the engine: shapes, comparing layers, fields, routes, rasters, terrain and water, and getting data.

- **Terrain and water:** run **Heights** first (under Get data), or open a GeoTIFF from the Layers tab. Then streams, catchments, contours, slope and the rest work on it.
- **Places:** tools such as Shortest route and Catchment have a "Choose on the map" button. Press it, then click the map.
- **Rasters:** they are listed on the Layers tab, where you can change colours, hide them or save them as GeoTIFF. "Keep as a raster" on the Satellite tab lets the tools use a satellite layer.
- **GeoTIFF files:** WGS 84, UTM and web map files open. Only the first band is read, and large files are reduced to a million cells.

- **Drawing:** on the Layers tab choose Point, Line or Area and click the map. Enter or a double click finishes. "Move corners" changes a shape, and Undo goes back 50 steps.
- **Look:** colour by a field, show labels, give areas a height for the 3D view, or step through dates.
- **Steps:** every tool you run is written down under Tools. "Run them all again" repeats the list, also in another place. Steps can be saved and opened.
- **Offline maps:** open an `.mbtiles` file with picture tiles and it becomes the background without internet.
- **Travel time:** drive times use the speed of each road, or the typical speeds in Settings. They leave out traffic and signals.

Not included: an AI chat (it needs a key), finding aircraft or vehicles by sound, and planning trips on public transport. Timetable files (GTFS) give stops, lines and departures only.

## Using FPro CAD

Open **FPro CAD** (`/cad`). Choose a tool or type its short name, such as `L`, `REC` or `TR`. Type `12,5` for a place, `@3,4` from the last point, or `10<45` for a length and an angle. Save makes a `.fcad.json` file. Files has DXF, SVG, PNG and a PDF to scale. DWG does not open: save it as DXF first.

FPro GIS sends a layer with "Draw on it in FPro CAD", and "To FPro GIS" sends the drawing back to the same place.

## Using the Scheme Planner (private)

Run `npm run dev` and open **Scheme Planner** on the dashboard. It is not part of the public website or the public installer.

To make your own Windows app with CAD inside: `npm run setup:cad`, then `npm ci --prefix desktop` (once), then `npm run build:private`. The app is `desktop/release-private/FPro-Tools-With-CAD-Private-2.1.1.exe`. Anyone who has this file can take the CAD code out of it, so do not share it.

1. **Site:** open a boundary file, or draw it on the map. FPro GIS also has a button, "Plan a scheme here".
2. **Design:** choose a street pattern, the entrance, the rule book, land use, plot sizes and roads. Then choose Draw the plan. You can also type a request, or let it try 8 designs.
3. **Edit:** click a plot to split it, join it, change its front or change its use. Mark a drain or power line, or place a mosque, school, clinic or park.
4. **Files:** download the plan, or open it in FPro GIS.

Mouse wheel zooms, dragging moves the drawing, Ctrl Z undoes, Esc cancels. Zoom in to see plot numbers and sizes. Your work is kept in this browser, and Save makes a `.fpro` file.

## Known limits

- The first CAD action takes about 5 seconds because Python has to start. A plan takes about 2 to 25 seconds, depending on its size and pattern.
- A newer version of the engine or its geometry library can move the plot count by about 2%. The same version gives the same plan every time.
- DWG files and tracing a PDF do not work in the browser. Use DXF, and PNG or JPG for tracing.
- Holes in a boundary are filled, and only the largest part of a boundary is used. The answer says so.
- The engine cannot draw every pattern on every site. It then asks for another entrance or pattern.
- Map tools and plans use slightly different earth radii, so areas differ by about 0.2%.

Advisory. Planning-level estimate. Confirm with the relevant authority.

# FPro Tools

Planning tools for urban, regional and rural planners in Pakistan: 114 tools in 12 stages, with 190 cited rules and standards from the `library` folder.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:5173.

- `/` is the website that explains FPro. `/app` is the app.
- `npm test` runs the unit tests.
- `npm run build` checks types and builds a production copy in `dist/`.

## What is inside

- Calculators, checkers and simulators that work offline once the page has loaded.
- **FPro GIS**: layers, rasters, analysis, terrain and streams, routes and satellite layers for Pakistan.
- **FPro CAD**: draws and edits plans, opens and saves DXF, and prints a PDF to scale.
- **Scheme Planner**: turns a boundary into a housing scheme plan. It works only on the owner's computer, after one setup step. See `docs/how-it-works.md`.
- **Housing Map**: every housing society in Lahore with rents, prices, approval status and what is nearby.
- **EOI, TOR & Pre-qualification Maker**: fill in a project once and download the consultant hiring documents, with their forms, as Word files.
- **Satellite Monitor**: greenness, water, buildings, heat, rain, radar, forest and population maps for any area or district, compared between two periods and played over time, with a PDF report.
- **Map sheets up to A0**: the GeoTIFF Map Maker, Map Layout Maker, Map Image, Map Poster, Satellite Monitor and FPro CAD all make PDFs from A4 to A0.
- **LULC Generator**: pick an area and get a land use and land cover map from satellite images, with class areas and change between two years.
- **Map Data Extractor**: roads, buildings, land use, heights, contours, satellite images and more for any area, as shapefile, GeoJSON, KML, CSV or GeoTIFF.
- **GeoTIFF Map Maker**: turns GeoTIFFs and shapefiles into print-ready map sheets.
- Search in English or Roman Urdu with Ctrl+K, for example "how tall can I build on 10 marla" or "kitne ghar chahiye".

Your files are read in your browser and never uploaded. The online tools ask public map services for the area you pick.

## Put it online

The same repository works on Netlify and on Vercel. Both read their settings from `netlify.toml` and `vercel.json`. No keys or database are needed. Two small server functions come with it:

| Address | What it does |
|---|---|
| `/api/land` | Reads the part of the ESA WorldCover map that the LULC Generator needs, and of the population map for the Satellite Monitor |
| `/mcp` | Lets an AI assistant search the Housing Map data |

The version before this redesign is kept on the `old` branch.

## Optional: meaning search (on-device AI)

The phrase search works out of the box. For matching by meaning, run `npm run setup:ai` once. It downloads about 23 MB from huggingface.co into `public/models` and copies the WebAssembly runtime into `public/ort`. The model then runs in the browser without internet. Delete `public/models` to turn it off.

## Documents

- `docs/how-it-works.md`: how the GIS and CAD engines work, step by step
- `docs/library-report.md`: what was read from each PDF
- `docs/formulas.md`: every formula
- `docs/catalogue.md`: how the PlanKit catalogue maps to FPro tools
- `docs/data-sources.md`: online data, licences and credits

Advisory. Planning-level estimate. Confirm with the relevant authority.

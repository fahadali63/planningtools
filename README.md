# FPro Planning Toolkit

Offline calculators for urban, regional and rural planning in Pakistan. 32 tools, 190 cited rules and standards from the `library` folder.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:5173. After `npm install` no internet is needed.

- `npm test` runs the unit tests.
- `npm run build` checks types and builds a production copy in `dist/`.

See `docs/library-report.md` for what was read from each PDF and `docs/formulas.md` for every formula.

Advisory. Planning-level estimate. Confirm with the relevant authority.

## New in this version

- 104 tools covering the PlanKit 98-tool catalogue (see `docs/catalogue.md`), with drawings computed from each tool's values.
- Suggestions page (sidebar > Suggestions).
- Ask in your own words: press Ctrl+K and type a question in English or Roman Urdu, e.g. "how tall can I build on 10 marla", "kitne ghar chahiye", "barish ka pani khara hota hai".

## Optional: meaning search (on-device AI)

The phrase search works out of the box. For smarter matching by meaning, install a small language model once:

1. Run `npm run setup:ai`. This needs internet once and downloads about 23 MB from huggingface.co into `public/models`. It also copies the WebAssembly runtime into `public/ort`.
2. Restart `npm run dev`. The search box shows "meaning search on".

The model then runs inside the browser, with no internet, no API key and no server. Delete `public/models` to turn it off.

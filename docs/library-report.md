# FPro library report

Generated from `src/data/rules.json` (160 rules) and `src/data/standards.json` (30 standards). Run `node scripts/build-rules.mjs && node scripts/build-standards.mjs && node scripts/build-report.mjs` to rebuild.

## Files read

| File | Pages | Type | Rules + standards extracted | Notes |
|---|---:|---|---:|---|
| 09-02-2026-amended-building-regulations-2019-with-amendment.pdf | 113 | Text PDF | 117 | Read fully (zoning chapters 1-5, 11 extracted). |
| 17.LDA Building Regulations.pdf | 25 | Text PDF | 0 | Read. It is a "Existing regulations vs Proposed amendments" comparison of the older LDA regulations, superseded by the 2019 regulations. No rules extracted to avoid using proposals as law. |
| 2.LDA Landuse Rules_2020.pdf | 206 | Scanned with low-quality OCR text layer | 4 | Read. Key fee, building line and farm house provisions extracted; quotes normalised where the OCR text has typos. |
| 21.LDA_MASTER_PLAN_RULES_2014.pdf | 8 | Scanned (no text, pages upside-down) | 3 | OCR run in this session (rotation corrected). Extracted. |
| 22.LDA LAND USE RULES_2014.pdf | 21 | Scanned (no text) | 0 | OCR run. Same document as lahore-development-authority-land-use-rules-2014-pdf.pdf (duplicate); rules cited from the text version. |
| 3.LDA Land Use Regulations 2020.pdf | 53 | Text PDF | 14 | Read. Marked DRAFT in the document; extracted rules are labelled DRAFT. |
| lahore-development-authority-land-use-rules-2014-pdf.pdf | 21 | Text PDF | 4 | Read fully. |
| lahore-development-authority-land-use-rules-2020-pdf.pdf | 213 | Scanned (no text) | 0 | OCR of first pages confirms it is the same LDA Land Use Rules 2020 as file 2 (duplicate); rules cited from file 2. |
| lahore-development-authority-private-housing-schemes-rules-2014-pdf.pdf | 53 | Text PDF | 3 | Read fully. |
| National Refrence Manual.pdf | 416 | Scanned (no text) | 27 | OCR run on all 416 pages (average confidence about 77%). Standards tables read from the page images: facilities, PCU, road hierarchy, water, solid waste. |
| punjab-private-housing-schemes-rules-2022-pdf.pdf | 43 | Text PDF | 10 | Read fully. |
| The_PLG_LAND_USE_PLAN_RULES_2020.pdf | 36 | Scanned (no text) | 8 | OCR run (average confidence about 82%; last 3 pages are maps/annexures with poor OCR). Extracted. |
| Time-saver Standards for Building Types.pdf | 1297 | Text PDF (193 MB) | 0 | Not extracted. It is a general (mainly US) architectural design reference, not a Pakistani regulation or planning standard. Can be mined later for design dimensions if wanted. |

**Total:** 190 entries (160 rules, 30 standards).

## How values were checked

- Every quote was checked automatically against the text of the cited PDF page (script in the session scratchpad). Mismatches were fixed or are explained in the entry's `note`: table cells split across lines, low-quality OCR text, or values read from scanned page images.
- Page numbers are PDF page numbers (as a PDF reader counts them). Where the printed page number differs, it is given in the clause field.
- Plot sizes use the LDA marla of 225 sq ft (Lahore). Ranges: `plot_size_min_marla` is inclusive and `plot_size_max_marla` is exclusive unless `plot_max_inclusive` / `plot_min_exclusive` say otherwise.

## Unreadable or partly readable content

- 5 PDFs had no text layer (scanned). They were OCR'd locally with Tesseract in this session. OCR text is good for prose but weak for tables; all table values from scanned documents were read from page images.
- PLG Land Use Plan Rules 2020: last pages (maps/annexures) did not OCR usefully.
- LDA Land Use Rules 2020 (file 2): the embedded text layer is old OCR with many typos; values were cross-checked.
- Several LDA BZR tables (2.3.1 predominantly open areas, 3.9.1/3.9.2 public buildings) have misaligned columns in the PDF text; entries carry a "verify against printed table" note.

## Duplicates

- `22.LDA LAND USE RULES_2014.pdf` = `lahore-development-authority-land-use-rules-2014-pdf.pdf` (scan vs text).
- `lahore-development-authority-land-use-rules-2020-pdf.pdf` = `2.LDA Landuse Rules_2020.pdf`.

## Conflicts between documents (both kept, flagged in the data)

- **storeys** - LDA Building and Zoning Regulations 2019 (with amendments approved till 28-01-2020), 2.7.1(a) (p. 17): Clause 2.2.3(b) mentions structural certificate "above 38' (4 Storeys)", while 2.2.3 and 2.7.1(a) cap houses at 3 storeys. `lda-bzr-2019-res-scheme-014`
- **apartment building zones** - LDA Building and Zoning Regulations 2019 (with amendments approved till 28-01-2020), 2.5 (p. 14): Apartment MR-2 height is 160 ft here (and 11.1(1)(c)(ii)) but MR-2 is 120 ft in clause 3.1.1 and the definitions. `lda-bzr-2019-apt-003`
- **commercial building zones** - LDA Building and Zoning Regulations 2019 (with amendments approved till 28-01-2020), 3.1.1 (p. 18): Low Rise is "Upto 50 feet" in table 3.1.1 but "Upto 48 feet" in 11.1 and the Low Rise definition. `lda-bzr-2019-com-001`
- **height zones** - LDA Building and Zoning Regulations 2019 (with amendments approved till 28-01-2020), 11.2(1) Sr. 5 (p. 83): Table 2.2.3 caps houses at 38-45 ft and 3 storeys; 11.2 places residential plots in Low Rise (48 ft). Use the lower plot-specific value from 2.2.3. `lda-bzr-2019-zone-003`
- **permissible uses - minimum plot size** - Lahore Development Authority Land Use Rules 2014 (amended 2015), Rule 4(b) (residential permissible uses) (p. 5): DRAFT LDA Land Use Regulations 2020 allow hospital in residential area on min 2 kanal (Lahore) / 1 kanal (other districts). `lda-lur-2014-001`
- **conversion fee** - Lahore Development Authority Land Use Rules 2014 (amended 2015), Rule 28(1) (p. 15): LDA Land Use Rules 2020 use 20% for most of these cases (e.g. agriculture to residential 20% of residential value; to industrial/institutional 20% of intended-use value). `lda-lur-2014-002`
- **conversion fee** - Lahore Development Authority Land Use Rules 2020 (Punjab Gazette, 06-08-2020), Conversion fee table (Gazette p.347) (p. 23): Differs from LDA Land Use Rules 2014 Rule 28 (5% and 10% rates for some cases). `lda-lur-2020-001`
- **permissible uses in residential area** - DRAFT LDA Land Use Regulations 2020, Chapter II (b) Permissible Land Uses of Residential Area (p. 11): LDA Land Use Rules 2014 Rule 4(b) require hospital plot not less than 6 kanal. `lda-lureg-2020-draft-013`
- **corner shop and home office** - Punjab Local Governments Land Use Plan (Classification, Reclassification and Redevelopment) Rules 2020, Residential permitted uses (xvi),(xvii) (p. 8): DRAFT LDA Land Use Regulations 2020 allow corner/convenience shop up to 450 sq ft (Lahore). Different jurisdictions. `punjab-plg-lup-2020-004`
- **planning horizon** - Punjab Local Governments Land Use Plan (Classification, Reclassification and Redevelopment) Rules 2020, Site development zone structure plan (p. 21): LDA Master Plan Rules 2014 use a twenty-year horizon for the peri-urban area. `punjab-plg-lup-2020-006`
- **conversion fee** - Punjab Local Governments Land Use Plan (Classification, Reclassification and Redevelopment) Rules 2020, Rule 50(1) (p. 29): LDA (Lahore) rates are higher: 20% under LDA Land Use Rules 2020; 5-20% under 2014 rules. `punjab-plg-lup-2020-007`
- **low income housing** - Punjab Private Housing Schemes Rules 2022, Rule 10(1)(b)(viii) (p. 14): LDA PHS Rules 2014 10(1)(b)(viii) use 20% of plots (10% 3-5 marla plots + 10% flats) instead of 20% of residential area. `punjab-phs-2022-001`
- **low income housing** - Lahore Development Authority Private Housing Schemes Rules 2014 (amended 2017), Rule 10(1)(b)(viii) (p. 11): Punjab PHS Rules 2022 use 20% of residential area instead. `lda-phs-2014-001`
- **graveyard** - National Reference Manual on Planning and Infrastructure Standards (1986), 6.5.9 and Table 6.23 (printed p.148) (p. 155): Housing scheme rules require graveyard of min 2% of scheme area (PHS 2022, 10(1)(a)); NRM recommends 2.1% of urban area and advises against separate graveyards per scheme. `nrm-1986-public-003`
- **housing scheme land use percentages** - Punjab Private Housing Schemes Rules 2022, Rule 10(1)(a) Planning standards (p. 12): LDA PHS Rules 2014 (as amended 2017) differ: commercial max 3%/5%/10%, public buildings 2-10% to 4-10%, major roads 80-150 ft. `punjab-phs-2022-std-001`
- **housing scheme land use percentages** - Lahore Development Authority Private Housing Schemes Rules 2014 (amended 2017), Rule 10(1)(a) Planning standards (substituted 2017) (p. 8): Punjab PHS Rules 2022 differ (commercial max 7% for 300-500 kanal; public buildings min 1-3%; major roads 80 ft). `lda-phs-2014-std-001`

## Not in the library (tools show "Not in library: enter value")

- Trip generation rates for Pakistani land uses.
- Signal LOS delay thresholds and road LOS v/c bands (editable typical values, HCM-style).
- Runoff coefficients, Manning's n, septic tank design factors, construction material ratios (editable typical values).
- PCU for auto/chingchi rickshaw (NRM Table 7.13 does not list it).
- Rainfall intensity / IDF data for any city (user enters).
- Construction and land rates (user enters).
- Parking norms for plain residential houses (BZR says optional).

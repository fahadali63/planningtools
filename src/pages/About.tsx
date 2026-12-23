import { useEffect } from 'react';
import { Accordion } from '../components/Accordion';
import { DOCUMENTS, RULES, STANDARDS } from '../data/library';
import { STAGES, TOOLS } from '../data/tools';
import { SourceBadge } from '../components/SourceBadge';
import { BottomBar, Footer, PageHeader, WRAP } from '../components/Shell';

const FACTS = [
  { big: String(TOOLS.length), title: `tools in ${STAGES.length} stages`, text: 'From site research to finance and reports.' },
  { big: '0', title: 'of your files uploaded', text: 'Files and inputs stay in your browser. Online tools only ask for the map area you pick.' },
  { big: '§', title: 'a clause for every rule', text: 'So you can check the source before you rely on it.' },
];

export default function About() {
  useEffect(() => { document.title = 'About · FPro Tools'; }, []);
  return (
    <>
      <PageHeader back={{ to: '/app', label: 'Dashboard' }} crumb="About" title="About FPro Tools" text="Planning checks for Pakistan, worked out on your own device." />
      <main className={`${WRAP} space-y-5 pt-8 lg:pt-12`}>
        <ul className="grid gap-5 md:grid-cols-3">{FACTS.map((f) => <li key={f.title} className="rounded-[28px] bg-slate-100 p-7"><p className="text-[48px] font-extrabold leading-[52px] tracking-[-0.03em] text-coral">{f.big}</p><h2 className="head-3 mt-3">{f.title}</h2><p className="mt-1.5 text-sm leading-6 text-slate-600">{f.text}</p></li>)}</ul>
        <section className="panel rounded-[28px] p-7 text-[#fff]"><h2 className="head-3">An advisory tool</h2><p className="mt-2 text-[15px] leading-6 text-white/70 sm:text-[17px]">Every result is a planning-level estimate. Confirm it with the relevant authority before you submit or build.</p></section>
        <section className="rounded-[28px] border border-slate-200 px-6 pb-3 pt-6 sm:px-8">
          <h2 className="head-3 mb-4">How FPro works</h2>
          <Accordion title="How sources are marked on every result" defaultOpen>
            <ul className="space-y-2">
              <li><SourceBadge source={{ kind: 'library', text: 'a value from a library PDF, with document, clause, page and a short quote' }} /></li>
              <li><SourceBadge source={{ kind: 'formula', text: 'a textbook method such as Webster, Manning, Rational or Yamane' }} /></li>
              <li><SourceBadge source={{ kind: 'typical', text: 'an editable default that is not a regulation, changed in Settings' }} /></li>
              <li><SourceBadge source={{ kind: 'missing', text: 'the library has no value; the field waits for yours' }} /></li>
            </ul>
          </Accordion>
          <Accordion title={`Documents behind the library (${DOCUMENTS.length})`}><p className="mb-2">{RULES.length} rules and {STANDARDS.length} standards. Where two documents disagree, both values are kept and flagged.</p><ul className="list-disc space-y-1 pl-5">{DOCUMENTS.map((d) => <li key={d}>{d}</li>)}</ul></Accordion>
          <Accordion title="What needs the internet"><p>The tools marked Online: {TOOLS.filter((t) => t.online).map((t) => t.name).join(', ')}. The GeoTIFF Map Maker needs it only for a satellite or street background, and FPro GIS works on your own files without it. Every other tool works offline once the page has loaded. The online tools ask free public sources, such as OpenStreetMap, NASA, Amazon's open data and the ESA land cover files, for the area you pick; those services can see which area that is.</p></Accordion>
          <Accordion title="Formulas"><p>Each tool names its method and shows the formula under “How we worked it out”. The full list is in <code className="font-mono text-[13px]">docs/formulas.md</code> in the project folder.</p></Accordion>
          <Accordion title="Credits">
            <p>The Housing Map is based on gharmap by Abdullah Ibn Talha, used with the author's permission and under the MIT licence. Map data © OpenStreetMap contributors. Satellite backgrounds © Esri and its suppliers. The Satellite Monitor uses Global Surface Water (source: EC JRC/Google), Global Forest Change (Hansen et al., University of Maryland, CC BY 4.0), the High Resolution Settlement Layer (Meta and CIESIN, CC BY 4.0) and NASA EOSDIS maps. The LULC Generator, Satellite Monitor and Map Data Extractor use modified Copernicus Sentinel data, ESA WorldCover 2021 (CC BY 4.0) and Terrain Tiles by Mapzen.</p>
            <p className="mt-2">Built with React, TypeScript, Tailwind CSS, Zustand, Chart.js, SheetJS, cmdk, lucide icons, Motion, MapLibre, geotiff.js, proj4js, shpjs and jsPDF and sql.js. The tool list of FPro GIS follows giscraft by Sandra Schipal and RustGIS by the RustGIS contributors. Scanned library pages were read with Tesseract OCR during setup.</p>
          </Accordion>
        </section>
      </main>
      <Footer /><BottomBar />
    </>
  );
}

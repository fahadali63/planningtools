import { Info, ShieldAlert, WifiOff, BookOpenCheck } from 'lucide-react';
import { HoverHeading, Reveal } from '../components/motion';
import { Accordion } from '../components/Accordion';
import { ADVISORY } from '../components/ResultCard';
import { RULES, STANDARDS } from '../data/library';

export default function About() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Reveal>
        <div className="max-w-3xl">
          <div>
            <HoverHeading text="About FPro" className="text-[32px] leading-[1.1] text-navy-950 sm:text-[40px]" />
            <p className="mt-3 text-[15px] leading-6 text-slate-600">A planning-level toolkit for planners and planning students in Pakistan.</p>
          </div>
        </div>
      </Reveal>
      <section className="space-y-3 rounded-2xl border border-navy-950/[0.08] bg-white p-5 text-sm text-slate-700">
        <p className="flex items-start gap-2"><WifiOff size={16} className="mt-0.5 text-slate-400" /> Runs entirely in your browser. No internet, no server, no account. Inputs are saved only on this device.</p>
        <p className="flex items-start gap-2"><BookOpenCheck size={16} className="mt-0.5 text-slate-400" /> {RULES.length} rules and {STANDARDS.length} standards were extracted from the PDFs in the <code>library</code> folder. Each carries its document, clause, page and a short quote.</p>
        <p className="flex items-start gap-2 text-slate-500"><ShieldAlert size={16} className="mt-0.5" /> {ADVISORY}</p>
      </section>
      <Accordion title="Hard rules FPro follows" defaultOpen>
        <ul className="list-disc space-y-1 pl-5">
          <li>Regulatory values come only from the library, with citation. Missing values show "Not in library: enter value".</li>
          <li>Textbook formulas are labelled "Standard formula" with the method name.</li>
          <li>Non-regulatory factors are editable defaults labelled "Typical value, verify for your project".</li>
          <li>Every result shows inputs, result, method, sources, assumptions and the advisory line.</li>
        </ul>
      </Accordion>
      <Accordion title="Formulas">
        <p>The full list of formulas, method names and variable meanings is in <code>docs/formulas.md</code> in the project folder. Each tool also shows its formula under "How this is calculated".</p>
      </Accordion>
      <Accordion title="Credits">
        <p>Built with React, TypeScript, Tailwind CSS, Zustand, Chart.js, SheetJS, cmdk, lucide icons and Motion. Animated text and spotlight cards are local versions of ideas from React Bits. Scanned library pages were read with Tesseract OCR during setup.</p>
      </Accordion>
    </div>
  );
}

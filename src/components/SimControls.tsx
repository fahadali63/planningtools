import { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';

/** Calls `tick` `perSecond` times a second while running. Stops on unmount. */
export function useTicker(running: boolean, perSecond: number, tick: () => void) {
  const fn = useRef(tick); fn.current = tick;
  useEffect(() => {
    if (!running) return;
    let raf = 0, last = performance.now(), acc = 0;
    const loop = (t: number) => {
      acc += (t - last) / 1000; last = t;
      let n = 0;
      while (acc >= 1 / perSecond && n < 50) { fn.current(); acc -= 1 / perSecond; n++; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, perSecond]);
}

export function useRerender() { const [, set] = useState(0); return () => set((x) => x + 1); }

export function SimBar({ running, onToggle, onReset, speed, setSpeed, status }: { running: boolean; onToggle: () => void; onReset: () => void; speed: number; setSpeed: (v: number) => void; status: string }) {
  return (
    <div className="no-print mb-3 flex flex-wrap items-center gap-2">
      <button type="button" onClick={onToggle} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-navy-950 px-3 text-sm font-medium text-white hover:bg-navy-800">
        {running ? <Pause size={15} strokeWidth={1.5} /> : <Play size={15} strokeWidth={1.5} />} {running ? 'Pause' : 'Run'}
      </button>
      <button type="button" onClick={onReset} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-navy-950/[0.1] bg-white px-3 text-sm hover:bg-slate-100"><RotateCcw size={15} strokeWidth={1.5} /> Restart</button>
      <label className="ml-2 flex items-center gap-2 text-xs text-slate-500">Speed
        <input type="range" min={1} max={10} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="accent-[#96969c]" aria-label="Simulation speed" />
      </label>
      <span className="ml-auto font-mono text-xs text-slate-500">{status}</span>
    </div>
  );
}

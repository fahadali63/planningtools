// Intersection simulator engine: 4-arm signalised junction, Intelligent Driver Model (Treiber et al. 2000).
// Pure logic, no drawing. Vehicles go straight through (planning-level simplification).
// Coordinates: each lane is 1-D; x = 0 at spawn, x = APPROACH at the stop line, then the junction box, then the exit.

export type ClassId = 'motorcycle' | 'car' | 'rickshaw' | 'bus' | 'truck';
export type ArmId = 'N' | 'E' | 'S' | 'W';
export const ARMS: ArmId[] = ['N', 'E', 'S', 'W'];

export interface VehicleClass {
  id: ClassId; label: string; length: number; width: number; v0: number; a: number; b: number; T: number; s0: number; pcu: number; color: string;
}

/** Typical IDM parameters (m, m/s, m/s², s). Editable in the UI; not regulations. */
export const DEFAULT_CLASSES: VehicleClass[] = [
  { id: 'motorcycle', label: 'Motorcycle', length: 2.0, width: 0.8, v0: 13.9, a: 2.0, b: 3.0, T: 0.9, s0: 1.0, pcu: 0.75, color: '#2f7d4f' },
  { id: 'car', label: 'Car', length: 4.5, width: 1.8, v0: 13.9, a: 1.5, b: 2.5, T: 1.4, s0: 2.0, pcu: 1.0, color: '#0b0b0c' },
  { id: 'rickshaw', label: 'Rickshaw', length: 3.0, width: 1.3, v0: 9.7, a: 1.0, b: 2.0, T: 1.4, s0: 1.5, pcu: 1.2, color: '#f2b92b' },
  { id: 'bus', label: 'Bus', length: 11.0, width: 2.5, v0: 11.1, a: 0.8, b: 2.0, T: 1.8, s0: 3.0, pcu: 3.0, color: '#a50e27' },
  { id: 'truck', label: 'Truck', length: 9.0, width: 2.4, v0: 11.1, a: 0.7, b: 2.0, T: 1.8, s0: 3.0, pcu: 3.0, color: '#6a675f' },
];

export interface ArmInput { volume: number; lanes: number } // veh/h on the approach
export interface SimConfig {
  arms: Record<ArmId, ArmInput>;
  mix: Record<ClassId, number>; // % share
  classes: VehicleClass[];
  cycle: number; greenNS: number; greenEW: number; amber: number; // s; all-red fills the rest
  seed: number;
}

export interface Vehicle {
  id: number; cls: VehicleClass; arm: ArmId; lane: number; x: number; v: number; acc: number; born: number; passedStop: boolean; stoppedTime: number;
}

export const APPROACH = 150; // m from spawn to stop line
export const BOX = 24; // junction box length (m)
export const EXIT = 60; // m after the box
export const TOTAL = APPROACH + BOX + EXIT;

/** Small seeded random generator (mulberry32) so scenarios repeat exactly. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** IDM acceleration. gap = bumper-to-bumper distance to leader (m); dv = v - v_leader. */
export function idmAccel(c: VehicleClass, v: number, gap: number, dv: number): number {
  const sStar = c.s0 + Math.max(0, v * c.T + (v * dv) / (2 * Math.sqrt(c.a * c.b)));
  const free = 1 - Math.pow(v / c.v0, 4);
  const inter = gap > 0.01 ? Math.pow(sStar / gap, 2) : 1e6;
  return c.a * (free - inter);
}

export type Light = 'green' | 'amber' | 'red';
/** Two-phase plan: NS green, amber, all-red, EW green, amber, all-red. */
export function lightFor(arm: ArmId, t: number, cfg: Pick<SimConfig, 'cycle' | 'greenNS' | 'greenEW' | 'amber'>): Light {
  const allRed = Math.max(0, (cfg.cycle - cfg.greenNS - cfg.greenEW - 2 * cfg.amber) / 2);
  const tc = ((t % cfg.cycle) + cfg.cycle) % cfg.cycle;
  const ns = arm === 'N' || arm === 'S';
  const nsEnd = cfg.greenNS, nsAmb = nsEnd + cfg.amber, ewStart = nsAmb + allRed, ewEnd = ewStart + cfg.greenEW, ewAmb = ewEnd + cfg.amber;
  if (ns) return tc < nsEnd ? 'green' : tc < nsAmb ? 'amber' : 'red';
  return tc >= ewStart && tc < ewEnd ? 'green' : tc >= ewEnd && tc < ewAmb ? 'amber' : 'red';
}

export interface Stats {
  time: number; exited: number; exitedPcu: number; totalDelay: number; delays: number[];
  queueSamples: Record<ArmId, number[]>; maxQueue: Record<ArmId, number>; exitedByArm: Record<ArmId, number>; delayByArm: Record<ArmId, number>;
}

export class Simulation {
  cfg: SimConfig;
  t = 0;
  vehicles: Vehicle[] = [];
  stats: Stats;
  private nextId = 1;
  private rand: () => number;
  private nextArrival: Record<string, number> = {};
  private sampleClock = 0;

  constructor(cfg: SimConfig) {
    this.cfg = cfg;
    this.rand = rng(cfg.seed);
    this.stats = {
      time: 0, exited: 0, exitedPcu: 0, totalDelay: 0, delays: [],
      queueSamples: { N: [], E: [], S: [], W: [] }, maxQueue: { N: 0, E: 0, S: 0, W: 0 }, exitedByArm: { N: 0, E: 0, S: 0, W: 0 }, delayByArm: { N: 0, E: 0, S: 0, W: 0 },
    };
    for (const arm of ARMS) for (let l = 0; l < cfg.arms[arm].lanes; l++) this.nextArrival[`${arm}${l}`] = this.headway(arm);
  }

  /** Exponential headway per lane (Poisson arrivals). */
  private headway(arm: ArmId): number {
    const a = this.cfg.arms[arm];
    const perLane = a.volume / Math.max(1, a.lanes) / 3600;
    if (perLane <= 0) return Infinity;
    return -Math.log(1 - this.rand()) / perLane;
  }

  private pickClass(): VehicleClass {
    const total = Object.values(this.cfg.mix).reduce((s, v) => s + v, 0) || 1;
    let r = this.rand() * total;
    for (const c of this.cfg.classes) { r -= this.cfg.mix[c.id] || 0; if (r <= 0) return c; }
    return this.cfg.classes[1];
  }

  laneVehicles(arm: ArmId, lane: number) {
    return this.vehicles.filter((v) => v.arm === arm && v.lane === lane).sort((a, b) => b.x - a.x);
  }

  step(dt = 0.1) {
    this.t += dt;
    // arrivals
    for (const arm of ARMS) {
      for (let l = 0; l < this.cfg.arms[arm].lanes; l++) {
        const key = `${arm}${l}`;
        this.nextArrival[key] -= dt;
        if (this.nextArrival[key] <= 0) {
          const lane = this.laneVehicles(arm, l);
          const last = lane[lane.length - 1];
          const cls = this.pickClass();
          if (!last || last.x - last.cls.length > cls.s0 + 2) {
            this.vehicles.push({ id: this.nextId++, cls, arm, lane: l, x: 0, v: last ? Math.min(cls.v0, last.v) : cls.v0 * 0.8, acc: 0, born: this.t, passedStop: false, stoppedTime: 0 });
            this.nextArrival[key] = this.headway(arm);
          } else {
            this.nextArrival[key] = 0.5; // entry blocked: retry shortly (vehicle waits off-screen)
          }
        }
      }
    }
    // accelerations
    for (const arm of ARMS) {
      const light = lightFor(arm, this.t, this.cfg);
      for (let l = 0; l < this.cfg.arms[arm].lanes; l++) {
        const lane = this.laneVehicles(arm, l);
        lane.forEach((veh, i) => {
          let gap = Infinity, dv = 0;
          if (i > 0) { const lead = lane[i - 1]; gap = lead.x - lead.cls.length - veh.x; dv = veh.v - lead.v; }
          if (!veh.passedStop) {
            const toStop = APPROACH - veh.x - 0.5;
            const mustStop = light === 'red' || (light === 'amber' && veh.v * veh.v / (2 * veh.cls.b) < toStop + 1e-6 && toStop > 2);
            if (mustStop && toStop < gap) { gap = Math.max(0.01, toStop); dv = veh.v; }
          }
          veh.acc = Math.max(-9, idmAccel(veh.cls, veh.v, gap, dv));
        });
      }
    }
    // move
    for (const veh of this.vehicles) {
      const v1 = Math.max(0, veh.v + veh.acc * dt);
      veh.x += Math.max(0, (veh.v + v1) / 2 * dt);
      veh.v = v1;
      if (veh.v < 0.5 && !veh.passedStop) veh.stoppedTime += dt;
      if (!veh.passedStop && veh.x >= APPROACH) veh.passedStop = true;
    }
    // exits and delay: delay = travel time - free-flow time at the class desired speed
    const keep: Vehicle[] = [];
    for (const veh of this.vehicles) {
      if (veh.x >= TOTAL) {
        const delay = Math.max(0, this.t - veh.born - TOTAL / veh.cls.v0);
        this.stats.exited++; this.stats.exitedPcu += veh.cls.pcu; this.stats.totalDelay += delay; this.stats.delays.push(delay);
        this.stats.exitedByArm[veh.arm]++; this.stats.delayByArm[veh.arm] += delay;
      } else keep.push(veh);
    }
    this.vehicles = keep;
    // queue sampling every second: vehicles before the stop line moving slower than 2 m/s
    this.sampleClock += dt;
    if (this.sampleClock >= 1) {
      this.sampleClock = 0;
      for (const arm of ARMS) {
        const q = this.vehicles.filter((v) => v.arm === arm && !v.passedStop && v.v < 2).length;
        this.stats.queueSamples[arm].push(q);
        this.stats.maxQueue[arm] = Math.max(this.stats.maxQueue[arm], q);
      }
    }
    this.stats.time = this.t;
  }

  run(seconds: number, dt = 0.1) { const n = Math.round(seconds / dt); for (let i = 0; i < n; i++) this.step(dt); }
}

export interface Summary {
  simMinutes: number; avgDelay: number; throughputVph: number; throughputPcuph: number; avgQueue: Record<ArmId, number>; maxQueue: Record<ArmId, number>; delayByArm: Record<ArmId, number>; exited: number;
}

export function summarize(sim: Simulation): Summary {
  const s = sim.stats;
  const hours = Math.max(1e-9, s.time / 3600);
  const avgQueue = Object.fromEntries(ARMS.map((a) => [a, s.queueSamples[a].length ? s.queueSamples[a].reduce((x, y) => x + y, 0) / s.queueSamples[a].length : 0])) as Record<ArmId, number>;
  const delayByArm = Object.fromEntries(ARMS.map((a) => [a, s.exitedByArm[a] ? s.delayByArm[a] / s.exitedByArm[a] : 0])) as Record<ArmId, number>;
  return { simMinutes: s.time / 60, avgDelay: s.exited ? s.totalDelay / s.exited : 0, throughputVph: s.exited / hours, throughputPcuph: s.exitedPcu / hours, avgQueue, maxQueue: { ...s.maxQueue }, delayByArm, exited: s.exited };
}

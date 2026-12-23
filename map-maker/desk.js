// GeoTIFF Map Maker: the desk. Shows one card at a time, opens the drawers, and keeps the bottom bar and the layer list in step with the engine.
import '../src/standalone/base.css';
import './style.css';
import { fillIcons, icon } from '../src/standalone/icons.js';
import { collectFile } from '../src/lib/handoff.ts';
import * as E from './engine.js';

const { $, hooks } = E;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PAPER = { A0: '841 × 1189', A1: '594 × 841', A2: '420 × 594', A3: '297 × 420', A4: '210 × 297' };
const BASE = { '': 'None', sat: 'Satellite', osm: 'OpenStreetMap', natgeo: 'Nat. Geographic', topo: 'Topographic', terrain: 'Terrain' };
const MODE = { stretch: 'Stretched', classified: 'Classes', unique: 'Unique values', single: 'Single symbol', rgb: 'RGB composite' };
const TOOL = { line: 'Line', poly: 'Polygon', rect: 'Rectangle', circle: 'Circle', marea: 'Measure area', mdist: 'Measure distance' };
let card = null;   // the open layer card: { v: study area?, layer }
let drawer = '';

/* ---------- selects drawn as tiles ---------- */
const mini = (draw, w, h) => { const c = document.createElement('canvas'), k = 3; c.width = w * k; c.height = h * k; c.style.width = `${w}px`; c.style.height = `${h}px`; const x = c.getContext('2d'); x.scale(k, k); draw(x); return c; };
const swatch = (css) => `<i class="sw-ramp" style="background:${css}"></i>`;
const TILES = {
  mode: { stretch: [swatch('linear-gradient(90deg,#ffe680,#e0701b,#4a1000)'), 'Stretch'], classified: [swatch('linear-gradient(90deg,#ffe680 25%,#fdb04a 25% 50%,#e0701b 50% 75%,#4a1000 75%)'), 'Classes'], unique: [swatch('linear-gradient(90deg,#5b8def 25%,#58b87a 25% 50%,#f0b429 50% 75%,#b86bd8 75%)'), 'Unique'], single: [swatch('#7fb2e5'), 'Single'], rgb: [swatch('linear-gradient(90deg,#e2574c 33%,#49a86b 33% 66%,#4a7fd6 66%)'), 'RGB'] },
  ctype: { hist: [icon('chart-column', 16), 'Hist'], bar: [icon('chart-column', 16), 'Bars'], pie: [icon('chart-pie', 16), 'Pie'], cum: [icon('chart-line', 16), 'Curve'], stats: [icon('table', 16), 'Stats'] },
  align: { left: [icon('align-left', 16), ''], center: [icon('align-center', 16), ''], right: [icon('align-right', 16), ''] },
  gtype: { dd: ['<small>73.05°E</small>', 'Degrees'], dms: ['<small>73°03′E</small>', 'DMS'], native: ['<small>320000</small>', 'File CRS'] },
  fmt: { png: [icon('image', 18), 'PNG'], jpg: [icon('image', 18), 'JPG'], pdf: [icon('file-text', 18), 'PDF'] },
  orient: { l: ['<i class="pg l"></i>', 'Landscape'], p: ['<i class="pg p"></i>', 'Portrait'] },
  layout: { s: ['<i class="lay"><u></u></i>', '1 frame'], h: ['<i class="lay h"><u></u><u></u></i>', 'Side by side'], v: ['<i class="lay v"><u></u><u></u></i>', 'Stacked'], q: ['<i class="lay q"><u></u><u></u><u></u><u></u></i>', '4 frames'] },
};
function face(kind, v, label) {
  if (kind === 'na') return mini((x) => E.drawNA(x, v, 2, 1, 26, '#000', false, '#fff'), 38, 48);
  if (kind === 'sb') return mini((x) => { x.font = '8px Arial'; E.drawSB(x, v, 0, 3, 92, 26, 64, 10000, 2.9, 'Scale 1:125,000', 'auto', '#000', false, '#fff'); }, 92, 32);
  const t = TILES[kind]?.[v];
  const d = document.createElement('span'); d.className = 'face'; d.innerHTML = t ? `${t[0]}${t[1] ? `<span>${t[1]}</span>` : ''}` : `<span>${esc(label)}</span>`;
  return d;
}
function tiles(sel) {
  const kind = sel.dataset.tiles;
  let box = sel.nextElementSibling?.classList.contains('tiles') ? sel.nextElementSibling : null;
  if (!box) {
    box = document.createElement('div'); box.className = `tiles k-${kind}`; box.setAttribute('role', 'group'); sel.hidden = true; sel.after(box);
    for (const o of sel.options) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.v = o.value; b.title = o.textContent; b.setAttribute('aria-label', o.textContent); b.append(face(kind, o.value, o.textContent));
      b.onclick = () => { sel.value = o.value; for (const n of ['input', 'change']) sel.dispatchEvent(new Event(n, { bubbles: true })); mark(sel, box); };
      box.append(b);
    }
  }
  mark(sel, box);
}
const mark = (sel, box) => box.querySelectorAll('button').forEach((b) => { const on = b.dataset.v === sel.value; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
/** Colour wells show their code, sliders show their value, marked selects become tiles. */
function dress(root) {
  root.querySelectorAll('select[data-tiles]').forEach(tiles);
  root.querySelectorAll('input[type=color], input[type=range]').forEach((i) => {
    const color = i.type === 'color', text = () => (color ? i.value.toUpperCase() : +i.max <= 1 ? `${Math.round(i.value * 100)}%` : (+i.value).toFixed(2));
    if (i.parentElement.classList.contains('val')) { i.nextElementSibling.textContent = text(); return; }
    const w = document.createElement('span'), o = document.createElement('output'); w.className = `val ${i.type}`; i.replaceWith(w); w.append(i, o); o.textContent = text();
    i.addEventListener('input', () => { o.textContent = text(); });
  });
}
for (const id of ['layers', 'vlayers', 'selp', 'fgrid']) new MutationObserver(() => { dress($(id)); show(); }).observe($(id), { childList: true });

/* ---------- one card and one drawer at a time ---------- */
function show() {
  const li = card && !card.v ? E.layers.indexOf(card.layer) : -1, vi = card?.v ? E.vlayers.indexOf(card.layer) : -1;
  document.querySelectorAll('#layers .lyr').forEach((c) => c.classList.toggle('on', +c.dataset.i === li));
  document.querySelectorAll('#vlayers .lyr').forEach((c) => c.classList.toggle('on', +c.dataset.vi === vi));
  document.querySelectorAll('#fgrid .lyr').forEach((c) => c.classList.toggle('on', +c.dataset.fi === E.af));
  document.querySelectorAll('#selp .lyr').forEach((c) => c.classList.add('on'));
  const pen = !!E.tool, right = pen || (!!$('selp').firstChild && (E.sel || E.selEl));
  $('pen').hidden = !pen; $('selp').hidden = pen;
  if (pen) { $('pen-t').textContent = TOOL[E.tool]; $('pen').classList.toggle('m', E.tool[0] === 'm'); }
  $('t-select').classList.toggle('on', !E.tool);
  $('desk').classList.toggle('has-left', li >= 0 || vi >= 0); $('desk').classList.toggle('has-right', !!right);
  $('desk').classList.toggle('has-drawer', !!drawer);
  document.querySelectorAll('.drawer').forEach((d) => { d.hidden = d.id !== `d-${drawer}`; });
  document.querySelectorAll('.cells [data-d]').forEach((b) => { b.classList.toggle('open', b.dataset.d === drawer); b.setAttribute('aria-expanded', b.dataset.d === drawer); });
  $('desk').style.setProperty('--dh', drawer ? `${$(`d-${drawer}`).offsetHeight}px` : '0px');
  $('desk').style.setProperty('--ar', E.dims()[0] / E.dims()[1]);
}
const narrow = matchMedia('(max-width: 900px)');
document.querySelectorAll('.cells [data-d]').forEach((b) => { b.onclick = () => { drawer = drawer === b.dataset.d ? '' : b.dataset.d; if (drawer && narrow.matches) { card = null; if (E.sel || E.selEl) E.clearSel(); } show(); bar(); }; });
document.querySelectorAll('[data-shut]').forEach((b) => { b.onclick = () => { drawer = ''; show(); }; });
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-close]'); if (!c) return;
  if (c.closest('.left')) { card = null; show(); stack(); } else if (c.closest('#pen')) E.setTool(E.tool); else E.clearSel();
  show();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !E.tool) { drawer = ''; card = null; show(); stack(); } });
$('t-select').onclick = () => { if (E.tool) E.setTool(E.tool); show(); };
$('addf2').onclick = () => $('addf').click();
document.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => $('files').click(); });

/* ---------- the layer list: each layer is a sheet lying on the desk ---------- */
function thumb(paint) {
  const c = document.createElement('canvas'); c.width = 216; c.height = 144; const x = c.getContext('2d'); x.fillStyle = '#2a2a30'; x.fillRect(0, 0, 216, 144); paint?.(x); return c;
}
function film(name, kind, paint, on, click) {
  const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('span');
  b.type = 'button'; b.className = on ? 'on' : ''; b.innerHTML = '<span class="film"></span>'; b.firstChild.append(thumb(paint)); t.className = 'nm'; t.innerHTML = `<b>${esc(name)}</b><small>${esc(kind)}</small>`; b.append(t); b.onclick = click; li.append(b); return li;
}
function rings(vl) { return (x) => { const [a, b, c, d] = vl.bbox, s = Math.min(180 / (c - a || 1), 110 / (d - b || 1)); x.translate(108 - ((a + c) / 2) * s, 72 + ((b + d) / 2) * s); x.beginPath(); vl.parts.slice(0, 400).forEach((q) => q.p.forEach((p, i) => (i ? x.lineTo(p[0] * s, -p[1] * s) : x.moveTo(p[0] * s, -p[1] * s)))); x.lineWidth = 3; x.strokeStyle = vl.style.stroke; x.stroke(); }; }
function stack() {
  const items = [], open = (v, layer) => () => { card = card?.layer === layer ? null : { v, layer }; if (narrow.matches) drawer = ''; show(); stack(); };
  E.vlayers.forEach((v) => items.push(film(v.name, v.fi < 0 ? 'All frames' : E.FR.length > 1 ? `Boundary, frame ${v.fi + 1}` : 'Boundary', rings(v), card?.layer === v, open(true, v))));
  E.layers.forEach((L) => { if (L.virtual) return; const f = E.fsel.indexOf(E.layers.indexOf(L)); items.push(film(L.name, `${MODE[L.sym.mode]}${E.FR.length > 1 && f >= 0 ? `, frame ${f + 1}` : ''}`, (x) => { const c = L.cache.c; if (c) { const k = Math.min(200 / c.width, 132 / c.height); x.drawImage(c, 108 - (c.width * k) / 2, 72 - (c.height * k) / 2, c.width * k, c.height * k); } }, card?.layer === L, open(false, L))); });
  if (E.bm) items.push(film(BASE[E.bm], 'Basemap', (x) => { x.fillStyle = { sat: '#56603f', osm: '#dfe3d6', natgeo: '#d9d0a8', topo: '#cfd9b8', terrain: '#c9bfa5' }[E.bm]; x.fillRect(0, 0, 216, 144); }, false, () => { drawer = 'base'; show(); }));
  $('lcount').textContent = items.length; $('stack').replaceChildren(...items);
  const none = !E.layers.length && !E.vlayers.length; $('empty').hidden = !none; $('desk').classList.toggle('is-empty', none);
}

/* ---------- bottom bar ---------- */
function bar() {
  const p = $('paper').value, land = $('orient').value === 'l', [W, H] = E.dims(), f = E.FR[E.af] ?? E.FR[0];
  $('c-sheet').textContent = `${p} ${land ? 'landscape' : 'portrait'}`; $('sheet-sub').textContent = `${$('c-sheet').textContent}, ${land ? PAPER[p].split(' × ').reverse().join(' × ') : PAPER[p]} mm`;
  $('c-frames').textContent = `${E.FR.length} frame${E.FR.length === 1 ? '' : 's'}`;
  $('c-view').textContent = E.scales[E.af] && E.layers[E.fsel[E.af]] ? `1:${E.scales[E.af].toLocaleString('en')}` : 'No map yet';
  const own = new Set(E.FR.map((x) => x.bm ?? E.bm)); $('c-base').textContent = own.size > 1 ? 'Per frame' : BASE[[...own][0] ?? E.bm];
  const g = (k) => (f ? E.gset(f, k) : ''); $('c-grid').textContent = !f || !g('on') ? 'Off' : `${g('iv') ? `${g('iv')} ` : ''}${{ dd: 'Lat/long', dms: 'Lat/long, DMS', native: 'File CRS' }[g('type')]}`;
  $('c-elem').textContent = `${['na', 'sb', 'leg'].filter((k) => $(k).checked).length} shown`;
  const dpi = Math.max(30, Math.round(+$('dpi').value || 300)), px = [W, H].map((m) => Math.round((m * dpi) / 25.4));
  $('c-export').textContent = `${$('fmt').value.toUpperCase()}, ${dpi} dpi`; $('out-px').textContent = `${px[0].toLocaleString('en')} × ${px[1].toLocaleString('en')} px`; $('out-mp').textContent = `${((px[0] * px[1]) / 1e6).toFixed(1)} megapixels`;
  $('exp-name').textContent = `${($('title').value || 'map').replace(/\W+/g, '_')}_${p}.${$('fmt').value}`;
  document.querySelectorAll('#dpis button').forEach((b) => b.classList.toggle('on', +b.textContent === dpi));
  $('ftabs').hidden = E.FR.length < 2;
  $('ftabs').replaceChildren(...E.FR.map((_, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = `Frame ${i + 1}`; b.className = i === E.af ? 'on' : ''; b.onclick = () => { E.setAF(i); show(); bar(); }; return b; }));
}
$('dpis').replaceChildren(...[72, 150, 300, 600, 1200, 2400].map((d) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d; b.onclick = () => { $('dpi').value = d; bar(); }; return b; }));

let toastT;
hooks.say = (m) => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, 6000); };
hooks.ask = (t, p) => new Promise((ok) => { $('ask-t').textContent = t; $('ask-p').textContent = p; const d = $('ask'); d.returnValue = 'no'; d.onclose = () => ok(d.returnValue === 'yes'); d.showModal(); });
hooks.drawn = () => { stack(); bar(); show(); };
document.addEventListener('input', () => setTimeout(bar));

/* ---------- files dropped on the page, or handed over by the FPro search ---------- */
const add = async (files) => { try { await E.loadFiles(files); } catch (e) { E.status(''); hooks.say(e.message); } };
addEventListener('dragover', (e) => { e.preventDefault(); $('desk').classList.add('over'); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('desk').classList.remove('over'); });
addEventListener('drop', (e) => { e.preventDefault(); $('desk').classList.remove('over'); if (e.dataTransfer.files.length) add([...e.dataTransfer.files]); });

fillIcons(); dress(document); stack(); bar(); show();
addEventListener('resize', show);
// Maps made by other FPro tools arrive with a title and class names.
collectFile().then(async (p) => {
  if (!p) return;
  if (p.style?.title) $('title').value = p.style.title; if (p.style?.subtitle) $('sub').value = p.style.subtitle;
  const maps = p.style?.classes ?? [], pick = (v) => { if ($('layout').value !== v) { $('layout').value = v; $('layout').dispatchEvent(new Event('change', { bubbles: true })); } };
  const two = maps.length === 2 ? 'h' : 's'; pick(two); await add(p.files);
  // Lines and points lie over every frame; only the study area cuts the map.
  E.vlayers.forEach((v) => { v.fi = -1; v.clip = v.clip && v.name.startsWith('Study_area'); }); pick(two);
  for (const c of p.style?.classes ?? []) {
    const L = E.layers.find((l) => l.name === c.file); if (!L) continue;
    const seen = new Set(L.sorted); L.sym.mode = 'unique'; L.sym.rows = c.rows.filter((r) => seen.has(r.val)).map((r) => ({ ...r })); L.sym.label = 'Land cover'; L.cache = {};
  }
  E.ui(); E.draw(); bar();
});

import { Download } from 'lucide-react';
import { ToolPage } from '../../components/ToolPage';
import { NumberField } from '../../components/InputField';
import { download } from '../../components/FileDrop';
import { usePersisted } from '../../lib/storage';

const lisp = (marla: number) => `;; FPro planner's toolkit for AutoCAD (AutoLISP). Load with APPLOAD.
;; Drawing units must be feet. Marla = ${marla} sq ft, kanal = 20 marla, acre = 43,560 sq ft.
;; FPAREA  - pick closed polylines, writes area (sq ft, marla, kanal) as text at their centre.
;; FPSTAT  - area statement: total closed-polyline area per layer, printed to the command line.

(defun fp:area (e) (vla-get-area (vlax-ename->vla-object e)))
(defun fp:ctr (e / mn mx) (vla-getboundingbox (vlax-ename->vla-object e) 'mn 'mx)
  (mapcar '(lambda (a b) (/ (+ a b) 2.0)) (vlax-safearray->list mn) (vlax-safearray->list mx)))

(defun c:FPAREA (/ ss i e a h)
  (vl-load-com)
  (setq h (getreal "\\nText height <2.5>: ")) (if (not h) (setq h 2.5))
  (if (setq ss (ssget '((0 . "LWPOLYLINE") (70 . 1))))
    (repeat (setq i (sslength ss))
      (setq e (ssname ss (setq i (1- i))) a (fp:area e))
      (entmake (list '(0 . "MTEXT") '(100 . "AcDbEntity") '(100 . "AcDbMText") (cons 10 (fp:ctr e)) (cons 40 h) '(71 . 5)
        (cons 1 (strcat (rtos a 2 0) " sft\\\\P" (rtos (/ a ${marla}.0) 2 2) " M\\\\P" (rtos (/ a ${marla * 20}.0) 2 3) " K"))))))
  (princ))

(defun c:FPSTAT (/ ss i e l a lst tot)
  (vl-load-com)
  (setq lst nil tot 0.0)
  (if (setq ss (ssget "_X" '((0 . "LWPOLYLINE") (70 . 1))))
    (repeat (setq i (sslength ss))
      (setq e (ssname ss (setq i (1- i))) l (cdr (assoc 8 (entget e))) a (fp:area e) tot (+ tot a))
      (if (assoc l lst) (setq lst (subst (cons l (+ a (cdr (assoc l lst)))) (assoc l lst) lst)) (setq lst (cons (cons l a) lst)))))
  (princ "\\nLayer | sq ft | kanal | %")
  (foreach p lst (princ (strcat "\\n" (car p) " | " (rtos (cdr p) 2 0) " | " (rtos (/ (cdr p) ${marla * 20}.0) 2 2) " | " (rtos (* 100 (/ (cdr p) tot)) 2 2))))
  (princ (strcat "\\nTotal | " (rtos tot 2 0) " | " (rtos (/ tot ${marla * 20}.0) 2 2)))
  (princ))
(princ "\\nFPro loaded: FPAREA, FPSTAT")
(princ)
`;

const pyqgis = (marla: number) => `# FPro area statement for QGIS (run in the Python console or as a script).
# Select a polygon layer in a projected CRS in metres (e.g. UTM 43N, EPSG:32643).
# Adds AREA_SQFT, AREA_MARLA, AREA_KANAL fields and prints an area statement by FIELD.
from qgis.core import QgsProject, QgsField, edit
from qgis.PyQt.QtCore import QVariant
from qgis.utils import iface

FIELD = 'LANDUSE'      # attribute holding the land use name or code
MARLA_SQFT = ${marla}       # marla used for the statement
layer = iface.activeLayer()
assert layer.crs().mapUnits() == 0, 'Reproject the layer to a metre-based CRS first'
for name in ('AREA_SQFT', 'AREA_MARLA', 'AREA_KANAL'):
    if layer.fields().indexOf(name) < 0:
        layer.dataProvider().addAttributes([QgsField(name, QVariant.Double)])
layer.updateFields()
totals, grand = {}, 0.0
with edit(layer):
    for f in layer.getFeatures():
        sqft = f.geometry().area() * 10.7639104
        f['AREA_SQFT'] = round(sqft, 1)
        f['AREA_MARLA'] = round(sqft / MARLA_SQFT, 2)
        f['AREA_KANAL'] = round(sqft / (MARLA_SQFT * 20), 3)
        layer.updateFeature(f)
        key = f[FIELD] if FIELD in f.fields().names() else 'all'
        totals[key] = totals.get(key, 0) + sqft
        grand += sqft
print('Land use | kanal | acres | %')
for k, v in sorted(totals.items(), key=lambda x: -x[1]):
    print(f'{k} | {v / (MARLA_SQFT * 20):.2f} | {v / 43560:.3f} | {100 * v / grand:.2f}')
print(f'Total | {grand / (MARLA_SQFT * 20):.2f} | {grand / 43560:.3f} | 100')
`;

const pyt = (ratio: number) => `# -*- coding: utf-8 -*-
# FPro parcel checks for ArcGIS Pro (Python toolbox). Add with Catalog > Toolboxes > Add Toolbox.
# Flags LANDLOCKED parcels (no edge on the outer boundary of the parcel layer)
# and NARROW parcels (short side / long side of the minimum bounding rectangle below a threshold).
import arcpy

class Toolbox(object):
    def __init__(self):
        self.label = 'FPro planning tools'
        self.alias = 'fpro'
        self.tools = [ParcelCheck]

class ParcelCheck(object):
    def __init__(self):
        self.label = 'Parcel check (landlocked, narrow)'
    def getParameterInfo(self):
        p0 = arcpy.Parameter(displayName='Parcel layer', name='parcels', datatype='GPFeatureLayer', parameterType='Required', direction='Input')
        p1 = arcpy.Parameter(displayName='Narrow ratio', name='ratio', datatype='GPDouble', parameterType='Required', direction='Input')
        p1.value = ${ratio}
        return [p0, p1]
    def execute(self, params, messages):
        fc, ratio = params[0].valueAsText, float(params[1].value)
        for name, t in (('LANDLOCKED', 'SHORT'), ('NARROW', 'SHORT'), ('MBR_RATIO', 'DOUBLE')):
            if name not in [f.name for f in arcpy.ListFields(fc)]:
                arcpy.management.AddField(fc, name, t)
        outer = arcpy.management.Dissolve(fc, 'memory/fp_outer')
        outer_line = arcpy.management.PolygonToLine(outer, 'memory/fp_outer_line')
        touching = set()
        lyr = arcpy.management.MakeFeatureLayer(fc, 'fp_lyr')
        arcpy.management.SelectLayerByLocation(lyr, 'SHARE_A_LINE_SEGMENT_WITH', outer_line)
        oid = arcpy.Describe(fc).OIDFieldName
        with arcpy.da.SearchCursor(lyr, [oid]) as cur:
            for r in cur: touching.add(r[0])
        mbr = arcpy.management.MinimumBoundingGeometry(fc, 'memory/fp_mbr', 'RECTANGLE_BY_WIDTH', 'NONE', None, 'MBG_FIELDS')
        ratios = {}
        with arcpy.da.SearchCursor(mbr, ['ORIG_FID', 'MBG_Width', 'MBG_Length']) as cur:
            for fid, w, l in cur: ratios[fid] = (w / l) if l else 1
        with arcpy.da.UpdateCursor(fc, [oid, 'LANDLOCKED', 'NARROW', 'MBR_RATIO']) as cur:
            for row in cur:
                r = ratios.get(row[0], 1)
                cur.updateRow([row[0], 0 if row[0] in touching else 1, 1 if r < ratio else 0, r])
        messages.addMessage('FPro parcel check done.')
`;

export default function GisScripts() {
  const [s, set] = usePersisted('gis-scripts', { marla: '225', ratio: '0.2' });
  const marla = Number(s.marla) || 225, ratio = Number(s.ratio) || 0.2;
  const items = [
    { n: 'AutoCAD planner toolkit', f: 'fpro-planner.lsp', d: 'FPAREA labels closed polylines with sq ft, marla and kanal. FPSTAT prints an area statement by layer.', body: lisp(marla) },
    { n: 'QGIS area statement', f: 'fpro_area_statement.py', d: 'Adds area fields in sq ft, marla and kanal to a polygon layer and prints a land use area statement.', body: pyqgis(marla) },
    { n: 'ArcGIS Pro parcel checks', f: 'FPro.pyt', d: 'Python toolbox that flags landlocked and narrow parcels, the same checks as the Parcel Checker tool.', body: pyt(ratio) },
  ];
  return (
    <ToolPage id="gis-scripts"
      intro="Ready-made scripts that bring FPro's planning calculations into AutoCAD, QGIS and ArcGIS Pro. They are generated here with your marla size and thresholds, downloaded as plain text files, and run inside the desktop software you already use."
      inputs={<>
        <NumberField label="Marla" unit="sq ft" value={s.marla} onChange={(v) => set({ ...s, marla: v })} help="225 (LDA) or 272.25 (revenue)" />
        <NumberField label="Narrow parcel ratio" unit="ratio" value={s.ratio} onChange={(v) => set({ ...s, ratio: v })} />
        <p className="text-xs leading-5 text-slate-500">Read a script before running it. They only measure and label; none delete or move geometry.</p>
      </>}
      result={<div className="space-y-4">
        {items.map((it) => (
          <section key={it.f} className="rounded-2xl border border-navy-950/[0.08] bg-white">
            <div className="flex flex-wrap items-center gap-3 border-b border-navy-950/[0.08] px-5 py-4">
              <div><div className="text-sm font-medium text-navy-950">{it.n}</div><div className="mt-0.5 text-sm text-slate-600">{it.d}</div></div>
              <button type="button" onClick={() => download(it.f, it.body)} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg bg-navy-950 px-3 text-sm text-paper"><Download size={15} strokeWidth={1.5} /> {it.f}</button>
            </div>
            <pre className="max-h-64 overflow-auto px-5 py-4 font-mono text-[11px] leading-5 text-slate-600">{it.body}</pre>
          </section>
        ))}
      </div>}
    />
  );
}

// GeoTIFF Map Maker: the mapping engine. Ported from the owner's single-file tool; only the panel markup, the messages and
// the library loading changed. The desk around it (layers, drawers, cards) is in desk.js.
import * as GeoTIFF from 'geotiff';
import proj4 from 'proj4';
import shpjs, { parseShp, parseDbf } from 'shpjs';
const shp = Object.assign(b => shpjs(b), { parseShp, parseDbf });
/** Set by desk.js: called after the sheet or a card is drawn again. */
export const hooks = { drawn() {}, say(m) { console.warn(m); }, ask: async () => true };
export const scales = {};
export const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const PAPER={A0:[841,1189],A1:[594,841],A2:[420,594],A3:[297,420],A4:[210,297]};
const RAMPS={
'Yellow to Dark Red':['#ffe680','#fdb04a','#e0701b','#a0300c','#4a1000'],
'Light Green to Dark Green':['#e5f5e0','#a1d99b','#31a354','#00441b'],
'Green to Blue':['#a6e07a','#26c48a','#0a7fb0','#08306b'],
'Yellow to Green to Blue':['#ffffb2','#7fcdbb','#2c7fb8','#253494'],
'Spectrum - Full Bright':['#ff0000','#ffff00','#00ff00','#00ffff','#0000ff','#ff00ff'],
'Spectrum - Full Light':['#ff9999','#ffff99','#99ff99','#99ffff','#9999ff','#ff99ff'],
'Red to Green':['#d7191c','#fdae61','#ffffbf','#a6d96a','#1a9641'],
'Temperature':['#2c7bb6','#abd9e9','#ffffbf','#fdae61','#d7191c'],
'Precipitation':['#8c510a','#dfc27d','#f6e8c3','#80cdc1','#01665e'],
'Elevation #1':['#336633','#99cc66','#f2e6b1','#b48a5c','#ffffff'],
'Elevation #2':['#2b83ba','#abdda4','#ffffbf','#fdae61','#8c510a','#ffffff'],
'Light to Dark Blue':['#f7fbff','#9ecae1','#2171b5','#08306b'],
'Light to Dark Purple':['#fcfbfd','#bcbddc','#756bb1','#3f007d'],
'Light to Dark Orange':['#fff5eb','#fdae6b','#e6550d','#7f2704'],
'Pink to Dark Red':['#fde0dd','#fa9fb5','#c51b8a','#49006a'],
'Cyan to Purple':['#00ffff','#3399ff','#6633cc','#990099'],
'Viridis':['#440154','#3b528b','#21908d','#5dc863','#fde725'],
'Heat':['#000000','#b30000','#ff8c00','#ffff66','#ffffff'],
'Pastel':['#fbb4ae','#b3cde3','#ccebc5','#decbe4','#fed9a6','#ffffcc','#e5d8bd'],
'Black to White':['#000000','#ffffff'],
'White to Black':['#ffffff','#000000']};
const hx=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
const rampAt=(n,t)=>{const c=RAMPS[n].map(hx),p=Math.max(0,Math.min(1,t))*(c.length-1),q=Math.min(Math.floor(p),c.length-2),f=p-q;
 return'#'+[0,1,2].map(j=>Math.round(c[q][j]+(c[q+1][j]-c[q][j])*f).toString(16).padStart(2,'0')).join('')};
const grad=(n,inv)=>`linear-gradient(90deg,${(inv?[...RAMPS[n]].reverse():RAMPS[n]).join(',')})`;
const LUTS={};const lut=(n,inv)=>{const k=n+inv;if(!LUTS[k]){const L=new Uint8Array(768);for(let i=0;i<256;i++)L.set(hx(rampAt(n,inv?1-i/255:i/255)),i*3);LUTS[k]=L}return LUTS[k]};
let guides=[],selEl=null,esz={},EP={},lastPt=[0,0],wins=[],af=0,view={},bm='',meas=[],tool='',draft=null,FR=[],custom=false,objs=[],sel=null,rects=[];
let layers=[],fsel=[0,1,2,3],seq=0,tmr,pos={},hits=[],drag=null;
const status=t=>{$('st').textContent=t;$('st').hidden=!t};
const fmtV=v=>+(+v).toPrecision(4)+'';
const nice=v=>{const p=10**Math.floor(Math.log10(v)),f=v/p;return(f<1.5?1:f<3?2:f<7?5:10)*p};

/* ---------- raster loading ---------- */
let _pool=null;
const getPool=()=>{if(_pool===null){try{_pool=new GeoTIFF.Pool()}catch(e){_pool=false}}return _pool||undefined};
async function decode(im,opts){const pool=getPool();try{return await im.readRasters(pool?{...opts,pool}:opts)}catch(e){if(!pool)throw e;_pool=false;return await im.readRasters(opts)}}
function nearest(src,sw,sh,w,h){if(w==sw&&h==sh)return src;const o=new src.constructor(w*h),xm=new Int32Array(w);
 for(let x=0;x<w;x++)xm[x]=Math.min(sw-1,Math.floor((x+.5)*sw/w));
 for(let y=0;y<h;y++){const sy=Math.min(sh-1,Math.floor((y+.5)*sh/h))*sw,oy=y*w;for(let x=0;x<w;x++)o[oy+x]=src[sy+xm[x]]}return o}
async function readBands(L,maxPx,samples){
 const s=Math.min(1,maxPx/Math.max(L.w,L.h),Math.sqrt(1.2e8/(L.w*L.h))),w=Math.max(1,Math.round(L.w*s)),h=Math.max(1,Math.round(L.h*s)),W=L.work;
 if(W&&w<=W.w&&h<=W.h&&samples.every(i=>W.r[i]))return{r:samples.map(i=>nearest(W.r[i],W.w,W.h,w,h)),w,h};
 let im=L.img;if(L.ovs)for(const o of L.ovs){if(o.w>=w&&o.h>=h){im=o.img;break}}
 return{r:await decode(im,{width:w,height:h,samples,resampleMethod:'nearest'}),w,h}}

/* ---------- CRS to lat/long ---------- */
const KD={3106:'+proj=tmerc +lat_0=0 +lon_0=90 +k=0.9996 +x_0=500000 +y_0=-2000000 +a=6377276.345 +b=6356075.41314024 +towgs84=283.7,735.9,261.1,0,0,0,0 +units=m +no_defs',
 31370:'+proj=lcc +lat_1=51.16666723333333 +lat_2=49.8333339 +lat_0=90 +lon_0=4.367486666666666 +x_0=150000.013 +y_0=5400088.438 +ellps=intl +towgs84=-106.869,52.2978,-103.724,0.3366,-0.457,1.8422,-1.2747 +units=m +no_defs',
 27700:'+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +towgs84=446.448,-125.157,542.06,0.15,0.247,0.842,-20.489 +units=m +no_defs',
 3035:'+proj=laea +lat_0=52 +lon_0=10 +x_0=4321000 +y_0=3210000 +ellps=GRS80 +units=m +no_defs'};
function knownDef(c){c=+c;
 if([4326,4269,4283].includes(c))return'+proj=longlat +datum=WGS84 +no_defs';
 if(c==3857||c==900913)return'+proj=merc +a=6378137 +b=6378137 +lat_ts=0 +lon_0=0 +x_0=0 +y_0=0 +k=1 +units=m +nadgrids=@null +wktext +no_defs';
 if(c>=32601&&c<=32660)return`+proj=utm +zone=${c-32600} +datum=WGS84 +units=m +no_defs`;
 if(c>=32701&&c<=32760)return`+proj=utm +zone=${c-32700} +south +datum=WGS84 +units=m +no_defs`;
 if(c>=26901&&c<=26923)return`+proj=utm +zone=${c-26900} +datum=NAD83 +units=m +no_defs`;
 if(c>=25828&&c<=25838)return`+proj=utm +zone=${c-25800} +ellps=GRS80 +units=m +no_defs`;
 return KD[c]}
function setProj(L,def){
 try{const c=proj4(def,'WGS84');L.fwd=p=>c.forward(p);L.inv=p=>c.inverse(p);const bb=L.bb,pts=[];
  for(let t=0;t<=20;t++){const a=t/20;pts.push([bb[0]+(bb[2]-bb[0])*a,bb[1]],[bb[0]+(bb[2]-bb[0])*a,bb[3]],[bb[0],bb[1]+(bb[3]-bb[1])*a],[bb[2],bb[1]+(bb[3]-bb[1])*a])}
  const q=pts.map(L.fwd).filter(p=>isFinite(p[0])&&isFinite(p[1]));if(!q.length)throw 0;
  L.ll=[Math.min(...q.map(p=>p[0])),Math.min(...q.map(p=>p[1])),Math.max(...q.map(p=>p[0])),Math.max(...q.map(p=>p[1]))];L.projNote='Lat/Long conversion ready.';return true}
 catch(e){L.fwd=L.inv=null;L.projNote='This CRS definition could not be used.';return false}}
async function resolveCRS(L,code,geo,ref){
 L.fwd=L.inv=null;L.projNote='';if(!ref){L.projNote='File has no georeference.';return}
 if(geo){L.fwd=L.inv=p=>p;L.ll=[...L.bb];L.projNote='Geographic CRS, coordinates are already lat/long.';return}
 let def=code?knownDef(code):null;
 if(!def&&code){try{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),3500),r=await fetch('https://epsg.io/'+code+'.proj4',{signal:ac.signal});clearTimeout(tm);if(r.ok)def=(await r.text()).trim()}catch(e){}}
 if(def)setProj(L,def);else L.projNote='Lat/Long unavailable: enter an EPSG code or PROJ string below.'}

async function addFile(f){
 status('Reading '+f.name+'…');
 const tiff=await GeoTIFF.fromBlob(f),img=await tiff.getImage(),k=img.getGeoKeys()||{};
 let bb,ref=true;try{bb=img.getBoundingBox()}catch(e){bb=[0,0,img.getWidth(),img.getHeight()];ref=false}
 const P=k.ProjectedCSTypeGeoKey,G=k.GeographicTypeGeoKey,ep=(P&&P!=32767)?P:(!P&&G&&G!=32767?G:null),nb=img.getSamplesPerPixel();
 const L={name:f.name.replace(/\.tiff?$/i,''),img,w:img.getWidth(),h:img.getHeight(),bb,nb,nd:img.getGDALNoData(),cache:{},
  geo:!P&&!!G,crs:!ref?'No georeference (pixel units)':ep?'EPSG:'+ep:(k.ProjectedCitationGeoKey||k.GTCitationGeoKey||'Unknown CRS')};
 L.ep=ep;L.crsP=resolveCRS(L,ep,L.geo,ref);L.ol={on:false,name:'Boundary',color:'#000000',w:.5,type:'footprint',leg:true};
 L.ref=ref;L.nd0=L.nd;L.ovs=[];
 try{const cnt=await tiff.getImageCount();for(let i=1;i<cnt;i++){const im=await tiff.getImage(i),sf=im.fileDirectory&&im.fileDirectory.hasTag('NewSubfileType')?im.fileDirectory.getValue('NewSubfileType'):0;if((sf&1)&&!(sf&4)&&im.getSamplesPerPixel()==nb&&im.getWidth()<L.w)L.ovs.push({img:im,w:im.getWidth(),h:im.getHeight()})}L.ovs.sort((a,b)=>a.w-b.w)}catch(e){L.ovs=[]}
 const smp=nb>=3?[0,1,2]:[0],mx=Math.max(L.w,L.h),wpx=Math.round(mx*Math.min(1,3000/mx,Math.sqrt(9e6/(smp.length*L.w*L.h))));
 const wk=await readBands(L,wpx,smp);L.work={w:wk.w,h:wk.h,r:{}};smp.forEach((b,i)=>L.work.r[b]=wk.r[i]);
 const{r,w:sw,h:sh}=await readBands(L,800,smp);L.sw=sw;L.sh=sh;
 if(nb<3){const A=r[0],cs=[A[0],A[sw-1],A[(sh-1)*sw],A[sh*sw-1]];
  if(cs.every(v=>isFinite(v)&&v===cs[0])&&cs[0]!==L.nd){let c=0;for(let i=0;i<A.length;i++)if(A[i]===cs[0])c++;if(c/A.length>=.03){L.nd=cs[0];L.bgAuto=true}}}
 const a=Float32Array.from(r[0]).filter(v=>isFinite(v)&&v!==L.nd).sort(),n=a.length;
 L.sorted=a;L.dmin=a[0];L.dmax=a[n-1];
 const s={mode:nb>=3?'rgb':'stretch',ramp:'Yellow to Dark Red',inv:false,n:5,method:'equal',color:'#7fb2e5',label:L.name,rows:[]};
 if(nb>=3&&L.dmax<=255){s.min=0;s.max=255}
 else{s.min=a[Math.floor(n*.02)];s.max=a[Math.floor(n*.98)];if(!(s.max>s.min)){s.min=L.dmin;s.max=L.dmax}}
 L.sym=s;return L}

async function restat(L){const nb3=L.nb>=3,{r}=await readBands(L,1024,nb3?[0,1,2]:[0]),a=Float32Array.from(r[0]).filter(v=>isFinite(v)&&v!==L.nd).sort(),n=a.length;
 L.sorted=a;L.dmin=a[0];L.dmax=a[n-1];
 if(!nb3&&n){const s=L.sym;s.min=a[Math.floor(n*.02)];s.max=a[Math.floor(n*.98)];if(!(s.max>s.min)){s.min=L.dmin;s.max=L.dmax}if(['classified','unique'].includes(s.mode))buildRows(L)}
 L.fp=null;L.cache={}}
function buildRows(L){
 const s=L.sym,a=L.sorted,n=a.length;
 if(s.mode=='classified'){
  const N=Math.max(1,Math.min(20,s.n|0)),br=[];
  for(let i=0;i<=N;i++)br.push(s.method=='quantile'?a[Math.floor(i/N*(n-1))]:L.dmin+(L.dmax-L.dmin)*i/N);
  s.rows=Array.from({length:N},(_,i)=>({lo:br[i],hi:br[i+1],color:rampAt(s.ramp,N==1?.5:i/(N-1)),label:`${fmtV(br[i])} - ${fmtV(br[i+1])}`}))}
 else if(s.mode=='unique'){
  const u=[];for(let i=0;i<n;i++)if(!i||a[i]!==a[i-1])u.push(a[i]);
  const v=u.slice(0,100);s.capped=u.length>100;
  s.rows=v.map((x,i)=>({val:x,color:rampAt(s.ramp,v.length==1?.5:i/(v.length-1)),label:fmtV(x)}))}}
const recolor=L=>{const r=L.sym.rows;r.forEach((o,i)=>o.color=rampAt(L.sym.ramp,r.length==1?.5:i/(r.length-1)))};

async function getCanvas(L,maxPx){
 if(L.virtual){if(!L.vc){L.vc=document.createElement('canvas');L.vc.width=L.vc.height=1}return L.vc}
 const s=L.sym,sk=JSON.stringify(s),cap=Math.round(Math.max(L.w,L.h)*Math.min(1,Math.sqrt(1.2e8/(L.w*L.h)))),need=Math.min(maxPx,cap);if(L.cache.sk===sk&&L.cache.px>=need-1)return L.cache.c;
 const rgb=s.mode=='rgb',reqPx=Math.min(cap,Math.pow(2,Math.ceil(Math.log2(Math.max(need,256))))),{r,w,h}=await readBands(L,reqPx,rgb?[0,1,2]:[0]),c=document.createElement('canvas');
 c.width=w;c.height=h;const x=c.getContext('2d'),d=x.createImageData(w,h),o=d.data,rg=(s.max-s.min)||1,nd=L.nd,cl=v=>v<0?0:v>255?255:v;
 const T=lut(s.ramp,s.inv),rows=s.rows,cols=rows.map(q=>hx(q.color)),last=rows.length-1,one=hx(s.color||'#7fb2e5');
 const mp=s.mode=='unique'?new Map(rows.map((q,i)=>[q.val,i])):null;
 for(let i=0,n=w*h;i<n;i++){let R=0,G=0,B=0,A=255;const v=r[0][i],bad=!isFinite(v)||v===nd;
  if(rgb){R=cl((v-s.min)/rg*255);G=cl((r[1][i]-s.min)/rg*255);B=cl((r[2][i]-s.min)/rg*255);if(v===nd&&r[1][i]===nd&&r[2][i]===nd)A=0}
  else if(bad)A=0;
  else if(s.mode=='stretch'){const t=Math.round(cl((v-s.min)/rg*255));R=T[t*3];G=T[t*3+1];B=T[t*3+2]}
  else if(s.mode=='single'){[R,G,B]=one}
  else if(s.mode=='classified'){let k=0;while(k<last&&v>rows[k].hi)k++;if(last<0)A=0;else[R,G,B]=cols[k]}
  else{const k=mp.get(v);if(k===undefined)A=0;else[R,G,B]=cols[k]}
  const p=i*4;o[p]=R;o[p+1]=G;o[p+2]=B;o[p+3]=A}
 x.putImageData(d,0,0);L.cache={sk,px:Math.max(w,h),c};return c}

/* ---------- shapefiles (study area) ---------- */
let vlayers=[];
const extOf=n=>n.split('.').pop().toLowerCase();
function toParts(feats){const parts=[];
 feats.forEach((f,fi)=>{const g=f.geometry;if(!g||!g.coordinates)return;const C=g.coordinates;
  if(g.type=='Polygon')C.forEach((r,ri)=>parts.push({t:'ring',p:r,f:fi,h:ri>0}));
  else if(g.type=='MultiPolygon')C.forEach(pg=>pg.forEach((r,ri)=>parts.push({t:'ring',p:r,f:fi,h:ri>0})));
  else if(g.type=='LineString')parts.push({t:'line',p:C,f:fi});
  else if(g.type=='MultiLineString')C.forEach(l=>parts.push({t:'line',p:l,f:fi}));
  else if(g.type=='Point')parts.push({t:'pt',p:[C],f:fi});
  else if(g.type=='MultiPoint')C.forEach(c=>parts.push({t:'pt',p:[c],f:fi}))});
 parts.forEach(q=>{q.p=q.p.map(c=>[c[0],c[1]])});return parts}
function ringArea(r,native){let a=0;const rd=Math.PI/180,R=6371008.8;
 for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=native?p[0]*q[1]-q[0]*p[1]:(q[0]-p[0])*rd*(2+Math.sin(p[1]*rd)+Math.sin(q[1]*rd))}
 return native?Math.abs(a)/2:Math.abs(a)*R*R/2}
async function addVector(g,base){
 if(typeof shp==='undefined')throw new Error('The shapefile reader could not be loaded (internet is needed once).');
 let feats=[],name=base;
 if(g.zip){const r=await shp(await g.zip.arrayBuffer());(Array.isArray(r)?r:[r]).forEach(fc=>feats.push(...fc.features))}
 else{if(!g.shp)throw new Error('The .shp file is missing. Select the .shp together with its .dbf and .prj files.');
  const buf=await g.shp.arrayBuffer(),prj=g.prj?await g.prj.text():undefined;let geoms;
  try{geoms=shp.parseShp(buf,prj)}catch(e){geoms=shp.parseShp(buf)}
  const rows=g.dbf?shp.parseDbf(await g.dbf.arrayBuffer(),g.cpg?await g.cpg.text():undefined):[];
  feats=geoms.map((gm,i)=>({type:'Feature',geometry:gm,properties:rows[i]||{}}))}
 const parts=toParts(feats);if(!parts.length)throw new Error('No usable geometry found in this shapefile.');
 let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;parts.forEach(q=>q.p.forEach(c=>{x0=Math.min(x0,c[0]);x1=Math.max(x1,c[0]);y0=Math.min(y0,c[1]);y1=Math.max(y1,c[1])}));
 const native=Math.max(Math.abs(x0),Math.abs(x1))>180||Math.max(Math.abs(y0),Math.abs(y1))>90;
 const cent=[];parts.forEach(q=>{if(q.t=='pt'||cent[q.f]&&q.t=='ring'&&q.h)return;let a=1/0,b=1/0,c=-1/0,d=-1/0;q.p.forEach(p=>{a=Math.min(a,p[0]);c=Math.max(c,p[0]);b=Math.min(b,p[1]);d=Math.max(d,p[1])});
  const ar=(c-a)*(d-b);if(!cent[q.f]||ar>cent[q.f].ar)cent[q.f]={ar,c:[(a+c)/2,(b+d)/2]}});
 parts.forEach(q=>{if(q.t=='pt'&&!cent[q.f])cent[q.f]={ar:0,c:q.p[0]}});
 let area=0;parts.forEach(q=>{if(q.t=='ring'){const a=ringArea(q.p,native);area+=q.h?-a:a}});
 const vl={name,parts,bbox:[x0,y0,x1,y1],native,cent:cent.map(c=>c&&c.c),props:feats.map(f=>f.properties||{}),fields:Object.keys((feats[0]&&feats[0].properties)||{}),nf:feats.length,areaKm2:area/1e6,
  rings:parts.some(q=>q.t=='ring'),show:true,legend:true,clip:parts.some(q=>q.t=='ring'),labelField:'',style:{stroke:'#d62828',w:.7,fill:false,fcol:'#ffd166',fop:.25,dash:'solid',lsize:8}};
 const used=new Set(vlayers.map(v=>v.fi));let f=0;while(used.has(f))f++;vl.fi=f;vlayers.push(vl);ensureFrames(f+1);
 if(layers.filter(L=>!L.virtual).length<=f){const L=mkVirtual(vl);vl.vL=L;layers.push(L);fsel[f]=layers.length-1}
 if(!custom)syncLayout()}
function ensureFrames(n){if(FR.length>=n)return;
 if(!custom&&n<=4){$('layout').value=n<=1?'s':n==2?'h':'q';syncLayout()}
 else{custom=true;while(FR.length<n){const k=FR.length;FR.push(newFR(.08+.06*(k%5),.12+.06*(k%5),.4,.4))}}}
function mkVirtual(vl){const b=vl.bbox,px=(b[2]-b[0]||1)*.04,py=(b[3]-b[1]||1)*.04,bb=[b[0]-px,b[1]-py,b[2]+px,b[3]+py];
 const L={virtual:true,name:vl.name,bb,w:1,h:1,nb:1,nd:null,cache:{},geo:!vl.native,crs:vl.native?'Unknown CRS (shapefile units)':'EPSG:4326',ref:true,projNote:'Study-area view',
  ol:{on:false,name:'Boundary',color:'#000000',w:.5,type:'extent',leg:false},sym:{mode:'single',ramp:'Viridis',inv:false,min:0,max:1,n:5,method:'equal',color:'#ffffff',label:'',rows:[]}};
 if(!vl.native){L.fwd=L.inv=p=>p;L.ll=[...bb]}return L}
function vParts(vl,L){if(vl.native)return vl.parts;if(!L.inv)return[];if(vl.pc&&vl.pc.L===L)return vl.pc.p;
 const p=vl.parts.map(q=>({t:q.t,h:q.h,f:q.f,p:q.p.map(c=>L.inv([c[0],c[1]]))}));vl.pc={L,p};return p}
function trace(x,p,PX,PY,tol){const n=p.length;let lx=0,ly=0;for(let i=0;i<n;i++){const X=PX(p[i][0]),Y=PY(p[i][1]);
 if(i==0){x.moveTo(X,Y);lx=X;ly=Y}else if(i==n-1||Math.abs(X-lx)+Math.abs(Y-ly)>=tol){x.lineTo(X,Y);lx=X;ly=Y}}}
function drawVec(x,L,PX,PY,u,fi){
 vlayers.forEach(vl=>{if(!vl.show||!(vl.native||L.inv)||(vl.fi>=0&&vl.fi!=fi))return;const P=vParts(vl,L),st=vl.style,w=st.w*u;
  x.save();x.lineJoin='round';x.lineCap='round';x.strokeStyle=st.stroke;x.lineWidth=w;x.setLineDash(st.dash=='dash'?[w*4,w*2.5]:st.dash=='dot'?[w,w*2]:[]);
  const path=t=>{x.beginPath();P.forEach(q=>{if(q.t!=t)return;trace(x,q.p,PX,PY,.03*u);if(t=='ring')x.closePath()})};
  path('ring');if(st.fill){x.globalAlpha=st.fop;x.fillStyle=st.fcol;x.fill('evenodd');x.globalAlpha=1}x.stroke();
  path('line');x.stroke();
  x.fillStyle=st.stroke;P.forEach(q=>{if(q.t=='pt'){x.beginPath();x.arc(PX(q.p[0][0]),PY(q.p[0][1]),w*1.6,0,7);x.fill()}});
  if(vl.labelField){const fs=st.lsize*.3528;x.setLineDash([]);x.font=`bold ${fs}px ${FAM}`;x.textAlign='center';x.textBaseline='middle';
   vl.cent.forEach((c,fi)=>{if(!c)return;const v=vl.props[fi]&&vl.props[fi][vl.labelField];if(v==null||v==='')return;const q=vl.native?c:L.inv(c),X=PX(q[0]),Y=PY(q[1]);
    x.strokeStyle='#fff';x.lineWidth=fs*.3;x.strokeText(String(v),X,Y);x.fillStyle='#111';x.fillText(String(v),X,Y)})}
  x.restore()})}
function zoomToVec(vl){const w=wins.find(w=>w.fi==vl.fi)||actW();if(!w)return;const L=layers[fsel[w.fi]];if(!L)return;let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;
 vParts(vl,L).forEach(q=>q.p.forEach(c=>{if(isFinite(c[0])&&isFinite(c[1])){x0=Math.min(x0,c[0]);x1=Math.max(x1,c[0]);y0=Math.min(y0,c[1]);y1=Math.max(y1,c[1])}}));
 if(x0==1/0)return;const bw=(x1-x0)||1,bh=(y1-y0)||1,st=Math.min(w.iw/(bw*1.12),w.ih/(bh*1.12));view[w.fi]={z:st/w.s0,cx:(x0+x1)/2,cy:(y0+y1)/2};draw(true)}
function removeLayer(i){layers.splice(i,1);fsel=fsel.map(v=>v==i?-1:v>i?v-1:v);view={};objs.forEach(o=>{if(o.layer!=null){if(o.layer==i)o.layer=-1;else if(o.layer>i)o.layer--}})}
function vUI(){$('vlayers').innerHTML=vlayers.map((vl,i)=>{const st=vl.style;
 return`<div class="lyr" data-vi="${i}"><header><small>Study area</small><b>${esc(vl.name)}</b><button data-close aria-label="Close">×</button></header><span class="meta">${vl.nf} feature${vl.nf>1?'s':''}${vl.areaKm2>0?' · area '+fn2(vl.areaKm2)+(vl.native?' map units²/1e6':' km²'):''}${vl.native?' · no .prj, drawn in the raster CRS':''}</span>
 <label>Show on map frame</label><select data-vk="fi">${opts([[-1,'All frames'],...FR.map((_,j)=>[j,'Frame '+(j+1)])],vl.fi)}</select>
 <label class="ck"><input type="checkbox" data-vk="show"${vl.show?' checked':''}> Show on map</label>
 <label class="ck"><input type="checkbox" data-vk="legend"${vl.legend?' checked':''}> Show in legend</label>
 <label>Legend name</label><input data-vk="name" value="${esc(vl.name)}">
 <div class="r"><div><label>Line colour</label><input type="color" data-vs="stroke" value="${st.stroke}"></div><div><label>Line width (mm)</label><input type="number" data-vs="w" value="${st.w}" step="0.1" min="0.1"></div></div>
 <div class="r"><label class="ck"><input type="checkbox" data-vs="fill"${st.fill?' checked':''}> Fill</label><div><input type="color" data-vs="fcol" value="${st.fcol}"></div></div>
 <label>Fill opacity</label><input type="range" data-vs="fop" min="0.05" max="1" step="0.05" value="${st.fop}">
 <label>Line style</label><select data-vs="dash">${opts([['solid','Solid'],['dash','Dashed'],['dot','Dotted']],st.dash)}</select>
 <label class="ck"><input type="checkbox" data-vk="clip"${vl.clip?' checked':''}${vl.rings?'':' disabled'}> Hide raster outside this boundary</label>
 <div class="r"><div><label>Label with field</label><select data-vk="labelField">${opts([['','(none)'],...vl.fields],vl.labelField)}</select></div><div><label>Label size (pt)</label><input type="number" data-vs="lsize" value="${st.lsize}" min="3"></div></div>
 <div class="r"><button class="s" data-vz="1">Zoom to this</button><button class="s" data-vrm="1">Remove</button></div></div>`}).join('')}
$('vlayers').addEventListener('input',e=>{const c=e.target.closest('.lyr');if(!c)return;const vl=vlayers[+c.dataset.vi],t=e.target,k=t.dataset.vk,sk=t.dataset.vs;if(!vl)return;
 const v=t.type=='checkbox'?t.checked:(t.type=='number'||t.type=='range')?+t.value:t.value;if(k){vl[k]=k=='fi'?+v:v;if(k=='name'&&vl.vL)vl.vL.name=v}else if(sk)vl.style[sk]=v;later()});
$('vlayers').addEventListener('click',e=>{const c=e.target.closest('.lyr');if(!c)return;const vl=vlayers[+c.dataset.vi];if(!vl)return;
 if(e.target.dataset.vz)zoomToVec(vl);
 if(e.target.dataset.vrm){vlayers.splice(vlayers.indexOf(vl),1);if(vl.vL){const k=layers.indexOf(vl.vL);if(k>=0)removeLayer(k)}syncLayout();ui();selUI();draw()}});

/* ---------- grid, basemap and header: separate settings for every frame ---------- */
function fgUI(){$('fgrid').innerHTML=FR.map((o,i)=>{const L=layers[fsel[i]],eb=o.bm!==undefined?o.bm:bm,hd=o.hdr!==undefined?o.hdr:$('crs').checked,sd=(k,l)=>`<label class="ck"><input type="checkbox" data-g="${k}"${gset(o,k)?' checked':''}>${l}</label>`;
 return`<div class="lyr" data-fi="${i}">
 <label class="ck"><input type="checkbox" data-g="on"${gset(o,'on')?' checked':''}> Show grid</label>
 <div class="r"><div><label>Coordinates</label><select data-g="type" data-tiles="gtype">${opts([['dd','Lat/Long (degrees)'],['dms','Lat/Long (DMS)'],['native','File CRS (native)']],gset(o,'type'))}</select></div><div><label>Grid colour</label><input type="color" data-g="col" value="${gset(o,'col')}"></div></div>
 <label>Interval (blank = automatic)</label><input type="number" data-g="iv" step="any" min="0" value="${gset(o,'iv')}">
 <label>Label sides</label><div class="r4">${sd('sT','Top')}${sd('sB','Bottom')}${sd('sL','Left')}${sd('sR','Right')}</div>
 <div class="r"><div><label>Basemap</label><select data-f2="bm">${opts([['','None'],['sat','Satellite'],['osm','OpenStreetMap'],['natgeo','National Geographic'],['topo','Topographic'],['terrain','Terrain']],eb)}</select></div><div><label>Raster opacity</label><input type="range" data-f2="op" min="0.1" max="1" step="0.05" value="${o.op!==undefined?o.op:$('op').value}"></div></div>
 <label class="ck"><input type="checkbox" data-f2="hdr"${hd?' checked':''}> Name, CRS and scale above the map</label>
 <button class="s" data-fcopy="1">Copy this grid to all frames</button></div>`}).join('')}
$('fgrid').addEventListener('input',e=>{const c=e.target.closest('.lyr');if(!c)return;const o=FR[+c.dataset.fi],t=e.target,gk=t.dataset.g,fk=t.dataset.f2;if(!o)return;
 if(gk){o.g=o.g||{};o.g[gk]=t.type=='checkbox'?t.checked:t.value}else if(fk){o[fk]=t.type=='checkbox'?t.checked:t.type=='range'?+t.value:t.value}else return;later()});
$('fgrid').addEventListener('click',e=>{if(!e.target.dataset.fcopy)return;const c=e.target.closest('.lyr'),o=FR[+c.dataset.fi];if(!o)return;FR.forEach(f=>{f.g={...o.g}});fgUI();draw(true)});

/* ---------- layout and drawing ---------- */
let FAM='Arial',LFAM='Arial';
const dims=()=>{const[a,b]=PAPER[$('paper').value];return $('orient').value=='l'?[b,a]:[a,b]};
const GD={on:()=>$('grid').checked,type:()=>$('gtype').value,iv:()=>$('giv').value,col:()=>$('gcol').value,sT:()=>$('gsT').checked,sB:()=>$('gsB').checked,sL:()=>$('gsL').checked,sR:()=>$('gsR').checked};
const gset=(p,n)=>p&&p.g&&p.g[n]!==undefined?p.g[n]:GD[n]();
const gmode=(L,p)=>!gset(p,'on')?'off':(gset(p,'type')!='native'&&L.fwd?gset(p,'type'):'native');
const frameRects=(W,H)=>FR.map(f=>({x:f.fx*W,y:f.fy*H,w:f.fw*W,h:f.fh*H,p:f}));
const newFR=(fx,fy,fw,fh,o)=>Object.assign({g:{on:true,type:'dd',iv:'',col:'#444444',sT:true,sB:true,sL:true,sR:true},fx,fy,fw,fh,ifon:true,ifcol:'#000000',ifw:.35,ifs:'solid',iback:'#ffffff',inset:8},o||{});
const gp=(fi,k,n,d)=>{const o=EP[fi+':'+k];return o&&o[n]!==undefined?o[n]:d};
function geom(f,L,u,v){
 const gm=gmode(L,f.p),bb=L.bb,bw=bb[2]-bb[0],bh=bb[3]-bb[1],ip=1+2*Math.max(0,+(f.p&&f.p.inset)||0)/100;
 const ww=f.w,wh=f.h,s0=Math.min(ww/(bw*ip),wh/(bh*ip)),z=v?v.z:1,dcx=(bb[0]+bb[2])/2,dcy=(bb[1]+bb[3])/2,cx=v?v.cx:dcx,cy=v?v.cy:dcy,s=s0*z;
 return{s,s0,z,cx,cy,dcx,dcy,iw:ww,ih:wh,ix:f.x,iy:f.y,gm,bounds:[cx-ww/2/s,cy-wh/2/s,cx+ww/2/s,cy+wh/2/s]}}
function boundsLL(L,b){const pts=[];for(let t=0;t<=20;t++){const a=t/20,x=b[0]+(b[2]-b[0])*a,y=b[1]+(b[3]-b[1])*a;pts.push([x,b[1]],[x,b[3]],[b[0],y],[b[2],y])}
 const q=pts.map(L.fwd).filter(p=>isFinite(p[0])&&isFinite(p[1])),lo=q.map(p=>p[0]),la=q.map(p=>p[1]);return[Math.min(...lo),Math.min(...la),Math.max(...lo),Math.max(...la)]}

/* basemaps: tiles are warped to the map window */
const ESRI='https://server.arcgisonline.com/ArcGIS/rest/services/';
const BM={
 sat:{u:(z,x,y)=>`${ESRI}World_Imagery/MapServer/tile/${z}/${y}/${x}`,max:19,at:'Imagery © Esri, Maxar, Earthstar Geographics'},
 osm:{u:(z,x,y)=>`https://tile.openstreetmap.org/${z}/${x}/${y}.png`,max:19,at:'© OpenStreetMap contributors',fb:'street'},
 street:{u:(z,x,y)=>`${ESRI}World_Street_Map/MapServer/tile/${z}/${y}/${x}`,max:19,at:'Map © Esri, HERE, Garmin, OpenStreetMap contributors'},
 natgeo:{u:(z,x,y)=>`${ESRI}NatGeo_World_Map/MapServer/tile/${z}/${y}/${x}`,max:12,at:'National Geographic, Esri, Garmin, HERE, UNEP-WCMC, USGS, NASA, ESA, METI, NRCAN, GEBCO, NOAA'},
 topo:{u:(z,x,y)=>`${ESRI}World_Topo_Map/MapServer/tile/${z}/${y}/${x}`,max:19,at:'Esri, HERE, Garmin, FAO, NOAA, USGS, © OpenStreetMap contributors'},
 terrain:{u:(z,x,y)=>`${ESRI}World_Terrain_Base/MapServer/tile/${z}/${y}/${x}`,max:13,at:'Esri, USGS, NOAA'}};
const tiles=new Map();
const loadTile=(p,z,x,y)=>{const k=p+z+'/'+x+'/'+y;if(!tiles.has(k))tiles.set(k,new Promise(res=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=()=>res(null);i.src=BM[p].u(z,x,y)}));return tiles.get(k)};
const tX=(lo,z)=>(lo+180)/360*2**z,tY=(la,z)=>{la=Math.max(-85,Math.min(85,la))*Math.PI/180;return(1-Math.log(Math.tan(la)+1/Math.cos(la))/Math.PI)/2*2**z};
function tri(c,img,s,d){
 const[[x0,y0],[x1,y1],[x2,y2]]=s,[[u0,v0],[u1,v1],[u2,v2]]=d,dt=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(!dt)return;
 const a=((u1-u0)*(y2-y0)-(u2-u0)*(y1-y0))/dt,cc=((u2-u0)*(x1-x0)-(u1-u0)*(x2-x0))/dt,b=((v1-v0)*(y2-y0)-(v2-v0)*(y1-y0))/dt,dd=((v2-v0)*(x1-x0)-(v1-v0)*(x2-x0))/dt;
 const mx=(u0+u1+u2)/3,my=(v0+v1+v2)/3;c.save();c.beginPath();
 d.forEach(([u,v],i)=>{const l=Math.hypot(u-mx,v-my)||1,q=[u+(u-mx)/l*.8,v+(v-my)/l*.8];i?c.lineTo(...q):c.moveTo(...q)});c.closePath();c.clip();
 c.setTransform(a,b,cc,dd,u0-a*x0-cc*y0,v0-b*x0-dd*y0);c.drawImage(img,0,0);c.restore()}
async function getSat(L,ow,oh,b,prov){
 if(BM[prov].dead&&BM[prov].fb)prov=BM[prov].fb;
 const big=$('paper').value=='A0',kk=Math.min(1,(big?8192:4096)/Math.max(ow,oh));ow=Math.max(1,Math.round(ow*kk));oh=Math.max(1,Math.round(oh*kk));
 const key=[prov,ow,oh,b.join()].join();if(L.sat&&L.sat.key===key)return L.sat.r;
 const ll=boundsLL(L,b);ll[1]=Math.max(ll[1],-84);ll[3]=Math.min(ll[3],84);
 let z=Math.max(1,Math.min(BM[prov].max,Math.ceil(Math.log2(ow*360/(256*Math.max(1e-6,ll[2]-ll[0]))))));let x0,x1,y0,y1;
 for(;;z--){x0=Math.floor(tX(ll[0],z));x1=Math.floor(tX(ll[2],z));y0=Math.floor(tY(ll[3],z));y1=Math.floor(tY(ll[1],z));if((x1-x0+1)*(y1-y0+1)<=(big?160:64)||z<=1)break}
 const mc=document.createElement('canvas');mc.width=(x1-x0+1)*256;mc.height=(y1-y0+1)*256;const mx=mc.getContext('2d');let ok=0;
 const ps=[];for(let X=x0;X<=x1;X++)for(let Y=y0;Y<=y1;Y++)ps.push(loadTile(prov,z,X,Y).then(im=>{if(im){mx.drawImage(im,(X-x0)*256,(Y-y0)*256);ok++}}));
 await Promise.all(ps);
 if(!ok){if(BM[prov].fb){BM[prov].dead=true;status('OpenStreetMap tiles were refused, using Esri street map instead.');return getSat(L,ow/kk,oh/kk,b,BM[prov].fb)}status('Basemap tiles could not be loaded (check your internet connection).');return null}
 const c=document.createElement('canvas');c.width=ow;c.height=oh;const cx=c.getContext('2d'),K=12,N=[];
 for(let j=0;j<=K;j++){N.push([]);for(let i=0;i<=K;i++){const[lo,la]=L.fwd([b[0]+(b[2]-b[0])*i/K,b[3]-(b[3]-b[1])*j/K]);N[j].push({s:[(tX(lo,z)-x0)*256,(tY(la,z)-y0)*256],d:[i/K*ow,j/K*oh]})}}
 for(let j=0;j<K;j++)for(let i=0;i<K;i++){const a=N[j][i],e=N[j][i+1],d=N[j+1][i],f=N[j+1][i+1];
  tri(cx,mc,[a.s,e.s,d.s],[a.d,e.d,d.d]);tri(cx,mc,[e.s,f.s,d.s],[e.d,f.d,d.d])}
 const r={c,at:BM[prov].at};L.sat={key,r};return r}

/* data footprint outline: close holes, trace the outer boundary */
function box(m,w,h,r,dil){const t=new Uint8Array(w*h),o=new Uint8Array(w*h);
 const pass=(src,dst,len,cnt,ix)=>{for(let a=0;a<cnt;a++){const p=new Int32Array(len+1);for(let k=0;k<len;k++)p[k+1]=p[k]+src[ix(a,k)];
  for(let k=0;k<len;k++){const lo=Math.max(0,k-r),hi=Math.min(len-1,k+r),c=p[hi+1]-p[lo];dst[ix(a,k)]=dil?(c>0?1:0):(c==hi-lo+1?1:0)}}};
 pass(m,t,w,h,(a,k)=>a*w+k);pass(t,o,h,w,(a,k)=>k*w+a);return o}
async function mkFP(L){
 const nb3=L.nb>=3,{r,w,h}=await readBands(L,1000,nb3?[0,1,2]:[0]),m=new Uint8Array(w*h),nd=L.nd;
 for(let i=0;i<w*h;i++){const v=r[0][i];m[i]=(isFinite(v)&&!(v===nd&&(!nb3||(r[1][i]===nd&&r[2][i]===nd))))?1:0}
 const rad=Math.max(2,Math.round(Math.max(w,h)/200)),d=box(m,w,h,rad,1),ext=new Uint8Array(w*h),st=new Int32Array(w*h);let sp=0;
 const push=i=>{if(!d[i]&&!ext[i]){ext[i]=1;st[sp++]=i}};
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
 while(sp){const i=st[--sp],x=i%w,y=(i-x)/w;if(x>0)push(i-1);if(x<w-1)push(i+1);if(y>0)push(i-w);if(y<h-1)push(i+w)}
 const fill=new Uint8Array(w*h);for(let i=0;i<w*h;i++)fill[i]=ext[i]?0:1;
 const e=box(fill,w,h,rad,0),segs=[];
 for(let y=0;y<=h;y++){let s=-1;for(let x=0;x<=w;x++){const df=x<w&&((y>0?e[(y-1)*w+x]:0)!=(y<h?e[y*w+x]:0));if(df&&s<0)s=x;if(!df&&s>=0){segs.push([s,y,x,y]);s=-1}}}
 for(let x=0;x<=w;x++){let s=-1;for(let y=0;y<=h;y++){const df=y<h&&((x>0?e[y*w+x-1]:0)!=(x<w?e[y*w+x]:0));if(df&&s<0)s=y;if(!df&&s>=0){segs.push([x,s,x,y]);s=-1}}}
 L.fp={segs,w,h}}

async function prep(pm){
 FAM=`"${$('font').value}",sans-serif`;LFAM=$('lfont').value?`"${$('lfont').value}",sans-serif`:FAM;
 const[W,H]=dims(),u=Math.min(W,H)/210,fr=frameRects(W,H,u),cs=[],sats=[];
 for(let i=0;i<fr.length;i++){const L=layers[fsel[i]];if(!L){cs.push(null);sats.push(null);continue}
  const g=geom(fr[i],L,u,view[i]),bb=L.bb;
  cs.push(await getCanvas(L,Math.ceil(Math.max((bb[2]-bb[0])*g.s,(bb[3]-bb[1])*g.s)*pm)));
  if(L.ol.on&&L.ol.type=='footprint'&&!L.fp)await mkFP(L);
  const fb=fr[i].p.bm!==undefined?fr[i].p.bm:bm;
  if(fb&&L.fwd){status('Loading basemap…');sats.push(await getSat(L,Math.round(g.iw*pm),Math.round(g.ih*pm),g.bounds,fb))}else sats.push(null)}
 return{W,H,u,fr,cs,sats}}
function paint(x,P,pm,rec,y0){
 const{W,H,u,fr,cs,sats}=P;x.setTransform(pm,0,0,pm,0,-(y0||0));x.fillStyle='#fff';x.fillRect(0,0,W,H);
 x.fillStyle='#000';x.textAlign='center';x.textBaseline='alphabetic';
 const m=+$('margin').value;let y=m+7*u;
 if($('title').value){x.font=`bold ${8*u}px ${FAM}`;x.fillText($('title').value,W/2,y);y+=6*u}
 if($('sub').value){x.font=`${3.6*u}px ${FAM}`;x.fillText($('sub').value,W/2,y)}
 fr.forEach((f,i)=>frame(x,f,i,layers[fsel[i]],cs[i],sats[i],u,rec));drawObjs(x,W,H,rec);if(rec)drawDraft(x);const rm=$('ruler').value;if(rm=='print'||(rec&&rm=='view'))drawRuler(x,W,H,rm);if(rec)drawGuides(x,W,H)}
/* ---------- layout objects: text, charts, images ---------- */
const FONTS=['Arial','Segoe UI','Calibri','Verdana','Tahoma','Trebuchet MS','Georgia','Times New Roman','Cambria','Palatino Linotype','Courier New','Consolas'];
const lb=(a,v)=>{let lo=0,hi=a.length;while(lo<hi){const m=lo+hi>>1;if(a[m]<v)lo=m+1;else hi=m}return lo};
const ub=(a,v)=>{let lo=0,hi=a.length;while(lo<hi){const m=lo+hi>>1;if(a[m]<=v)lo=m+1;else hi=m}return lo};
function areaPer(L){const bb=L.bb,mx=L.geo?111320*Math.cos((bb[1]+bb[3])/2*Math.PI/180):1,my=L.geo?110574:1;return(bb[2]-bb[0])*mx/L.sw*(bb[3]-bb[1])*my/L.sh/1e6}
function classData(L){const s=L.sym,a=L.sorted;let rows;
 if(s.mode=='classified'&&s.rows.length)rows=s.rows.map((r,i)=>({label:r.label,color:r.color,lo:r.lo,hi:r.hi,first:i==0}));
 else if(s.mode=='unique'&&s.rows.length)rows=s.rows.map(r=>({label:r.label,color:r.color,val:r.val}));
 else{const n=5,lo=L.dmin,hi=L.dmax;rows=Array.from({length:n},(_,i)=>{const l=lo+(hi-lo)*i/n,h=lo+(hi-lo)*(i+1)/n;return{label:`${fmtV(l)} - ${fmtV(h)}`,color:s.mode=='single'?s.color:rampAt(s.ramp,i/(n-1)),lo:l,hi:h,first:i==0}})}
 rows.forEach(r=>{r.count=r.val!==undefined?ub(a,r.val)-lb(a,r.val):r.first?ub(a,r.hi)-lb(a,r.lo):ub(a,r.hi)-ub(a,r.lo)});return rows}
function histData(L,n){const a=L.sorted,lo=L.dmin,hi=L.dmax,st=(hi-lo)/n,c=[];for(let i=0;i<n;i++){const l=lo+st*i,h=lo+st*(i+1);c.push(i==n-1?a.length-lb(a,l):lb(a,h)-lb(a,l))}return{lo,hi,c}}

function drawChart(x,o,L,r){
 const fs=(o.size||9)*.3528,fam=FAM;x.save();x.beginPath();x.rect(r.x,r.y,r.w,r.h);x.clip();
 if(o.bg){x.fillStyle='#fff';x.fillRect(r.x,r.y,r.w,r.h)}
 if(o.border){x.strokeStyle='#000';x.lineWidth=.3;x.strokeRect(r.x,r.y,r.w,r.h)}
 x.fillStyle='#000';x.textBaseline='middle';x.textAlign='center';x.font=`${fs}px ${fam}`;
 if(!L||!L.sorted){x.fillText('Choose a layer for this chart',r.x+r.w/2,r.y+r.h/2);x.restore();return}
 const names={hist:'Histogram',bar:'Class distribution',pie:'Class share',cum:'Cumulative distribution',stats:'Statistics'},a=L.sorted,n=a.length;
 x.font=`bold ${fs*1.25}px ${fam}`;x.fillText(o.title||`${L.name} - ${names[o.ctype]}`,r.x+r.w/2,r.y+fs*1.8,r.w-fs*2);
 if(o.ctype=='stats'){let sum=0;for(const v of a)sum+=v;const mean=sum/n;let q=0;for(const v of a)q+=(v-mean)**2;
  const rows=[['Minimum',fmtV(L.dmin)],['Maximum',fmtV(L.dmax)],['Mean',fmtV(mean)],['Std. deviation',fmtV(Math.sqrt(q/n))],['Median',fmtV(a[n>>1])],['Valid pixels (sampled)',n.toLocaleString('en')]];
  if(L.ref)rows.push(['Data area (km²)',fmtV(n*areaPer(L))]);
  x.font=`${fs}px ${fam}`;rows.forEach((rw,i)=>{const yy=r.y+fs*4.4+i*fs*1.8;x.textAlign='left';x.fillText(rw[0],r.x+fs*1.5,yy);x.textAlign='right';x.fillText(rw[1],r.x+r.w-fs*1.5,yy)});x.restore();return}
 if(o.ctype=='pie'){const cd=classData(L),tot=cd.reduce((s,c)=>s+c.count,0)||1,top=r.y+fs*3.4,hh=r.h-fs*4.4,rad=Math.max(1,Math.min(hh/2,r.w*.28)),cx=r.x+fs*1.5+rad,cy=top+hh/2;let ang=-Math.PI/2;
  cd.forEach(c=>{if(!c.count)return;const sw=c.count/tot*2*Math.PI;x.fillStyle=o.cmode=='single'?o.color:c.color;x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,rad,ang,ang+sw);x.closePath();x.fill();x.strokeStyle='#fff';x.lineWidth=.25;x.stroke();ang+=sw});
  const lx=cx+rad+fs*1.5,rows=cd.slice(0,Math.max(1,Math.floor(hh/(fs*1.5))));x.font=`${fs*.9}px ${fam}`;x.textAlign='left';
  rows.forEach((c,i)=>{const yy=top+i*fs*1.5+fs*.6;x.fillStyle=c.color;x.fillRect(lx,yy-fs*.4,fs*.8,fs*.8);x.fillStyle='#000';x.fillText(`${c.label} (${(c.count/tot*100).toFixed(1)}%)`,lx+fs*1.2,yy,Math.max(5,r.x+r.w-lx-fs*1.4))});
  x.restore();return}
 const area=o.ymode=='area'&&L.ref,Y=c=>o.ymode=='pct'?c/n*100:area?c*areaPer(L):c,yl=o.ymode=='pct'?'Share of pixels (%)':area?'Area (km²)':'Pixel count',isLine=o.ctype=='cum';
 let bars=[],hd=null,xl='Value',lo=L.dmin,hi=L.dmax===L.dmin?L.dmin+1:L.dmax;
 if(o.ctype=='hist'){const nb=Math.max(2,Math.min(60,+o.bins||10));hd=histData(L,nb);const s=L.sym;
  bars=hd.c.map((c,i)=>({v:Y(c),color:o.cmode=='ramp'&&s.mode!='single'?rampAt(s.ramp,s.inv?1-(i+.5)/nb:(i+.5)/nb):o.cmode=='ramp'?s.color:o.color}))}
 else if(o.ctype=='bar'){bars=classData(L).map(c=>({v:Y(c.count),label:c.label,color:o.cmode=='single'?o.color:c.color}));xl='Class'}
 let ymax=isLine?100:Math.max(...bars.map(b=>b.v),1e-9);
 const step=nice(ymax/5),top=Math.ceil(ymax/step-1e-9)*step,ticks=[];for(let v=0;v<=top+1e-9;v+=step)ticks.push(+v.toPrecision(10));
 x.font=`${fs}px ${fam}`;const lw=Math.max(...ticks.map(t=>x.measureText(fmtV(t)).width));
 const ml=lw+fs*3.6,mr=fs*1.8,mt=fs*3.6,mb=o.ctype=='bar'?fs*9:fs*4.6,px=r.x+ml,py=r.y+mt,pw=Math.max(5,r.w-ml-mr),ph=Math.max(5,r.h-mt-mb);
 x.textAlign='right';x.textBaseline='middle';
 ticks.forEach(t=>{const yy=py+ph-t/top*ph;if(o.grid){x.strokeStyle='#d0d0d0';x.lineWidth=.12;x.beginPath();x.moveTo(px,yy);x.lineTo(px+pw,yy);x.stroke()}x.fillStyle='#000';x.fillText(fmtV(t),px-fs*.6,yy)});
 if(!isLine){const nb=bars.length,bw=pw/nb;
  bars.forEach((b,i)=>{const hh=b.v/top*ph;x.fillStyle=b.color;x.fillRect(px+i*bw+bw*.06,py+ph-hh,bw*.88,hh);x.strokeStyle='#333';x.lineWidth=.1;x.strokeRect(px+i*bw+bw*.06,py+ph-hh,bw*.88,hh)});
  if(hd){const k=Math.ceil(nb/7);x.textBaseline='top';x.textAlign='center';x.fillStyle='#000';for(let i=0;i<=nb;i+=k)x.fillText(fmtV(hd.lo+(hd.hi-hd.lo)*i/nb),px+i*bw,py+ph+fs*.6)}
  else bars.forEach((b,i)=>{x.save();x.translate(px+i*bw+bw/2,py+ph+fs*.7);x.rotate(-Math.PI/4);x.textAlign='right';x.textBaseline='middle';x.font=`${fs*.85}px ${fam}`;x.fillStyle='#000';x.fillText(b.label,0,0,fs*9);x.restore()})}
 else{x.strokeStyle=o.color;x.lineWidth=.45;x.beginPath();for(let i=0;i<=100;i++){const v=a[Math.floor(i/100*(n-1))],X=px+(v-lo)/(hi-lo)*pw,Yy=py+ph-i/100*ph;i?x.lineTo(X,Yy):x.moveTo(X,Yy)}x.stroke();
  x.fillStyle='#000';x.textBaseline='top';x.textAlign='center';for(let i=0;i<=5;i++)x.fillText(fmtV(lo+(hi-lo)*i/5),px+pw*i/5,py+ph+fs*.6);xl='Value';
  x.textAlign='right';x.textBaseline='middle'}
 x.strokeStyle='#000';x.lineWidth=.25;x.beginPath();x.moveTo(px,py);x.lineTo(px,py+ph);x.lineTo(px+pw,py+ph);x.stroke();
 x.fillStyle='#000';x.textAlign='center';x.textBaseline='middle';x.font=`${fs}px ${fam}`;x.fillText(xl,px+pw/2,r.y+r.h-fs*.9);
 x.save();x.translate(r.x+fs*1.2,py+ph/2);x.rotate(-Math.PI/2);x.fillText(isLine?'Cumulative share (%)':yl,0,0);x.restore();x.restore()}

function drawTextObj(x,o,r){
 const fs=o.size*.3528,pad=fs*.6;x.save();x.beginPath();x.rect(r.x,r.y,r.w,r.h);x.clip();
 if(o.bgOn){x.fillStyle=o.bg;x.fillRect(r.x,r.y,r.w,r.h)}
 if(o.border){x.strokeStyle=o.bcol;x.lineWidth=.3;x.strokeRect(r.x,r.y,r.w,r.h)}
 x.font=`${o.italic?'italic ':''}${o.bold?'bold ':''}${fs}px "${o.font}",sans-serif`;x.fillStyle=o.color;x.textBaseline='top';x.textAlign=o.align;
 const maxw=Math.max(5,r.w-2*pad),lines=[];
 String(o.text).split('\n').forEach(par=>{let cur='';par.split(' ').forEach(w=>{const t=cur?cur+' '+w:w;if(x.measureText(t).width>maxw&&cur){lines.push(cur);cur=w}else cur=t});lines.push(cur)});
 const lh=fs*1.25,xx=o.align=='left'?r.x+pad:o.align=='center'?r.x+r.w/2:r.x+r.w-pad;
 lines.forEach((l,i)=>x.fillText(l,xx,r.y+pad+i*lh));x.restore()}

function drawObjs(x,W,H,rec){
 objs.forEach((o,i)=>{const r={x:o.fx*W,y:o.fy*H,w:o.fw*W,h:o.fh*H};if(rec)rects.push({kind:'obj',i,...r});
  if(o.type=='shape')drawShape(x,o,r);
  else if(o.type=='text')drawTextObj(x,o,r);
  else if(o.type=='chart')drawChart(x,o,layers[o.layer],r);
  else if(o.type=='image'&&o.img&&o.img.complete&&o.img.naturalWidth){const k=Math.min(r.w/o.img.naturalWidth,r.h/o.img.naturalHeight),w=o.img.naturalWidth*k,h=o.img.naturalHeight*k;x.drawImage(o.img,r.x+(r.w-w)/2,r.y+(r.h-h)/2,w,h)}})
 if(rec&&sel){const o=getSel();if(o){const r={x:o.fx*W,y:o.fy*H,w:o.fw*W,h:o.fh*H},hs=Math.max(W,H)*.005;
  x.save();x.setLineDash([2,1.5]);x.strokeStyle='#f25c54';x.lineWidth=.35;x.strokeRect(r.x,r.y,r.w,r.h);x.setLineDash([]);x.fillStyle='#fff';
  hpts(r).forEach(p=>{x.fillRect(p[0]-hs,p[1]-hs,2*hs,2*hs);x.strokeRect(p[0]-hs,p[1]-hs,2*hs,2*hs)});x.restore()}}
 if(rec&&selEl){const h=hits.find(q=>q.fi==selEl.fi&&q.key==selEl.key);if(h){const hs=Math.max(W,H)*.004;x.save();x.setLineDash([2,1.5]);x.strokeStyle='#f25c54';x.lineWidth=.35;x.strokeRect(h.x,h.y,h.w,h.h);x.setLineDash([]);x.fillStyle='#fff';
  [[h.x,h.y],[h.x+h.w,h.y],[h.x+h.w,h.y+h.h],[h.x,h.y+h.h]].forEach(p=>{x.fillRect(p[0]-hs,p[1]-hs,2*hs,2*hs);x.strokeRect(p[0]-hs,p[1]-hs,2*hs,2*hs)});x.restore()}}}

async function render(cv,pm,tok,rec){
 const P=await prep(pm);if(tok!==undefined&&tok!==seq)return;
 cv.width=Math.round(P.W*pm);cv.height=Math.round(P.H*pm);if(rec){hits=[];wins=[];rects=[]}paint(cv.getContext('2d'),P,pm,rec,0)}

function legItems(L){if(L.virtual)return[];const s=L.sym;
 if(s.mode=='rgb')return[['#e00000','Band 1 (red)'],['#00a000','Band 2 (green)'],['#0000e0','Band 3 (blue)']];
 if(s.mode=='single')return[[s.color,s.label||L.name]];
 if(s.mode=='stretch')return null;return s.rows.map(r=>[r.color,r.label])}

/* lat/long labels */
const p2=n=>String(n).padStart(2,'0');
function fmtLL(v,lon,mode,iv){const h=lon?(v<0?'W':'E'):(v<0?'S':'N'),a=Math.abs(v);
 if(mode=='dd'){let d=0;while(d<7&&Math.abs(iv*10**d-Math.round(iv*10**d))>1e-6)d++;return a.toFixed(d)+'°'+h}
 const t=Math.round(a*3600),d=Math.floor(t/3600),m=Math.floor(t%3600/60),sc=t%60,vs=iv*3600;
 return vs<59.99?`${d}°${p2(m)}′${p2(sc)}″${h}`:vs<3599?`${d}°${p2(m)}′${h}`:`${d}°${h}`}
const DMS=[30,10,5,2,1,.5,.25,1/6,1/12,1/30,1/60,1/120,1/180,1/360,1/720,1/1800,1/3600];
function drawGridLL(x,L,g,u,mode,p){
 const{ix,iy,iw,ih,s,cx,cy}=g,ll=boundsLL(L,g.bounds),span=Math.max(ll[2]-ll[0],ll[3]-ll[1]);
 const iv=+gset(p,'iv')||(mode=='dms'?(DMS.find(d=>d<=span/4)||DMS[DMS.length-1]):nice(span/5));
 const px=P=>[ix+iw/2+(P[0]-cx)*s,iy+ih/2-(P[1]-cy)*s],ins=p=>p[0]>=ix-.5&&p[0]<=ix+iw+.5&&p[1]>=iy-.5&&p[1]<=iy+ih+.5;
 const line=(a)=>{const o=[];for(let k=0;k<=48;k++){const q=a(k/48),P=L.inv(q);if(!isFinite(P[0])||!isFinite(P[1]))continue;o.push(px(P))}return o};
 const pad=(ll[3]-ll[1])*.06,padx=(ll[2]-ll[0])*.06,L0=[],L1=[];
 const n0=Math.ceil(ll[0]/iv-1e-9),n1=Math.floor(ll[2]/iv+1e-9),e0=Math.ceil(ll[1]/iv-1e-9),e1=Math.floor(ll[3]/iv+1e-9);
 for(let n=n0;n<=n1&&n-n0<100;n++){const v=Math.round(n*iv*1e9)/1e9;L0.push({v,pts:line(t=>[v,ll[1]-pad+(ll[3]-ll[1]+2*pad)*t])})}
 for(let n=e0;n<=e1&&n-e0<100;n++){const v=Math.round(n*iv*1e9)/1e9;L1.push({v,pts:line(t=>[ll[0]-padx+(ll[2]-ll[0]+2*padx)*t,v])})}
 x.save();x.beginPath();x.rect(ix,iy,iw,ih);x.clip();x.strokeStyle=gset(p,'col');x.lineWidth=.15*u;x.globalAlpha=.75;x.beginPath();
 [...L0,...L1].forEach(l=>l.pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1])));x.stroke();x.restore();
 x.fillStyle='#000';x.font=`${2.4*u}px ${FAM}`;x.textAlign='center';
 L0.forEach(l=>{const q=l.pts.filter(ins);if(!q.length)return;const t=fmtLL(l.v,true,mode,iv),b=q.reduce((a,c)=>c[1]>a[1]?c:a),tp=q.reduce((a,c)=>c[1]<a[1]?c:a);
  if(gset(p,'sB')){x.textBaseline='top';x.fillText(t,b[0],iy+ih+1.2*u)}if(gset(p,'sT')){x.textBaseline='bottom';x.fillText(t,tp[0],iy-1.2*u)}});
 L1.forEach(l=>{const q=l.pts.filter(ins);if(!q.length)return;const t=fmtLL(l.v,false,mode,iv),a=q.reduce((a,c)=>c[0]<a[0]?c:a),b=q.reduce((a,c)=>c[0]>a[0]?c:a);
  if(gset(p,'sL'))vlab(x,t,ix-1.2*u,a[1],-Math.PI/2);if(gset(p,'sR'))vlab(x,t,ix+iw+1.2*u,b[1],Math.PI/2)})}
function vlab(x,t,px,py,ang){x.save();x.translate(px,py);x.rotate(ang);x.textAlign='center';x.textBaseline='bottom';x.fillText(t,0,0);x.restore()}
function innerFrame(x,ix,iy,iw,ih,u,p){if(!p.ifon)return;const w=(+p.ifw||.35)*u,st=p.ifs;x.save();x.strokeStyle=p.ifcol;x.lineWidth=w;
 x.setLineDash(st=='dash'?[w*5,w*3]:st=='dot'?[w,w*2]:[]);x.strokeRect(ix,iy,iw,ih);if(st=='double'){x.lineWidth=w*.5;const g=w*3;x.strokeRect(ix-g,iy-g,iw+2*g,ih+2*g)}x.restore()}

/* north arrow styles */
function drawNA(x,st,px,py,sz,col,bgOn,bg){
 const cx=px+sz*.65,H=sz*.64,cy=py+sz*1.06,poly=p=>{x.beginPath();p.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));x.closePath()};
 if(bgOn){x.fillStyle=bg;x.globalAlpha=.9;x.fillRect(px,py,sz*1.3,sz*1.75);x.globalAlpha=1}x.fillStyle=col;x.strokeStyle=col;x.lineWidth=sz*.025;
 x.textAlign='center';x.textBaseline='alphabetic';x.font=`bold ${sz*.34}px ${FAM}`;x.fillText('N',cx,py+sz*.36);
 if(st=='split'){poly([[cx,cy-H],[cx-.45*H,cy+H],[cx,cy+.55*H]]);x.fill();x.stroke();x.fillStyle='#fff';poly([[cx,cy-H],[cx+.45*H,cy+H],[cx,cy+.55*H]]);x.fill();x.stroke()}
 else if(st=='simple'){x.lineWidth=sz*.07;x.beginPath();x.moveTo(cx,cy+H);x.lineTo(cx,cy-.4*H);x.stroke();poly([[cx,cy-H],[cx-.32*H,cy-.3*H],[cx+.32*H,cy-.3*H]]);x.fill()}
 else if(st=='compass'){poly([[cx,cy-H],[cx+.18*H,cy-.18*H],[cx+.55*H,cy],[cx+.18*H,cy+.18*H],[cx,cy+H],[cx-.18*H,cy+.18*H],[cx-.55*H,cy],[cx-.18*H,cy-.18*H]]);x.fill();
  x.fillStyle='#fff';[[[cx,cy-H],[cx+.18*H,cy-.18*H],[cx,cy]],[[cx,cy+H],[cx-.18*H,cy+.18*H],[cx,cy]],[[cx+.55*H,cy],[cx+.18*H,cy+.18*H],[cx,cy]],[[cx-.55*H,cy],[cx-.18*H,cy-.18*H],[cx,cy]]].forEach(t=>{poly(t);x.fill()});
  poly([[cx,cy-H],[cx+.18*H,cy-.18*H],[cx+.55*H,cy],[cx+.18*H,cy+.18*H],[cx,cy+H],[cx-.18*H,cy+.18*H],[cx-.55*H,cy],[cx-.18*H,cy-.18*H]]);x.stroke()}
 else if(st=='circle'){x.beginPath();x.arc(cx,cy,H*.95,0,7);x.stroke();poly([[cx,cy-.7*H],[cx-.3*H,cy+.55*H],[cx,cy+.25*H],[cx+.3*H,cy+.55*H]]);x.fill()}
 else{const p=[];for(let i=0;i<16;i++){const a=(i*22.5-90)*Math.PI/180,r=i%4==0?H:i%2==0?.6*H:.22*H;p.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}poly(p);x.fill()}}

/* scale bar styles */
const lbl=v=>v>=1000?+(v/1000).toFixed(2)+' km':+v.toFixed(2)+' m';
function sbSize(x,st,uu,bl,ratio){x.font=`${2.4*uu}px ${FAM}`;return st=='ratio'?[x.measureText(ratio).width+6*uu,7*uu]:[bl+10*uu,(st=='stepped'?14:11)*uu]}
function drawSB(x,st,px,py,w,h,bl,B,uu,ratio,un,col,bgOn,bg){
 if(bgOn){x.fillStyle=bg;x.globalAlpha=.9;x.fillRect(px,py,w,h);x.globalAlpha=1}x.fillStyle=col;x.strokeStyle=col;x.lineWidth=.25*uu;x.font=`${2.4*uu}px ${FAM}`;x.textAlign='center';x.textBaseline='top';
 if(st=='ratio'){x.textBaseline='middle';x.fillText(ratio,px+w/2,py+h/2);return}
 const bx=px+5*uu,by=py+3*uu,seg=(i,y,hh,blk)=>{x.fillStyle=blk?col:'#fff';x.fillRect(bx+bl*i/4,y,bl/4,hh);x.strokeRect(bx+bl*i/4,y,bl/4,hh)},t=(q,y)=>{x.fillStyle=col;x.fillText(q?(un=='auto'?lbl(B*q):+(B*q).toFixed(2)+' '+un):'0',bx+bl*q,y)};
 if(st=='alt'){for(let i=0;i<4;i++)seg(i,by,1.8*uu,i%2==0);[0,.5,1].forEach(q=>t(q,by+2.4*uu))}
 else if(st=='stepped'){for(let i=0;i<4;i++){seg(i,by,1.6*uu,i%2==0);seg(i,by+1.6*uu,1.6*uu,i%2==1)}[0,.5,1].forEach(q=>t(q,by+3.6*uu))}
 else if(st=='line'){x.lineWidth=.4*uu;x.beginPath();x.moveTo(bx,by+2*uu);x.lineTo(bx+bl,by+2*uu);[0,.25,.5,.75,1].forEach(q=>{x.moveTo(bx+bl*q,by+(q%.5?.8:-.2)*uu);x.lineTo(bx+bl*q,by+2*uu)});x.stroke();[0,.5,1].forEach(q=>t(q,by+3*uu))}
 else{x.fillStyle='#fff';x.fillRect(bx,by,bl,1.8*uu);x.lineWidth=.35*uu;x.strokeRect(bx,by,bl,1.8*uu);x.beginPath();x.moveTo(bx+bl/2,by);x.lineTo(bx+bl/2,by+1.8*uu);x.stroke();[0,1].forEach(q=>t(q,by+2.4*uu))}}

function drawOL(x,L,PX,PY,u){const o=L.ol,bb=L.bb,bw=bb[2]-bb[0],bh=bb[3]-bb[1];
 x.strokeStyle=o.color;x.lineWidth=o.w*u;x.lineCap='round';x.lineJoin='round';x.beginPath();
 if(o.type=='extent'||!L.fp)x.rect(PX(bb[0]),PY(bb[3]),PX(bb[2])-PX(bb[0]),PY(bb[1])-PY(bb[3]));
 else{const{segs,w,h}=L.fp;segs.forEach(([a,b,c,d])=>{x.moveTo(PX(bb[0]+a/w*bw),PY(bb[3]-b/h*bh));x.lineTo(PX(bb[0]+c/w*bw),PY(bb[3]-d/h*bh))})}
 x.stroke();x.lineCap='butt'}

function frame(x,f,fi,L,cv,sat,u,rec){
 if(rec)rects.push({kind:'frame',i:fi,x:f.x,y:f.y,w:f.w,h:f.h});
 if(!L){if(rec){x.save();x.setLineDash([2,1.5]);x.strokeStyle='#999';x.lineWidth=.3;x.strokeRect(f.x,f.y,f.w,f.h);x.fillStyle='#999';x.font=`${3*u}px ${FAM}`;x.textAlign='center';x.textBaseline='middle';x.fillText('Empty map frame',f.x+f.w/2,f.y+f.h/2);x.restore()}return}
 const g=geom(f,L,u,view[fi]),{ix,iy,iw,ih,s,cx,cy,gm,bounds:bd}=g,bb=L.bb,bw=bb[2]-bb[0],bh=bb[3]-bb[1];
 const PX=X=>ix+iw/2+(X-cx)*s,PY=Y=>iy+ih/2-(Y-cy)*s;
 if(rec)wins.push({fi,ix,iy,iw,ih,s0:g.s0,dcx:g.dcx,dcy:g.dcy});
 x.save();x.beginPath();x.rect(ix,iy,iw,ih);x.clip();
 x.fillStyle=f.p.iback;x.fillRect(ix,iy,iw,ih);
 if(sat)x.drawImage(sat.c,ix,iy,iw,ih);
 const cvs=vlayers.filter(v=>v.show&&v.clip&&v.rings&&(v.native||L.inv)&&(v.fi<0||v.fi==fi));
 if(cvs.length){x.save();x.beginPath();cvs.forEach(vl=>vParts(vl,L).forEach(q=>{if(q.t!='ring')return;trace(x,q.p,PX,PY,.03*u);x.closePath()}));x.clip('evenodd')}
 x.globalAlpha=(f.p.op!==undefined?f.p.op:+$('op').value);x.imageSmoothingEnabled=true;x.drawImage(cv,PX(bb[0]),PY(bb[3]),bw*s,bh*s);x.globalAlpha=1;
 if(cvs.length)x.restore();
 if(L.ol.on)drawOL(x,L,PX,PY,u);
 drawVec(x,L,PX,PY,u,fi);
 drawMeas(x,L,fi,PX,PY,u);
 x.restore();
 const mpu=L.geo?111320*Math.cos(cy*Math.PI/180):1,Mw=iw/s*mpu,sc=mpu*1000/s,dg=String(Math.round(sc)).length-3,sg=dg>0?Math.round(sc/10**dg)*10**dg:Math.round(sc);
 if(rec)scales[fi]=sg;const ratio='Scale 1:'+sg.toLocaleString('en');
 if(f.p.hdr!==undefined?f.p.hdr:$('crs').checked){const hy=iy-(gm!='off'&&gset(f.p,'sT')?5.2*u:1.2*u);x.fillStyle='#000';x.textBaseline='bottom';x.font=`bold ${3.2*u}px ${FAM}`;x.textAlign='left';x.fillText(L.name,ix,hy);
  x.font=`${2.6*u}px ${FAM}`;x.textAlign='right';x.fillText(L.crs+'   '+ratio.replace('Scale ','')+' (at sheet size)',ix+iw,hy)}
 if(gm=='dd'||gm=='dms')drawGridLL(x,L,g,u,gm,f.p);
 else if(gm=='native'){const iv=+gset(f.p,'iv')||nice((bd[2]-bd[0])/5),dec=iv<1?Math.min(6,Math.ceil(-Math.log10(iv)-1e-9)):0,sf=L.geo?'°':'';
  x.strokeStyle=gset(f.p,'col');x.fillStyle='#000';x.lineWidth=.15*u;x.font=`${2.4*u}px ${FAM}`;
  x.save();x.beginPath();x.rect(ix,iy,iw,ih);x.clip();x.globalAlpha=.7;x.beginPath();
  const n0=Math.ceil(bd[0]/iv-1e-9),n1=Math.floor(bd[2]/iv+1e-9),e0=Math.ceil(bd[1]/iv-1e-9),e1=Math.floor(bd[3]/iv+1e-9);
  for(let n=n0;n<=n1&&n-n0<200;n++){const px=PX(n*iv);x.moveTo(px,iy);x.lineTo(px,iy+ih)}
  for(let n=e0;n<=e1&&n-e0<200;n++){const py=PY(n*iv);x.moveTo(ix,py);x.lineTo(ix+iw,py)}
  x.stroke();x.restore();x.textAlign='center';
  for(let n=n0;n<=n1&&n-n0<200;n++){const px=PX(n*iv),t=(n*iv).toFixed(dec)+sf;if(gset(f.p,'sB')){x.textBaseline='top';x.fillText(t,px,iy+ih+1.2*u)}if(gset(f.p,'sT')){x.textBaseline='bottom';x.fillText(t,px,iy-1.2*u)}}
  for(let n=e0;n<=e1&&n-e0<200;n++){const py=PY(n*iv),t=(n*iv).toFixed(dec)+sf;if(gset(f.p,'sL'))vlab(x,t,ix-1.2*u,py,-Math.PI/2);if(gset(f.p,'sR'))vlab(x,t,ix+iw+1.2*u,py,Math.PI/2)}}
 innerFrame(x,ix,iy,iw,ih,u,f.p);
 if(sat){x.font=`${2*u}px ${FAM}`;x.textAlign='right';x.textBaseline='bottom';const at=sat.at,w=x.measureText(at).width;
  x.fillStyle='rgba(255,255,255,.7)';x.fillRect(ix+iw-w-3*u,iy+ih-3.4*u,w+3*u,3.4*u);x.fillStyle='#000';x.fillText(at,ix+iw-1.5*u,iy+ih-.4*u)}
 const put=(key,w,h,def)=>{const p=pos[fi+':'+key],q=p?[ix+p[0]*iw,iy+p[1]*ih]:def;if(rec)hits.push({fi,key,x:q[0],y:q[1],w,h,ix,iy,iw,ih});return q};

 const ep=(k,n,d)=>gp(fi,k,n,d);
 if(ep('na','show',$('na').checked)){const sz=14*u*(+$('nasz').value)*(esz[fi+':na']||1),[px,py]=put('na',sz*1.3,sz*1.75,[ix+iw-sz*1.3-3*u,iy+3*u]);drawNA(x,ep('na','style',$('nas').value),px,py,sz,ep('na','color','#000000'),ep('na','bgOn',true),ep('na','bg','#ffffff'))}

 if(ep('sb','show',$('sb').checked)){const uu=u*(+$('sbsz').value)*(esz[fi+':sb']||1),st=ep('sb','style',$('sbs').value),un=ep('sb','units','auto'),fu={auto:1,m:1,km:1000,mi:1609.344,ft:.3048}[un]||1,Mu=Mw/fu,B=nice(Mu/4),bl=iw*B/Mu,[w,h]=sbSize(x,st,uu,bl,ratio),[px,py]=put('sb',w,h,[ix+(iw-w)/2,iy+ih-h-3*u]);drawSB(x,st,px,py,w,h,bl,B,uu,ratio,un,ep('sb','color','#000000'),ep('sb','bgOn',true),ep('sb','bg','#ffffff'))}

 if(ep('leg','show',$('leg').checked)){const lf=ep('leg','font',$('lfont').value),LF=lf?`"${lf}",sans-serif`:FAM,lc=ep('leg','color','#000000'),lbg=ep('leg','bg','#ffffff'),lbgOn=ep('leg','bgOn',true),lbd=ep('leg','border',true),uu=u*(+$('lscale').value)*(esz[fi+':leg']||1),it=legItems(L),tt=ep('leg','title',$('ltitle').value),sy=L.sym,o=L.ol,ms=t=>x.measureText(t).width,rows=it?[...it]:[],bar=!it;
  if(o.on&&o.leg)rows.push([o.color,o.name||'Outline','line']);
  vlayers.forEach(vl=>{if(vl.show&&vl.legend&&(vl.native||L.inv)&&(vl.fi<0||vl.fi==fi))rows.push([vl.style.stroke,vl.name,'poly',vl])});
  x.font=`bold ${3.4*uu}px ${LF}`;let tw=ms(tt);x.font=`${2.8*uu}px ${LF}`;tw=Math.max(tw,ms(L.name));x.font=`${2.6*uu}px ${LF}`;
  rows.forEach(r=>tw=Math.max(tw,8*uu+ms(r[1])));if(bar)tw=Math.max(tw,8*uu+Math.max(ms(fmtV(sy.max)),ms(fmtV(sy.min))));
  const y0=bar?47:12,h=(y0+rows.length*5.2+2)*uu,w=tw+6*uu,[lx,ly]=put('leg',w,h,[ix+3*u,iy+ih-h-3*u]);
  if(lbgOn){x.fillStyle=lbg;x.fillRect(lx,ly,w,h)}x.strokeStyle=lc;x.lineWidth=.25*uu;if(lbd)x.strokeRect(lx,ly,w,h);
  x.fillStyle=lc;x.textAlign='left';x.textBaseline='top';x.font=`bold ${3.4*uu}px ${LF}`;x.fillText(tt,lx+3*uu,ly+2.5*uu);
  x.font=`${2.8*uu}px ${LF}`;if(!L.virtual)x.fillText(L.name,lx+3*uu,ly+7*uu);x.font=`${2.6*uu}px ${LF}`;x.textBaseline='middle';
  if(bar){const T=lut(sy.ramp,sy.inv),bx=lx+3*uu,by=ly+13*uu,bh2=32*uu,gr=x.createLinearGradient(0,by,0,by+bh2);
   for(let i=0;i<=32;i++){const t=Math.round((1-i/32)*255);gr.addColorStop(i/32,`rgb(${T[t*3]},${T[t*3+1]},${T[t*3+2]})`)}
   x.fillStyle=gr;x.fillRect(bx,by,6*uu,bh2);x.strokeRect(bx,by,6*uu,bh2);x.fillStyle=lc;
   [[0,sy.max],[.5,(sy.min+sy.max)/2],[1,sy.min]].forEach(([q,v])=>x.fillText(fmtV(v),bx+8*uu,by+q*bh2))}
  rows.forEach(([c,t,k,vv],i)=>{const yy=ly+(y0+i*5.2)*uu;
   if(k=='poly'){const st=vv.style;if(st.fill){x.globalAlpha=Math.max(.35,st.fop);x.fillStyle=st.fcol;x.fillRect(lx+3*uu,yy,6*uu,3.6*uu);x.globalAlpha=1}x.strokeStyle=st.stroke;x.lineWidth=Math.max(.3,st.w)*uu;x.strokeRect(lx+3*uu,yy,6*uu,3.6*uu);x.strokeStyle=lc;x.lineWidth=.25*uu}
   else if(k=='line'){x.strokeStyle=c;x.lineWidth=Math.max(.3,o.w)*uu;x.beginPath();x.moveTo(lx+3*uu,yy+1.8*uu);x.lineTo(lx+9*uu,yy+1.8*uu);x.stroke();x.strokeStyle=lc;x.lineWidth=.25*uu}
   else{x.fillStyle=c;x.fillRect(lx+3*uu,yy,6*uu,3.6*uu);x.strokeRect(lx+3*uu,yy,6*uu,3.6*uu)}
   x.fillStyle=lc;x.fillText(t,lx+11*uu,yy+1.8*uu)})}}

async function draw(q){const t=++seq;if(!q)status('Rendering…');
 try{await render($('pv'),1600/Math.max(...dims()),t,true)}catch(e){console.error(e);status('Error: '+e.message);return}
 if(t===seq&&!/tiles/.test($('st').textContent))status('');if(t===seq)hooks.drawn()}
const later=()=>{clearTimeout(tmr);tmr=setTimeout(draw,120)};

/* ---------- selection, move, resize, pan, zoom ---------- */
const getSel=()=>!sel?null:sel.k=='frame'?FR[sel.i]:objs[sel.i];
const hpts=r=>[[r.x,r.y],[r.x+r.w/2,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.h/2],[r.x+r.w,r.y+r.h],[r.x+r.w/2,r.y+r.h],[r.x,r.y+r.h],[r.x,r.y+r.h/2]];
const HC=['nwse-resize','ns-resize','nesw-resize','ew-resize','nwse-resize','ns-resize','nesw-resize','ew-resize'];
function resizeRect(r,hd,dx,dy){let{x,y,w,h}=r;const l=[0,6,7].includes(hd),rr=[2,3,4].includes(hd),t=[0,1,2].includes(hd),b=[4,5,6].includes(hd);
 if(l){x+=dx;w-=dx}if(rr)w+=dx;if(t){y+=dy;h-=dy}if(b)h+=dy;if(w<8){if(l)x-=8-w;w=8}if(h<8){if(t)y-=8-h;h=8}return{x,y,w,h}}
const pt=e=>{const cv=$('pv'),r=cv.getBoundingClientRect(),[W,H]=dims();return[(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H]};
const hitAt=(mx,my)=>{for(let i=hits.length-1;i>=0;i--){const h=hits[i];if(mx>=h.x&&mx<=h.x+h.w&&my>=h.y&&my<=h.y+h.h)return h}};
const rbt=()=>{const[W,H]=dims();return 5.5*Math.max(1,Math.min(W,H)/210)};
function rulerHit(mx,my){const rm=$('ruler').value;if(rm=='off')return null;const[W,H]=dims(),bt=rbt(),all=rm=='print';
 if(my<=bt&&mx>bt)return'v';if(mx<=bt&&my>bt)return'h';if(all&&my>=H-bt&&mx>bt)return'v';if(all&&mx>=W-bt&&my>bt)return'h';return null}
const ppm=()=>{const[W]=dims();return $('pv').getBoundingClientRect().width/W||5};
function guideAt(mx,my){const t=6/ppm();for(let i=guides.length-1;i>=0;i--){const g=guides[i];if(Math.abs((g.o=='v'?mx:my)-g.p)<=t)return i}return -1}
function snapD(vals,axis){if(!$('snap').checked||!guides.length)return 0;const t=8/ppm();let best=0,bd=t+1;
 guides.forEach(g=>{if(g.o!=axis)return;vals.forEach(v=>{const d=g.p-v;if(Math.abs(d)<bd){bd=Math.abs(d);best=d}})});return bd<=t?best:0}
function guideUI(){$('glist').innerHTML=guides.map((g,i)=>`<div class="mrow"><span>${g.o=='v'?'Vertical':'Horizontal'} guide</span><span><input type="number" data-gi="${i}" value="${+g.p.toFixed(1)}" step="0.5" style="width:72px"> mm <button class="s" data-gdel="${i}">×</button></span></div>`).join('')}
$('glist').addEventListener('input',e=>{const i=e.target.dataset.gi;if(i!=null&&guides[+i]){guides[+i].p=+e.target.value;later()}});
$('glist').addEventListener('click',e=>{const d=e.target.dataset.gdel;if(d!=null){guides.splice(+d,1);guideUI();draw(true)}});
$('gclr').onclick=()=>{guides=[];guideUI();draw(true)};
function drawGuides(x,W,H){if(!guides.length)return;const k=Math.max(1,Math.min(W,H)/210);x.save();x.strokeStyle='#e0268f';x.lineWidth=.25*k;x.setLineDash([1.6*k,1.2*k]);x.beginPath();
 guides.forEach(g=>{if(g.o=='v'){x.moveTo(g.p,0);x.lineTo(g.p,H)}else{x.moveTo(0,g.p);x.lineTo(W,g.p)}});x.stroke();x.setLineDash([]);
 x.fillStyle='#e0268f';x.font=`${2*k}px Arial`;x.textBaseline='top';x.textAlign='left';guides.forEach(g=>{const t=g.p.toFixed(1);if(g.o=='v')x.fillText(t,g.p+.8*k,6.5*k);else x.fillText(t,6.5*k,g.p+.8*k)});x.restore()}

function pick(mx,my){const[W,H]=dims();
 if(selEl){const h=hits.find(q=>q.fi==selEl.fi&&q.key==selEl.key);if(h){const hs=Math.max(W,H)*.007,c=[[h.x,h.y],[h.x+h.w,h.y],[h.x+h.w,h.y+h.h],[h.x,h.y+h.h]],i=c.findIndex(p=>Math.abs(p[0]-mx)<=hs&&Math.abs(p[1]-my)<=hs);if(i>=0)return{t:'elh',i,h}}}
 const h=hitAt(mx,my);if(h)return{t:'el',h};
 const o=getSel();if(o){const r={x:o.fx*W,y:o.fy*H,w:o.fw*W,h:o.fh*H},hs=Math.max(W,H)*.009,i=hpts(r).findIndex(p=>Math.abs(p[0]-mx)<=hs&&Math.abs(p[1]-my)<=hs);if(i>=0)return{t:'handle',i,r}}
 const gi=guideAt(mx,my);if(gi>=0)return{t:'guide',i:gi};
 for(let k=rects.length-1;k>=0;k--){const q=rects[k];if(mx>=q.x&&mx<=q.x+q.w&&my>=q.y&&my<=q.y+q.h){
  if(q.kind=='obj'){const o=objs[q.i];if(o.type=='shape'&&!shapeHit(o,q,mx,my))continue;return{t:'obj',q}}
  const w=wins.find(w=>w.fi==q.i),ed=Math.max(2,9/ppm());if(w&&mx>=q.x+ed&&mx<=q.x+q.w-ed&&my>=q.y+ed&&my<=q.y+q.h-ed)return{t:'win',w,q};return{t:'fmove',q}}}
 return null}
const setAF=i=>{af=i;$('afl').textContent=`Frame ${i+1} is active. Scroll on the map to zoom, drag it to pan. Click anything on the sheet to edit it.`};
const curV=w=>view[w.fi]||{z:1,cx:w.dcx,cy:w.dcy};
function zoomAt(w,mx,my,k){const v=curV(w),z=Math.max(.05,Math.min(1000,v.z*k)),s=w.s0*v.z,s2=w.s0*z,ox=mx-(w.ix+w.iw/2),oy=my-(w.iy+w.ih/2);
 view[w.fi]={z,cx:v.cx+ox/s-ox/s2,cy:v.cy-oy/s+oy/s2};redraw()}
let rq=0;const redraw=()=>{if(rq)return;rq=1;requestAnimationFrame(async()=>{rq=0;await draw(true)})};
const select=s=>{sel=s;selEl=null;selUI();draw(true)};
const CUR=d=>d.pan?'grabbing':d.rs?HC[d.i]:d.er?(d.i%2?'nesw-resize':'nwse-resize'):d.gd!=null?(guides[d.gd]&&guides[d.gd].o=='v'?'col-resize':'row-resize'):'move';
$('pv').addEventListener('pointerdown',e=>{if(tool){toolDown(e);return}const[mx,my]=pt(e),rh=rulerHit(mx,my);
 if(rh){guides.push({o:rh,p:rh=='v'?mx:my});drag={gd:guides.length-1,nw:1};guideUI();$('pv').setPointerCapture(e.pointerId);$('pv').style.cursor=CUR(drag);redraw();return}
 const t=pick(mx,my);
 if(!t){if(sel||selEl){sel=null;selEl=null;selUI();draw(true)}return}
 if(t.t=='guide')drag={gd:t.i};
 else if(t.t=='el'){selEl={fi:t.h.fi,key:t.h.key};sel=null;selUI();drag={h:t.h,ox:mx-t.h.x,oy:my-t.h.y};redraw()}
 else if(t.t=='elh'){const h=t.h,a=[[h.x+h.w,h.y+h.h],[h.x,h.y+h.h],[h.x,h.y],[h.x+h.w,h.y]][t.i];drag={er:1,i:t.i,h,ax:a[0],ay:a[1],m0:esz[h.fi+':'+h.key]||1}}
 else if(t.t=='handle')drag={rs:1,i:t.i,r:t.r,sx:mx,sy:my};
 else if(t.t=='obj'){if(!sel||sel.k!='obj'||sel.i!=t.q.i||selEl)select({k:'obj',i:t.q.i});const o=getSel();drag={mv:1,o,fx:o.fx,fy:o.fy,sx:mx,sy:my}}
 else{const i=t.q.i;setAF(i);if(!sel||sel.k!='frame'||sel.i!=i||selEl)select({k:'frame',i});
  if(t.t=='win'){const v=curV(t.w);drag={pan:1,w:t.w,sx:mx,sy:my,cx:v.cx,cy:v.cy,z:v.z}}else{const o=getSel();drag={mv:1,o,fx:o.fx,fy:o.fy,sx:mx,sy:my,fr:1}}}
 $('pv').setPointerCapture(e.pointerId);$('pv').style.cursor=CUR(drag)});
$('pv').addEventListener('pointermove',e=>{curInfo(e);if(tool){toolMove(e);return}const[mx,my]=pt(e),[W,H]=dims();
 if(!drag){const t=pick(mx,my);$('pv').style.cursor=rulerHit(mx,my)?'crosshair':!t?'default':t.t=='el'?'grab':t.t=='elh'?(t.i%2?'nesw-resize':'nwse-resize'):t.t=='handle'?HC[t.i]:t.t=='guide'?(guides[t.i].o=='v'?'col-resize':'row-resize'):t.t=='win'?'grab':'move';return}
 if(drag.gd!=null){const g=guides[drag.gd];if(g){g.p=g.o=='v'?mx:my;redraw()}return}
 if(drag.pan){const w=drag.w,s=w.s0*drag.z;view[w.fi]={z:drag.z,cx:drag.cx-(mx-drag.sx)/s,cy:drag.cy+(my-drag.sy)/s};redraw();return}
 if(drag.mv){const o=drag.o;let fx=drag.fx+(mx-drag.sx)/W,fy=drag.fy+(my-drag.sy)/H;
  if(!e.altKey){const x0=fx*W,w=o.fw*W,y0=fy*H,h=o.fh*H;fx+=snapD([x0,x0+w/2,x0+w],'v')/W;fy+=snapD([y0,y0+h/2,y0+h],'h')/H}
  o.fx=fx;o.fy=fy;if(drag.fr)custom=true;redraw();return}
 if(drag.rs){const r=resizeRect(drag.r,drag.i,mx-drag.sx,my-drag.sy),o=getSel();
  if(!e.altKey){const hd=drag.i,l=[0,6,7].includes(hd),rr=[2,3,4].includes(hd),t=[0,1,2].includes(hd),b=[4,5,6].includes(hd);
   if(l){const d=snapD([r.x],'v');r.x+=d;r.w-=d}if(rr)r.w+=snapD([r.x+r.w],'v');if(t){const d=snapD([r.y],'h');r.y+=d;r.h-=d}if(b)r.h+=snapD([r.y+r.h],'h')}
  o.fx=r.x/W;o.fy=r.y/H;o.fw=r.w/W;o.fh=r.h/H;if(sel.k=='frame')custom=true;redraw();return}
 if(drag.er){const h=drag.h,i=drag.i,kk=h.key=='sb'?Math.abs(my-drag.ay)/h.h:Math.hypot(mx-drag.ax,my-drag.ay)/Math.hypot(h.w,h.h),
   m=Math.max(.2,Math.min(8,drag.m0*Math.max(kk,.01))),k2=m/drag.m0,w2=h.w*k2,h2=h.h*k2,nx=(i==0||i==3)?drag.ax-w2:drag.ax,ny=(i==0||i==1)?drag.ay-h2:drag.ay;
  esz[h.fi+':'+h.key]=m;pos[h.fi+':'+h.key]=[(nx-h.ix)/h.iw,(ny-h.iy)/h.ih];redraw();return}
 const h=drag.h;let nx=mx-drag.ox,ny=my-drag.oy;
 if(!e.altKey){nx+=snapD([nx,nx+h.w/2,nx+h.w],'v');ny+=snapD([ny,ny+h.h/2,ny+h.h],'h')}
 pos[h.fi+':'+h.key]=[(nx-h.ix)/h.iw,(ny-h.iy)/h.ih];redraw()});
const endDrag=()=>{const d=drag;drag=null;$('pv').style.cursor='default';
 if(d&&d.gd!=null){const g=guides[d.gd],[W,H]=dims(),[px,py]=lastPt,out=px<0||py<0||px>W||py>H;if(g&&(out||(!d.nw&&rulerHit(px,py))))guides.splice(d.gd,1);guideUI();draw(true)}
 if(d&&(d.mv||d.rs))selUI()};
$('pv').addEventListener('pointerup',e=>{if(tool){toolUp(e);return}endDrag()});$('pv').addEventListener('pointercancel',endDrag);
$('pv').addEventListener('wheel',e=>{const[mx,my]=pt(e),t=pick(mx,my);if(!t||!(t.t=='win'))return;e.preventDefault();setAF(t.w.fi);zoomAt(t.w,mx,my,Math.exp(-e.deltaY*.0015))},{passive:false});
const actW=()=>wins.find(w=>w.fi==af)||wins[0];
$('zi').onclick=()=>{const w=actW();if(w)zoomAt(w,w.ix+w.iw/2,w.iy+w.ih/2,1.3)};
$('zo').onclick=()=>{const w=actW();if(w)zoomAt(w,w.ix+w.iw/2,w.iy+w.ih/2,1/1.3)};
$('zf').onclick=()=>{const w=actW();if(w){delete view[w.fi];draw()}};
document.querySelectorAll('.bms button').forEach(b=>b.onclick=()=>{bm=b.dataset.bm;document.querySelectorAll('.bms button').forEach(o=>o.classList.toggle('on',o===b));
 if(bm&&layers.length&&!layers.some(L=>L.fwd))status('Basemaps need a known CRS. Use Set CRS on the layer.');draw()});

/* ---------- frames and objects: add, delete, properties ---------- */
function rekey(i){const nv={},np={};for(const k in view){const j=+k;if(j<i)nv[j]=view[k];else if(j>i)nv[j-1]=view[k]}
 for(const k in pos){const[a,b]=k.split(':'),j=+a;if(j<i)np[k]=pos[k];else if(j>i)np[(j-1)+':'+b]=pos[k]}const ne={};for(const k in esz){const[a,b]=k.split(':'),j=+a;if(j<i)ne[k]=esz[k];else if(j>i)ne[(j-1)+':'+b]=esz[k]}vlayers.forEach(v=>{if(v.fi>i)v.fi--;else if(v.fi==i)v.fi=Math.max(0,Math.min(i,FR.length-1))});esz=ne;const ee={};for(const k in EP){const[a,b]=k.split(':'),j=+a;if(j<i)ee[k]=EP[k];else if(j>i)ee[(j-1)+':'+b]=EP[k]}EP=ee;view=nv;pos=np}
function delSel(){if(!sel)return;if(sel.k=='frame'){FR.splice(sel.i,1);fsel.splice(sel.i,1);rekey(sel.i);meas=meas.filter(m=>m.fi!=sel.i).map(m=>m.fi>sel.i?{...m,fi:m.fi-1}:m);custom=true;ui()}else objs.splice(sel.i,1);select(null)}
const newObj=o=>{objs.push(o);select({k:'obj',i:objs.length-1})};
$('addf').onclick=()=>{FR.push(newFR(.3,.3,.4,.4));fsel.push(layers.length?0:-1);custom=true;ui();select({k:'frame',i:FR.length-1})};
$('addt').onclick=()=>newObj({type:'text',fx:.3,fy:.4,fw:.35,fh:.1,text:'Your text here',font:'Arial',size:14,bold:false,italic:false,color:'#000000',align:'left',bg:'#ffffff',bgOn:false,border:false,bcol:'#000000'});
$('addc').onclick=()=>newObj({type:'chart',fx:.55,fy:.55,fw:.38,fh:.32,ctype:'hist',layer:layers.length?0:-1,bins:10,title:'',ymode:'area',cmode:'ramp',color:'#2171b5',size:9,grid:true,border:true,bg:true});
$('addi').onclick=()=>$('imgf').click();
$('imgf').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const rd=new FileReader();rd.onload=()=>{const im=new Image();im.onload=()=>{const[W,H]=dims(),w=.25*W,h=w*im.naturalHeight/im.naturalWidth;newObj({type:'image',fx:.05,fy:.05,fw:.25,fh:h/H,img:im})};im.src=rd.result};rd.readAsDataURL(f)};
const opts=(arr,v)=>arr.map(a=>{const[val,lab]=Array.isArray(a)?a:[a,a];return`<option value="${esc(val)}"${val==v?' selected':''}>${esc(lab)}</option>`}).join('');
const layerOpts=v=>opts([[-1,'(none)'],...layers.map((L,i)=>[i,L.name])],v);
const ckb=(p,l,v)=>`<label class="ck"><input type="checkbox" data-p="${p}"${v?' checked':''}> ${l}</label>`;
function elUI(){const{fi,key}=selEl,el=$('selp'),g=(n,d)=>gp(fi,key,n,d),T={na:'North arrow',sb:'Scale bar',leg:'Legend'}[key],
 ck=(n,l,v)=>`<label class="ck"><input type="checkbox" data-ep="${n}"${v?' checked':''}> ${l}</label>`,col=(n,l,v)=>`<div><label>${l}</label><input type="color" data-ep="${n}" value="${v}"></div>`;
 let h=`<div class="lyr"><header><small>Map frame ${fi+1}</small><b>${T}</b><button data-close aria-label="Close">×</button></header>${ck('show','Show',g('show',$(key).checked))}<label>Size (1 = default)</label><input type="number" data-ep="size" value="${+(esz[fi+':'+key]||1).toFixed(2)}" step="0.1" min="0.2" max="8">`;
 if(key=='na')h+=`<label>Style</label><select data-ep="style" data-tiles="na">${opts([['split','Split arrow'],['simple','Simple arrow'],['compass','Compass star'],['circle','Circle arrow'],['star8','Eight-point star']],g('style',$('nas').value))}</select><div class="r">${col('color','Symbol colour',g('color','#000000'))}<div></div></div><div class="r">${ck('bgOn','Background',g('bgOn',true))}${col('bg','',g('bg','#ffffff'))}</div>`;
 if(key=='sb')h+=`<label>Style</label><select data-ep="style" data-tiles="sb">${opts([['alt','Alternating bar'],['line','Line with ticks'],['stepped','Stepped bar'],['hollow','Hollow bar'],['ratio','Ratio only (1:N)']],g('style',$('sbs').value))}</select><label>Units</label><select data-ep="units">${opts([['auto','Automatic (m / km)'],['m','Metres'],['km','Kilometres'],['mi','Miles'],['ft','Feet']],g('units','auto'))}</select><div class="r">${col('color','Bar colour',g('color','#000000'))}<div></div></div><div class="r">${ck('bgOn','Background',g('bgOn',true))}${col('bg','',g('bg','#ffffff'))}</div>`;
 if(key=='leg')h+=`<label>Title</label><input data-ep="title" value="${esc(g('title',$('ltitle').value))}"><label>Font</label><select data-ep="font">${opts([['','Same as map'],...FONTS],g('font',$('lfont').value))}</select><div class="r">${col('color','Text colour',g('color','#000000'))}<div></div></div><div class="r">${ck('bgOn','Background',g('bgOn',true))}${col('bg','',g('bg','#ffffff'))}</div>${ck('border','Border',g('border',true))}`;
 h+=`<button class="s" data-eact="hide">Hide this element</button></div>`;el.innerHTML=h}
function selUI(){if(selEl&&!sel){elUI();return}const o=getSel(),el=$('selp');if(!o){el.innerHTML='';return}
 const[W,H]=dims(),kind=sel.k=='frame'?'frame':o.type,f1=v=>+v.toFixed(1),N=(k,l,v)=>`<div><label>${l}</label><input type="number" data-p="${k}" value="${v}" step="any"></div>`;
 let h=`<div class="lyr"><header><small>Selected on the sheet</small><b>${kind=='frame'?'Map frame '+(sel.i+1):{text:'Text box',chart:'Chart',image:'Image or logo'}[kind]||{line:'Line',poly:'Polygon',rect:'Rectangle',circle:'Circle'}[o.kind]||kind}</b><button data-close aria-label="Close">×</button></header><div class="r">${N('x','X (mm)',f1(o.fx*W))}${N('y','Y (mm)',f1(o.fy*H))}${N('w','Width (mm)',f1(o.fw*W))}${N('h','Height (mm)',f1(o.fh*H))}</div>`;
 if(kind=='frame'){const fi=sel.i,V=k=>gp(fi,k,'show',$(k).checked);
  h+=`<label>Layer</label><select data-p="layer">${layerOpts(fsel[fi])}</select>
  <label class="ck"><input type="checkbox" data-p="ifon"${o.ifon?' checked':''}> Inner frame (map border)</label>
  <div class="r"><div><label>Colour</label><input type="color" data-p="ifcol" value="${o.ifcol}"></div>${N('ifw','Width (mm)',o.ifw)}</div>
  <div class="r"><div><label>Line</label><select data-p="ifs">${opts([['solid','Solid'],['double','Double'],['dash','Dashed'],['dot','Dotted']],o.ifs)}</select></div><div><label>Map background</label><input type="color" data-p="iback" value="${o.iback}"></div></div>
  ${N('inset','Inset around data (%)',o.inset)}
  <label>Elements shown in this frame</label><div class="r4" style="grid-template-columns:1fr 1fr 1fr"><label class="ck"><input type="checkbox" data-ek="leg"${V('leg')?' checked':''}>Legend</label><label class="ck"><input type="checkbox" data-ek="na"${V('na')?' checked':''}>North arrow</label><label class="ck"><input type="checkbox" data-ek="sb"${V('sb')?' checked':''}>Scale bar</label></div>
  <p class="sub">The grid and basemap of this frame are under <b>Grid</b> below the sheet.</p>
  <button class="s" data-act="match">Match frame to data shape</button>`}
 if(kind=='text')h+=`<label>Text</label><textarea data-p="text" rows="3">${esc(o.text)}</textarea><div class="r"><div><label>Font</label><select data-p="font">${opts(FONTS,o.font)}</select></div>${N('size','Size (pt)',o.size)}</div>
  <div class="r"><div><label>Colour</label><input type="color" data-p="color" value="${o.color}"></div><div><label>Align</label><select data-p="align" data-tiles="align">${opts([['left','Left'],['center','Centre'],['right','Right']],o.align)}</select></div></div>
  <div class="r">${ckb('bold','Bold',o.bold)}${ckb('italic','Italic',o.italic)}</div><div class="r">${ckb('bgOn','Background',o.bgOn)}<div><input type="color" data-p="bg" value="${o.bg}"></div></div><div class="r">${ckb('border','Border',o.border)}<div><input type="color" data-p="bcol" value="${o.bcol}"></div></div>`;
 if(kind=='chart')h+=`<div class="r"><div><label>Chart type</label><select data-p="ctype" data-tiles="ctype">${opts([['hist','Histogram'],['bar','Class bars'],['pie','Pie chart'],['cum','Cumulative curve'],['stats','Statistics table']],o.ctype)}</select></div><div><label>Layer</label><select data-p="layer">${layerOpts(o.layer)}</select></div></div>
  <label>Title (blank for automatic)</label><input data-p="title" value="${esc(o.title)}">
  <div class="r">${N('bins','Histogram bins',o.bins)}${N('size','Text size (pt)',o.size)}</div>
  <div class="r"><div><label>Y axis shows</label><select data-p="ymode">${opts([['area','Area (km²)'],['count','Pixel count'],['pct','Percent']],o.ymode)}</select></div><div><label>Colours</label><select data-p="cmode">${opts([['ramp','From symbology'],['single','Single colour']],o.cmode)}</select></div></div>
  <div class="r"><div><label>Colour</label><input type="color" data-p="color" value="${o.color}"></div><div></div></div><div class="r">${ckb('grid','Grid lines',o.grid)}${ckb('border','Border',o.border)}</div>${ckb('bg','White background',o.bg)}`;
 if(kind=='shape')h+=`<div class="r"><div><label>Line colour</label><input type="color" data-p="color" value="${o.color}"></div>${N('lw','Line width (mm)',o.lw)}</div><label>Line style</label><select data-p="dash">${opts([['solid','Solid'],['dash','Dashed'],['dot','Dotted']],o.dash)}</select>${o.kind!='line'?`<div class="r">${ckb('fill','Fill',o.fill)}<div><input type="color" data-p="fcol" value="${o.fcol}"></div></div><label>Fill opacity</label><input type="range" data-p="fop" min="0.05" max="1" step="0.05" value="${o.fop}">`:''}`;
 h+=`<div class="r">${sel.k=='obj'?'<button class="s" data-act="front">Bring to front</button>':'<div></div>'}<button class="s" data-act="del">Delete</button></div></div>`;el.innerHTML=h}
$('selp').addEventListener('input',e=>{const t=e.target,p=t.dataset.p,ep=t.dataset.ep,ek=t.dataset.ek;
 if(ep&&selEl){const k=selEl.fi+':'+selEl.key;if(ep=='size')esz[k]=Math.max(.2,+t.value||1);else{EP[k]=EP[k]||{};EP[k][ep]=t.type=='checkbox'?t.checked:t.value}later();return}
 if(ek&&sel&&sel.k=='frame'){const k=sel.i+':'+ek;EP[k]=EP[k]||{};EP[k].show=t.checked;later();return}
 const gk=t.dataset.g,fk=t.dataset.f2;
 if(gk&&sel&&sel.k=='frame'){const o=getSel();o.g=o.g||{};o.g[gk]=t.type=='checkbox'?t.checked:t.value;later();return}
 if(fk&&sel&&sel.k=='frame'){const o=getSel();o[fk]=t.type=='checkbox'?t.checked:t.type=='range'?+t.value:t.value;later();return}
 if(!p||!sel)return;const o=getSel(),[W,H]=dims(),v=t.type=='checkbox'?t.checked:t.type=='number'||t.type=='range'?+t.value:t.value;
 if(p=='x')o.fx=v/W;else if(p=='y')o.fy=v/H;else if(p=='w')o.fw=Math.max(v,2)/W;else if(p=='h')o.fh=Math.max(v,2)/H;
 else if(p=='layer'&&sel.k=='frame'){fsel[sel.i]=+v;delete view[sel.i];ui()}
 else if(p=='layer')o.layer=+v;else o[p]=v;
 if(sel.k=='frame')custom=true;later()});
$('selp').addEventListener('click',e=>{const a=e.target.dataset.act;if(a=='del')delSel();if(a=='match'&&sel&&sel.k=='frame')matchFrame(sel.i);
 if(a=='rstf'&&sel&&sel.k=='frame'){const o=getSel();delete o.g;delete o.bm;delete o.op;delete o.hdr;selUI();draw(true)}
 if(e.target.dataset.eact=='hide'&&selEl){const k=selEl.fi+':'+selEl.key;EP[k]=EP[k]||{};EP[k].show=false;selEl=null;selUI();draw(true)}if(a=='front'&&sel&&sel.k=='obj'){const o=objs.splice(sel.i,1)[0];objs.push(o);select({k:'obj',i:objs.length-1})}});
document.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;if(draftKey(e))return;if(selEl&&(e.key=='Delete'||e.key=='Backspace')){e.preventDefault();const k=selEl.fi+':'+selEl.key;EP[k]=EP[k]||{};EP[k].show=false;selEl=null;selUI();draw(true);return}if(!sel)return;
 if(e.key=='Delete'||e.key=='Backspace'){e.preventDefault();delSel();return}
 const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();const o=getSel(),[W,H]=dims(),k=e.shiftKey?5:1;o.fx+=d[0]*k/W;o.fy+=d[1]*k/H;if(sel.k=='frame')custom=true;selUI();redraw()}});

/* ---------- drawing tools, measurements, rulers ---------- */
const winAt=(mx,my)=>wins.find(w=>mx>=w.ix&&mx<=w.ix+w.iw&&my>=w.iy&&my<=w.iy+w.ih);
const TOOLHINT={line:'Drag on the sheet to draw a line.',poly:'Click the corners. Double-click or Enter finishes, Backspace removes a point, Esc cancels.',rect:'Drag to draw a rectangle.',circle:'Drag from the centre outwards.',marea:'Click the corners of the area inside a map frame. Double-click or Enter finishes.',mdist:'Click points along the route inside a map frame. Double-click or Enter finishes.'};
function setTool(t){tool=(tool==t)?'':t;draft=null;if(tool){sel=null;selUI()}
 document.querySelectorAll('.tls button[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool==tool));
 $('toolhint').textContent=tool?TOOLHINT[tool]:'';$('pv').style.cursor=tool?'crosshair':'default';status('');draw(true)}
document.querySelectorAll('.tls button[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
function mmToNat(fi,mx,my){const w=wins.find(w=>w.fi==fi),v=curV(w),s=w.s0*v.z;return[v.cx+(mx-(w.ix+w.iw/2))/s,v.cy-(my-(w.iy+w.ih/2))/s]}
function measureGeo(L,pts,kind){
 const geo=!!(L&&L.fwd),P=geo?pts.map(p=>L.fwd(p)):pts,R=6371008.8,rd=Math.PI/180,closed=kind=='area',n=P.length;let len=0,area=0;
 for(let i=0;i<(closed?n:n-1);i++){const a=P[i],b=P[(i+1)%n];
  if(geo){const dl=(b[0]-a[0])*rd,dp=(b[1]-a[1])*rd,h=Math.sin(dp/2)**2+Math.cos(a[1]*rd)*Math.cos(b[1]*rd)*Math.sin(dl/2)**2;len+=2*R*Math.asin(Math.min(1,Math.sqrt(h)))}
  else len+=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(closed)area+=geo?(b[0]-a[0])*rd*(2+Math.sin(a[1]*rd)+Math.sin(b[1]*rd)):a[0]*b[1]-b[0]*a[1]}
 area=closed?(geo?Math.abs(area)*R*R/2:Math.abs(area)/2):0;return{len,area,geo}}
const fn2=v=>v.toLocaleString('en',{maximumFractionDigits:2});
const fmtLen=(l,geo)=>!geo?fmtV(l)+' map units':l<1000?fn2(l)+' m':fn2(l/1000)+' km';
const fmtArea=(a,geo)=>!geo?fmtV(a)+' map units²':a<1e4?fn2(a)+' m²':a<1e6?fn2(a/1e4)+' ha':fn2(a/1e6)+' km² ('+fn2(a/1e4)+' ha)';
function measLines(L,m){const r=measureGeo(L,m.pts,m.kind);return m.kind=='area'?['Area: '+fmtArea(r.area,r.geo),'Perimeter: '+fmtLen(r.len,r.geo)]:['Distance: '+fmtLen(r.len,r.geo)]}
function measUI(){$('meas').innerHTML=meas.length?'<label>Measurements</label>'+meas.map((m,i)=>`<div class="mrow"><span>${i+1}. ${esc(measLines(layers[fsel[m.fi]],m).join(' · '))}</span><span><input type="checkbox" data-mi="${i}"${m.label?' checked':''} title="Show label on map"> <button class="s" data-mdel="${i}">×</button></span></div>`).join(''):''}
$('meas').addEventListener('click',e=>{const d=e.target.dataset.mdel;if(d!=null){meas.splice(+d,1);measUI();draw()}});
$('meas').addEventListener('input',e=>{const i=e.target.dataset.mi;if(i!=null){meas[+i].label=e.target.checked;later()}});
function drawMeas(x,L,fi,PX,PY,u){
 meas.forEach(m=>{if(m.fi!=fi)return;const p=m.pts.map(q=>[PX(q[0]),PY(q[1])]);x.save();x.lineJoin='round';x.lineCap='round';x.strokeStyle=m.color;x.lineWidth=m.w;x.beginPath();
  p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));if(m.kind=='area'){x.closePath();x.globalAlpha=.22;x.fillStyle=m.color;x.fill();x.globalAlpha=1}x.stroke();
  x.fillStyle='#fff';p.forEach(q=>{x.beginPath();x.arc(q[0],q[1],m.w*1.3,0,7);x.fill();x.stroke()});
  if(m.label){const ls=measLines(L,m),fs=m.size*.3528;x.font=`bold ${fs}px ${FAM}`;const tw=Math.max(...ls.map(t=>x.measureText(t).width))+fs,th=ls.length*fs*1.25+fs*.5;
   const cx=m.kind=='area'?p.reduce((a,q)=>a+q[0],0)/p.length:p[p.length-1][0],cy=m.kind=='area'?p.reduce((a,q)=>a+q[1],0)/p.length:p[p.length-1][1]-th/2-m.w*2;
   x.fillStyle='rgba(255,255,255,.88)';x.fillRect(cx-tw/2,cy-th/2,tw,th);x.strokeStyle='#333';x.lineWidth=.15;x.strokeRect(cx-tw/2,cy-th/2,tw,th);
   x.fillStyle='#000';x.textAlign='center';x.textBaseline='middle';ls.forEach((t,i)=>x.fillText(t,cx,cy-th/2+fs*.25+fs*.625+i*fs*1.25))}
  x.restore()})}
function liveMeasure(){const d=draft;if(!d||d.fi==null)return;const L=layers[fsel[d.fi]],kind=d.tool=='marea'?'area':'dist',pts=[...d.pts,d.cur].map(p=>mmToNat(d.fi,p[0],p[1]));
 if(pts.length<2)return;status(measLines(L,{kind,pts}).join('  |  '))}

function shapePath(o,r){
 if(o.kind=='rect')return{p:[[r.x,r.y],[r.x+r.w,r.y],[r.x+r.w,r.y+r.h],[r.x,r.y+r.h]],closed:true};
 if(o.kind=='circle'){const p=[];for(let i=0;i<72;i++){const a=i/72*2*Math.PI;p.push([r.x+r.w/2+Math.cos(a)*r.w/2,r.y+r.h/2+Math.sin(a)*r.h/2])}return{p,closed:true}}
 return{p:o.pts.map(q=>[r.x+q[0]*r.w,r.y+q[1]*r.h]),closed:o.kind=='poly'}}
function drawShape(x,o,r){const{p,closed}=shapePath(o,r);x.save();x.beginPath();p.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b));if(closed)x.closePath();
 if(closed&&o.fill){x.globalAlpha=+o.fop;x.fillStyle=o.fcol;x.fill();x.globalAlpha=1}
 x.strokeStyle=o.color;x.lineWidth=o.lw;x.setLineDash(o.dash=='dash'?[o.lw*4,o.lw*2.5]:o.dash=='dot'?[o.lw,o.lw*2]:[]);x.lineJoin='round';x.lineCap='round';x.stroke();x.restore()}
function shapeHit(o,r,mx,my){const{p,closed}=shapePath(o,r),tol=Math.max(1.5,o.lw),n=p.length;
 for(let i=0;i<(closed?n:n-1);i++){const a=p[i],b=p[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l2=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((mx-a[0])*dx+(my-a[1])*dy)/l2));
  if(Math.hypot(mx-a[0]-t*dx,my-a[1]-t*dy)<=tol)return true}
 if(closed&&o.fill){let c=false;for(let i=0,j=n-1;i<n;j=i++)if((p[i][1]>my)!=(p[j][1]>my)&&mx<(p[j][0]-p[i][0])*(my-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c}
 return false}
function mkShape(kind,pts){const[W,H]=dims();let x0=Math.min(...pts.map(p=>p[0])),x1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1])),y1=Math.max(...pts.map(p=>p[1]));
 if(x1-x0<4){const c=(x0+x1)/2;x0=c-2;x1=c+2}if(y1-y0<4){const c=(y0+y1)/2;y0=c-2;y1=c+2}
 const bw=x1-x0,bh=y1-y0;
 newObj({type:'shape',kind,fx:x0/W,fy:y0/H,fw:bw/W,fh:bh/H,pts:(kind=='rect'||kind=='circle')?null:pts.map(p=>[(p[0]-x0)/bw,(p[1]-y0)/bh]),color:$('dcol').value,lw:+$('dw').value||.6,fill:$('dfill').checked,fcol:$('dfcol').value,fop:+$('dfop').value,dash:'solid'})}
function finishDraft(){const d=draft;if(!d)return;draft=null;const T=d.tool;let pts=d.pts;if(d.drag)pts=[d.pts[0],d.cur];
 if(T=='line'||T=='rect'||T=='circle'){const a=pts[0],b=pts[1];if(Math.hypot(b[0]-a[0],b[1]-a[1])<2){redraw();return}
  if(T=='line')mkShape('line',[a,b]);else if(T=='rect')mkShape('rect',[[Math.min(a[0],b[0]),Math.min(a[1],b[1])],[Math.max(a[0],b[0]),Math.max(a[1],b[1])]]);
  else{const r=Math.hypot(b[0]-a[0],b[1]-a[1]);mkShape('circle',[[a[0]-r,a[1]-r],[a[0]+r,a[1]+r]])}}
 else if(T=='poly'){if(pts.length<3){redraw();return}mkShape('poly',pts)}
 else{if(pts.length<(T=='marea'?3:2)){status('Not enough points.');redraw();return}
  meas.push({fi:d.fi,kind:T=='marea'?'area':'dist',pts:pts.map(p=>mmToNat(d.fi,p[0],p[1])),color:$('dcol').value,w:+$('dw').value||.6,size:9,label:true});measUI()}
 const t=tool;setTool(t);status('')}
function toolDown(e){const[mx,my]=pt(e),T=tool;
 if(['poly','marea','mdist'].includes(T)){
  if(!draft){let fi;if(T!='poly'){const w=winAt(mx,my);if(!w){status('Start inside a map frame.');return}fi=w.fi}draft={tool:T,pts:[[mx,my]],cur:[mx,my],fi}}
  else{const f=draft.pts[0];if(draft.pts.length>=3&&T!='mdist'&&Math.hypot(mx-f[0],my-f[1])<2.5){finishDraft();return}draft.pts.push([mx,my])}
  redraw();return}
 draft={tool:T,pts:[[mx,my]],cur:[mx,my],drag:1};$('pv').setPointerCapture(e.pointerId)}
function toolMove(e){const[mx,my]=pt(e);$('pv').style.cursor='crosshair';if(!draft)return;draft.cur=[mx,my];if(draft.fi!=null)liveMeasure();redraw()}
function toolUp(e){if(draft&&draft.drag){const[mx,my]=pt(e);draft.cur=[mx,my];finishDraft()}}
$('pv').addEventListener('dblclick',e=>{if(draft&&['poly','marea','mdist'].includes(draft.tool)){draft.pts.pop();finishDraft();return}if(!tool){const[mx,my]=pt(e),i=guideAt(mx,my);if(i>=0){guides.splice(i,1);guideUI();draw(true)}}});
function draftKey(e){if(draft){if(e.key=='Escape'){draft=null;status('');redraw();return true}if(e.key=='Enter'){finishDraft();return true}
  if(e.key=='Backspace'&&draft.pts.length>1&&!draft.drag){draft.pts.pop();redraw();return true}return false}
 if(tool&&e.key=='Escape'){setTool('');return true}return false}
function drawDraft(x){const d=draft;if(!d)return;const T=d.tool,col=T[0]=='m'?'#e63946':$('dcol').value;x.save();x.strokeStyle=col;x.lineWidth=Math.max(.3,+$('dw').value||.6);x.setLineDash([2,1.5]);x.beginPath();
 const P=d.drag?[d.pts[0],d.cur]:[...d.pts,d.cur];
 if(T=='rect'&&d.drag){const a=P[0],b=P[1];x.rect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]))}
 else if(T=='circle'&&d.drag){x.arc(P[0][0],P[0][1],Math.hypot(P[1][0]-P[0][0],P[1][1]-P[0][1]),0,7)}
 else{P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));if(T=='poly'||T=='marea')x.closePath()}
 x.stroke();x.setLineDash([]);x.fillStyle=col;P.slice(0,-1).forEach(p=>{x.beginPath();x.arc(p[0],p[1],.8,0,7);x.fill()});x.restore()}
function curInfo(e){const[mx,my]=pt(e);lastPt=[mx,my];let t=`${mx.toFixed(1)}, ${my.toFixed(1)} mm`;const w=winAt(mx,my);
 if(w&&layers[fsel[w.fi]]){const L=layers[fsel[w.fi]],n=mmToNat(w.fi,mx,my);t+=L.geo?`   |   Lon ${n[0].toFixed(5)}, Lat ${n[1].toFixed(5)}`:`   |   ${fmtV(n[0])}, ${fmtV(n[1])}`;
  if(L.fwd&&!L.geo){const ll=L.fwd(n);t+=`   |   Lon ${ll[0].toFixed(5)}, Lat ${ll[1].toFixed(5)}`}}
 $('cur').textContent=t;readout(mx,my,w)}
function readout(mx,my,w){const L=w&&layers[fsel[w.fi]],n=L&&mmToNat(w.fi,mx,my),ll=L&&(L.geo?n:L.fwd?L.fwd(n):null);
 $('r-mm').textContent=`${mx.toFixed(1)}, ${my.toFixed(1)} mm`;$('r-grid').textContent=n&&!L.geo?`${Math.round(n[0])}, ${Math.round(n[1])}`:'-';$('r-ll').textContent=ll?`${ll[0].toFixed(5)}, ${ll[1].toFixed(5)}`:'-'}

function drawRuler(x,W,H,mode){const k=Math.max(1,Math.min(W,H)/210),bt=5.5*k,sides=mode=='print'?'tblr':'tl';
 x.save();x.textAlign='center';x.textBaseline='middle';x.font=`${1.9*k}px Arial`;
 for(const sd of sides){const hor=sd=='t'||sd=='b',L=hor?W:H,e=sd=='t'||sd=='l'?0:(hor?H:W),dir=sd=='t'||sd=='l'?1:-1;
  x.fillStyle=mode=='print'?'#fff':'rgba(250,248,240,.94)';
  if(hor)x.fillRect(0,dir>0?0:H-bt,W,bt);else x.fillRect(dir>0?0:W-bt,0,bt,H);
  x.strokeStyle='#222';x.fillStyle='#222';x.lineWidth=.12*k;x.beginPath();
  for(let m=0;m<=L;m++){const l=bt*(m%10==0?.45:m%5==0?.32:.2);if(hor){x.moveTo(m,e);x.lineTo(m,e+dir*l)}else{x.moveTo(e,m);x.lineTo(e+dir*l,m)}}
  x.moveTo(hor?0:e+dir*bt,hor?e+dir*bt:0);x.lineTo(hor?W:e+dir*bt,hor?e+dir*bt:H);x.stroke();
  for(let m=10;m<L;m+=10){const c=e+dir*bt*.72;if(hor)x.fillText(String(m/10),m,c);else x.fillText(String(m/10),c,m)}}
 x.fillStyle='#222';x.fillText('cm',bt*.5,bt*.5);x.restore()}

/* preset layouts */
function matchRect(c,L){const ar=(L.bb[2]-L.bb[0])/(L.bb[3]-L.bb[1]);let w=c.w,h=c.w/ar;if(h>c.h){h=c.h;w=h*ar}return{x:c.x+(c.w-w)/2,y:c.y+(c.h-h)/2,w,h}}
function matchFrame(i){const L=layers[fsel[i]];if(!L)return;const[W,H]=dims(),f=FR[i],r=matchRect({x:f.fx*W,y:f.fy*H,w:f.fw*W,h:f.fh*H},L);f.fx=r.x/W;f.fy=r.y/H;f.fw=r.w/W;f.fh=r.h/H;custom=true;selUI();draw(true)}
function syncLayout(){if(custom)return;const[W,H]=dims(),u=Math.min(W,H)/210,m=+$('margin').value,top=m+($('title').value?12*u:0)+($('sub').value?6*u:0),lab=6.5*u,hdr=$('crs').checked?4*u:0;
 const x0=m+lab,y0=top+hdr+5.5*u,cw=W-m-lab-x0,ch=H-m-5.5*u-y0,gx=2*lab+4*u,gy=11*u+hdr+4*u;
 const[c,r]={s:[1,1],h:[2,1],v:[1,2],q:[2,2]}[$('layout').value],fw=(cw-gx*(c-1))/c,fh=(ch-gy*(r-1))/r,old=FR;FR=[];
 for(let j=0;j<r;j++)for(let i=0;i<c;i++){const k=FR.length;let cell={x:x0+i*(fw+gx),y:y0+j*(fh+gy),w:fw,h:fh};const L=layers[fsel[k]==null?Math.min(k,layers.length-1):fsel[k]];if(L)cell=matchRect(cell,L);
  const o=old[k]?{ifon:old[k].ifon,ifcol:old[k].ifcol,ifw:old[k].ifw,ifs:old[k].ifs,iback:old[k].iback,inset:old[k].inset,g:old[k].g,bm:old[k].bm,op:old[k].op,hdr:old[k].hdr}:{};Object.keys(o).forEach(q=>{if(o[q]===undefined)delete o[q]});FR.push(newFR(cell.x/W,cell.y/H,cell.w/W,cell.h/H,o))}
 while(fsel.length>FR.length)fsel.pop();for(const k in view)if(+k>=FR.length)delete view[k];for(const k in pos)if(+k.split(':')[0]>=FR.length)delete pos[k];
 meas=meas.filter(m=>m.fi<FR.length);vlayers.forEach(v=>{if(v.fi>=FR.length)v.fi=FR.length-1});if(sel&&sel.k=='frame'&&sel.i>=FR.length)sel=null}
$('rst').onclick=()=>{pos={};esz={};draw()};

/* ---------- panel UI ---------- */
const picker=(L)=>`<label>Colour ramp</label><div class="rp"><div class="rpb" data-open="1" tabindex="0" title="${esc(L.sym.ramp)}" style="background:${grad(L.sym.ramp,L.sym.inv)}"></div><div class="rpl" hidden>${Object.keys(RAMPS).map(k=>`<div class="rpi" data-ramp="${esc(k)}" ><i style="background:${grad(k)}"></i><span>${esc(k)}</span></div>`).join('')}</div></div><div class="rn">${esc(L.sym.ramp)}</div>`;
function ui(){
 measUI();vUI();fgUI();
 $('layers').innerHTML=layers.map((L,i)=>{if(L.virtual)return'';const s=L.sym,m=s.mode;let b='';
  if(m=='stretch')b=picker(L)+`<div class="r"><div><label>Min</label><input type="number" data-k="min" value="${s.min}" step="any"></div><div><label>Max</label><input type="number" data-k="max" value="${s.max}" step="any"></div></div><label class="ck"><input type="checkbox" data-k="inv"${s.inv?' checked':''}> Invert ramp</label>`;
  if(m=='rgb')b=`<div class="r"><div><label>Stretch min</label><input type="number" data-k="min" value="${s.min}" step="any"></div><div><label>Stretch max</label><input type="number" data-k="max" value="${s.max}" step="any"></div></div>`;
  if(m=='single')b=`<div class="r"><div><label>Symbol colour</label><input type="color" data-k="color" value="${s.color}"></div><div><label>Legend label</label><input data-k="label" value="${esc(s.label)}"></div></div>`;
  if(m=='classified')b=picker(L)+`<div class="r"><div><label>Classes</label><input type="number" data-k="n" value="${s.n}" min="1" max="20"></div><div><label>Method</label><select data-k="method"><option value="equal"${s.method=='equal'?' selected':''}>Equal interval</option><option value="quantile"${s.method=='quantile'?' selected':''}>Quantile</option></select></div></div>
   <label>Symbol / upper value / label</label>${s.rows.map((q,j)=>`<div class="rw"><input type="color" data-r="${j}" data-f="color" value="${q.color}"><input type="number" step="any" data-r="${j}" data-f="hi" value="${+q.hi.toPrecision(6)}"${j==s.rows.length-1?' disabled':''}><input data-r="${j}" data-f="label" value="${esc(q.label)}"></div>`).join('')}`;
  if(m=='unique')b=picker(L)+`<label>Symbol / value / label</label>${s.capped?'<div class="rn">More than 100 values, showing the first 100.</div>':''}${s.rows.map((q,j)=>`<div class="rw"><input type="color" data-r="${j}" data-f="color" value="${q.color}"><input value="${esc(q.val)}" disabled><input data-r="${j}" data-f="label" value="${esc(q.label)}"></div>`).join('')}`;
  return`<div class="lyr" data-i="${i}"><header><small>Raster layer</small><b>${esc(L.name)}</b><button data-close aria-label="Close">×</button></header><span class="meta">${esc(L.crs)} · ${L.w}×${L.h} px · ${L.nb} band${L.nb>1?'s':''}</span>
  <div class="rn">${esc(L.projNote||'')}</div><div class="r"><input data-crs placeholder="EPSG code or PROJ string"><button class="s" data-crsapply>Set CRS</button></div>
  <label>Show</label><select data-k="mode" data-tiles="mode">${[['stretch','Stretched (continuous)'],['classified','Classified (graduated colours)'],['unique','Unique values'],['single','Single symbol'],['rgb','RGB composite']].filter(o=>o[0]!='rgb'||L.nb>=3).map(o=>`<option value="${o[0]}"${o[0]==m?' selected':''}>${o[1]}</option>`).join('')}</select>${b}
  <label class="ck"><input type="checkbox" data-nd="on"${L.nd!=null?' checked':''}> Hide this value (no data / background)</label>
  <input type="number" data-nd="val" step="any" placeholder="value to hide" value="${L.nd??''}">${L.bgAuto?'<div class="rn">Background value found automatically at the raster corners.</div>':''}
  <label class="ck"><input type="checkbox" data-ol="on"${L.ol.on?' checked':''}> Outline around the data</label>
  <div class="r"><div><label>Outline name</label><input data-ol="name" value="${esc(L.ol.name)}"></div><div><label>Type</label><select data-ol="type"><option value="footprint"${L.ol.type=='footprint'?' selected':''}>Data footprint</option><option value="extent"${L.ol.type=='extent'?' selected':''}>Extent box</option></select></div></div>
  <div class="r"><div><label>Colour</label><input type="color" data-ol="color" value="${L.ol.color}"></div><div><label>Width (mm)</label><input type="number" data-ol="w" step="0.1" min="0.1" value="${L.ol.w}"></div></div>
  <label class="ck"><input type="checkbox" data-ol="leg"${L.ol.leg?' checked':''}> Show outline in legend</label>
  <label class="ck"><button class="s" data-rm="${i}">Remove layer</button></label></div>`}).join('');
 const n=FR.length;
 $('frames').innerHTML=Array.from({length:n},(_,i)=>{if(fsel[i]==null||fsel[i]>=layers.length)fsel[i]=layers.length?Math.min(i,layers.length-1):-1;
  return`<label>Frame ${i+1} layer</label><select data-f="${i}"><option value="-1">Empty</option>${layers.map((L,j)=>`<option value="${j}"${fsel[i]==j?' selected':''}>${esc(L.name)}</option>`).join('')}</select>`}).join('')}

$('files').onchange=async e=>{const fl=[...e.target.files];e.target.value='';await loadFiles(fl)};
export async function loadFiles(fl){const grp={};if(!layers.length)fsel=[]; // frames left empty at start-up take the first files

 fl.forEach(f=>{const x=extOf(f.name);if(['zip','shp','dbf','prj','shx','cpg'].includes(x)){const b=f.name.replace(/\.[^.]+$/,'');(grp[b]=grp[b]||{})[x]=f}});
 const tf=fl.filter(f=>/\.(tiff?|gtif)$/i.test(f.name));if(tf.length)status('Reading '+tf.length+' raster file'+(tf.length>1?'s':'')+'…');
 const res=await Promise.all(tf.map(f=>addFile(f).catch(err=>{hooks.say(f.name+': '+err.message);return null})));
 res.forEach(L=>{if(L){layers.push(L);L.crsP&&L.crsP.then(()=>{ui();draw(true)})}});
 for(const b in grp){try{status('Reading '+b+'…');await addVector(grp[b],b)}catch(err){hooks.say(b+': '+err.message)}}
 objs.forEach(o=>{if(o.type=='chart'&&o.layer<0&&layers.length)o.layer=0});status('');syncLayout();ui();selUI();draw()}
const LY=$('layers'),cur=e=>{const c=e.target.closest('.lyr');return c?layers[c.dataset.i]:null};
LY.addEventListener('input',e=>{const L=cur(e);if(!L)return;const t=e.target,k=t.dataset.k,s=L.sym;
 if(t.dataset.ol){L.ol[t.dataset.ol]=t.type=='checkbox'?t.checked:t.type=='number'?+t.value:t.value;later();return}
 if(t.dataset.r!=null){const q=s.rows[+t.dataset.r],f=t.dataset.f;if(f=='color'||f=='label')q[f]=t.value;else return;later();return}
 if(!k||['mode','n','method'].includes(k))return;
 s[k]=t.type=='checkbox'?t.checked:t.type=='number'?+t.value:t.value;later()});
LY.addEventListener('change',async e=>{const L=cur(e);if(!L)return;const t=e.target,k=t.dataset.k,s=L.sym;
 if(t.dataset.nd){const c=t.closest('.lyr'),on=c.querySelector('[data-nd=on]').checked,v=c.querySelector('[data-nd=val]').value;L.nd=(on&&v!=='')?+v:(L.nd0===undefined?null:L.nd0);L.bgAuto=false;status('Updating…');await restat(L);status('');ui();draw();return}
 if(t.dataset.r!=null&&t.dataset.f=='hi'){const j=+t.dataset.r,v=+t.value;s.rows[j].hi=v;s.rows[j+1].lo=v;
  [j,j+1].forEach(i=>s.rows[i].label=`${fmtV(s.rows[i].lo)} - ${fmtV(s.rows[i].hi)}`);ui();draw();return}
 if(['mode','n','method'].includes(k)){s[k]=k=='n'?+t.value:t.value;if(k!='mode'||['classified','unique'].includes(s.mode))buildRows(L);ui();draw()}});
LY.addEventListener('click',async e=>{
 if(e.target.dataset.crsapply!=null){const L=cur(e),v=e.target.previousElementSibling.value.trim();if(!L||!v)return;status('Setting CRS…');
  if(/^\d+$/.test(v)){L.crs='EPSG:'+v;await resolveCRS(L,+v,false,true)}else{L.crs='Custom CRS';setProj(L,v)}L.sat=null;status('');ui();draw();return}
 const rm=e.target.dataset.rm;if(rm!=null){const i=+rm;layers.splice(i,1);fsel=fsel.map(v=>v==i?-1:v>i?v-1:v);view={};objs.forEach(o=>{if(o.layer!=null){if(o.layer==i)o.layer=-1;else if(o.layer>i)o.layer--}});ui();selUI();draw();return}
 const rp=e.target.closest('.rpb');if(rp){const l=rp.nextElementSibling;l.hidden=!l.hidden;return}
 const ri=e.target.closest('[data-ramp]'),L=cur(e);
 if(ri&&L){L.sym.ramp=ri.dataset.ramp;if(['classified','unique'].includes(L.sym.mode))recolor(L);ui();draw()}});
$('frames').addEventListener('change',e=>{fsel[+e.target.dataset.f]=+e.target.value;delete view[+e.target.dataset.f];syncLayout();draw()});
document.querySelectorAll('.drawer input:not([type=file]),.drawer select,#pen input').forEach(el=>{if(!el.closest('#layers,#frames,#selp,#fgrid'))el.addEventListener('input',()=>{const k=el.id;if(['paper','orient','margin','title','sub','layout'].includes(k)){if(k=='layout')custom=false;syncLayout();if(k=='layout')ui();if(sel)selUI()}later()})});
$('rlay').onclick=()=>{custom=false;syncLayout();ui();selUI();draw()};

/* ---------- export (strip based, no canvas size limit) ---------- */
const crcT=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=b=>{let c=~0;for(let i=0;i<b.length;i++)c=crcT[(c^b[i])&255]^(c>>>8);return(~c)>>>0};
const pchunk=(type,data)=>{const o=new Uint8Array(12+data.length),v=new DataView(o.buffer);v.setUint32(0,data.length);for(let i=0;i<4;i++)o[4+i]=type.charCodeAt(i);o.set(data,8);v.setUint32(8+data.length,crc32(o.subarray(4,8+data.length)));return o};
const physChunk=dpi=>{const d=new Uint8Array(9),v=new DataView(d.buffer),p=Math.round(dpi/.0254);v.setUint32(0,p);v.setUint32(4,p);d[8]=1;return pchunk('pHYs',d)};
async function pngWithDpi(blob,dpi){const u=new Uint8Array(await blob.arrayBuffer());return new Blob([u.subarray(0,33),physChunk(dpi),u.subarray(33)],{type:'image/png'})}
function patchJfif(h,dpi){if(h[2]==255&&h[3]==224&&h[6]==74&&h[7]==70){h[13]=1;h[14]=dpi>>8;h[15]=dpi&255;h[16]=dpi>>8;h[17]=dpi&255}}
function jpegInfo(b){let i=2;while(i<b.length-1){if(b[i]!=255){i++;continue}const m=b[i+1];if(m==255){i++;continue}if(m==216||m==1||(m>=208&&m<=215)){i+=2;continue}
 const len=b[i+2]<<8|b[i+3];if(m==194)throw new Error('progressive');if(m==221)throw new Error('restart');if(m==192||m==193)var sof=i;if(m==218)return{sof,sos:i,scan:i+2+len};i+=2+len}throw new Error('bad jpeg')}
async function joinJpegs(blobs,PW,PH,sh,dpi){
 const bs=[];for(const b of blobs)bs.push(new Uint8Array(await b.arrayBuffer()));const inf=bs.map(jpegInfo),h0=bs[0].slice(0,inf[0].scan),s=inf[0].sof;
 if(s==null||PH>65535)throw new Error('unsupported');
 for(let k=1;k<bs.length;k++){const h=bs[k].subarray(0,inf[k].scan);if(h.length!=h0.length)throw new Error('header');for(let i=0;i<h.length;i++)if(h[i]!=h0[i]&&i!=s+5&&i!=s+6)throw new Error('header')}
 let mh=1,mv=1;for(let c=0;c<h0[s+9];c++){const hv=h0[s+10+3*c+1];mh=Math.max(mh,hv>>4);mv=Math.max(mv,hv&15)}
 if(sh%(8*mv))throw new Error('mcu');const iv=Math.ceil(PW/(8*mh))*(sh/(8*mv));if(iv>65535)throw new Error('interval');
 h0[s+5]=PH>>8;h0[s+6]=PH&255;patchJfif(h0,dpi);
 const parts=[h0.subarray(0,inf[0].sos),new Uint8Array([255,221,0,4,iv>>8,iv&255]),h0.subarray(inf[0].sos)];
 bs.forEach((b,k)=>{if(b[b.length-2]!=255||b[b.length-1]!=217)throw new Error('eoi');if(k)parts.push(new Uint8Array([255,208+((k-1)%8)]));parts.push(b.subarray(inf[k].scan,b.length-2))});
 parts.push(new Uint8Array([255,217]));return new Blob(parts,{type:'image/jpeg'})}

$('exp').onclick=async()=>{
 const f=$('fmt').value,dpi=Math.max(30,Math.round(+$('dpi').value||300));let pm=dpi/25.4;
 const sz=()=>{const[W,H]=dims();return[Math.round(W*pm),Math.round(H*pm)]};let[PW,PH]=sz();
 if(PW*PH>4e8&&!await hooks.ask(`This export is ${(PW*PH/1e6).toFixed(0)} megapixels`,`At ${dpi} dpi the sheet is ${PW} × ${PH} pixels. It can take several minutes and a lot of memory. Do you want to continue?`))return;
 const btn=$('exp');btn.disabled=true;
 try{
  let P=await prep(pm);const[W,H]=dims(),nm=($('title').value||'map').replace(/\W+/g,'_')+'_'+$('paper').value,tick=()=>new Promise(r=>setTimeout(r,0));
  const save=(b,ext)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=nm+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
  const c=document.createElement('canvas'),strip=(y0,h)=>{c.width=PW;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});paint(x,P,pm,false,y0);return x};
  const blob=(t,q)=>new Promise(r=>c.toBlob(r,t,q));
  let sh=Math.min(2048,Math.max(16,Math.floor(16e6/PW/16)*16));
  const small=PW*PH<=8e7&&Math.max(PW,PH)<=16000,n=Math.ceil(PH/sh);
  if(f=='pdf'){const{jsPDF}=await import('jspdf'),d=new jsPDF({orientation:W>H?'l':'p',unit:'mm',format:[W,H]});
   for(let k=0,y0=0;y0<PH;k++,y0+=sh){status(`Rendering strip ${k+1} of ${n}…`);const h=Math.min(sh,PH-y0);strip(y0,h);
    d.addImage(c.toDataURL('image/jpeg',.9),'JPEG',0,y0/pm,W,h/pm+.02);await tick()}
   status('Saving PDF…');d.save(nm+'.pdf')}
  else if(f=='png'){
   if(small){strip(0,PH);save(await pngWithDpi(await blob('image/png'),dpi),'png')}
   else if(window.CompressionStream){
    const cs=new CompressionStream('deflate'),w=cs.writable.getWriter(),rd=cs.readable.getReader(),ih=new Uint8Array(13),v=new DataView(ih.buffer);
    v.setUint32(0,PW);v.setUint32(4,PH);ih[8]=8;ih[9]=2;
    const parts=[new Uint8Array([137,80,78,71,13,10,26,10]),pchunk('IHDR',ih),physChunk(dpi)];
    const pump=(async()=>{for(;;){const{done,value}=await rd.read();if(done)break;parts.push(pchunk('IDAT',value))}})();
    for(let k=0,y0=0;y0<PH;k++,y0+=sh){status(`Encoding PNG strip ${k+1} of ${n}…`);const h=Math.min(sh,PH-y0),d=strip(y0,h).getImageData(0,0,PW,h).data,raw=new Uint8Array(h*(1+PW*3));
     for(let r=0,o=0,i=0;r<h;r++){raw[o++]=0;for(let q=0;q<PW;q++,i+=4){raw[o++]=d[i];raw[o++]=d[i+1];raw[o++]=d[i+2]}}await w.write(raw)}
    await w.close();await pump;parts.push(pchunk('IEND',new Uint8Array(0)));save(new Blob(parts,{type:'image/png'}),'png')}
   else{hooks.say('This browser cannot write very large PNG files. Use a current Chrome, Edge, Firefox or Safari, or choose PDF.');}}
  else{
   let done=false;
   if(small){strip(0,PH);const b=await blob('image/jpeg',.92),u=new Uint8Array(await b.arrayBuffer());patchJfif(u,dpi);save(new Blob([u],{type:'image/jpeg'}),'jpg');done=true}
   else{try{sh=Math.max(16,Math.min(sh,Math.floor(Math.floor(65535/Math.ceil(PW/8))*8/16)*16));const bl=[],nn=Math.ceil(PH/sh);
     for(let k=0,y0=0;y0<PH;k++,y0+=sh){status(`Encoding JPG strip ${k+1} of ${nn}…`);const h=Math.min(sh,PH-y0);strip(y0,h);bl.push(await blob('image/jpeg',.92));await tick()}
     save(await joinJpegs(bl,PW,PH,sh,dpi),'jpg');done=true}catch(e){console.warn(e)}}
   if(!done){hooks.say('Your browser cannot write a JPG this large. Exporting at a lower resolution instead (PNG or PDF keep the full resolution).');
    pm=Math.sqrt(8e7/(W*H));[PW,PH]=sz();P=await prep(pm);strip(0,PH);save(await blob('image/jpeg',.92),'jpg')}}
 }catch(e){console.error(e);hooks.say('Export failed: '+e.message+'. Try a lower DPI or the PDF format.')}
 btn.disabled=false;status('')};
syncLayout();ui();draw();
export{layers,vlayers,FR,fsel,sel,selEl,view,af,bm,guides,meas,tool,objs,setAF,setTool,select,dims,draw,ui,selUI,gset,grad,RAMPS,drawNA,drawSB,status};
export const clearSel=()=>{sel=null;selEl=null;selUI();draw(true)};

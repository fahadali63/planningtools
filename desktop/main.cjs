// FPro Tools as a desktop app. It shows the same pages as the website, read from this computer.
// It can also open giscraft, a separate free GIS program, when it is installed.
const { app, BrowserWindow, Menu, dialog, net, protocol, session, shell } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');

const HOME = 'https://app.fpro.local', BASE = app.isPackaged ? process.resourcesPath : path.join(__dirname, '..'), DIST = path.join(BASE, 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

// ---- The pages and the two small server functions, answered inside the app ----
let functions;
const load = () => (functions ??= Promise.all(['mcp.js', 'land.js'].map((f) => import(pathToFileURL(path.join(BASE, 'server', f)).href))));
function readFile(pathname) {
  let p; try { p = decodeURIComponent(pathname); } catch { return null; }
  let file = path.normalize(path.join(DIST, p)); if (file !== DIST && !file.startsWith(DIST + path.sep)) return null; // never outside the app's own pages
  try { if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html'); return { file, body: fs.readFileSync(file) }; } catch { return null; }
}
function page(url) {
  const hit = readFile(url.pathname) ?? (path.extname(url.pathname) ? null : readFile('/index.html'));
  return hit ? new Response(hit.body, { headers: { 'content-type': TYPES[path.extname(hit.file).toLowerCase()] ?? 'application/octet-stream', 'cache-control': 'no-cache' } }) : new Response('Not found', { status: 404 });
}
async function answer(request) {
  const url = new URL(request.url); if (url.origin !== HOME) return net.fetch(request, { bypassCustomProtocolHandlers: true });
  try {
    if (url.pathname === '/mcp') return await (await load())[0].onRequest({ request, env: { ASSETS: { fetch: (r) => page(new URL(typeof r === 'string' ? r : r.url)) } } });
    if (url.pathname === '/api/land') return await (await load())[1].onLand(request);
    return page(url);
  } catch (e) { return new Response(String(e.message), { status: 502 }); }
}

// ---- Partner programs ----
const PROGRAMS = {
  giscraft: { name: 'giscraft', about: 'A desktop GIS for Windows by Sandra Schipal (MIT or Apache-2.0). It adds offline routing, a SQLite project file and radio location.', page: 'https://github.com/sandraschi/giscraft', names: ['giscraft.exe', 'giscraft-app.exe', 'giscraft', 'giscraft-gui.exe'] },
};
const settingsFile = () => path.join(app.getPath('userData'), 'programs.json');
const settings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } };
function find(p, id) {
  const saved = settings()[id]; if (typeof saved === 'string' && fs.existsSync(saved)) return saved;
  const local = process.env.LOCALAPPDATA, dirs = [path.join(process.resourcesPath ?? '', 'programs'), ...(process.env.PATH ?? '').split(path.delimiter), ...(local ? [path.join(local, 'Programs', p.name), path.join(local, 'Microsoft', 'WindowsApps')] : []), ...['ProgramFiles', 'ProgramW6432'].map((k) => process.env[k]).filter(Boolean).map((d) => path.join(d, p.name)), ...(process.platform === 'darwin' ? [`/Applications/${p.name}.app/Contents/MacOS`] : [])];
  for (const d of dirs) if (d) for (const n of p.names) { const f = path.join(d, n); try { fs.accessSync(f, fs.constants.X_OK); if (fs.statSync(f).isFile()) return f; } catch { /* not here */ } }
  return null;
}
async function choose(win, id) {
  const p = PROGRAMS[id], r = await dialog.showOpenDialog(win, { title: `Where is ${p.name}?`, properties: ['openFile'], filters: process.platform === 'win32' ? [{ name: 'Programs', extensions: ['exe'] }] : [] });
  if (r.canceled) return null; fs.writeFileSync(settingsFile(), JSON.stringify({ ...settings(), [id]: r.filePaths[0] }, null, 1)); return r.filePaths[0];
}
async function run(win, id) {
  const p = PROGRAMS[id]; let file = find(p, id);
  if (!file) {
    const { response } = await dialog.showMessageBox(win, { type: 'question', title: p.name, message: `${p.name} was not found on this computer.`, detail: `${p.about}\n\nInstall it from its own page, or show FPro where it is if you already have it. FPro remembers the place.`, buttons: ['Open its page', 'Show where it is', 'Cancel'], defaultId: 0, cancelId: 2, noLink: true });
    if (response === 0) shell.openExternal(p.page); if (response !== 1) return; file = await choose(win, id); if (!file) return;
  }
  // giscraft keeps its project file in the folder it starts in, so it gets one the user can write to.
  const work = path.join(app.getPath('documents'), p.name); try { fs.mkdirSync(work, { recursive: true }); } catch { /* starts in its own folder instead */ }
  const child = spawn(file, [], { detached: true, stdio: 'ignore', cwd: fs.existsSync(work) ? work : path.dirname(file) });
  child.on('error', (e) => dialog.showErrorBox(`${p.name} did not start`, e.message)); child.on('spawn', () => child.unref());
}

// ---- Window and menu ----
function menu() {
  const go = (label, to, accelerator) => ({ label, accelerator, click: (_, w) => w?.loadURL(HOME + to) }), prog = (id) => ({ label: `Open ${PROGRAMS[id].name}`, click: (_, w) => run(w, id) }), where = (id) => ({ label: `Where is ${PROGRAMS[id].name}?`, click: (_, w) => choose(w, id) });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'FPro', submenu: [go('Dashboard', '/app', 'CmdOrCtrl+Shift+H'), go('All tools', '/tools'), go('Rules library', '/library'), go('Settings', '/settings'), { type: 'separator' }, { label: 'Back', accelerator: 'Alt+Left', click: (_, w) => w?.webContents.navigationHistory.goBack() }, { label: 'Print', accelerator: 'CmdOrCtrl+P', click: (_, w) => w?.webContents.print() }, { type: 'separator' }, { role: 'quit' }] },
    { role: 'editMenu' },
    { label: 'GIS', submenu: [go('FPro GIS', '/gis'), ...(fs.existsSync(path.join(DIST, 'cad', 'engine.zip')) ? [go('FPro CAD', '/cad')] : []), go('GeoTIFF Map Maker', '/map-maker/'), go('Housing Map', '/housing-map/'), { type: 'separator' }, prog('giscraft'), { type: 'separator' }, where('giscraft')] },
    { role: 'viewMenu' }, { role: 'windowMenu' },
  ]));
}
function open() {
  const w = new BrowserWindow({ width: 1440, height: 920, minWidth: 380, minHeight: 560, backgroundColor: '#ffffff', title: 'FPro Tools', icon: path.join(__dirname, 'icon.png'), webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } });
  const inside = (u) => { try { return new URL(u).origin === HOME; } catch { return false; } }, outside = (u) => { if (/^(https?|mailto):/i.test(u)) shell.openExternal(u); };
  w.webContents.setWindowOpenHandler(({ url }) => { if (inside(url) || url === 'about:blank' || url.startsWith(`blob:${HOME}`)) return { action: 'allow' }; outside(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (!inside(url)) { e.preventDefault(); outside(url); } });
  w.loadURL(`${HOME}/app`); return w;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('https', answer);
    // The OpenStreetMap servers ask every program to say who it is. Without a name and a Referer the map data server answers 406.
    session.defaultSession.webRequest.onBeforeSendHeaders({ urls: ['https://tile.openstreetmap.org/*', 'https://nominatim.openstreetmap.org/*', 'https://overpass-api.de/*', 'https://overpass.private.coffee/*'] }, (d, done) => done({ requestHeaders: { ...d.requestHeaders, 'User-Agent': `FProToolsDesktop/${app.getVersion()}`, Referer: `${HOME}/` } }));
    session.defaultSession.setPermissionRequestHandler((_, what, done) => done(['geolocation', 'clipboard-sanitized-write', 'fullscreen'].includes(what)));
    menu(); open(); app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) open(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}

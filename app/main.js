const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, protocol, net, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

app.setAppUserModelId('br.moonlight.guia');
if (!app.requestSingleInstanceLock()) { app.quit(); }

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

const REPO = 'mlpcaum/moonlight';
const RAW = `https://raw.githubusercontent.com/${REPO}/atualizacao`;
const BUNDLED = path.join(__dirname, 'site');
const readVer = dir => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'versao.json'), 'utf8')).v || 0; } catch (e) { return 0; } };
const CFG0 = () => path.join(app.getPath('userData'), 'config.json');
function pickSite() {
  let live = null; try { live = JSON.parse(fs.readFileSync(CFG0(), 'utf8')).live; } catch (e) {}
  if (live && fs.existsSync(path.join(live, 'index.html')) && readVer(live) > readVer(BUNDLED)) return live;
  return BUNDLED;
}
let SITE = BUNDLED;
let pending = null;
const CFG = () => path.join(app.getPath('userData'), 'config.json');
const readCfg = () => { try { return JSON.parse(fs.readFileSync(CFG(), 'utf8')); } catch (e) { return {}; } };
const writeCfg = c => { try { fs.writeFileSync(CFG(), JSON.stringify(c)); } catch (e) {} };
const AUDIO = /\.(mp3|ogg|wav|m4a|flac)$/i;

let win = null, tray = null, quitting = false;

function bgmDir() {
  const d = readCfg().bgm;
  return d && fs.existsSync(d) ? d : null;
}
function listBgm() {
  const d = bgmDir(); if (!d) return [];
  return fs.readdirSync(d).filter(f => AUDIO.test(f)).map(f => ({ name: f, url: 'app://moon/bgm/' + encodeURIComponent(f) }));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1300, height: 880, minWidth: 420, minHeight: 500, backgroundColor: '#0c0a1a',
    title: 'Moonlight · Guia do MoonRO', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#0a0820', symbolColor: '#ffe8a0', height: 36 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, devTools: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  win.loadURL('app://moon/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } });
}

function showWin() { if (!win) return; win.show(); if (win.isMinimized()) win.restore(); win.focus(); }

app.on('second-instance', showWin);

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  SITE = pickSite();
  protocol.handle('app', req => {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname);
    if (p.startsWith('/bgm/')) {
      const d = bgmDir(); const f = path.basename(p.slice(5));
      if (!d || !AUDIO.test(f)) return new Response('not found', { status: 404 });
      return net.fetch(pathToFileURL(path.join(d, f)).toString());
    }
    if (p === '/' || !p) p = '/index.html';
    const full = path.normalize(path.join(SITE, p));
    if (p === '/versao-app.json') return new Response(JSON.stringify({ app: app.getVersion(), guia: readVer(SITE) }), { headers: { 'content-type': 'application/json' } });
    if (!full.startsWith(SITE)) return new Response('no', { status: 403 });
    return net.fetch(pathToFileURL(full).toString());
  });

  createWindow();
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'tray.png')));
  tray.setToolTip('Moonlight · Guia do MoonRO');
  const menu = () => Menu.buildFromTemplate([
    { label: 'Abrir o guia', click: showWin },
    { label: 'Abrir junto com o Windows', type: 'checkbox', checked: app.getLoginItemSettings().openAtLogin, click: i => app.setLoginItemSettings({ openAtLogin: i.checked }) },
    { type: 'separator' },
    { label: 'Sair', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu());
  tray.on('click', showWin);

  ipcMain.on('notify', (e, body) => {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title: 'Moonlight', body: String(body).slice(0, 300), icon: path.join(__dirname, 'icon.png') });
    n.on('click', showWin); n.show();
  });
  ipcMain.on('tray', (e, text) => { if (tray) tray.setToolTip(('Moonlight · ' + String(text)).slice(0, 120)); });
  ipcMain.handle('getStartup', () => app.getLoginItemSettings().openAtLogin);
  ipcMain.handle('setStartup', (e, on) => { app.setLoginItemSettings({ openAtLogin: !!on }); tray.setContextMenu(menu()); return !!on; });
  ipcMain.handle('listBgm', () => listBgm());
  ipcMain.handle('pickBgm', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Escolha a pasta BGM do MoonRO', properties: ['openDirectory'] });
    if (r.canceled || !r.filePaths[0]) return null;
    let d = r.filePaths[0];
    const sub = path.join(d, 'BGM');
    if (!fs.readdirSync(d).some(f => AUDIO.test(f)) && fs.existsSync(sub)) d = sub;
    const c = readCfg(); c.bgm = d; writeCfg(c);
    return listBgm();
  });
});

// ---------- atualização automática do guia ----------
function unpack(buf, dest) {
  const hl = buf.readUInt32LE(0); const head = JSON.parse(buf.slice(4, 4 + hl).toString('utf8')); const base = 4 + hl;
  for (const [rel, off, len] of head.files) {
    const out = path.normalize(path.join(dest, rel));
    if (!out.startsWith(dest)) continue;
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, buf.slice(base + off, base + off + len));
  }
  return head.v;
}
async function checkUpdate(manual) {
  try {
    const r = await net.fetch(`${RAW}/versao.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const info = await r.json();
    const cur = pending ? pending.v : readVer(SITE);
    if (info.app && cmpVer(info.app, app.getVersion()) > 0) send('app-update', { app: info.app, url: `https://github.com/${REPO}/raw/atualizacao/Moonlight-Setup.exe` });
    if (!(info.v > cur)) { if (manual) send('guide-update', { state: 'ok', v: cur }); return; }
    send('guide-update', { state: 'baixando', v: info.v });
    const z = await net.fetch(`${RAW}/guia.pack?v=${info.v}`, { cache: 'no-store' });
    if (!z.ok) throw new Error('HTTP ' + z.status);
    const buf = Buffer.from(await z.arrayBuffer());
    const dest = path.join(app.getPath('userData'), 'guia-' + info.v);
    fs.rmSync(dest, { recursive: true, force: true });
    const v = unpack(buf, dest);
    if (readVer(dest) !== info.v || !fs.existsSync(path.join(dest, 'index.html'))) throw new Error('pacote incompleto');
    const c = readCfg(); const old = c.live; c.live = dest; writeCfg(c);
    if (old && old !== dest && old.startsWith(app.getPath('userData'))) fs.rmSync(old, { recursive: true, force: true });
    pending = { v, dir: dest };
    send('guide-update', { state: 'pronto', v, notes: info.notas || '' });
  } catch (e) { if (manual) send('guide-update', { state: 'erro', msg: String(e.message || e) }); }
}
function cmpVer(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; }
function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }
ipcMain.on('apply-update', () => { if (pending) { SITE = pending.dir; pending = null; win.webContents.reloadIgnoringCache(); } });
ipcMain.on('check-update', () => checkUpdate(true));
app.whenReady().then(() => {
  setTimeout(() => checkUpdate(false), 4000);
  setInterval(() => checkUpdate(false), 3 * 3600e3);
});

app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {});


const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, dialog, protocol, net, shell, nativeImage, screen, globalShortcut, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

app.setAppUserModelId('br.moonlight.guia');
if (!app.requestSingleInstanceLock()) { app.quit(); }

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

const REPO = 'mlpcaum/moonlight';
const RAW = `https://raw.githubusercontent.com/${REPO}/atualizacao`;
const APPDIR = global.MOON_APPDIR || __dirname, CODEDIR = __dirname, CORE_V = global.MOON_CORE_V || 0;
const BUNDLED = path.join(APPDIR, 'site');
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
    title: 'Moonlight · Guia do MoonRO', icon: path.join(APPDIR, 'icon.png'), autoHideMenuBar: true,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#0a0820', symbolColor: '#ffe8a0', height: 36 },
    webPreferences: { preload: path.join(CODEDIR, 'preload.js'), contextIsolation: true, sandbox: true, devTools: false, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  win.loadURL('app://moon/index.html');
  win.webContents.once('did-finish-load', () => setTimeout(markOk, 5000));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  win.on('close', e => { if (!quitting) { e.preventDefault(); win.hide(); } });
}

function markOk() { const c = readCfg(); if (c.coreTry && c.coreOk !== c.coreTry) { c.coreOk = c.coreTry; writeCfg(c); } }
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
  ovKey(readCfg().ovkey || 'Alt+;');
  tray = new Tray(nativeImage.createFromPath(path.join(APPDIR, 'tray.png')));
  tray.setToolTip('Moonlight · Guia do MoonRO');
  tray.on('click', () => { hidePop(); showWin(); });
  tray.on('right-click', () => togglePop());
  tray.on('double-click', showWin);

  ipcMain.on('notify', (e, body) => {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title: 'Moonlight', body: String(body).slice(0, 300), icon: path.join(APPDIR, 'icon.png') });
    n.on('click', showWin); n.show();
  });
  ipcMain.on('tray', (e, text) => { if (tray) tray.setToolTip(('Moonlight · ' + String(text)).slice(0, 120)); });
  ipcMain.handle('getStartup', () => app.getLoginItemSettings().openAtLogin);
  ipcMain.handle('setStartup', (e, on) => { app.setLoginItemSettings({ openAtLogin: !!on }); return !!on; });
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

// ---------- menu da bandeja (janela própria) ----------
let pop = null, popState = {}, popHiddenAt = 0;
const alive = w => !!(w && !w.isDestroyed());
const PW = 320, PH = 470;
function makePop() {
  pop = new BrowserWindow({ width: PW, height: PH, frame: false, transparent: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(CODEDIR, 'preload.js'), contextIsolation: true, sandbox: true, devTools: false } });
  pop.loadURL('app://moon/tray.html');
  pop.on('blur', hidePop);
  pop.on('close', e => { if (!quitting) { e.preventDefault(); hidePop(); } });
  pop.on('closed', () => { pop = null; });
}
function hidePop() { if (alive(pop) && pop.isVisible()) { pop.hide(); popHiddenAt = Date.now(); } }
function togglePop() {
  if (quitting) return;
  if (!alive(pop)) makePop();
  if (pop.isVisible()) { hidePop(); return; }
  if (Date.now() - popHiddenAt < 250) return;
  const tb = tray.getBounds(); const pt = screen.getCursorScreenPoint();
  const ref = tb && tb.width ? { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 } : pt;
  const wa = screen.getDisplayNearestPoint(ref).workArea;
  let x = Math.round(ref.x - PW / 2), y = Math.round(ref.y - PH - 12);
  if (ref.y < wa.y + wa.height / 2) y = Math.round(ref.y + 16);
  x = Math.min(Math.max(x, wa.x + 8), wa.x + wa.width - PW - 8);
  y = Math.min(Math.max(y, wa.y + 8), wa.y + wa.height - PH - 8);
  pop.setBounds({ x, y, width: PW, height: PH });
  pop.webContents.send('pop-state', { ...popState, startup: app.getLoginItemSettings().openAtLogin, app: app.getVersion(), guia: readVer(SITE) });
  pop.show(); pop.focus();
}
ipcMain.on('pop-state', (e, d) => { popState = d || {}; if (alive(pop) && pop.isVisible() && !pop.webContents.isDestroyed()) pop.webContents.send('pop-state', { ...popState, startup: app.getLoginItemSettings().openAtLogin, app: app.getVersion(), guia: readVer(SITE) }); });
ipcMain.on('pop-size', (e, h) => { if (alive(pop)) { const b = pop.getBounds(); const nh = Math.max(200, Math.min(700, Math.round(h))); if (nh !== b.height) pop.setBounds({ x: b.x, y: b.y + b.height - nh, width: PW, height: nh }); } });
ipcMain.on('pop-cmd', (e, cmd, arg) => {
  if (cmd === 'quit') { quitting = true; app.quit(); return; }
  if (cmd === 'hide') { hidePop(); return; }
  if (cmd === 'startup') { app.setLoginItemSettings({ openAtLogin: !!arg }); return; }
  if (cmd === 'update') { checkUpdate(true); hidePop(); showWin(); return; }
  if (cmd === 'open') { hidePop(); showWin(); }
  if (cmd === 'overlay') { hidePop(); ovToggle(); return; }
  if (win && !win.isDestroyed()) win.webContents.send('pop-cmd', cmd, arg);
});

// ---------- chat por cima do jogo (overlay) ----------
let ov = null, ovClick = false;
function ovSave() { if (!alive(ov)) return; const c = readCfg(); c.ov = { b: ov.getBounds(), o: ov.getOpacity() }; writeCfg(c); }
function makeOv() {
  const c = readCfg().ov || {}; const wa = screen.getPrimaryDisplay().workArea;
  const b = c.b || { width: 360, height: 440, x: wa.x + wa.width - 380, y: wa.y + wa.height - 470 };
  ov = new BrowserWindow({ ...b, minWidth: 260, minHeight: 180, frame: false, transparent: true, resizable: true, skipTaskbar: true, alwaysOnTop: true, show: false, hasShadow: false, fullscreenable: false, maximizable: false, minimizable: false, backgroundColor: '#00000000', title: 'Chat Moonlight',
    webPreferences: { preload: path.join(CODEDIR, 'preload.js'), contextIsolation: true, sandbox: true, devTools: false, backgroundThrottling: false } });
  ov.setAlwaysOnTop(true, 'screen-saver'); ov.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  if (c.o) ov.setOpacity(c.o);
  ov.loadURL('app://moon/overlay.html');
  ov.on('moved', ovSave); ov.on('resized', ovSave);
  ov.on('close', e => { if (!quitting) { e.preventDefault(); ovHide(); } });
  ov.on('closed', () => { ov = null; });
}
function ovState() { const on = alive(ov) && ov.isVisible(); send('ov-msg', { t: 'state', on }); }
function ovShow(focus) { if (!alive(ov)) makeOv(); ov.showInactive(); if (focus) { ov.focus(); ov.webContents.send('ov-msg', { t: 'focus' }); } ovState(); }
function ovHide() { if (alive(ov)) ov.hide(); ovState(); }
function ovToggle() { if (alive(ov) && ov.isVisible()) { if (!ov.isFocused()) { ov.focus(); ov.webContents.send('ov-msg', { t: 'focus' }); } else ovHide(); } else ovShow(true); }
ipcMain.on('ov-toggle', () => ovToggle());
const OVKEYS = { 'Alt+;': 'Alt+Ç', "Alt+'": 'Alt+~', 'Alt+Z': 'Alt+Z', 'F12': 'F12', 'CommandOrControl+Shift+M': 'Ctrl+Shift+M' };
let curKey = null;
function ovKey(k) {
  if (!OVKEYS[k]) k = 'Alt+;';
  try { if (curKey) globalShortcut.unregister(curKey); } catch (e) {}
  let ok = false; try { ok = globalShortcut.register(k, () => ovToggle()); } catch (e) {}
  if (!ok && k !== 'CommandOrControl+Shift+M') { try { globalShortcut.register('CommandOrControl+Shift+M', () => ovToggle()); k = 'CommandOrControl+Shift+M'; } catch (e) {} }
  curKey = k; const c = readCfg(); c.ovkey = k; writeCfg(c);
  const info = { t: 'key', key: k, label: OVKEYS[k], keys: OVKEYS };
  send('ov-msg', info); if (alive(ov)) ov.webContents.send('ov-msg', info);
  return info;
}
ipcMain.handle('ov-key', (e, k) => k ? ovKey(k) : { t: 'key', key: curKey, label: OVKEYS[curKey], keys: OVKEYS });
ipcMain.on('ov-ctl', (e, cmd, arg) => {
  if (!alive(ov)) return;
  if (cmd === 'hide') ovHide();
  else if (cmd === 'opacity') { ov.setOpacity(Math.min(1, Math.max(0.3, +arg || 1))); ovSave(); }
  else if (cmd === 'click') { ovClick = !!arg; ov.setIgnoreMouseEvents(ovClick, { forward: true }); }
  else if (cmd === 'blur') { ov.blur(); }
});
ipcMain.on('ov-push', (e, d) => { if (alive(ov) && !ov.webContents.isDestroyed()) ov.webContents.send('ov-msg', d); });
ipcMain.on('ov-to-win', (e, d) => { if (d && d.t === 'open') showWin(); send('ov-msg', d); });

// ---------- timers da guild (ntfy.sh pelo processo principal, sem CORS) ----------
const SYN_OK = /^https:\/\/ntfy\.sh\/moonlight-guild-[a-z0-9]+$/;
ipcMain.handle('syn-img', async (e, url, b64, head) => {
  if (!SYN_OK.test(url) || typeof b64 !== 'string' || b64.length > 6e6 || typeof head !== 'string' || head.length > 3500 || !/^[\x20-\x7e]+$/.test(head)) return false;
  try { const r = await net.fetch(url, { method: 'PUT', body: Buffer.from(b64, 'base64'), headers: { 'Filename': b64.startsWith('R0lGOD') ? 'print.gif' : b64.startsWith('iVBOR') ? 'print.png' : 'print.jpg', 'Message': head } }); return r.ok; } catch (er) { return false; }
});
ipcMain.handle('shot', async () => {
  const ovV = alive(ov) && ov.isVisible(), wV = alive(win) && win.isVisible() && !win.isMinimized() && win.isFocused();
  try {
    if (ovV) ov.hide(); if (wV) win.minimize();
    await new Promise(r => setTimeout(r, 350));
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const size = { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
    const srcs = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
    const src = srcs.find(x => String(x.display_id) === String(d.id)) || srcs[0];
    return src ? src.thumbnail.toJPEG(88).toString('base64') : null;
  } catch (er) { return null; }
  finally { if (ovV) ov.showInactive(); if (wV) win.restore(); }
});
let synLast = 0;
ipcMain.handle('syn-status', () => synLast);
ipcMain.handle('syn-post', async (e, url, body) => {
  if (!SYN_OK.test(url) || typeof body !== 'string' || body.length > 3900) return false;
  try { const r = await net.fetch(url, { method: 'POST', body }); synLast = r.status; return r.ok; } catch (er) { synLast = 0; return false; }
});
let synTimer = null, synSince = '12h', synUrl = null;
async function synPoll() {
  if (!synUrl) return;
  try {
    const r = await net.fetch(`${synUrl}/json?poll=1&since=${encodeURIComponent(synSince)}`, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const lines = (await r.text()).split('\n').filter(Boolean);
    const msgs = [];
    for (const l of lines) { try { const x = JSON.parse(l); if (x.event === 'message') { msgs.push(x); synSince = x.id; } } catch (er) {} }
    send('syn', { ok: true, msgs });
  } catch (er) { send('syn', { ok: false }); }
}
ipcMain.on('syn-start', (e, url) => {
  if (!SYN_OK.test(url)) return;
  synUrl = url; synSince = '12h';
  clearInterval(synTimer); synPoll(); synTimer = setInterval(synPoll, 15000);
});
ipcMain.on('syn-stop', () => { clearInterval(synTimer); synTimer = null; synUrl = null; });


// ---------- login do Discord (verificação de identidade) ----------
const DISCORD_ID = '1585007631217725652', DISCORD_REDIR = 'http://127.0.0.1/moonlight-login';
ipcMain.handle('discord-keys', async () => { try { const r = await net.fetch('https://discord.com/api/oauth2/keys'); return r.ok ? await r.json() : null; } catch (e) { return null; } });
ipcMain.handle('discord-me', async (e, at, rt) => {
  const get = async tok => { const r = await net.fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + tok } }); return r.ok ? await r.json() : (r.status === 401 ? null : undefined); };
  try {
    let me = at ? await get(at) : null; let tok = null;
    if (me === null && rt) {
      const r = await net.fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: DISCORD_ID, grant_type: 'refresh_token', refresh_token: rt }).toString() });
      const j = await r.json().catch(() => ({})); if (!r.ok) return { error: 'refresh: ' + (j.error || r.status), expired: true };
      tok = { at: j.access_token, rt: j.refresh_token || rt, exp: Date.now() + (j.expires_in || 604800) * 1000 }; me = await get(tok.at);
    }
    if (!me) return { error: 'sem dados', expired: me === null };
    return { ...(tok || {}), user: { id: me.id, username: me.username, global_name: me.global_name, avatar: me.avatar } };
  } catch (er) { return { error: String(er.message || er) }; }
});
let DKEYS = null, DKEYST = 0;
ipcMain.handle('discord-verify', async (e, jwt) => {
  const why = {};
  try {
    const nodeCrypto = require('crypto');
    const [h, p, sg] = String(jwt || '').split('.'); if (!sg) return {ok: false, why: {parou: 'token incompleto'}};
    const dec = x => Buffer.from(x.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    const hd = JSON.parse(dec(h).toString()), c = JSON.parse(dec(p).toString());
    why.alg = hd.alg; why.kid = hd.kid; why.campos = Object.keys(c);
    if (!DKEYS || Date.now() - DKEYST > 3600e3) { try { const r = await net.fetch('https://discord.com/api/oauth2/keys'); if (r.ok) { DKEYS = await r.json(); DKEYST = Date.now(); } else why.http = r.status; } catch (er) { why.rede = String(er && er.message || er); } }
    const ks = DKEYS ? (Array.isArray(DKEYS) ? DKEYS : (DKEYS.keys || [])) : []; why.chaves = ks.map(k => (k.kty || '?') + '/' + (k.alg || '?') + '/' + (k.kid || '?'));
    const cand = ks.filter(k => k.kid === hd.kid); const list = cand.length ? cand : ks;
    if (!list.length) return {ok: false, why: {...why, parou: 'não baixou as chaves do Discord'}};
    const data = Buffer.from(h + '.' + p), sig = dec(sg);
    for (const k of list) {
      try {
        const key = nodeCrypto.createPublicKey({key: k, format: 'jwk'});
        let ok;
        if (k.kty === 'EC') ok = nodeCrypto.verify('sha' + ((hd.alg || 'ES256').slice(2) || '256'), data, {key, dsaEncoding: 'ieee-p1363'}, sig);
        else if (k.kty === 'OKP') ok = nodeCrypto.verify(null, data, key, sig);
        else ok = nodeCrypto.verify('sha' + ((hd.alg || 'RS256').slice(2) || '256'), data, key, sig);
        if (ok) return {ok: true, claims: c, why: {...why, parou: 'ok'}};
      } catch (er) { why.erro = String(er && er.message || er); }
    }
    return {ok: false, why: {...why, parou: 'assinatura não confere'}};
  } catch (er) { return {ok: false, why: {...why, parou: 'erro: ' + (er && er.message || er)}}; }
});
ipcMain.handle('discord-login', async (e, nonce) => {
  const nodeCrypto = require('crypto');
  const b64u = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const verifier = b64u(nodeCrypto.randomBytes(48)), challenge = b64u(nodeCrypto.createHash('sha256').update(verifier).digest()), state = b64u(nodeCrypto.randomBytes(12));
  const url = `https://discord.com/oauth2/authorize?client_id=${DISCORD_ID}&response_type=code&redirect_uri=${encodeURIComponent(DISCORD_REDIR)}&scope=${encodeURIComponent('identify openid')}&code_challenge=${challenge}&code_challenge_method=S256&state=${state}&nonce=${encodeURIComponent(String(nonce || '').slice(0, 128))}&prompt=consent`;
  const w = new BrowserWindow({ width: 520, height: 820, parent: alive(win) ? win : undefined, autoHideMenuBar: true, title: 'Entrar com Discord', backgroundColor: '#1e1f22', webPreferences: { partition: 'persist:discord', contextIsolation: true, sandbox: true } });
  w.setMenuBarVisibility(false);
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; try { if (!w.isDestroyed()) w.destroy(); } catch (er) {} resolve(v); };
    const handle = async (ev, to) => {
      if (!String(to).startsWith(DISCORD_REDIR)) return;
      ev.preventDefault();
      const u = new URL(to); const code = u.searchParams.get('code');
      if (u.searchParams.get('state') !== state || !code) return finish({ error: u.searchParams.get('error_description') || u.searchParams.get('error') || 'cancelado' });
      try { w.hide(); } catch (er) {}
      try {
        const r = await net.fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: DISCORD_ID, grant_type: 'authorization_code', code, redirect_uri: DISCORD_REDIR, code_verifier: verifier }).toString() });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) return finish({ error: 'token: ' + (j.error_description || j.error || r.status) });
        const ru = await net.fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + j.access_token } });
        const me = ru.ok ? await ru.json() : {};
        finish({ id_token: j.id_token || null, scope: j.scope || '', at: j.access_token || '', rt: j.refresh_token || '', exp: Date.now() + (j.expires_in || 604800) * 1000, user: { id: me.id, username: me.username, global_name: me.global_name, avatar: me.avatar } });
      } catch (er) { finish({ error: String(er.message || er) }); }
    };
    w.webContents.on('will-redirect', handle); w.webContents.on('will-navigate', handle);
    w.on('closed', () => finish({ error: 'janela fechada' }));
    w.loadURL(url);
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
const GH = { etag: null, info: null }; let chkBusy = false;
async function checkUpdate(manual) {
  if (chkBusy) return; const gap = Date.now() - (GH.last || 0); if (gap < (manual ? 15e3 : 75e3)) { if (manual) send('guide-update', { state: 'ok', v: pending ? pending.v : readVer(SITE) }); return; } GH.last = Date.now(); chkBusy = true; try { return await checkUpdate0(manual); } finally { chkBusy = false; }
}
async function checkUpdate0(manual) {
  try {
    let info = null;
    try { const h = { Accept: 'application/vnd.github.raw' }; if (GH.etag) h['If-None-Match'] = GH.etag; const ra = await net.fetch(`https://api.github.com/repos/${REPO}/contents/versao.json?ref=atualizacao`, { cache: 'no-store', headers: h }); if (ra.status === 304 && GH.info) info = GH.info; else if (ra.ok) { info = await ra.json(); GH.etag = ra.headers.get('etag'); GH.info = info; } } catch (er) {}
    if (!info || !info.v) { const r = await net.fetch(`${RAW}/versao.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); info = await r.json(); }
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
    const same = f => { try { return fs.readFileSync(path.join(dest, 'desk', f), 'utf8') === fs.readFileSync(path.join(CODEDIR, f), 'utf8'); } catch (e) { return !fs.existsSync(path.join(dest, 'desk', f)); } };
    const restart = !(same('main.js') && same('preload.js'));
    pending = { v, dir: dest, restart };
    send('guide-update', { state: 'pronto', v, notes: info.notas || '', restart });
  } catch (e) { if (manual) send('guide-update', { state: 'erro', msg: String(e.message || e) }); }
}
function cmpVer(a, b) { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; }
function send(ch, data) { try { if (alive(win) && !win.webContents.isDestroyed()) win.webContents.send(ch, data); } catch (e) {} }
ipcMain.on('apply-update', () => { if (!pending) return; if (pending.restart) { quitting = true; app.relaunch(); app.exit(0); return; } SITE = pending.dir; pending = null; win.webContents.reloadIgnoringCache(); });
ipcMain.on('install-app', async (e, url) => {
  if (!/^https:\/\/github\.com\/mlpcaum\/moonlight\/raw\/atualizacao\/Moonlight-Setup\.exe/.test(String(url))) return;
  try {
    send('app-progress', { state: 'baixando' });
    const r = await net.fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = path.join(app.getPath('temp'), 'Moonlight-Setup.exe'); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    send('app-progress', { state: 'instalando' });
    require('child_process').spawn(f, ['/S'], { detached: true, stdio: 'ignore' }).unref();
    setTimeout(() => { quitting = true; app.quit(); }, 800);
  } catch (er) { send('app-progress', { state: 'erro', msg: String(er.message || er) }); }
});
ipcMain.on('check-update', () => checkUpdate(true));
app.whenReady().then(() => {
  setTimeout(() => checkUpdate(false), 4000);
  setInterval(() => checkUpdate(false), 80e3);
});

app.on('before-quit', () => { markOk(); quitting = true; clearInterval(synTimer); ovSave(); });
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch (e) {} });
process.on('uncaughtException', e => { try { console.error(e); } catch (er) {} });
app.on('window-all-closed', () => {});


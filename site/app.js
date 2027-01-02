{
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fmt = n => Number(n || 0).toLocaleString('pt-BR');
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

const EL = ['Neutro','Água','Terra','Fogo','Vento','Veneno','Sagrado','Sombrio','Fantasma','Morto-Vivo'];
const ELC = {'Neutro':'#cfc9e6','Água':'#6fb6ff','Terra':'#c9a06a','Fogo':'#ff8a5c','Vento':'#8fe3a0','Veneno':'#c08cff','Sagrado':'#fff0a8','Sombrio':'#9b8ab8','Fantasma':'#b9e6ff','Morto-Vivo':'#8fa38a'};
const RACES = ['Amorfo','Morto-Vivo','Bruto','Planta','Inseto','Peixe','Demônio','Humanoide','Anjo','Dragão'];
const SIZES = ['Pequeno','Médio','Grande'];
const ARROW = {'Água':'Flecha de Cristal','Fogo':'Flecha de Fogo','Terra':'Flecha de Pedra','Vento':'Flecha de Vento','Sagrado':'Flecha de Prata','Sombrio':'Flecha Sombria','Fantasma':'Flecha Imaterial','Veneno':'Flecha Venenosa','Neutro':'Flecha de Aço'};

let MOBS = [], ITEMS = [], MAPS = {}, BUILDS = [], BA = null, QUESTS = null, PETS = [], EXPT = null;
const MB = new Map(), IT = new Map(), DROPS = new Map(), USED = new Map(), ONMAP = new Map();
let RATE = store.get('mr-rate', 50);
const dropMul = () => RATE === 1 ? 1.2 : RATE === 25 ? 1.05 : 1;
const rateTxt = r => { const v = Math.min(100, r * dropMul()); return (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v >= .1 ? v.toFixed(2) : v.toFixed(3)).replace('.', ',') + '%'; };
const mapName = c => MAPS[c] || c;
const isInst = c => c.includes('@');

// ---------- sprites ----------
const GIF = {ready: false, idx: {}, buf: null, url: {}};
function gifUrl(id) {
  if (!GIF.url[id]) { const [o, l] = GIF.idx[id]; GIF.url[id] = URL.createObjectURL(new Blob([GIF.buf.slice(o, o + l)], {type: 'image/gif'})); }
  return GIF.url[id];
}
async function loadGifs() {
  try {
    const [idx, buf] = await Promise.all([fetch('data/gifs.json').then(r => r.json()), fetch('data/gifs.dat').then(r => r.arrayBuffer())]);
    GIF.idx = idx; GIF.buf = buf; GIF.ready = true;
    const y = scrollY; RENDERED.clear(); show(lastView); scrollTo(0, y);
  } catch (e) {}
}
function mobSp(m, size = 64) {
  if (m && m.g && GIF.ready && GIF.idx[m.id]) {
    const [w, h] = m.g; let k = Math.min(size / w, size / h, 2); if (k > 1) k = Math.min(k, size >= 100 ? 2 : 1.5);
    return `<span class="spb" style="width:${size}px;height:${size}px"><img src="${gifUrl(m.id)}" alt="" width="${Math.round(w * k)}" height="${Math.round(h * k)}"></span>`;
  }
  if (!m || m.sp < 0 || !m.bb) return `<span class="sp" style="width:${size}px;height:${size}px;border-radius:50%;background:#2a2450"></span>`;
  const [x, y, w, h] = m.bb, k = Math.min(size / w, size / h, size >= 100 ? 1.4 : 1.8);
  const col = m.sp % 25, row = Math.floor(m.sp / 25);
  return `<span class="spb" style="width:${size}px;height:${size}px"><span class="sp" style="width:${(w * k).toFixed(1)}px;height:${(h * k).toFixed(1)}px;background-image:url(img/mobs.webp);background-size:${(2800 * k).toFixed(1)}px;background-position:-${((col * 112 + x) * k).toFixed(1)}px -${((row * 112 + y) * k).toFixed(1)}px" aria-hidden="true"></span></span>`;
}
function itSp(i, size = 24) {
  if (!i || i.sp < 0) return `<span class="ic" style="width:${size}px;height:${size}px;border-radius:6px;background:#2a2450"></span>`;
  const k = size / 24, col = i.sp % 70, row = Math.floor(i.sp / 70);
  return `<span class="ic" style="width:${size}px;height:${size}px;background-image:url(img/items.webp);background-size:${1680 * k}px;background-position:-${col * 24 * k}px -${row * 24 * k}px;${k > 1 ? 'image-rendering:pixelated' : ''}" aria-hidden="true"></span>`;
}
const weak = m => EL.map((e, i) => [e, m.mod[i]]).filter(x => x[1] > 100).sort((a, b) => b[1] - a[1]);
const bossChip = m => m.b === 2 ? '<span class="chip mvp">MVP</span>' : m.b === 1 ? '<span class="chip mini">Chefe</span>' : '';
const elChip = (e, lv) => `<span class="chip" style="color:${ELC[e] || '#fff'}">${esc(e)}${lv ? ' ' + lv : ''}</span>`;
const mobLink = m => `<a href="#mob-${m.id}">${esc(m.n)}</a>`;
const itLink = i => i ? `<a href="#item-${i.id}">${esc(i.n)}</a>` : '';
const respawn = min => min >= 60 ? (min % 60 ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}` : `${min / 60}h`) : `${min} min`;
const natural = m => m.mp.filter(x => !isInst(x[0]) && x[1] > 0);

// ---------- carga ----------
async function getJSON(url, onBytes) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const rd = r.body.getReader(); const parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  return JSON.parse(new TextDecoder().decode(buf));
}
async function boot() {
  let got = 0;
  const tick = b => { got += b; $('#ltxt').textContent = fmt(Math.round(got / 1024)) + ' KB de cerca de 2.700 KB'; $('#lbar').style.width = Math.min(100, got / 27000) + '%'; };
  try {
    [MOBS, ITEMS, MAPS, BUILDS, BA, QUESTS, PETS, EXPT] = await Promise.all(['data/mobs.json', 'data/items.json', 'data/maps.json', 'data/builds.json', 'data/ba.json', 'data/quests.json', 'data/pets.json', 'data/exp.json'].map(u => getJSON(u, tick)));
    { const fix = o => { if (typeof o === 'string') return o.replace(/\/navi que_temsky \d+\/\d+/g, '@vip'); if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) o[i] = fix(o[i]); return o; } if (o && typeof o === 'object') { for (const k in o) o[k] = fix(o[k]); return o; } return o; }; fix(ITEMS); fix(QUESTS); }
  } catch (e) { $('#loading').innerHTML = '<h2>Não consegui carregar os dados.</h2><p class="muted">Recarregue a página.</p>'; return; }
  for (const m of MOBS) {
    MB.set(m.id, m);
    for (const [iid, r] of m.dr) { if (!DROPS.has(iid)) DROPS.set(iid, []); DROPS.get(iid).push([m, r]); }
    for (const [c, n, r] of m.mp) { if (!ONMAP.has(c)) ONMAP.set(c, []); ONMAP.get(c).push([m, n, r]); }
  }
  for (const i of ITEMS) {
    IT.set(i.id, i);
    for (const s of i.src) for (const [mid] of s[5]) { if (!USED.has(mid)) USED.set(mid, new Set()); USED.get(mid).add(i.id); }
  }
  for (const v of DROPS.values()) v.sort((a, b) => b[1] - a[1]);
  $('#loading').remove();
  buildIndex();
  route();
  setInterval(tickAll, 5000); tickAll();
  try { CHAT.build(); } catch (e) { console.error(e); }
  { const hn = $('#hnick'); if (hn) { const upd = () => hn.parentElement.classList.toggle('need', !SYN.nick()); hn.value = SYN.nick() || ''; upd(); hn.oninput = () => { SYN.setNick(hn.value.trim().slice(0, 24)); upd(); }; } }
  try { SYN.connect(); } catch (e) {}
  try { PRES.start(); } catch (e) { console.error(e); }
  try { ID.init(); } catch (e) { console.error(e); }
  try { PROF.start(); } catch (e) { console.error(e); }
  loadGifs();
}

// ---------- modalidade ----------
function paintRate() { document.querySelectorAll('.rate button').forEach(b => b.classList.toggle('on', +b.dataset.r === RATE)); }
document.querySelectorAll('.rate button').forEach(b => b.onclick = () => { RATE = +b.dataset.r; store.set('mr-rate', RATE); paintRate(); RENDERED.clear(); route(); });
paintRate();

// ---------- rotas ----------
const VIEWS = ['inicio', 'monstros', 'itens', 'mvp', 'quests', 'acesso', 'pets', 'builds', 'upar', 'zeny', 'agenda', 'sistemas', 'bonus', 'favoritos'];
const RENDERED = new Set();
let lastView = 'inicio';
function show(v) {
  lastView = v;
  for (const x of VIEWS) $('#v-' + x).classList.toggle('on', x === v);
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + v));
  if (!RENDERED.has(v)) { RENDER[v](); RENDERED.add(v); }
}
const KEEPV = new Set(['favoritos']); // favoritos: abre a ficha por cima e volta para os favoritos
function route() {
  if (!MOBS.length) return;
  const h = decodeURIComponent(location.hash.slice(1)) || 'inicio';
  if (h === 'chat') { history.replaceState(null, '', '#' + (lastView || 'inicio')); CHAT.open(true); if (!RENDERED.size) show(lastView || 'inicio'); return; }
  let m;
  closeModal(true);
  if (VIEWS.includes(h)) { show(h); scrollTo(0, 0); return; }
  if ((m = h.match(/^mob-(\d+)$/)) && MB.has(+m[1])) { show(lastView); openMob(MB.get(+m[1])); return; }
  if ((m = h.match(/^item-(\d+)$/)) && IT.has(+m[1])) { show(lastView); openItem(IT.get(+m[1])); return; }
  if ((m = h.match(/^mapa-(.+)$/)) && ONMAP.has(m[1])) { show(lastView); openMap(m[1]); return; }
  if ((m = h.match(/^quest-(\d+)$/)) && IT.has(+m[1])) { show(KEEPV.has(lastView) ? lastView : lastView === 'inicio' ? 'quests' : lastView); openQuest(+m[1]); return; }
  if ((m = h.match(/^acesso-(.+)$/)) && QUESTS.acc.some(a => a.k === m[1])) { show(KEEPV.has(lastView) ? lastView : 'acesso'); openAccess(m[1]); return; }
  if ((m = h.match(/^pet-(\d+)$/)) && PETS.some(p => p.mob === +m[1])) { show(KEEPV.has(lastView) ? lastView : 'pets'); openPet(+m[1]); return; }
  if ((m = h.match(/^build-(.+)$/))) { show('builds'); pickClass(m[1]); scrollTo(0, 0); return; }
  if ((m = h.match(/^sis-(.+)$/))) { show('sistemas'); const el = document.getElementById('w-' + m[1]); if (el) el.scrollIntoView(); return; }
  show('inicio');
}
addEventListener('hashchange', route);


// ---------- favoritos (pedido do jH0w): itens, quests, monstros, MVPs, mapas, acessos e pets ----------
const FAV = (() => {
  const KEY = 'mr-fav';
  const all = () => store.get(KEY, []);
  const has = h => all().includes(h);
  const cur = () => { const h = decodeURIComponent(location.hash.slice(1)); return /^(mob|item|mapa|quest|acesso|pet)-/.test(h) ? h : ''; };
  const toggle = h => { let a = all(); a = a.includes(h) ? a.filter(x => x !== h) : [h, ...a]; store.set(KEY, a.slice(0, 200)); paint(); toast(a.includes(h) ? '★ Salvo nos favoritos' : 'Tirado dos favoritos'); };
  function star() {
    const h = cur(); const old = $('#fvstar'); if (old) old.remove(); if (!h) return;
    const b = document.createElement('button'); b.id = 'fvstar'; b.className = 'fvstar' + (has(h) ? ' on' : ''); b.type = 'button';
    b.innerHTML = has(h) ? '★ Nos favoritos' : '☆ Favoritar'; b.title = 'Salvar na aba Favoritos';
    b.onclick = () => { toggle(h); b.classList.toggle('on', has(h)); b.innerHTML = has(h) ? '★ Nos favoritos' : '☆ Favoritar'; };
    $('#mbody').prepend(b);
  }
  function info(h) {
    let m;
    if ((m = h.match(/^item-(\d+)$/)) && IT.has(+m[1])) { const i = IT.get(+m[1]); return {g: 'Itens', n: i.n, ic: itSp(i, 32)}; }
    if ((m = h.match(/^quest-(\d+)$/)) && IT.has(+m[1])) { const i = IT.get(+m[1]); return {g: 'Quests que estou fazendo', n: i.n, ic: itSp(i, 32)}; }
    if ((m = h.match(/^mob-(\d+)$/)) && MB.has(+m[1])) { const x = MB.get(+m[1]); return {g: x.b === 2 ? 'MVPs' : 'Monstros', n: x.n, ic: mobSp(x, 40), sub: 'nv ' + x.lv}; }
    if ((m = h.match(/^mapa-(.+)$/))) return {g: 'Mapas', n: mapName(m[1]), ic: '<span class="fvi">🗺</span>', sub: m[1]};
    if ((m = h.match(/^acesso-(.+)$/))) { const a = (QUESTS && QUESTS.acc || []).find(x => x.k === m[1]); return a ? {g: 'Quests de acesso', n: a.t, ic: '<span class="fvi">🗝</span>', sub: a.sub} : null; }
    if ((m = h.match(/^pet-(\d+)$/)) && MB.has(+m[1])) { const x = MB.get(+m[1]); return {g: 'Pets', n: x.n, ic: mobSp(x, 40)}; }
    return null;
  }
  const ORD = ['Quests que estou fazendo', 'Itens', 'MVPs', 'Monstros', 'Quests de acesso', 'Mapas', 'Pets'];
  function cards(list, small) {
    const by = {}; for (const h of list) { const x = info(h); if (x) (by[x.g] = by[x.g] || []).push([h, x]); }
    const gs = ORD.filter(g => by[g]); if (!gs.length) return '';
    return gs.map(g => `<div class="fvg"><h3>${esc(g)} <span class="muted small">${by[g].length}</span></h3><div class="fvl">${by[g].slice(0, small ? 6 : 999).map(([h, x]) => `<div class="fvc"><a href="#${esc(h)}">${x.ic}<span><b>${esc(x.n)}</b>${x.sub ? `<br><span class="small muted">${esc(x.sub)}</span>` : ''}</span></a>${small ? '' : `<button class="fvx" data-fvx="${esc(h)}" title="Tirar dos favoritos">✕</button>`}</div>`).join('')}</div></div>`).join('');
  }
  function paint() {
    const list = all();
    const v = $('#v-favoritos'); if (v && RENDERED.has('favoritos')) RENDER.favoritos();
    const hf = $('#hfav'); if (hf) { const it = list.map(h => [h, info(h)]).filter(x => x[1]).slice(0, 8); hf.hidden = !it.length;
      hf.querySelector('.fvb').innerHTML = `<div class="fvl">${it.map(([h, x]) => `<div class="fvc"><a href="#${esc(h)}">${x.ic}<span><b>${esc(x.n)}</b><br><span class="small muted">${esc({'Quests que estou fazendo': 'Quest', Itens: 'Item', MVPs: 'MVP', Monstros: 'Monstro', 'Quests de acesso': 'Quest de acesso', Mapas: 'Mapa', Pets: 'Pet'}[x.g] || x.g)}</span></span></a></div>`).join('')}</div>`;  hf.querySelectorAll('a').forEach(a => a.addEventListener('click', () => show('favoritos'))); }
  }
  return {star, toggle, has, all, cards, paint};
})();
const FAV_CSS = `<style>
#mbox{position:relative}
.fvstar{position:absolute;top:14px;right:64px;z-index:5;font:15px var(--px);color:var(--moon);background:#1a1240;border:2px solid var(--line);padding:6px 12px;cursor:pointer;border-radius:10px}
.fvstar.on{background:var(--moon);color:#1a1040;border-color:var(--moon)}
.fvg{margin:0 0 18px}.fvg h3{margin:0 0 8px;color:var(--moon);font-family:var(--px)}
.fvl{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}
.fvc{display:flex;align-items:center;gap:6px;background:var(--card);border:2px solid var(--line);border-radius:12px;padding:6px 8px}
.fvc a{flex:1;display:flex;gap:10px;align-items:center;color:var(--ink);text-decoration:none;min-width:0}.fvc a b{color:var(--ink)}
.fvc:hover{border-color:var(--moon)}.fvi{font-size:26px;width:40px;text-align:center}
.fvb{padding:10px 14px}.fvx{background:none;border:0;color:var(--muted);cursor:pointer;font-size:16px;padding:4px 6px}.fvx:hover{color:#ff8a8a}
</style>`;
document.head.insertAdjacentHTML('beforeend', FAV_CSS);
// ---------- modal ----------
function openModal(html) { $('#mbody').innerHTML = html; FAV.star(); $('#modal').classList.add('on'); document.body.classList.add('mopen'); $('#modal').scrollTop = 0; document.body.style.overflow = 'hidden'; $('#mclose').focus(); }
function closeModal(silent) {
  if (!$('#modal').classList.contains('on')) return;
  $('#modal').classList.remove('on'); document.body.classList.remove('mopen'); document.body.style.overflow = '';
  if (!silent && /^#(mob|item|mapa|quest|acesso|pet)-/.test(location.hash)) history.replaceState(null, '', '#' + lastView);
  if (window._cite) window._cite();
}
$('#mclose').onclick = () => closeModal();
$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); $('#sres').classList.remove('on'); } });
// Tecla V: vai direto para a busca e já seleciona o que estava escrito (pedido do jH0w)
addEventListener('keydown', e => {
  if (e.key.toLowerCase() !== 'v' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const a = document.activeElement; if (a && (/INPUT|TEXTAREA|SELECT/.test(a.tagName) || a.isContentEditable)) return;
  const q = $('#q'); if (!q || !q.offsetParent) return;
  e.preventDefault(); q.focus(); q.select();
});

const MCSS = `<style>
.mh{display:flex;gap:18px;align-items:flex-end;padding:22px 22px 16px;border-bottom:1px solid var(--line);background:var(--card);border-radius:18px 18px 0 0}
.mh h2{font-size:clamp(24px,4vw,34px)}.mh .chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.mb{padding:18px 22px 24px;display:grid;gap:22px}
.mb h3{font-size:18px;margin-bottom:10px;color:var(--moon)}
.stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.stats div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px}.stats b{display:block;font-size:19px}.stats span{color:var(--dim);font-size:13px}
.ebars{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px 18px}
.eb{display:grid;grid-template-columns:86px 1fr 46px;align-items:center;gap:8px;font-size:14px}.eb i{display:block;height:9px;border-radius:9px;background:var(--line);overflow:hidden}.eb i b{display:block;height:100%}
.dl{display:grid;gap:6px}.dl a,.dl div.r{display:flex;gap:10px;align-items:center;padding:7px 10px;border-radius:10px;background:var(--card);text-decoration:none;color:var(--ink)}
.dl .rt{margin-left:auto;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}.dl .card4{outline:1px solid var(--moon)}
.desc{white-space:pre-wrap;background:var(--card);border-radius:12px;padding:12px 14px;margin:0;font:15px/1.5 "Nunito Sans",sans-serif}
.mat{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.mat a{display:inline-flex;gap:4px;align-items:center;background:var(--bg);border-radius:8px;padding:2px 8px;font-size:14px;text-decoration:none;color:var(--ink)}
</style>`;

function openMob(m) {
  const w = weak(m);
  const top = w[0];
  const nat = m.mp;
  const drops = m.dr.map(([iid, r]) => { const i = IT.get(iid); if (!i) return ''; return `<a href="#item-${i.id}" class="${i.t === 'Carta' ? 'card4' : ''}">${itSp(i)}<span>${esc(i.n)}${i.sl ? ` [${i.sl}]` : ''}</span><span class="rt">${rateTxt(r)}</span></a>`; }).join('');
  const maps = nat.map(([c, n, r]) => `<a href="#mapa-${encodeURIComponent(c)}"><span>${esc(mapName(c))} <span class="muted small">${esc(c)}</span></span><span class="rt">${n ? n + '×' : ''}${r ? ' · nasce a cada ' + respawn(r) : ''}</span></a>`).join('');
  const isM = m.b >= 1 && natural(m).length > 0;
  openModal(MCSS + `<div class="mh">${mobSp(m, 112)}<div><h2>${esc(m.n)}</h2><div class="chips"><span class="chip">Nv ${m.lv}</span>${bossChip(m)}${elChip(m.e, m.el)}<span class="chip">${esc(m.r)}</span><span class="chip">${esc(m.s)}</span>${m.ag === 1 ? '<span class="chip ag">Agressivo</span>' : m.ag === 0 ? '<span class="chip">Passivo</span>' : ''}</div></div></div>
  <div class="mb">
   <div class="stats">
    <div><b>${fmt(m.hp)}</b><span>HP</span></div>
    <div><b>${fmt(m.be * RATE)}</b><span>EXP base (${RATE}x)</span></div>
    <div><b>${fmt(m.je * RATE)}</b><span>EXP classe (${RATE}x)</span></div>
    ${m.mx ? `<div><b>${fmt(m.mx)}</b><span>EXP de MVP</span></div>` : ''}
    <div><b>${fmt(m.a[0])} a ${fmt(m.a[1])}</b><span>ATQ</span></div>
    <div><b>${m.d[0]} / ${m.d[1]}</b><span>DEF / DEFM</span></div>
    <div><b>${m.fl + 20}</b><span>Precisão para acertar 100%</span></div>
    <div><b>${m.hit + 75}</b><span>Esquiva para desviar 95%</span></div>
    <div><b>${m.rg > 3 ? 'Distância (' + m.rg + ')' : 'Corpo a corpo'}</b><span>Alcance</span></div>
   </div>
   <div><h3>Dano que ele toma por elemento</h3>${top ? `<p class="small muted" style="margin:0 0 10px">Bata com <b style="color:${ELC[top[0]]}">${esc(top[0])}</b> (${top[1]}%). Flecha: ${esc(ARROW[top[0]] || '-')}.</p>` : ''}
    <div class="ebars">${EL.map((e, i) => `<div class="eb"><span>${esc(e)}</span><i><b style="width:${Math.min(100, m.mod[i] / 2)}%;background:${m.mod[i] > 100 ? 'var(--green)' : m.mod[i] < 100 ? 'var(--red)' : 'var(--dim)'}"></b></i><span class="num">${m.mod[i]}%</span></div>`).join('')}</div></div>
   ${isM ? `<div><button class="btn pri" data-kill="${m.id}">Morreu agora: iniciar timer</button></div>` : ''}
   <div><h3>Drops · ${RATE}x</h3><div class="dl">${drops || '<p class="muted">Sem drops.</p>'}</div></div>
   <div><h3>Onde nasce</h3><div class="dl">${maps || '<p class="muted">Não nasce em mapa (evento, invocação ou instância).</p>'}</div>
    ${m.inst.length ? `<p class="small muted">Instâncias: ${m.inst.map(esc).join(' · ')}</p>` : ''}</div>
   ${m.sk.length ? `<div><h3>Habilidades</h3><div style="display:flex;flex-wrap:wrap;gap:6px">${m.sk.map(s => `<span class="chip">${esc(s)}</span>`).join('')}</div></div>` : ''}
  </div>`);
  const kb = document.querySelector('[data-kill]');
  if (kb) kb.onclick = () => { killPrompt(m); };
}

function openItem(i) {
  const drops = (DROPS.get(i.id) || []).map(([m, r]) => {
    const w = weak(m)[0]; const nm = natural(m).sort((a, b) => b[1] - a[1]).slice(0, 2);
    return `<a href="#mob-${m.id}">${mobSp(m, 40)}<span><b>${esc(m.n)}</b> ${bossChip(m)} <span class="muted small">nv ${m.lv} · ${esc(m.e)}${m.el} ${w ? '· fraco a ' + esc(w[0]) : ''}</span><br><span class="small muted">${nm.length ? nm.map(x => esc(mapName(x[0])) + ' (' + esc(x[0]) + ')').join(' · ') : 'sem mapa fixo'}</span></span><span class="rt">${rateTxt(r)}</span></a>`;
  }).join('');
  const src = i.src.map(s => `<div class="r" style="display:block"><b>${esc(s[0])}</b>${s[1] ? ' · ' + esc(s[1]) : ''} ${s[2] ? `<span class="muted small">${esc(s[2])}</span>` : ''}${s[3] ? `<div class="small muted">${esc(s[3])}</div>` : ''}${s[4] ? `<div class="small">${fmt(s[4])} zeny</div>` : ''}${s[5].length ? `<div class="mat">${s[5].map(([id, c]) => { const x = IT.get(id); return x ? `<a href="#item-${id}">${itSp(x)}${c}× ${esc(x.n)}</a>` : ''; }).join('')}</div>` : ''}</div>`).join('');
  const used = [...(USED.get(i.id) || [])].map(id => IT.get(id)).filter(Boolean).slice(0, 30);
  const facts = ['#' + i.id, i.t, i.st, i.loc.join(', '), i.sl ? i.sl + ' slot' + (i.sl > 1 ? 's' : '') : '', i.a ? 'ATQ ' + i.a : '', i.m ? 'ATQM ' + i.m : '', i.df ? 'DEF ' + i.df : '', i.wl ? 'Arma nv ' + i.wl : '', i.lv ? 'Nível ' + i.lv : '', i.w ? 'Peso ' + i.w : ''].filter(Boolean);
  openModal(MCSS + `<div class="mh">${itSp(i, 72)}<div><h2>${esc(i.n)}</h2><div class="chips">${facts.map(f => `<span class="chip">${esc(f)}</span>`).join('')}</div></div></div>
  <div class="mb">
   ${QUESTS.cats.some(c => c.q.some(q => q.id === i.id)) ? `<div><a class="btn pri" href="#quest-${i.id}">Ver a quest deste item</a></div>` : ''}
   ${i.d ? `<pre class="desc">${esc(i.d)}</pre>` : ''}
   <div><h3>Quem dropa · ${RATE}x</h3><div class="dl">${drops || '<p class="muted">Nenhum monstro dropa.</p>'}</div></div>
   ${src ? `<div><h3>Outras fontes</h3><div class="dl">${src}</div></div>` : ''}
   ${i.box.length ? `<div><h3>Sai de caixas</h3><p class="muted">${i.box.map(esc).join(' · ')}</p></div>` : ''}
   ${used.length ? `<div><h3>Usado para fazer</h3><div class="mat">${used.map(x => `<a href="#item-${x.id}">${itSp(x)}${esc(x.n)}</a>`).join('')}</div></div>` : ''}
   ${i.buy ? `<p class="small muted">Preço de loja: ${fmt(i.buy)} zeny · venda ${fmt(Math.floor(i.buy / 2))}</p>` : ''}
  </div>`);
}

function openMap(c) {
  const list = (ONMAP.get(c) || []).slice().sort((a, b) => b[1] - a[1]);
  openModal(MCSS + `<div class="mh"><div><h2>${esc(mapName(c))}</h2><div class="chips"><span class="chip">${esc(c)}</span><span class="chip">${list.length} monstros</span></div></div></div>
  <div class="mb"><div class="dl">${list.map(([m, n, r]) => `<a href="#mob-${m.id}">${mobSp(m, 48)}<span><b>${esc(m.n)}</b> ${bossChip(m)} <span class="muted small">nv ${m.lv} · ${fmt(m.hp)} HP · ${esc(m.r)} · ${esc(m.e)}${m.el}${m.ag === 1 ? ' · agressivo' : ''}</span><br><span class="small muted">EXP ${fmt(m.be * RATE)} / ${fmt(m.je * RATE)}${weak(m)[0] ? ' · fraco a ' + esc(weak(m)[0][0]) : ''}</span></span><span class="rt">${n}×${r >= 10 ? ' · ' + respawn(r) : ''}</span></a>`).join('')}</div></div>`);
}

// ---------- busca global ----------
let IDX = [];
function buildIndex() {
  IDX = [];
  for (const m of MOBS) IDX.push({k: norm(m.n), l: m.n, h: '#mob-' + m.id, t: m.b === 2 ? 'MVP' : 'Monstro', s: 'nv ' + m.lv, sp: () => mobSp(m, 32), w: m.b === 2 ? 3 : 2});
  const QSET = new Set(QUESTS.cats.flatMap(c => c.q.map(q => q.id)));
  for (const i of ITEMS) IDX.push({k: norm(i.n), l: i.n, h: (QSET.has(i.id) ? '#quest-' : '#item-') + i.id, t: i.t === 'Carta' ? 'Carta' : 'Item', s: i.t, sp: () => itSp(i), w: i.t === 'Carta' ? 2 : 1});
  for (const [c, n] of Object.entries(MAPS)) if (ONMAP.has(c)) IDX.push({k: norm(n + ' ' + c), l: n, h: '#mapa-' + encodeURIComponent(c), t: 'Mapa', s: c, sp: () => '<span class="ic"></span>', w: 2});
  for (const c of BUILDS) IDX.push({k: norm(c.cls + ' ' + c.path.join(' ') + ' ' + c.builds.map(b => b.name).join(' ')), l: c.cls, h: '#build-' + c.key, t: 'Build', s: c.builds.map(b => b.name).join(' · '), sp: () => '<span class="ic"></span>', w: 4});
  for (const a of QUESTS.acc) IDX.push({k: norm('acesso quest ' + a.t + ' ' + a.sub + ' ' + a.maps.join(' ')), l: 'Acesso: ' + a.t, h: '#acesso-' + a.k, t: 'Quest de acesso', s: a.sub, sp: () => '<span class="ic"></span>', w: 4});
  for (const p of PETS) { const m = MB.get(p.mob); if (m) IDX.push({k: norm('pet ' + m.n + ' ' + p.b), l: 'Pet: ' + m.n, h: '#pet-' + p.mob, t: 'Pet', s: petBonus(p), sp: () => mobSp(m, 32), w: 4}); }
  for (const w of window.WIKI) IDX.push({k: norm(w.t + ' ' + w.tags + ' ' + w.rows.map(r => r[0]).join(' ')), l: w.t, h: '#sis-' + w.id, t: 'Sistema', s: w.rows.slice(0, 2).map(r => r[0]).join(' · '), sp: () => '<span class="ic"></span>', w: 4});
}
let sel = -1, hits = [];
function search(q) {
  const n = norm(q).trim();
  if (n.length < 2) { $('#sres').classList.remove('on'); return; }
  const words = n.split(/\s+/);
  if (/^\d+$/.test(n)) { const id = +n; hits = []; if (IT.has(id)) hits.push(IDX.find(e => e.h.endsWith('-' + id) && e.t !== 'Monstro' && e.t !== 'MVP')); if (MB.has(id)) hits.push(IDX.find(e => e.h === '#mob-' + id)); hits = hits.filter(Boolean); sel = -1; $('#sres').innerHTML = hits.length ? hits.map((e, k) => `<a href="${e.h}" data-k="${k}">${e.sp()}<span>${esc(e.l)}</span><em>${esc(e.t)}<br>#${id}</em></a>`).join('') : '<a>Nenhum item ou monstro com esse ID.</a>'; $('#sres').classList.add('on'); return; }
  hits = IDX.filter(e => words.every(w => e.k.includes(w))).map(e => ({e, sc: (e.k.startsWith(n) ? 10 : 0) + (norm(e.l) === n ? 20 : 0) + e.w - e.l.length / 60})).sort((a, b) => b.sc - a.sc).slice(0, 40).map(x => x.e);
  sel = -1;
  $('#sres').innerHTML = hits.length ? hits.map((e, k) => `<a href="${e.h}" data-k="${k}">${e.sp()}<span>${esc(e.l)}</span><em>${esc(e.t)}<br>${esc(e.s)}</em></a>`).join('') : '<a>Nada encontrado.</a>';
  $('#sres').classList.add('on');
}
$('#q').addEventListener('input', e => search(e.target.value));
$('#q').addEventListener('focus', e => { if (e.target.value) search(e.target.value); });
$('#q').addEventListener('keydown', e => {
  const as = [...document.querySelectorAll('#sres a[data-k]')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(as.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); as.forEach((a, k) => a.classList.toggle('act', k === sel)); as[sel]?.scrollIntoView({block: 'nearest'}); }
  if (e.key === 'Enter' && hits.length) { location.hash = hits[Math.max(0, sel)].h; $('#sres').classList.remove('on'); e.target.blur(); }
});
$('#sres').addEventListener('click', () => $('#sres').classList.remove('on'));
document.addEventListener('click', e => { if (!e.target.closest('.search')) $('#sres').classList.remove('on'); });

// ---------- horários (Brasília, UTC-3) ----------
const BRT = 3 * 3600e3;
const DOW = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
function occurrences(fromMs, days) {
  const out = []; const b = new Date(fromMs - BRT);
  for (let d = -1; d <= days; d++) {
    const day = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate() + d));
    for (const ev of window.AGENDA) {
      if (!ev.dow.includes(day.getUTCDay())) continue;
      const [h1, m1] = ev.ini.split(':').map(Number), [h2, m2] = ev.fim.split(':').map(Number);
      const s = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h1, m1) + BRT;
      const f = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h2, m2) + BRT;
      if (f > fromMs) out.push({ev, s, f, dow: day.getUTCDay()});
    }
  }
  return out.sort((a, b) => a.s - b.s);
}
function dur(ms) {
  ms = Math.max(0, ms); const m = Math.round(ms / 60000);
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60); if (h < 48) return h + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
  return Math.round(h / 24) + ' dias';
}
const hhmm = ms => { const d = new Date(ms - BRT); return String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
const dayTxt = (ms) => { const now = Date.now(); const a = new Date(now - BRT), b = new Date(ms - BRT); const diff = Math.round((Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()) - Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate())) / 864e5); return diff === 0 ? 'hoje' : diff === 1 ? 'amanhã' : DOW[b.getUTCDay()]; };

// ---------- timers de MVP e instâncias ----------
let TIMERS = store.get('mr-timers', []);
let INSTD = store.get('mr-inst', {});
const saveT = () => store.set('mr-timers', TIMERS);
function killPrompt(m) {
  let spots = natural(m).filter(x => x[2] >= 10); if (!spots.length) spots = natural(m);
  const nowHM = hhmm(Date.now());
  openModal(MCSS + `<style>.kq{display:flex;flex-wrap:wrap;gap:6px}.kq button.on{background:var(--lav2);border-color:var(--lav2);color:#fff}
   .kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}.kp div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}.kp b{display:block;font-size:26px;font-family:var(--px);color:var(--moon)}.kp span{color:var(--dim);font-size:14px}
   .kf label{display:block;font-weight:800;margin-bottom:6px}.kf select,.kf input{height:44px;border-radius:11px;border:1px solid var(--line);background:var(--bg);padding:0 12px;font-size:16px;width:100%}</style>
   <div class="mh">${mobSp(m, 80)}<div><h2>${esc(m.n)} morreu</h2><p class="muted" style="margin:6px 0 0">Diga onde e a que horas. O guia calcula quando ele volta.</p></div></div>
   <div class="mb kf">
    <div><label for="kmap">Mapa</label><select id="kmap">${spots.map((x, k) => `<option value="${k}">${esc(mapName(x[0]))} (${esc(x[0])}) · ${x[2] >= 10 ? 'respawn ' + respawn(x[2]) : 'sem respawn fixo'}</option>`).join('')}</select></div>
    <div><label>Quando morreu</label><div class="kq" id="kq">${[[0, 'Agora'], [5, 'Há 5 min'], [10, 'Há 10 min'], [15, 'Há 15 min'], [30, 'Há 30 min'], [60, 'Há 1 hora']].map(([v, t]) => `<button class="btn sm ${v ? '' : 'on'}" data-ago="${v}">${t}</button>`).join('')}</div></div>
    <div style="max-width:260px"><label for="krs">Respawn (minutos)</label><input id="krs" type="number" min="1" max="1440"><span class="small muted" id="krsn"></span></div>
    <div style="max-width:260px"><label for="ktime">Ou o horário exato (Brasília)</label><input id="ktime" type="time" value="${nowHM}"></div>
    <div class="kp"><div><span>Morreu às</span><b id="kd">--:--</b></div><div><span>Pode nascer a partir de</span><b id="ka">--:--</b><span id="kin"></span></div><div><span>Com certeza nasceu até</span><b id="kb">--:--</b></div></div>
    ${SYN.nick() ? `<p class="small muted" style="margin:0">Vai aparecer como morto por <b>${esc(SYN.nick())}</b>.</p>` : ''}
    <div><button class="btn pri" id="kok">Salvar timer</button> <span class="small muted">O MVP nasce entre o respawn e 10 minutos depois.</span></div>
   </div>`);
  const deathMs = () => {
    const [h, mi] = ($('#ktime').value || nowHM).split(':').map(Number);
    const b = new Date(Date.now() - BRT);
    let t = Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate(), h, mi) + BRT;
    if (t > Date.now() + 60000) t -= 864e5;
    return t;
  };
  const rs = () => Math.min(1440, Math.max(1, +$('#krs').value || 10));
  const setRs = () => { const x = spots[+$('#kmap').value]; $('#krs').value = x[2] >= 10 ? x[2] : (store.get('mr-rs-' + m.id, 10)); $('#krsn').textContent = x[2] >= 10 ? 'Da database. Mude se no servidor for diferente.' : 'Esse monstro não tem respawn fixo na database (nasce junto com os outros do mapa). Coloque o tempo que você costuma ver.'; };
  const prev = () => {
    const x = spots[+$('#kmap').value], d = deathMs(), a = d + rs() * 60000, b = a + 600000, now = Date.now();
    $('#kd').textContent = hhmm(d); $('#ka').textContent = hhmm(a); $('#kb').textContent = hhmm(b);
    $('#kin').textContent = now < a ? 'em ' + dur(a - now) : now < b ? 'janela aberta agora' : 'já passou';
  };
  document.querySelectorAll('#kq [data-ago]').forEach(btn => btn.onclick = () => {
    document.querySelectorAll('#kq button').forEach(z => z.classList.toggle('on', z === btn));
    $('#ktime').value = hhmm(Date.now() - (+btn.dataset.ago) * 60000); prev();
  });
  $('#ktime').addEventListener('input', () => { document.querySelectorAll('#kq button').forEach(z => z.classList.remove('on')); prev(); });
  $('#kmap').addEventListener('input', () => { setRs(); prev(); }); $('#krs').addEventListener('input', prev);
  setRs(); prev();
  $('#kok').onclick = () => {
    const x = spots[+$('#kmap').value], d = deathMs();
    TIMERS = TIMERS.filter(t => !(t.id === m.id && t.map === x[0]));
    try { PROF.bump('mvp'); } catch (e) {} const kn = ($('#knick')?.value || '').trim().slice(0, 24); if (kn) SYN.setNick(kn); if (x[2] < 10) store.set('mr-rs-' + m.id, rs()); const nt = {id: m.id, map: x[0], t: d, r: rs(), by: kn || SYN.nick() || '', me: 1}; TIMERS.push(nt); saveT(); SYN.send('kill', nt);
    toast(`${m.n}: nasce entre ${hhmm(d + rs() * 60000)} e ${hhmm(d + rs() * 60000 + 600000)}.`);
    closeModal(); location.hash = 'mvp'; RENDERED.delete('mvp'); route();
  };
}
function timerState(t) {
  const a = t.t + t.r * 60000, b = a + 10 * 60000, now = Date.now();
  return now < a ? {k: 0, txt: 'nasce em ' + dur(a - now), a, b} : now < b ? {k: 1, txt: 'janela aberta, até ' + dur(b - now), a, b} : {k: 2, txt: 'já nasceu (há ' + dur(now - b) + ')', a, b};
}

// ---------- alarme sonoro ----------
let ACTX = null;
const alarmCfg = () => store.get('mr-alarm', {on: true, vol: 0.7});
function chime(kind) {
  const c = alarmCfg(); if (!c.on && kind !== 'msg') return;
  try {
    ACTX = ACTX || new (window.AudioContext || window.webkitAudioContext)();
    if (ACTX.state === 'suspended') ACTX.resume();
    const notes = kind === 'msg' ? [[1174.7, 0], [1568, .09]] : kind === 'nasceu' ? [[1318.5, 0], [1568, .16], [2093, .32], [1568, .62], [2093, .78], [2637, .94]] : [[1318.5, 0], [987.8, .22]];
    const out = ACTX.createGain(); out.gain.value = Math.max(0, Math.min(1, c.vol)) * (kind === 'msg' ? .35 : .5); out.connect(ACTX.destination);
    const t0 = ACTX.currentTime + .02;
    for (const [f, t] of notes) for (const [mul, typ, g] of [[1, 'triangle', .9], [2, 'sine', .25]]) {
      const o = ACTX.createOscillator(), e = ACTX.createGain();
      o.type = typ; o.frequency.value = f * mul; o.connect(e); e.connect(out);
      e.gain.setValueAtTime(0, t0 + t); e.gain.linearRampToValueAtTime(g, t0 + t + .01); e.gain.exponentialRampToValueAtTime(.001, t0 + t + (kind === 'msg' ? .35 : .9));
      o.start(t0 + t); o.stop(t0 + t + 1);
    }
  } catch (e) {}
}
addEventListener('pointerdown', () => { try { ACTX = ACTX || new (window.AudioContext || window.webkitAudioContext)(); ACTX.resume(); } catch (e) {} }, {once: true});

// ---------- avisos ----------
let DESK = null;
const SENT = new Set(store.get('mr-sent', []));
function toast(text) { const d = document.createElement('div'); d.textContent = text; $('#toast').append(d); setTimeout(() => d.remove(), 9000); }
function notifyOnce(key, text) {
  if (SENT.has(key)) return false; SENT.add(key); store.set('mr-sent', [...SENT].slice(-300));
  toast(text);
  const prefs = store.get('mr-notif', {woe: true, bg: true, mvp: true, inst: true});
  if (DESK?.notification && prefs[key.split(':')[0]] !== false) DESK.notification.show({body: text.slice(0, 300)}).catch(() => {});
  if (window.moonDesk && prefs[key.split(':')[0]] !== false) window.moonDesk.notify(text.slice(0, 300));
  return prefs[key.split(':')[0]] !== false;
}
function evAlert(ev, m, txt) {
  let box = $('#evalert'); if (!box) { box = document.createElement('div'); box.id = 'evalert'; document.body.append(box); }
  const M = (window.EVMOD || {})[ev.ev] || ['📅', '#ffd76a'];
  box.innerHTML = `<div class="eva" style="border-color:${M[1]}"><span class="i">${M[0]}</span><span><b>${esc(ev.t)}</b><small>${m ? (m === 3 ? 'Entrada aberta' : 'Começa em') : 'Começou agora'}</small></span><span class="n" style="color:${M[1]}">${m || 'JÁ'}</span><button title="Fechar">✕</button></div>`;
  box.querySelector('button').onclick = () => box.innerHTML = '';
  clearTimeout(box._t); box._t = setTimeout(() => { box.innerHTML = ''; }, m ? 50000 : 90000);
  if (window.moonDesk?.ovPush) window.moonDesk.ovPush({t: 'evalert', ic: M[0], co: M[1], name: ev.t, m, sub: m ? (m === 3 ? 'Entrada aberta' : 'Começa em') : 'Começou agora'});
}
function tickAll() {
  const now = Date.now();
  { const C = evCfg();
  for (const o of occurrences(now, 1)) {
    if (!evOn(o.ev.ev)) continue;
    const left = o.s - now;
    if (left > 0 && left <= 5 * 60000 + 4000) {
      const m = Math.max(1, Math.ceil((left - 4000) / 60000)), key = `ev:${o.ev.k}:${o.s}:m${m}`;
      if (!SENT.has(key)) {
        SENT.add(key); store.set('mr-sent', [...SENT].slice(-300));
        const txt = m === 3 ? `${o.ev.t}: entrada aberta, começa em 3 min (${hhmm(o.s)}).` : `${o.ev.t} em ${m} min (${hhmm(o.s)}).`;
        if (C.count || m === 5 || m === 3) { evAlert(o.ev, m, txt); if (C.sound) chime(m === 3 ? 'aviso' : 'msg'); }
        if (C.win && (m === 5 || m === 3)) { if (window.moonDesk) window.moonDesk.notify(txt); else if (DESK?.notification) DESK.notification.show({body: txt}).catch(() => {}); }
      }
    }
    if (C.start && now >= o.s && now < o.s + 3 * 60000) { const key = `ev:${o.ev.k}:${o.s}:0`; if (!SENT.has(key)) { SENT.add(key); store.set('mr-sent', [...SENT].slice(-300)); evAlert(o.ev, 0, `Começou agora: ${o.ev.t}.`); if (C.sound) chime('nasceu'); if (C.win && window.moonDesk) window.moonDesk.notify(`Começou agora: ${o.ev.t}.`); } }
  } }
  for (const t of TIMERS) {
    const s = timerState(t); const m = MB.get(t.id);
    if (!m) continue;
    if (s.k === 0 && s.a - now <= 5 * 60000 && notifyOnce(`mvp:${t.id}:${t.map}:${t.t}:5`, `${m.n} nasce em 5 minutos em ${mapName(t.map)} (${t.map}).`)) chime('aviso');
    if (s.k === 1 && notifyOnce(`mvp:${t.id}:${t.map}:${t.t}`, `${m.n} pode ter nascido agora em ${mapName(t.map)} (${t.map}).`)) chime('nasceu');
  }
  for (const it of window.INST) {
    const d = INSTD[it.k]; if (!d) continue;
    const ok = d + it.cd * 60000;
    if (now >= ok && now < ok + 3600e3) notifyOnce(`inst:${it.k}:${d}`, `${it.t} liberado de novo.`);
  }
  TIMERS = TIMERS.filter(t => now < t.t + t.r * 60000 + 6 * 3600e3); saveT();
  if ($('#v-mvp').classList.contains('on')) paintTimers();
  if ($('#v-agenda').classList.contains('on')) paintAgenda();
  if ($('#v-inicio').classList.contains('on')) paintNow();
  setTray();
}
function nextEventText() {
  const now = Date.now(); const o = occurrences(now, 7)[0];
  if (!o) return '';
  return now >= o.s ? `Agora: ${o.ev.t}` : `${o.ev.t} · ${dayTxt(o.s)} ${hhmm(o.s)}`;
}
fetch('data/novidades.json').then(r => r.json()).then(L => { window._rot = L[0].rot || ''; }).catch(() => {});
function popPush() {
  if (!window.moonDesk?.popState) return;
  const now = Date.now();
  const mvps = TIMERS.map(t => ({t, s: timerState(t), m: MB.get(t.id)})).filter(x => x.m && x.s.k < 2).sort((a, b) => a.s.a - b.s.a).slice(0, 4)
    .map(x => ({n: x.m.n, map: x.t.map, mapn: mapName(x.t.map), txt: x.s.txt, k: x.s.k, sp: mobSp({...x.m, g: null}, 40), when: hhmm(x.s.a), by: x.t.by || ''}));
  const evs = occurrences(now, 7).slice(0, 3).map(o => ({t: o.ev.t, now: now >= o.s, txt: now >= o.s ? 'agora, até ' + hhmm(o.f) : dayTxt(o.s) + ' ' + hhmm(o.s) + ' · em ' + dur(o.s - now)}));
  const au = $('#raud');
  window.moonDesk.popState({rot: window._rot || '', mvps, evs, radio: {on: !!(au && au.src && !au.paused), has: !!(au && au.src), name: $('#rtitle')?.textContent || ''}, alarm: alarmCfg().on, rate: RATE});
}
function setTray() {
  popPush();
  if (window.moonDesk) { window.moonDesk.setTray(nextEventText() || 'Moonlight'); return; }
  if (!DESK?.tray) return;
  const now = Date.now(); const o = occurrences(now, 7)[0];
  const t = o ? (now >= o.s ? 'Agora: ' + o.ev.t.split(' · ')[0] : o.ev.t.split(' · ')[0] + ' em ' + dur(o.s - now)) : 'Moonlight';
  DESK.permissions?.state('menu-bar').then(st => { if (st === 'granted') DESK.tray.set({icon: moonIcon(36, true), title: t.slice(0, 30), toolTip: nextEventText().slice(0, 100), click: () => DESK.window.show()}).catch(() => {}); }).catch(() => {});
}
function moonIcon(px, mono) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d');
  if (!mono) { g.fillStyle = '#0c0a1a'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, px, px, px * .22) : g.rect(0, 0, px, px); g.fill(); }
  g.fillStyle = mono ? '#000' : '#f3dc94'; g.beginPath(); g.arc(px * .5, px * .5, px * .36, 0, 7); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(px * .66, px * .38, px * .32, 0, 7); g.fill();
  if (!mono) { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#a58bff'; g.beginPath(); g.arc(px * .78, px * .7, px * .05, 0, 7); g.fill(); }
  return c.toDataURL('image/png');
}
async function deskInit() {
  try {
    DESK = await window.claude?.use?.('desktop');
  } catch (e) { DESK = null; }
  if (DESK?.app) { DESK.app.dock.setIcon(moonIcon(256, false)).catch(() => {}); setTray(); }
  if ($('#v-agenda').classList.contains('on')) paintDesk();
}
deskInit();

// ---------- views ----------
const RENDER = {};

RENDER.favoritos = () => {
  const c = FAV.cards(FAV.all(), false);
  $('#v-favoritos').innerHTML = `<div class="wrap"><h2 class="h2">★ Favoritos</h2><p class="lead">O que você está fazendo, num lugar só. Abra qualquer item, quest, monstro, MVP, mapa, quest de acesso ou pet e clique em <b>☆ Favoritar</b> no canto da ficha.</p>
   ${c || '<div class="card" style="padding:18px">Ainda não tem nada aqui. Abre a ficha de um chapéu que você está fazendo (por exemplo o Chapéu do Capitão) e clica em ☆ Favoritar.</div>'}</div>`;
  $('#v-favoritos').querySelectorAll('[data-fvx]').forEach(b => b.onclick = () => FAV.toggle(b.dataset.fvx));
};
RENDER.inicio = () => {
  const crew = ['Flor do Luar', 'Eddga', 'Bafomé', 'Maya', 'Orc Herói'].map(n => MOBS.find(m => m.n === n && m.g)).filter(Boolean);
  const day = Math.floor((Date.now() - BRT) / 86400e3);
  $('#v-inicio').innerHTML = `<style>
  #v-inicio{padding-top:0}
  .hh{position:relative;background:#120c30 url(img/ceu.png) right bottom/cover;border-bottom:2px solid var(--line);overflow:hidden}
  .hh::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0a0820 0%,#0a0820ee 38%,#0a082088 62%,transparent 85%)}
  .hh .wrap{position:relative;min-height:300px;display:flex;align-items:center;padding-top:28px;padding-bottom:28px}
  .hcard{max-width:560px}
  .hk{display:inline-block;font:13px var(--px);letter-spacing:1px;color:#1a1040;background:var(--moon);padding:4px 10px;box-shadow:3px 3px 0 #05030f}
  .hh h1{font-size:clamp(52px,7vw,84px);line-height:1;color:var(--moon);text-shadow:5px 5px 0 #1e1050;margin:14px 0 8px}
  .hh p{font-size:18px;line-height:1.5;color:#f1ecff;margin:0 0 18px;max-width:44ch}
  .hcta{display:flex;flex-wrap:wrap;gap:10px}.hcta a{display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:0 18px;font:700 16px var(--px);text-decoration:none;border:2px solid var(--line);background:var(--card);color:var(--ink);box-shadow:4px 4px 0 #05030f}.hcta a:hover{border-color:var(--moon);color:var(--moon)}.hcta a.p{background:var(--moon);color:#1a1040;border-color:#c9a64e}.hcta a.p:hover{color:#1a1040;filter:brightness(1.06)}
  .hcrew{position:absolute;right:3%;bottom:10px;display:flex;align-items:flex-end;gap:14px}.hcrew a{transition:transform .2s}.hcrew a:hover{transform:translateY(-6px)}
  @media(max-width:1000px){.hcrew{display:none}.hh::before{background:#0a0820dd}}
  .dash{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:22px}
  @media(max-width:1100px){.dash{grid-template-columns:1fr 1fr}}@media(max-width:720px){.dash{grid-template-columns:1fr}}
  .dc{background:#141034;border:2px solid var(--line);box-shadow:5px 5px 0 #05030f;padding:16px 18px;min-width:0;display:flex;flex-direction:column}
  .dc.w2{grid-column:span 2}@media(max-width:720px){.dc.w2{grid-column:auto}}
  .dh{display:flex;align-items:center;gap:10px;margin:-16px -18px 14px;padding:10px 18px;background:#1d1748;border-bottom:2px solid var(--line)}
  .dh h3{font:700 17px var(--px);color:var(--moon);margin:0;letter-spacing:.3px}.dh a{margin-left:auto;font-size:13px;color:var(--lav)}
  .dc p,.dc li{font-size:15px;line-height:1.5;color:#e9e4ff}
  .fb{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:start}
  .fb .cls{font:700 13px var(--px);color:var(--lav);text-transform:uppercase;letter-spacing:1px}.fb h4{font:700 26px var(--px);color:var(--ink);margin:2px 0 6px}
  .fb .tag{display:inline-block;font-size:13px;background:#2a2160;border:1px solid var(--lav2);color:var(--moon);padding:2px 8px;margin-bottom:8px}
  .fbst{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:10px 0}.fbst div{background:#0d0a26;border:1px solid var(--line);text-align:center;padding:6px 2px}.fbst b{display:block;font:700 18px var(--px);color:var(--moon)}.fbst span{font-size:11px;color:var(--dim)}
  .fbic{width:96px;height:96px;display:flex;align-items:center;justify-content:center;background:#0d0a26;border:2px solid var(--line)}.fbic .spb{transform:scale(1.8)}
  .fbb{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:12px}
  .nv{list-style:none;padding:0;margin:0;display:grid;gap:10px}.nv li{padding-left:12px;border-left:3px solid var(--lav2)}.nv b{font:700 13px var(--px);color:var(--lav);display:block}
  .nw{display:grid;gap:6px}.nw a,.nw div{display:flex;align-items:center;gap:10px;padding:8px 10px;background:#0d0a26;border:1px solid var(--line);color:var(--ink);text-decoration:none;font-size:14px}.nw a:hover{border-color:var(--moon)}.nw .live{border-color:var(--green)}.nw b{color:var(--green);font-family:var(--px)}
  .ol{display:flex;flex-wrap:wrap;gap:6px}.ol span{display:inline-flex;align-items:center;gap:6px;font-size:14px;background:#0d0a26;border:1px solid var(--line);padding:4px 10px}.ol i{width:8px;height:8px;border-radius:50%;background:var(--green)}
  .olc{font:700 40px var(--px);color:var(--green);line-height:1}.olc small{font-size:14px;color:var(--dim);margin-left:6px}
  .sc{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.sc a{display:flex;flex-direction:column;gap:2px;padding:12px;background:#0d0a26;border:1px solid var(--line);text-decoration:none;color:var(--ink)}.sc a:hover{border-color:var(--moon)}.sc b{font:700 20px var(--px);color:var(--moon)}.sc span{font-size:13px;color:var(--dim)}
  </style>
  <section class="hh"><div class="wrap"><div class="hcard">
   <span class="hk">GUILD MOONLIGHT · MoonRO</span>
   <h1>moonlight</h1>
   <p>O guia da guild: timers de MVP com a guild toda, builds, quests de up, agenda de WoE e BG e chat.</p>
   <div class="hcta"><a class="p" href="#mvp">☠ Timers de MVP</a><a href="#builds" id="hnewb">+ Criar build</a><a href="#" id="hchat">💬 Abrir chat</a></div>
  </div></div><div class="hcrew">${crew.map(m => `<a href="#mob-${m.id}" title="${esc(m.n)}">${mobSp(m, 110)}</a>`).join('')}</div></section>
  <div class="wrap"><div class="dash">
   <div class="dc w2" id="hfav" hidden><div class="dh"><h3>★ Seus favoritos</h3><a href="#favoritos">Ver todos</a></div><div class="fvb"></div></div>
   <div class="dc w2" id="hfeat"></div>
   <div class="dc"><div class="dh"><h3>⏰ Agora</h3><a href="#agenda">Agenda</a></div><div class="nw" id="now"></div></div>
   <div class="dc"><div class="dh"><h3>✦ Novidades</h3><a href="#" id="hnov">Ver todas</a></div><ul class="nv" id="hnovl"><li>Carregando...</li></ul></div>
   <div class="dc"><div class="dh"><h3>● Online agora</h3><a href="#" id="hol">Abrir chat</a></div><div id="honl"></div></div>
   <div class="dc"><div class="dh"><h3>⌘ Atalhos</h3></div><div class="sc">
    <a href="#monstros"><b>${fmt(MOBS.length)}</b><span>Monstros</span></a><a href="#itens"><b>${fmt(ITEMS.length)}</b><span>Itens</span></a><a href="#quests"><b>${QUESTS.cats.reduce((a, c) => a + c.q.length, 0)}</b><span>Quests</span></a>
    <a href="#upar"><b>1-99</b><span>Upar</span></a><a href="#pets"><b>${PETS.length}</b><span>Pets</span></a><a href="#sistemas"><b>${window.WIKI.length}</b><span>Sistemas</span></a></div></div>
  </div></div>`;
  $('#hchat').onclick = e => { e.preventDefault(); CHAT.open(true); };
  $('#hol').onclick = e => { e.preventDefault(); CHAT.open(true); CHAT.members(true); };
  $('#hnov').onclick = e => { e.preventDefault(); openNovidades(); };
  $('#hnewb').onclick = e => { e.preventDefault(); location.hash = '#builds'; setTimeout(() => window.BC && BC.edit(null), 300); };
  fetch('data/novidades.json').then(r => r.json()).then(L => { const el = $('#hnovl'); if (el) el.innerHTML = L.slice(0, 4).map(n => `<li><b>Versão ${esc(n.rot || n.v)} · ${esc(n.data)}</b>${esc(n.itens[0]).slice(0, 150)}${n.itens[0].length > 150 ? '…' : ''}</li>`).join(''); }).catch(() => {});
  // build em destaque: da guild (mais recentes) ou recomendada, troca todo dia
  const gb = store.get('mr-gbuilds', []).concat(store.get('mr-mybuilds', []).filter(x => x.sh));
  const rec = BUILDS.flatMap(c => c.builds.map(b => ({c, b})));
  const useG = gb.length && day % 2 === 0;
  FAV.paint();
  const fe = $('#hfeat');
  if (useG) {
    const b = gb.sort((x, y) => (y.t || 0) - (x.t || 0))[day % Math.min(gb.length, 5)];
    const ph = b.ph || {mid: b.eq || {}}; const we = ['late', 'mid', 'early'].map(p => (ph[p] || {}).Arma).find(x => x && x.i); const w = we && IT.get(+we.i);
    fe.innerHTML = `<div class="dh"><h3>★ Build da guild em destaque</h3><a href="#builds">Todas as builds</a></div><div class="fb"><div class="fbic">${w ? itSp(w, 72) : ''}</div><div><div class="cls">${esc(b.cls)}</div><h4>${esc(b.n || 'Build')}</h4><span class="tag">por ${esc(b.by || 'alguém da guild')}</span>
      <div class="fbst">${['FOR', 'AGI', 'VIT', 'INT', 'DES', 'SOR'].map((n, k) => `<div><b>${b.st[k]}</b><span>${n}</span></div>`).join('')}</div>
      ${w ? `<p>Arma: <a class="ref" href="#item-${w.id}" data-ref="i:${w.id}">${itSp(w, 18)}${esc(w.n)}</a>${we.r ? ' +' + we.r : ''}</p>` : ''}</div></div>
      <div class="fbb"><a class="btn pri" href="#builds" id="hfv">Ver build completa</a></div>`;
    $('#hfv').onclick = e => { e.preventDefault(); location.hash = '#builds'; setTimeout(() => { const el = [...document.querySelectorAll('.bcard')].find(a => a.dataset.b === b.id); if (el) el.click(); }, 400); };
  } else {
    const {c, b} = rec[day % rec.length]; const w = IT.get(+(b.weapon || [])[0]?.i);
    const st = b.stats || {};
    fe.innerHTML = `<div class="dh"><h3>★ Build do dia para testar</h3><a href="#builds">Todas as builds</a></div><div class="fb"><div class="fbic">${w ? itSp(w, 72) : ''}</div><div><div class="cls">${esc(c.cls)}</div><h4>${esc(b.name)}</h4><span class="tag">${esc(b.tag || '')}</span>
      <p>${esc(b.why || '')}</p>
      <div class="fbst">${['FOR', 'AGI', 'VIT', 'INT', 'DES', 'SOR'].map(n => `<div><b>${st[n] ?? '-'}</b><span>${n}</span></div>`).join('')}</div>
      ${w ? `<p>Arma: <a class="ref" href="#item-${w.id}" data-ref="i:${w.id}">${itSp(w, 18)}${esc(w.n)}</a></p>` : ''}</div></div>
      <div class="fbb"><a class="btn pri" href="#build-${c.key}">Ver build completa</a><a class="btn" href="#builds" id="hfn">Montar a minha</a></div>`;
    $('#hfn').onclick = e => { e.preventDefault(); location.hash = '#builds'; setTimeout(() => window.BC && BC.edit(null), 300); };
  }
  paintNow(); try { PRES.paint(); } catch (e) {}
};
function paintNow() {
  const el = $('#now'); if (!el) return;
  const now = Date.now();
  const ev = occurrences(now, 7).slice(0, 3).map(o => `<a href="#agenda" class="${now >= o.s ? 'live' : ''}"><span>${((window.EVMOD || {})[o.ev.ev] || [''])[0]} ${now >= o.s ? '<b>Agora</b> · ' : ''}${esc(o.ev.t)}</span><span class="muted" style="margin-left:auto">${now >= o.s ? 'até ' + hhmm(o.f) : dayTxt(o.s) + ' ' + hhmm(o.s) + ' · em ' + dur(o.s - now)}</span></a>`).join('');
  const tm = TIMERS.map(t => ({t, s: timerState(t), m: MB.get(t.id)})).filter(x => x.m && x.s.k < 2).sort((a, b) => a.s.a - b.s.a).slice(0, 3).map(x => `<a href="#mvp">${mobSp(x.m, 32)}<span>${esc(x.m.n)} <span class="muted small">${esc(x.t.map)}</span></span><span class="muted" style="margin-left:auto">${x.s.txt}</span></a>`).join('');
  const html = (ev + tm) || '<div class="muted">Nada agora.</div>'; if (el._h !== html) { el.innerHTML = html; el._h = html; }
}

// Monstros
RENDER.monstros = () => {
  const f = store.get('mr-fm', {q: '', tp: '', r: '', e: '', s: '', o: 'lv'});
  $('#v-monstros').innerHTML = `<style>
  .mg{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
  .mc{display:flex;gap:12px;align-items:center;padding:10px 12px;background:var(--card);border:1px solid var(--line);border-radius:14px;text-decoration:none;color:var(--ink)}
  .mc:hover{border-color:var(--lav)}.mc b{display:block;line-height:1.2}.mc .small{color:var(--dim)}
  </style><div class="wrap">
  <h2 class="h2">Monstros</h2><p class="lead">Clique para ver drops com chance na sua modalidade, mapas, respawn e a tabela de dano por elemento.</p>
  <div class="filters">
   <input id="mq" type="search" placeholder="Nome ou ID do monstro" value="${esc(f.q)}" aria-label="Nome">
   <select id="mtp" aria-label="Tipo"><option value="">Todos</option><option value="2">MVP</option><option value="1">Chefe</option><option value="0">Normal</option></select>
   <select id="mr" aria-label="Raça"><option value="">Toda raça</option>${RACES.map(x => `<option>${x}</option>`).join('')}</select>
   <select id="me" aria-label="Elemento"><option value="">Todo elemento</option>${EL.map(x => `<option>${x}</option>`).join('')}</select>
   <select id="ms" aria-label="Tamanho"><option value="">Todo tamanho</option>${SIZES.map(x => `<option>${x}</option>`).join('')}</select>
   <select id="mo" aria-label="Ordem"><option value="lv">Nível</option><option value="hp">HP</option><option value="exp">EXP</option><option value="eff">EXP por HP</option><option value="n">Nome</option><option value="id">ID</option></select>
  </div><p class="small muted" id="mcount"></p><div class="mg" id="mlist"></div><p style="text-align:center"><button class="btn" id="mmore">Mostrar mais</button></p></div>`;
  for (const [id, k] of [['mtp', 'tp'], ['mr', 'r'], ['me', 'e'], ['ms', 's'], ['mo', 'o']]) $('#' + id).value = f[k];
  let lim = 60;
  const draw = () => {
    const F = {q: $('#mq').value, tp: $('#mtp').value, r: $('#mr').value, e: $('#me').value, s: $('#ms').value, o: $('#mo').value}; store.set('mr-fm', F);
    const q = norm(F.q);
    let L = MOBS.filter(m => (!q || norm(m.n).includes(q) || String(m.id) === q.trim()) && (F.tp === '' || m.b === +F.tp) && (!F.r || m.r === F.r) && (!F.e || m.e === F.e) && (!F.s || m.s === F.s));
    const O = {lv: (a, b) => a.lv - b.lv, hp: (a, b) => b.hp - a.hp, exp: (a, b) => b.be - a.be, eff: (a, b) => b.be / b.hp - a.be / a.hp, n: (a, b) => a.n.localeCompare(b.n), id: (a, b) => a.id - b.id};
    L.sort(O[F.o]);
    $('#mcount').textContent = fmt(L.length) + ' monstros';
    $('#mlist').innerHTML = L.slice(0, lim).map(m => `<a class="mc" href="#mob-${m.id}">${mobSp(m, 64)}<span><b>${esc(m.n)}</b><span class="small">Nv ${m.lv} · ${fmt(m.hp)} HP · ${esc(m.r)}</span><br><span style="display:inline-flex;gap:4px;flex-wrap:wrap;margin-top:4px">${bossChip(m)}${elChip(m.e, m.el)}${m.ag === 1 ? '<span class="chip ag">Agressivo</span>' : ''}</span></span></a>`).join('');
    $('#mmore').style.display = L.length > lim ? '' : 'none';
  };
  ['mq', 'mtp', 'mr', 'me', 'ms', 'mo'].forEach(id => $('#' + id).addEventListener('input', () => { lim = 60; draw(); }));
  $('#mmore').onclick = () => { lim += 120; draw(); };
  draw();
};

// Itens
RENDER.itens = () => {
  const types = [...new Set(ITEMS.map(i => i.t))].sort();
  const locs = ['Topo', 'Meio', 'Baixo', 'Armadura', 'Arma', 'Duas mãos', 'Escudo', 'Capa', 'Sapato', 'Acessório'];
  const f = store.get('mr-fi', {q: '', t: '', l: '', s: '', o: 'n', d: ''});
  $('#v-itens').innerHTML = `<style>
  .il{display:grid;gap:6px}.ir{display:grid;grid-template-columns:32px 1fr auto;gap:12px;align-items:center;padding:9px 12px;background:var(--card);border:1px solid var(--line);border-radius:12px;color:var(--ink);text-decoration:none}
  .ir:hover{border-color:var(--lav)}.ir .small{color:var(--dim)}.ir .rt{text-align:right;font-size:14px;color:var(--dim)}
  </style><div class="wrap">
  <h2 class="h2">Itens e cartas</h2><p class="lead">Busque pelo nome ou pelo efeito. Cada item mostra quem dropa, o mapa, a fraqueza do monstro e as trocas de NPC.</p>
  <div class="filters">
   <input id="iq" type="search" placeholder="Nome ou ID do item" value="${esc(f.q)}" aria-label="Nome">
   <input id="idq" type="search" placeholder="Efeito, ex.: Humanoide +20%" value="${esc(f.d)}" aria-label="Efeito">
   <select id="it" aria-label="Tipo"><option value="">Todo tipo</option>${types.map(x => `<option>${esc(x)}</option>`).join('')}</select>
   <select id="il" aria-label="Posição"><option value="">Toda posição</option>${locs.map(x => `<option>${x}</option>`).join('')}</select>
   <select id="is" aria-label="Slots"><option value="">Qualquer slot</option><option value="1">1+ slot</option><option value="2">2+ slots</option><option value="3">3+ slots</option><option value="4">4 slots</option></select>
   <select id="io" aria-label="Ordem"><option value="n">Nome</option><option value="id">ID</option><option value="drop">Mais fácil de dropar</option><option value="a">ATQ</option><option value="df">DEF</option><option value="lv">Nível</option></select>
  </div><p class="small muted" id="icount"></p><p class="small muted" style="margin:-4px 0 8px">Dica: Ctrl + rodinha do mouse aumenta ou diminui a lista. Ctrl + 0 volta ao normal.</p><div class="il" id="ilist"></div><p style="text-align:center"><button class="btn" id="imore">Mostrar mais</button></p></div>`;
  for (const [id, k] of [['it', 't'], ['il', 'l'], ['is', 's'], ['io', 'o']]) $('#' + id).value = f[k];
  let lim = 80;
  const best = i => (DROPS.get(i.id) || [])[0];
  const draw = () => {
    const F = {q: $('#iq').value, d: $('#idq').value, t: $('#it').value, l: $('#il').value, s: $('#is').value, o: $('#io').value}; store.set('mr-fi', F);
    const q = norm(F.q), dq = norm(F.d);
    let L = ITEMS.filter(i => (!q || norm(i.n).includes(q) || String(i.id) === q.trim()) && (!dq || norm(i.d).includes(dq)) && (!F.t || i.t === F.t) && (!F.l || locMatch(i, F.l)) && (!F.s || i.sl >= +F.s));
    const O = {n: (a, b) => a.n.localeCompare(b.n), id: (a, b) => a.id - b.id, a: (a, b) => b.a - a.a, df: (a, b) => b.df - a.df, lv: (a, b) => b.lv - a.lv, drop: (a, b) => (best(b)?.[1] || 0) - (best(a)?.[1] || 0)};
    L.sort(O[F.o]);
    $('#icount').textContent = fmt(L.length) + ' itens';
    $('#ilist').innerHTML = L.slice(0, lim).map(i => { const b = best(i); const fx = (i.d.split('\n').find(x => /[+%]|ignora|chance|aumenta|reduz/i.test(x)) || '').slice(0, 110);
      return `<a class="ir" href="#item-${i.id}">${itSp(i, 32)}<span><b>${esc(i.n)}${i.sl ? ` [${i.sl}]` : ''}</b> <span class="small muted">#${i.id}</span><br><span class="small">${esc([i.t, i.loc[0], fx].filter(Boolean).join(' · '))}</span></span><span class="rt">${b ? esc(b[0].n) + '<br>' + rateTxt(b[1]) : i.src.length ? esc(i.src[0][0]) : ''}</span></a>`; }).join('');
    $('#imore').style.display = L.length > lim ? '' : 'none';
  };
  ['iq', 'idq', 'it', 'il', 'is', 'io'].forEach(id => $('#' + id).addEventListener('input', () => { lim = 80; draw(); }));
  $('#imore').onclick = () => { lim += 160; draw(); };
  draw();
};

// MVP
RENDER.mvp = () => {
  $('#v-mvp').innerHTML = `<style>
  .tl{display:grid;gap:8px;margin-bottom:28px}.tr{display:grid;grid-template-columns:auto 1fr auto auto;gap:12px;align-items:center;padding:10px 14px;background:var(--card);border:1px solid var(--line);border-radius:14px}
  .tr.k1{border-color:var(--green);background:#13261f}.tr.k2{opacity:.6}.tr .big{font-weight:800;font-variant-numeric:tabular-nums}
  .vg{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
  .vc{padding:14px;background:var(--card);border:1px solid var(--line);border-radius:16px;display:grid;gap:10px}
  .vc header{all:unset;display:flex;gap:12px;align-items:center}.vc h3{font-size:19px}
  .vc ul{list-style:none;margin:0;padding:0;display:grid;gap:4px}.vc li{display:flex;gap:8px;align-items:center;justify-content:space-between;font-size:14px}
  @media(max-width:600px){.tr{grid-template-columns:auto 1fr}.tr .act{grid-column:1/-1}}
  </style><div class="wrap">
  <h2 class="h2">MVPs e timers</h2><p class="lead">Marque a morte e o guia conta o respawn (base + janela de 10 min) e avisa quando abrir. Os timers ficam salvos neste navegador; no app de desktop chegam como notificação.</p>
  <div class="card" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px"><b style="font-family:var(--px);color:var(--moon)">Alarme</b><span class="muted small">Toca 5 minutos antes e quando o MVP pode ter nascido.</span>
   <label class="btn sm"><input type="checkbox" id="alon"> Som ligado</label><label class="btn sm">Volume <input type="range" id="alvol" min="0" max="1" step="0.05" style="width:100px;accent-color:var(--moon)"></label>
   <button class="btn sm" id="alt1">Testar 5 min</button><button class="btn sm" id="alt2">Testar nasceu</button></div>
  <div class="card" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px"><b style="font-family:var(--px);color:var(--moon)">Timers da guild</b><span class="muted small" id="synst">Quando alguém marca a morte de um MVP, aparece para todo mundo que usa o guia.</span>
   <label class="btn sm"><input type="checkbox" id="synon"> Compartilhar</label><input type="hidden" id="synnick"></div>
  <p class="small muted" style="margin:-4px 0 10px">Dica: Ctrl + rodinha do mouse aumenta ou diminui as colunas. Ctrl + 0 volta ao normal.</p>
  <div class="mvcols" id="mvcols">
   <section class="mvc"><h3 class="mvh">☠ Mortos <span id="cnt0"></span></h3><div id="timers" class="tl2"></div></section>
   <section class="mvc"><h3 class="mvh on">✦ Podem ter nascido <span id="cnt1"></span></h3><div id="timers2" class="tl2"></div></section>
   <section class="mvc"><h3 class="mvh">♥ Vivos <span id="cnt2"></span></h3>
    <div class="bt vtt" style="margin:0 0 8px"><button data-tp="2" class="on">MVPs</button><button data-tp="1">Mini-chefes</button></div>
    <div class="filters" style="margin-bottom:8px"><input id="vq" type="search" placeholder="Nome ou mapa" aria-label="Buscar MVP"><select id="ve" aria-label="Fraqueza"><option value="">Fraqueza</option>${EL.map(x => `<option>${x}</option>`).join('')}</select>
    <input type="hidden" id="vt" value="2"><select id="vo" aria-label="Ordem"><option value="hp">Mais fácil</option><option value="rs">Respawn curto</option><option value="lv">Nível</option></select></div>
    <div class="tl2" id="vlist"></div></section>
  </div></div>`;
  const draw = () => {
    const q = norm($('#vq').value), e = $('#ve').value, tpv = $('#vt').value, tp = parseInt(tpv), o = $('#vo').value, imp = tpv === '1i';
    let L = MOBS.filter(m => (tp === 1 ? m.b === 1 && IMPMOB.has(+m.id) && natural(m).some(x => x[2] >= 10) : m.b === tp) && natural(m).length && (!e || m.mod[EL.indexOf(e)] > 100) && (!q || norm(m.n + ' ' + m.mp.map(x => x[0] + ' ' + mapName(x[0])).join(' ')).includes(q)));
    const minR = m => Math.min(...natural(m).map(x => x[2] || 99999));
    L.sort(o === 'hp' ? (a, b) => a.hp - b.hp : o === 'rs' ? (a, b) => minR(a) - minR(b) : (a, b) => a.lv - b.lv);
    const busy = new Set(TIMERS.filter(t => timerState(t).k < 2).map(t => t.id));
    L = L.filter(m => !busy.has(m.id));
    $('#cnt2').textContent = L.length;
    $('#vlist').innerHTML = L.map(m => { const w = weak(m)[0]; const sp0 = natural(m).filter(x => x[2] >= 10).sort((a, c) => a[2] - c[2]); const sp = sp0;
      return `<div class="mr">${mobSp(m, 40)}<div class="mi"><a href="#mob-${m.id}" class="mn">${esc(m.n)}</a>${m.b === 1 ? ' <span class="chip mc">Mini</span>' : ''}<div class="ms">${w ? `<span class="wk">${esc(w[0])} ${w[1]}%</span> · ` : ''}${sp.length ? `<a href="#mapa-${encodeURIComponent(sp[0][0])}">${esc(mapName(sp[0][0]))}</a> · ${sp[0][2] >= 10 ? respawn(sp[0][2]) : 'sem respawn fixo'}${sp.length > 1 ? ` <span class="muted">+${sp.length - 1}</span>` : ''}` : ''}</div></div><button class="btn sm pri" data-k="${m.id}">Morreu</button></div>`; }).join('') || '<p class="muted small">Nenhum vivo nessa lista.</p>';
    document.querySelectorAll('#vlist [data-k]').forEach(b => b.onclick = () => killPrompt(MB.get(+b.dataset.k)));
    if (typeof paintTimers === 'function' && $('#timers')) paintTimers(true);
  };
  window._mvDraw = draw;
  ['vq', 've', 'vo'].forEach(id => $('#' + id).addEventListener('input', draw));
  { let sv = store.get('mr-vt', '2'); if (sv !== '1') sv = '2'; $('#vt').value = sv; document.querySelectorAll('.vtt button').forEach(b => { b.classList.toggle('on', b.dataset.tp === sv); b.onclick = () => { $('#vt').value = b.dataset.tp; store.set('mr-vt', b.dataset.tp); document.querySelectorAll('.vtt button').forEach(x => x.classList.toggle('on', x === b)); draw(); }; }); }
  const ac = alarmCfg(); $('#alon').checked = ac.on; $('#alvol').value = ac.vol;
  const saveA = () => store.set('mr-alarm', {on: $('#alon').checked, vol: +$('#alvol').value});
  $('#alon').onchange = saveA; $('#alvol').oninput = saveA;
  setTimeout(() => SYN.bindUI(), 0);
  $('#alt1').onclick = () => { const c = alarmCfg(); store.set('mr-alarm', {...c, on: true}); chime('aviso'); store.set('mr-alarm', c); };
  $('#alt2').onclick = () => { const c = alarmCfg(); store.set('mr-alarm', {...c, on: true}); chime('nasceu'); store.set('mr-alarm', c); };
  draw(); paintTimers();
};
function paintTimers(fromDraw) {
  const el = $('#timers'), el2 = $('#timers2'); if (!el) return;
  const L = TIMERS.map(t => ({t, s: timerState(t), m: MB.get(t.id)})).filter(x => x.m).sort((a, b) => a.s.k - b.s.k || a.s.a - b.s.a);
  const row = (x, k) => `<div class="mr k${x.s.k}">${mobSp(x.m, 40)}<div class="mi"><a href="#mob-${x.m.id}" class="mn">${esc(x.m.n)}</a><div class="ms"><a href="#mapa-${encodeURIComponent(x.t.map)}">${esc(mapName(x.t.map))}</a> · ${hhmm(x.s.a)}–${hhmm(x.s.b)}</div><div class="kby">☠ ${x.t.by ? esc(x.t.by) : x.t.me || x.t.me === undefined ? 'você' : 'alguém da guild'}</div></div><div class="mt"><b>${x.s.k === 0 ? dur(x.s.a - Date.now()) : x.s.k === 1 ? 'AGORA' : 'nasceu'}</b><span><button class="ib" data-again="${k}" title="Morreu de novo">↻</button><button class="ib" data-del="${k}" title="Remover timer">✕</button></span></div></div>`;
  const A = [], B = []; L.forEach((x, k) => (x.s.k === 0 ? A : B).push(row(x, k)));
  const h1 = A.join('') || '<p class="muted small">Nenhum MVP morto. Clique em "Morreu" na coluna Vivos.</p>';
  const h2 = B.join('') || '<p class="muted small">Nada por enquanto.</p>';
  if (el._h !== h1) { el.innerHTML = h1; el._h = h1; }
  if (el2 && el2._h !== h2) { el2.innerHTML = h2; el2._h = h2; }
  if ($('#cnt0')) { $('#cnt0').textContent = A.length; $('#cnt1').textContent = B.length; }
  for (const c of [el, el2]) { if (!c) continue;
    c.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const x = L[+b.dataset.del].t; TIMERS = TIMERS.filter(t => t !== x); saveT(); paintTimers(); SYN.send('del', x); });
    c.querySelectorAll('[data-again]').forEach(b => b.onclick = () => { try { PROF.bump('mvp'); } catch (e) {} const x = L[+b.dataset.again].t; SYN.send('del', {...x}); x.t = Date.now(); x.by = SYN.nick() || ''; x.me = 1; saveT(); paintTimers(); SYN.send('kill', x); }); }
  const key = TIMERS.filter(t => timerState(t).k < 2).map(t => t.id).sort().join(',');
  if (!fromDraw && window._mvDraw && paintTimers._k !== key) { paintTimers._k = key; window._mvDraw(); } else paintTimers._k = key;
}

// Builds
let curClass = null;
function renderRecBuilds() {
  $('#brec').innerHTML = `<style>
  .bl{display:grid;grid-template-columns:240px 1fr;gap:22px;align-items:start}
  .cls{display:grid;gap:4px;position:sticky;top:130px;max-height:calc(100vh - 150px);overflow:auto}
  .cls button{display:block;text-align:left;padding:9px 12px;border-radius:11px;border:1px solid transparent;background:none;font-weight:700}
  .cls button span{display:block;font-weight:400;font-size:13px;color:var(--dim)}
  .cls button.on{background:var(--card);border-color:var(--lav2)}
  .bt{display:flex;gap:6px;flex-wrap:wrap;margin:16px 0}.bt button{min-height:44px;padding:0 16px;border-radius:11px;border:1px solid var(--line);background:var(--bg2);font-weight:700}.bt button.on{background:var(--lav2);border-color:var(--lav2);color:#fff}
  .sb{display:grid;gap:7px}.sr{display:grid;grid-template-columns:44px 1fr 36px;gap:10px;align-items:center;font-weight:700}.sr i{height:12px;border-radius:9px;background:var(--line);overflow:hidden}.sr i b{display:block;height:100%;background:var(--lav)}
  .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}
  .sk{display:flex;flex-wrap:wrap;gap:6px}.sk span{background:var(--bg);border:1px solid var(--line);border-radius:9px;padding:3px 9px;font-size:14px}.sk b{color:var(--moon)}
  .gt td{vertical-align:middle}.gt a{display:inline-flex;gap:6px;align-items:center;text-decoration:none;color:var(--ink)}.gt .cardl a{margin:2px 8px 2px 0}
  .chg{border-left:3px solid var(--moon);padding:4px 0 4px 12px}
  @media(max-width:860px){.bl{grid-template-columns:1fr}.cls{position:static;display:flex;overflow-x:auto;max-height:none;padding-bottom:6px}.cls button{flex:none;max-width:200px}.two{grid-template-columns:1fr}}
  </style><div class="wrap"><h2 class="h2">Builds</h2><p class="lead">Builds do pré-renewal ajustadas ao MoonRO. Atributos com a soma certa de pontos, habilidades por árvore e equipamento: clique em qualquer item para ver quem dropa, o mapa e a fraqueza.</p>
  <div class="bl"><div class="cls" id="clist">${BUILDS.map(c => `<button data-c="${c.key}">${esc(c.cls)}<span>${esc(c.path.slice(1).join(' › '))}</span></button>`).join('')}</div><div id="cbody"></div></div></div>`;
  document.querySelectorAll('#clist button').forEach(b => b.onclick = () => { history.replaceState(null, '', '#build-' + b.dataset.c); pickClass(b.dataset.c); });
  pickClass(curClass || BUILDS[0].key);
};
function pickClass(key, bid) {
  if (!RENDERED.has('builds')) { curClass = key; return; }
  if (window.BC) BC.tab('rec');
  const c = BUILDS.find(x => x.key === key) || BUILDS[0]; curClass = c.key;
  document.querySelectorAll('#clist button').forEach(b => b.classList.toggle('on', b.dataset.c === c.key));
  const b = c.builds.find(x => x.id === bid) || c.builds[0];
  const gearRow = g => { const i = IT.get(g.i); return `<tr><td class="name">${esc(g.s)}</td><td>${i ? `<a href="#item-${i.id}">${itSp(i)}${esc(i.n)}</a>` : '<span class="muted">qualquer um com slot</span>'}</td><td class="cardl">${g.c.map(id => { const x = IT.get(id); return x ? `<a href="#item-${id}">${itSp(x)}${esc(x.n)}</a>` : ''; }).join('')}</td><td class="small muted">${esc(g.n || '')}</td></tr>`; };
  const cats = [['grind', 'Para upar'], ['mvp', 'Para MVP'], ['end', 'Endgame']].filter(([k]) => b.gear[k]?.length);
  $('#cbody').innerHTML = `<div class="card"><h2 style="font-size:clamp(28px,4vw,38px)">${esc(c.cls)}</h2><p class="muted" style="margin:6px 0 12px">${esc(c.path.join(' › '))}</p><p style="margin:0 0 14px;font-size:17px">${esc(c.role)}</p>
   <div class="chg"><b style="color:var(--moon)">No MoonRO</b>${c.changes.map(x => `<div class="small">${esc(x)}</div>`).join('')}</div></div>
   <div class="bt">${c.builds.map(x => `<button data-b="${x.id}" class="${x.id === b.id ? 'on' : ''}">${esc(x.name)} <span class="small" style="opacity:.8">· ${esc(x.tag)}</span></button>`).join('')}</div>
   <div class="grid">
    <div class="card"><p style="margin:0;font-size:17px">${esc(b.why)}</p></div>
    <div class="two">
     <div class="card"><h3 style="font-size:18px;margin-bottom:12px">Atributos</h3><div class="sb">${Object.entries(b.stats).map(([k, v]) => `<div class="sr"><span>${k}</span><i><b style="width:${v / 99 * 100}%"></b></i><span class="num">${v}</span></div>`).join('')}</div><p class="small muted" style="margin:10px 0 0">${c.trans ? 'Transclasse' : 'Classe sem renascimento'}: atributos base, sem bônus de equipamento.</p></div>
     <div class="card"><h3 style="font-size:18px;margin-bottom:12px">Como jogar</h3><ol style="margin:0;padding-left:20px;display:grid;gap:8px">${b.play.map(p => `<li>${esc(p)}</li>`).join('')}</ol></div>
    </div>
    <div class="card"><h3 style="font-size:18px;margin-bottom:12px">Habilidades</h3>${b.tree.map(([t, list]) => `<p class="small muted" style="margin:10px 0 6px">${esc(t.replace(/_/g, ' '))}</p><div class="sk">${list.map(([n, l, mx]) => `<span>${esc(n)} <b>${l}</b>${l < mx ? `<span class="muted">/${mx}</span>` : ''}</span>`).join('')}</div>`).join('')}</div>
    <div class="card"><h3 style="font-size:18px;margin-bottom:12px">Armas boas</h3><div class="dl" style="display:grid;gap:6px">${b.weapon.map(w => { const i = IT.get(w.i); return i ? `<a href="#item-${i.id}" style="display:flex;gap:10px;align-items:center;color:var(--ink);text-decoration:none;padding:6px 0;border-bottom:1px solid var(--line)">${itSp(i, 32)}<span><b>${esc(i.n)}</b>${w.n ? `<br><span class="small muted">${esc(w.n)}</span>` : ''}</span></a>` : ''; }).join('')}</div></div>
    ${cats.map(([k, t]) => `<div class="card"><h3 style="font-size:18px;margin-bottom:8px">Equipamento · ${t}</h3><div class="scroll"><table class="gt stack"><thead><tr><th>Parte</th><th>Item</th><th>Cartas</th><th>Nota</th></tr></thead><tbody>${b.gear[k].map(gearRow).join('')}</tbody></table></div></div>`).join('')}
    ${b.pets?.length ? `<div class="card"><h3 style="font-size:18px;margin-bottom:8px">Pets que combinam</h3><p style="margin:0">${b.pets.map(esc).join(' · ')}</p></div>` : ''}
   </div>`;
  document.querySelectorAll('#cbody [data-b]').forEach(x => x.onclick = () => pickClass(c.key, x.dataset.b));
}

// Onde upar
RENDER.upar = () => {
  const f = store.get('mr-fu', {lv: 50, at: 'Neutro', r: '', p: false, d: true});
  const ROTA = [
    {lv: '10 a 30', modo: 'Comprar com zeny', itens: [[925, 25, '10–30', 64]], ent: [4000, 2000]},
    {lv: '30 a 45', modo: 'Dropar', itens: [[1012, 25, '30–65', 0], [1021, 50, '35–70', 0]], ent: [30000, 23000, 42000, 36000]},
    {lv: '30 a 60', modo: 'Sem farmar: comprar', itens: [[1026, 25, '18–59', 132]], ent: [3600, 3905]},
    {lv: '45 a 60', modo: 'Dropar pele', itens: [[7003, 20, '45–80', 0]], ent: [68950, 43300]},
    {lv: '60 a 85', modo: 'Folha no 60, chifre no 70', itens: [[7100, 50, '60–85', 0], [7106, 50, '70–84', 672]], ent: [262485, 141835, 258490, 155155]},
    {lv: '85 a 96', modo: 'Dropar bijuterias', itens: [[7446, 50, '85–90', 0], [7448, 25, '91–95', 0]], ent: [750000, 250000, 1500000, 500000]},
    {lv: '96 a 99', modo: 'Dropar cristal', itens: [[7799, 50, '96–99', 0]], ent: [2500000, 4000000]}
  ];
  const DESC = 0.76;
  const step = (r, k) => `<div class="rs"><div class="rl"><b>${r.lv}</b><span>${esc(r.modo)}</span></div><div class="ri">${r.itens.map(([id, q, faixa, preco], j) => { const i = IT.get(id); if (!i) return '';
      const eb = r.ent[j * 2], ej = r.ent[j * 2 + 1];
      return `<div class="rit"><a class="q" href="#item-${id}">${itSp(i, 40)}<span><b>${q}× ${esc(i.n)}</b><br><span class="small muted">Nível ${faixa} · por entrega ${fmt(eb)} base / ${fmt(ej)} classe</span></span></a>
       ${preco ? `<div class="pr"><span class="chip">${fmt(preco)}z cada · ${fmt(preco * q)}z por entrega</span><span class="chip w">Com Desconto nv 10: ${fmt(Math.floor(preco * DESC))}z · ${fmt(Math.floor(preco * DESC) * q)}z por entrega</span><span class="small muted">Vende no NPC Quests de LVL, /navi prontera 170/227</span></div>` : `<div class="mw2">${matWhere(id)}</div>`}</div>`; }).join('')}</div></div>`;
  $('#v-upar').innerHTML = `<style>.ut td{vertical-align:middle}.ut a{color:var(--ink);text-decoration:none;display:inline-flex;gap:8px;align-items:center}
  .rota{display:grid;gap:12px}.rs{display:grid;grid-template-columns:150px minmax(0,1fr);background:var(--card);border:2px solid var(--line);box-shadow:var(--sh)}
  .rl{position:relative;overflow:hidden;background:#120c30;padding:14px;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:6px}.rl::before{content:"";position:absolute;inset:-12px;background:url(img/ceu.png) center/cover;filter:blur(5px) brightness(.5)}.rl>*{position:relative}.rl b{font-family:var(--px);font-size:24px;color:var(--moon);text-shadow:3px 3px 0 #120a30}.rl span{font-size:14px;color:#fff;font-weight:700;background:rgba(10,8,32,.6);padding:2px 8px}
  .ri{padding:12px 14px;display:grid;gap:12px}.rit{display:grid;gap:8px}.rit .q{display:flex;gap:10px;align-items:center;color:var(--ink);text-decoration:none}.pr{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
  .mw2 .mw{padding:2px 0}.tip{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin:16px 0 34px}.tip div{background:var(--card);border:2px solid var(--line);box-shadow:var(--sh);padding:14px}.tip b{font-family:var(--px);color:var(--moon)}
  .cg{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}@media(min-width:640px){.cg label:has(#c-it),.cg label:has(#c-ds){grid-column:span 2}}.cg select{width:100%;min-width:0;text-overflow:ellipsis}.cg label{display:grid;gap:4px;font-size:13px;color:var(--dim);font-weight:700}
  .cg input,.cg select{height:44px;border:2px solid var(--line);background:var(--bg);padding:0 10px;font-size:16px}
  .co{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:12px}.co div{background:var(--bg2);border:2px solid var(--line);padding:10px 12px}.co b{display:block;font-family:var(--px);font-size:24px;color:var(--moon)}.co span{font-size:13px;color:var(--dim)}
  @media(max-width:600px){.rs{grid-template-columns:1fr}}</style><div class="wrap">
  <h2 class="h2">Upar por quests</h2><p class="lead">O jeito mais rápido e fácil de upar no MoonRO: entregas do NPC Quests de LVL (/navi prontera 170/227). Algumas dá para comprar no próprio NPC; com o Desconto do Mercador fica 24% mais barato.</p>
  <div class="rota">${ROTA.map(step).join('')}</div>
  <div class="card calc" id="calc" style="margin-top:22px">
   <h3 style="font-size:22px;color:var(--moon);margin-bottom:6px">Calculadora de up</h3>
   <p class="small muted" style="margin:0 0 14px">Diga de onde até onde vai e o que tem de bônus. Ela simula entrega por entrega pela rota acima e mostra quanto comprar, quanto dropar e o zeny total.</p>
   <div class="cg">
    <label>Nível atual<input id="c-de" type="number" min="1" max="98" value="10" inputmode="numeric"></label>
    <label>% da barra<input id="c-pc" type="number" min="0" max="99" value="0" inputmode="numeric"></label>
    <label>Até o nível<input id="c-ate" type="number" min="2" max="99" value="99" inputmode="numeric"></label>
    <label>Classe<select id="c-cl"><option value="n">Normal</option><option value="t">Transclasse</option></select></label>
    <label>Item de EXP<select id="c-it"><option value="0">Nenhum</option><option value="50">Manual de Combate (+50%)</option><option value="100">Grimório de Combate (+100%)</option><option value="200">Enciclopédia de Combate (+200%)</option></select></label>
    <label>Desconto do Mercador<select id="c-ds"><option value="0">Sem desconto</option>${[7, 9, 11, 13, 15, 17, 19, 21, 23, 24].map((v, k) => `<option value="${v}" ${k === 9 ? 'selected' : ''}>Nível ${k + 1} (-${v}%)</option>`).join('')}</select></label>
    <label>Relíquias (% de EXP)<input id="c-rl" type="number" min="0" max="10" value="0" inputmode="numeric"></label>
   </div>
   <div class="filters" style="margin:12px 0 0">
    <label class="btn sm"><input type="checkbox" id="c-bq"> Banquete (+80%)</label>
    <label class="btn sm"><input type="checkbox" id="c-2x" checked> Evento de EXP 2x</label>
    <label class="btn sm"><input type="checkbox" id="c-rt" checked> EXP da entrega multiplica pela modalidade (${RATE}x)</label>
    <label class="btn sm"><input type="checkbox" id="c-bio"> Sou Mestre: do 95 ao 99 pela caçada da Bio</label>
    <label class="btn sm"><input type="checkbox" id="c-ml" checked> Uma entrega pode passar mais de um nível</label>
    <label class="btn sm"><input type="checkbox" id="c-cp"> Não quero farmar: comprar no NPC sempre que der (Bico de Ave, Avelã e Chifre de Bode)</label>
   </div>
   <div class="cg" id="c-tem" style="margin-top:12px"></div>
   <div id="c-out" style="margin-top:16px"></div>
   <p class="small muted" style="margin:12px 0 0">Tabela de EXP oficial do pré-renewal. A opção "EXP da entrega multiplica pela modalidade" faz a EXP de cada entrega ser multiplicada pela modalidade escolhida no topo (1x, 25x ou 50x). Desmarque se no jogo a entrega der a EXP base. Os bônus de EXP (item, Banquete e Relíquias) somam entre si; o evento 2x e a modalidade multiplicam.</p>
  </div>
  <div class="tip">
   <div><b>Junte e entregue tudo de uma vez</b><p style="margin:6px 0 0">Não entregue na hora. Junte os itens, espere o evento de EXP 2x, use o Grimório de Combate (EXP +100% por 30 min) e o Banquete, e entregue tudo de uma vez.</p></div>
   <div><b>Mestre no 95</b><p style="margin:6px 0 0">Com Mestre (Champion), no nível 95 pegue a caçada da Bio (Bio3, Seyren Windsor, 95 a 99) no mesmo NPC e suba até o 99 sem esforço.</p></div>
   <div><b>Valores de EXP</b><p style="margin:6px 0 0">EXP de uma entrega, tirada da tabela da wiki do MoonRO. A tabela completa das caçadas e entregas está no fim da página.</p></div>
  </div>
  <h2 class="h2" style="font-size:30px">Bestiário: caçar por nível</h2><p class="lead">Se preferir upar matando, coloque seu nível e o elemento do seu ataque. A lista ordena os monstros que dão mais EXP por HP para você. EXP na modalidade ${RATE}x.</p>
  <div class="filters"><input id="ulv" type="number" min="1" max="99" value="${f.lv}" inputmode="numeric" aria-label="Seu nível" style="flex:0 0 110px">
   <select id="uat" aria-label="Elemento do seu ataque">${EL.slice(0, 8).map(x => `<option value="${x}">Ataco com ${x}</option>`).join('')}</select>
   <select id="ur" aria-label="Raça"><option value="">Qualquer raça</option>${RACES.map(x => `<option>${x}</option>`).join('')}</select>
   <label class="btn"><input id="up" type="checkbox" ${f.p ? 'checked' : ''}> Só passivos</label>
   <label class="btn"><input id="ud" type="checkbox" ${f.d ? 'checked' : ''}> Ignorar chefes</label></div>
  <div class="card scroll"><table class="ut"><thead><tr><th>Monstro</th><th class="num">Nv</th><th class="num">HP</th><th class="num">EXP base</th><th class="num">Dano</th><th>Onde</th></tr></thead><tbody id="ulist"></tbody></table></div>
  <h2 class="h2" style="margin-top:40px;font-size:30px">Quests de LVL</h2><p class="lead">NPC em /navi prontera 170/227. Valores para o pacote de 50; 100 e 150 multiplicam por 2 e 3. Entregas dão a EXP de uma vez.</p>
  <div class="two" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px">
   <div class="card scroll"><table class="stack"><thead><tr><th>Caçada</th><th>Níveis</th><th class="num">Base</th><th class="num">Classe</th></tr></thead><tbody>${window.QLVL.map(r => `<tr><td>${esc(r[0])}</td><td>${r[1]}</td><td class="num">${fmt(r[2])}</td><td class="num">${fmt(r[3])}</td></tr>`).join('')}</tbody></table></div>
   <div class="card scroll"><table class="stack"><thead><tr><th>Entrega</th><th>Níveis</th><th class="num">Base</th><th class="num">Classe</th></tr></thead><tbody>${window.QENT.map(r => `<tr><td>${r[1]}× ${esc(r[0])}</td><td>${r[2]}</td><td class="num">${fmt(r[3])}</td><td class="num">${fmt(r[4])}</td></tr>`).join('')}</tbody></table></div>
  </div></div>`;
  $('#uat').value = f.at; $('#ur').value = f.r;
  const draw = () => {
    const lv = Math.max(1, Math.min(99, +$('#ulv').value || 1)), at = EL.indexOf($('#uat').value), r = $('#ur').value, p = $('#up').checked, d = $('#ud').checked;
    store.set('mr-fu', {lv, at: EL[at], r, p, d});
    const L = MOBS.filter(m => m.lv >= lv - 12 && m.lv <= lv + 10 && natural(m).length && (!d || m.b === 0) && (!p || m.ag === 0) && (!r || m.r === r) && m.mod[at] > 0 && m.be > 0)
      .map(m => ({m, sc: m.be * (m.mod[at] / 100) / m.hp})).sort((a, b) => b.sc - a.sc).slice(0, 40);
    $('#ulist').innerHTML = L.map(({m}) => { const sp = natural(m).sort((a, b) => b[1] - a[1]).slice(0, 2);
      return `<tr><td class="name"><a href="#mob-${m.id}">${mobSp(m, 40)}<span><b>${esc(m.n)}</b><br><span class="small muted">${esc(m.r)} · ${esc(m.e)}${m.el}${m.ag === 1 ? ' · agressivo' : ''}</span></span></a></td><td class="num">${m.lv}</td><td class="num">${fmt(m.hp)}</td><td class="num">${fmt(m.be * RATE)}</td><td class="num" style="color:${m.mod[at] > 100 ? 'var(--green)' : m.mod[at] < 100 ? 'var(--red)' : 'inherit'}">${m.mod[at]}%</td><td class="small">${sp.map(x => `<a href="#mapa-${encodeURIComponent(x[0])}">${esc(mapName(x[0]))}</a> <span class="muted">${x[1]}×</span>`).join('<br>')}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Nada nessa faixa.</td></tr>';
  };
  ['ulv', 'uat', 'ur', 'up', 'ud'].forEach(id => $('#' + id).addEventListener('input', draw));
  draw();
  calcInit();
};
const CROTA = [ // wiki do MoonRO, NPC Quests de LVL: EXP base por entrega
  {id: 925, q: 25, de: 10, ate: 30, b: 4000, preco: 64},
  {id: 1026, q: 25, de: 18, ate: 59, b: 3600, preco: 132},
  {id: 1012, q: 25, de: 30, ate: 65, b: 30000, preco: 0},
  {id: 7198, q: 50, de: 36, ate: 65, b: 25740, preco: 0},
  {id: 1021, q: 50, de: 35, ate: 70, b: 42000, preco: 0},
  {id: 7003, q: 20, de: 45, ate: 80, b: 68950, preco: 0},
  {id: 7119, q: 50, de: 60, ate: 74, b: 250266, preco: 0},
  {id: 7100, q: 50, de: 60, ate: 85, b: 262485, preco: 0},
  {id: 7106, q: 50, de: 70, ate: 84, b: 258490, preco: 672},
  {id: 7446, q: 50, de: 85, ate: 90, b: 750000, preco: 0},
  {id: 7448, q: 25, de: 91, ate: 95, b: 1500000, preco: 0},
  {id: 7799, q: 50, de: 96, ate: 99, b: 2500000, preco: 0}
];
// a entrega que mais dá EXP no nível; as que dá para comprar no NPC ganham até 5% de preferência
const cbest = (lv, so) => { let best = null, bs = 0; for (const x of CROTA) if (lv >= x.de && lv <= x.ate && (!so || x.preco)) { const sc = x.b * (x.preco ? 1.05 : 1); if (sc > bs) { bs = sc; best = x; } } return best || (so ? cbest(lv, false) : null); };
function calcInit() {
  const ids = ['c-de', 'c-pc', 'c-ate', 'c-cl', 'c-it', 'c-ds', 'c-bq', 'c-rl', 'c-2x', 'c-rt', 'c-bio', 'c-ml', 'c-cp'];
  const saved = store.get('mr-calc3', null) || (o => { delete o['c-it']; return o; })(store.get('mr-calc2', {}));
  for (const id of ids) if (id in saved) { const e = $('#' + id); if (e.type === 'checkbox') e.checked = saved[id]; else e.value = saved[id]; }
  $('#c-tem').innerHTML = CROTA.map(r => { const i = IT.get(r.id); return `<label>Já tenho ${esc(i ? i.n.replace(/ \[Q\]$/, '') : '')}<input id="t-${r.id}" type="number" min="0" value="${(saved.tem || {})[r.id] || 0}" inputmode="numeric"></label>`; }).join('');
  const run = () => {
    const v = id => { const e = $('#' + id); return e.type === 'checkbox' ? e.checked : e.value; };
    const st = {}; for (const id of ids) st[id] = v(id); st.tem = {}; for (const r of CROTA) st.tem[r.id] = +$('#t-' + r.id).value || 0; store.set('mr-calc3', st);
    let lv = Math.max(1, Math.min(98, +v('c-de') || 1)); const ate = Math.max(lv + 1, Math.min(99, +v('c-ate') || 99));
    const T = v('c-cl') === 't' ? EXPT.t : EXPT.n;
    const mult = (v('c-rt') ? RATE : 1) * (v('c-2x') ? 2 : 1) * (1 + ((+v('c-it')) + (v('c-bq') ? 80 : 0) + (+v('c-rl') || 0)) / 100);
    const desc = (+v('c-ds') || 0) / 100, multi = v('c-ml'), bio = v('c-bio'), comp = v('c-cp');
    let exp = Math.floor(T[lv - 1] * Math.min(99, +v('c-pc') || 0) / 100);
    const cnt = {}, bioN = {n: 0}; let guard = 0, start = lv;
    if (lv < 10) { $('#c-out').innerHTML = '<p class="muted">A rota começa no nível 10. Até lá, qualquer mapa inicial resolve em minutos.</p>'; return; }
    while (lv < ate && guard++ < 200000) {
      let gain;
      if (bio && lv >= 95) { gain = 10000000 * mult; bioN.n++; }
      else { const r = cbest(lv, comp); if (!r) break; gain = r.b * mult; cnt[r.id] = (cnt[r.id] || 0) + 1; }
      exp += gain;
      if (multi) { while (lv < ate && exp >= T[lv - 1]) { exp -= T[lv - 1]; lv++; } }
      else if (exp >= T[lv - 1]) { exp = Math.min(exp - T[lv - 1], T[lv] - 1); lv++; }
    }
    const faixa = {};
    { // simula de novo para guardar de que nível a que nível cada quest foi usada
      let l2 = Math.max(10, Math.min(98, +v('c-de') || 1)), e2 = Math.floor(T[l2 - 1] * Math.min(99, +v('c-pc') || 0) / 100), g2 = 0;
      while (l2 < ate && g2++ < 200000) { if (bio && l2 >= 95) { e2 += 10000000 * mult; } else { const r = cbest(l2, comp); if (!r) break; const f = faixa[r.id] || (faixa[r.id] = [l2, l2]); e2 += r.b * mult; if (multi) { while (l2 < ate && e2 >= T[l2 - 1]) { e2 -= T[l2 - 1]; l2++; } } else if (e2 >= T[l2 - 1]) { e2 = Math.min(e2 - T[l2 - 1], T[l2] - 1); l2++; } f[1] = l2; continue; } if (multi) { while (l2 < ate && e2 >= T[l2 - 1]) { e2 -= T[l2 - 1]; l2++; } } else if (e2 >= T[l2 - 1]) { e2 = Math.min(e2 - T[l2 - 1], T[l2] - 1); l2++; } }
    }
    const solo = CROTA.map(r => { // cada quest sozinha, do nível mínimo ao máximo dela
      let l = r.de, e = 0, n = 0; const fim = Math.min(99, r.ate + 1);
      while (l < fim && n < 100000) { n++; e += r.b * mult; if (multi) { while (l < fim && e >= T[l - 1]) { e -= T[l - 1]; l++; } } else if (e >= T[l - 1]) { e = Math.min(e - T[l - 1], T[l] - 1); l++; } }
      return {r, de: r.de, fim, n};
    });
    let zeny = 0, totalEnt = 0;
    const rows = CROTA.filter(r => cnt[r.id]).map(r => { const i = IT.get(r.id); const ent = cnt[r.id]; totalEnt += ent; const need = ent * r.q; const tem = st.tem[r.id] || 0; const falta = Math.max(0, need - tem);
      const pu = r.preco ? Math.floor(r.preco * (1 - desc)) : 0; const custo = falta * pu; zeny += custo;
      return `<tr><td class="name"><a href="#item-${r.id}" style="display:inline-flex;gap:8px;align-items:center;color:var(--ink);text-decoration:none">${itSp(i)}${esc(i.n)}</a></td><td class="num">${faixa[r.id] ? faixa[r.id][0] + ' → ' + faixa[r.id][1] : ''}</td><td class="num">${fmt(ent)}</td><td class="num">${fmt(need)}</td><td class="num">${fmt(tem)}</td><td class="num"><b style="color:var(--moon)">${fmt(falta)}</b></td><td class="num">${r.preco ? fmt(custo) + 'z' : '<span class="muted">dropar</span>'}</td></tr>`; }).join('');
    $('#c-out').innerHTML = `<div class="co"><div><b>${start} → ${lv}</b><span>níveis com a rota</span></div><div><b>${fmt(totalEnt + bioN.n)}</b><span>entregas no total</span></div><div><b>${fmt(zeny)}z</b><span>para comprar o que falta${desc ? ' (com Desconto)' : ''}</span></div><div><b>×${mult.toLocaleString('pt-BR', {maximumFractionDigits: 2})}</b><span>EXP de cada entrega</span></div></div>
     <div class="scroll"><table class="stack"><thead><tr><th>Item</th><th class="num">Níveis</th><th class="num">Entregas</th><th class="num">Precisa</th><th class="num">Já tem</th><th class="num">Falta</th><th class="num">Custo</th></tr></thead><tbody>${rows}${bioN.n ? `<tr><td class="name">Caçada da Bio (Seyren Windsor, 50 por vez)</td><td class="num">95 → 99</td><td class="num">${fmt(bioN.n)}</td><td class="num">-</td><td class="num">-</td><td class="num">-</td><td class="num"><span class="muted">caçar</span></td></tr>` : ''}</tbody></table></div>
     <h3 style="font-size:17px;color:var(--moon);margin:20px 0 8px">Cada quest do começo ao fim dela</h3><p class="small muted" style="margin:0 0 8px">Se você usasse só aquela entrega, do nível mínimo até o máximo que ela aceita, com os bônus marcados acima.</p>
     <div class="scroll"><table class="stack"><thead><tr><th>Quest</th><th class="num">Níveis</th><th class="num">Entregas</th><th class="num">Itens</th><th class="num">Custo</th></tr></thead><tbody>${solo.map(({r, de, fim, n}) => { const i = IT.get(r.id); const pu = r.preco ? Math.floor(r.preco * (1 - desc)) : 0;
       return `<tr><td class="name"><a href="#item-${r.id}" style="display:inline-flex;gap:8px;align-items:center;color:var(--ink);text-decoration:none">${itSp(i)}${esc(i.n)}</a></td><td class="num">${de} → ${fim}</td><td class="num">${fmt(n)}</td><td class="num"><b style="color:var(--moon)">${fmt(n * r.q)}</b></td><td class="num">${r.preco ? fmt(n * r.q * pu) + 'z' : '<span class="muted">dropar</span>'}</td></tr>`; }).join('')}</tbody></table></div>`;
  };
  document.querySelectorAll('#calc input, #calc select').forEach(e => e.addEventListener('input', run));
  run();
}

// Agenda
RENDER.zeny = () => {
  // skills de farm por classe: [nome, monstros acertados por vez]
  const AR = [['Rajada de Flechas', 1], ['Chuva de Flechas', 3], ['Ataque normal', 1]];
  const SK = {
    '': [['Ataque normal', 1], ['Skill em área', 3]],
    'Lorde': [['Impacto de Tyr', 2.5], ['Brandir Lança', 2.5], ['Perfurar', 1], ['Ataque normal', 1]],
    'Paladino': [['Crux Magnum', 3], ['Escudo Bumerangue', 1], ['Ataque normal', 1]],
    'Sumo Sacerdote': [['Magnus Exorcismus', 3], ['Ataque normal', 1]],
    'Arquimago': [['Tempestade de Raios', 4], ['Nevasca', 4], ['Lanças (um alvo)', 1]],
    'Professor': [['Fúria da Terra', 1.8], ['Lanças (um alvo)', 1]],
    'Mestre-Ferreiro': [['Cart Revolution', 2.5], ['Mammonita', 1], ['Ataque normal', 1]],
    'Criador': [['Terror Ácido', 1], ['Fogo Grego', 1.8]],
    'Atirador de Elite': [['Tiro Preciso', 2.5], ['Rajada de Flechas', 1], ['Chuva de Flechas', 3], ['Ataque do Falcão', 2.5], ['Ataque normal', 1]],
    'Menestrel': [['Rajada de Flechas', 1], ['Estilingue', 1], ['Chuva de Flechas', 3], ['Vulcão de Flechas', 1]],
    'Cigana': [['Rajada de Flechas', 1], ['Estilingue', 1], ['Chuva de Flechas', 3], ['Vulcão de Flechas', 1]],
    'Algoz': [['Lâminas Destruidoras', 2.5], ['Ataque normal', 1]],
    'Desordeiro': [['Ataque normal', 1], ['Rajada de Flechas', 1]],
    'Mestre': [['Combo', 1], ['Asura', 1]],
    'Ninja': [['Arremessar Huuma', 3], ['Arremessar Kunai', 1]],
    'Justiceiro': [['Disparo Espalhado', 2.8], ['Tiro de Rastreamento', 1]],
    'Mestre Taekwon': [['Chutes', 1]],
    'Espiritualista': [['Magias de um alvo', 1]],
    'Super Aprendiz': [['Ataque normal', 1]],
  };
  const ZCLS = Object.keys(SK).map(k => [k, k || 'Qualquer classe']);
  const MERC = ['Mestre-Ferreiro', 'Criador', 'Super Aprendiz'];
  const cfg = Object.assign({dps: 3000, lv: 99, oc: 0, eq: 1, ag: 1, cls: '', min: 60, sk: 0, hit: 1}, store.get('mr-zeny3', {}));
  $('#v-zeny').innerHTML = `<style>
  .zf label[hidden]{display:none!important}.zf{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:14px 0}.zf label{display:grid;gap:4px;font-size:13px;color:var(--dim);font-weight:700}.zf input,.zf select{height:40px}
  .zt{width:100%;border-collapse:collapse;font-size:14px}.zt th{text-align:left;font-size:12px;color:var(--dim);padding:8px;border-bottom:2px solid var(--line);white-space:nowrap}.zt td{padding:8px;border-bottom:1px solid var(--line);vertical-align:middle}
  .zt td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.zt th.n{text-align:right}.zt tr:hover td{background:#ffffff08}.zt a{color:var(--ink);text-decoration:none}.zt a:hover{color:var(--moon)}
  .zt .zz{color:var(--moon);font-weight:800}.zt .rk{font-family:var(--px);color:var(--dim);width:28px}.zt .ms{display:flex;align-items:center;gap:8px}.zt .ms .sp{flex:none}.zsub{font-size:12px;color:var(--dim)}
  .ztabs{display:flex;gap:6px;margin:8px 0 12px}.ztabs button{height:38px;padding:0 14px;border:2px solid var(--line);background:var(--bg2);color:var(--ink);cursor:pointer;font-weight:700}.ztabs button.on{border-color:var(--moon);color:var(--moon)}
  .zgot{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:4px 12px;margin-top:6px}.zgot a{display:flex;align-items:center;gap:6px;font-size:13px}.zgot .ic{flex:none}.zgot span:not(.ic){flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.zgot em{font-style:normal;color:var(--moon);font-size:12px;white-space:nowrap}.zt tr.zdet td{background:#ffffff06}
  .zbest{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:6px 0 18px}.zbest>div{border:2px solid var(--line);background:var(--card);padding:12px 14px}.zbest b{display:block;font-family:var(--px);color:var(--moon);font-size:22px}.zbest span{font-size:13px;color:var(--dim)}
  </style><div class="wrap"><h2 class="h2">Farmar zeny</h2><p class="lead">Ranking de onde dá mais zeny vendendo TUDO o que cai para o NPC (etc, lixo, equipamentos, itens [Q]), com as taxas de drop do servidor (comum 20x, cura e utilizável 10x, equipamento 30x${RATE === 1 ? ', +20% do 1x' : RATE === 25 ? ', +5% do 25x' : ''}). Escolha a classe, a skill que vai usar e o seu dano, e veja quanto dá em 10 min, 30 min, 1 h e 2 h. Clique num mapa para ver o que pegar lá.</p>
  <div class="zf">
   <label>Classe que vai farmar<select id="zcls">${ZCLS.map(c => `<option value="${esc(c[0])}">${esc(c[1])}</option>`).join('')}</select></label>
   <label>Seu dano por segundo<select id="zdps"><option value="500">Iniciante (~500/s)</option><option value="3000">Médio (~3 mil/s)</option><option value="12000">Forte (~12 mil/s)</option><option value="40000">Muito forte (~40 mil/s)</option><option value="c">Outro valor</option></select></label>
   <label id="zdpsc" hidden>Dano por segundo<input id="zdpsv" type="number" min="50" step="100"></label>
   <label>Nível máximo do monstro<input id="zlv" type="number" min="1" max="99"></label>
   <label>Overcharge (Mercador)<select id="zoc">${[0, 7, 9, 11, 13, 15, 17, 19, 21, 23, 24].map(v => `<option value="${v}">${v ? '+' + v + '%' : 'Não tenho'}</option>`).join('')}</select></label>
   <label>Skill que vai usar<select id="zsk"></select></label>
   <label title="Quantos monstros a skill acerta em média de uma vez, quando o mapa tem bastante">Monstros por golpe<input id="zhit" type="number" min="1" max="8" step="0.1"></label>
   <label>Equipamentos e armas<select id="zeq"><option value="1">Vendo tudo no NPC</option><option value="0">Guardo (não conta)</option></select></label>
   <label>Vou farmar por<select id="zmin"><option value="10">10 minutos</option><option value="30">30 minutos</option><option value="60">1 hora</option><option value="120">2 horas</option><option value="180">3 horas</option></select></label>
   <label>Monstros agressivos<select id="zag"><option value="1">Pode incluir</option><option value="0">Só passivos</option></select></label>
  </div>
  <p class="small muted" id="zcn" style="margin:-4px 0 12px"></p><div class="zbest" id="zbest"></div>
  <div class="ztabs"><button data-zt="map" class="on">Melhores mapas</button><button data-zt="mob">Melhores monstros</button><button data-zt="item">Itens que mais valem</button></div>
  <div style="overflow-x:auto"><table class="zt" id="ztab"></table></div>
  <p class="small muted" style="margin-top:14px">É uma estimativa: conta só a venda para o NPC (cartas e itens raros valem bem mais vendendo para jogador), considera que você pega todo o loot e não para para vender. O tempo de andar sai de quantos monstros nascem no mapa, e monstros com tempo de renascer (como os da Torre de Thanatos) contam só as vezes que nascem por hora. MVPs ficam de fora.</p></div>`;
  let tab = 'map';
  const sell = it => Math.floor((it.buy || 0) / 2);
  function calc() {
    const dps = Math.max(50, +cfg.dps || 3000), oc = 1 + (+cfg.oc || 0) / 100; const C = ZCLS.find(c => c[0] === cfg.cls) || ZCLS[0];
    const pull = Math.max(1, Math.min(8, +cfg.hit || 1));
    const mobs = MOBS.filter(m => m.b !== 2 && m.lv <= cfg.lv && (cfg.ag || m.ag !== 1) && natural(m).length);
    const per = new Map();
    for (const m of mobs) {
      let z = 0, w = 0; const parts = [];
      for (const [id, r] of m.dr) { const it = IT.get(id); if (!it || it.t === 'Carta' || it.t === 'Cash' || (!cfg.eq && /Equipamento|Arma/.test(it.t))) continue; const p = Math.min(100, r * dropMul()) / 100; const v = sell(it) * oc; if (!v) continue; z += p * v; w += p * (it.w || 0) / 10; parts.push([it, p * v, p]); }
      per.set(m.id, {m, z, w, parts, kt: m.hp / dps + 0.6});
    }
    const travel = n => Math.max(1, 24 / Math.sqrt(Math.max(1, n)));
    // simula 1 hora num mapa: quem renasce na hora divide o tempo; quem tem tempo de renascer conta só quantas vezes nasce
    function sim(groups, n) {
      const tv = travel(n), area = k => Math.min(pull, 1 + k / 15); let used = 0, zh = 0, wh = 0, kills = 0; const got = new Map();
      const add = (x, k) => { zh += x.z * k; wh += x.w * k; kills += k; for (const [it, , p] of x.parts) { const g = got.get(it.id) || {it, q: 0}; g.q += p * k; got.set(it.id, g); } };
      const ar = area(n); const G = groups.map(([x, c, r]) => ({x, c, cap: r > 0 ? c * 60 / r : Infinity, t: (x.kt + tv) / ar, k: 0}));
      let free = G.slice(), time = 3600;
      for (let it = 0; it < 6 && free.length && time > 0; it++) {
        const cs = free.reduce((s, g) => s + g.c, 0); const avgT = free.reduce((s, g) => s + g.t * g.c, 0) / cs; const K = time / avgT;
        const over = free.filter(g => K * g.c / cs >= g.cap);
        if (!over.length) { for (const g of free) g.k = K * g.c / cs; time = 0; break; }
        for (const g of over) { g.k = g.cap; time -= g.cap * g.t; } free = free.filter(g => !over.includes(g));
      }
      for (const g of G) add(g.x, g.k);
      return {zh, wh, kph: kills, got: [...got.values()].map(g => ({...g, zh: g.q * sell(g.it) * oc})).sort((a, b) => b.zh - a.zh)};
    }
    const mapRows = [];
    for (const [code] of ONMAP) {
      if (isInst(code)) continue; const G = []; for (const x of per.values()) for (const e of x.m.mp) if (e[0] === code && e[1] > 0) G.push([x, e[1], e[2] || 0]);
      if (!G.length) continue; const n = G.reduce((s, g) => s + g[1], 0); if (n < 3) continue;
      const r = sim(G, n); mapRows.push({code, n, L: G.slice().sort((a, b) => b[0].z * b[1] - a[0].z * a[1]), ...r});
    }
    mapRows.sort((a, b) => b.zh - a.zh);
    const mobRows = [...per.values()].filter(x => x.z > 0).map(x => { let best = null; for (const e of natural(x.m)) { const r = sim([[x, e[1], e[2] || 0]], e[1]); if (!best || r.zh > best.zh) best = {...r, map: e[0], n: e[1], rs: e[2] || 0}; } return {...x, ...best}; }).filter(x => x.map).sort((a, b) => b.zh - a.zh);
    const itemMap = new Map();
    for (const r of mapRows) for (const g of r.got) { const cur = itemMap.get(g.it.id); if (!cur || g.zh > cur.zh) itemMap.set(g.it.id, {it: g.it, zh: g.zh, q: g.q, code: r.code}); }
    const itemRows = [...itemMap.values()].filter(x => x.zh > 0).sort((a, b) => b.zh - a.zh);
    return {mapRows, mobRows, itemRows, C};
  }
  const z = v => fmt(Math.round(v)) + 'z';
  function draw() {
    store.set('mr-zeny3', cfg); const R = calc(); const sk = (SK[cfg.cls] || SK[''])[cfg.sk] || ['', 1]; $('#zcn').textContent = `${R.C[1]} com ${sk[0]}: conta ${String(+cfg.hit || 1).replace('.', ',')} monstro${+cfg.hit > 1 ? 's' : ''} por golpe (quando o mapa tem bastante) e ${fmt(+cfg.dps)} de dano por segundo. Ajuste os dois se o seu for diferente.`;
    const bm = R.mapRows[0], bo = R.mobRows[0], bi = R.itemRows[0]; const tl = m => m < 60 ? m + ' min' : (m / 60) + ' h';
    $('#zbest').innerHTML = (bm ? `<div><span>Melhor mapa</span><b>${z(bm.zh)}/h</b><span><a href="#mapa-${esc(bm.code)}">${esc(mapName(bm.code))}</a></span></div>` : '') + (bo ? `<div><span>Melhor monstro</span><b>${z(bo.zh)}/h</b><span><a href="#mob-${bo.m.id}">${esc(bo.m.n)}</a> em ${esc(mapName(bo.map))}</span></div>` : '') + (bi ? `<div><span>Item que mais rende</span><b>${z(bi.zh)}/h</b><span><a href="#item-${bi.it.id}">${esc(bi.it.n)}</a> (${z(sell(bi.it) * (1 + cfg.oc / 100))} cada)</span></div>` : '') + (bm ? `<div><span>Em ${tl(+cfg.min)} no melhor mapa</span><b>${z(bm.zh * cfg.min / 60)}</b><span>${fmt(Math.round(bm.kph * cfg.min / 60))} monstros mortos</span></div>` : '');
    const T = [10, 30, 60, 120]; if (!T.includes(+cfg.min)) T.push(+cfg.min); T.sort((a, b) => a - b);
    const head = T.map(m => `<th class="n${m === +cfg.min ? ' zz' : ''}">${tl(m)}</th>`).join('');
    const tri = zh => T.map(m => `<td class="n${m === +cfg.min ? ' zz' : ''}">${z(zh * m / 60)}</td>`).join('');
    let h = '';
    if (tab === 'map') h = `<tr><th></th><th>Mapa</th><th>Monstros</th><th class="n">Mortes/h</th><th class="n">Peso/h</th>${head}</tr>` + R.mapRows.slice(0, 60).map((r, i) => `<tr class="zmr" data-zm="${i}" style="cursor:pointer" title="Clique para ver o que pegar"><td class="rk">${i + 1}</td><td><a href="#mapa-${esc(r.code)}"><b>${esc(mapName(r.code))}</b></a><div class="zsub">${esc(r.code)} · ${r.n} monstros</div></td><td><div class="zsub">${r.L.slice(0, 4).map(([x, c]) => `<a href="#mob-${x.m.id}">${esc(x.m.n)}</a> (${c})`).join(', ')}</div></td><td class="n">${fmt(Math.round(r.kph))}</td><td class="n">${fmt(Math.round(r.wh))}</td>${tri(r.zh)}</tr><tr class="zdet" data-zd="${i}" hidden><td></td><td colspan="${4 + T.length}"><b class="zsub">Em ${tl(+cfg.min)} nesse mapa:</b><div class="zgot">${r.got.slice(0, 12).map(g => `<a href="#item-${g.it.id}">${itSp(g.it, 24)}<span>${esc(g.it.n)}</span><em>${fmt(Math.round(g.q * cfg.min / 60))}x · ${z(g.zh * cfg.min / 60)}</em></a>`).join('')}</div><div class="zsub" style="margin-top:6px">${r.L.map(([x, c, rs]) => `<a href="#mob-${x.m.id}">${esc(x.m.n)}</a> ×${c}${rs ? ' (renasce em ' + rs + ' min)' : ''}`).join(' · ')}</div></td></tr>`).join('');
    else if (tab === 'mob') h = `<tr><th></th><th>Monstro</th><th>Onde</th><th class="n">Zeny/morte</th><th class="n">Mortes/h</th>${head}</tr>` + R.mobRows.slice(0, 80).map((r, i) => `<tr><td class="rk">${i + 1}</td><td><a class="ms" href="#mob-${r.m.id}">${mobSp(r.m, 36)}<span><b>${esc(r.m.n)}</b><div class="zsub">Nv ${r.m.lv} · ${fmt(r.m.hp)} HP${r.m.ag === 1 ? ' · agressivo' : ''}</div></span></a></td><td><a href="#mapa-${esc(r.map)}">${esc(mapName(r.map))}</a><div class="zsub">${r.n} nascem${r.rs ? ' a cada ' + r.rs + ' min' : ''} · rende mais: ${r.parts.slice(0, 2).map(([it]) => esc(it.n)).join(', ')}</div></td><td class="n">${z(r.z)}</td><td class="n">${fmt(Math.round(r.kph))}</td>${tri(r.zh)}</tr>`).join('');
    else h = `<tr><th></th><th>Item</th><th class="n">Vende por</th><th>Melhor mapa</th>${head}</tr>` + R.itemRows.slice(0, 80).map((x, i) => `<tr><td class="rk">${i + 1}</td><td><a class="ms" href="#item-${x.it.id}">${itSp(x.it, 24)}<b>${esc(x.it.n)}</b></a></td><td class="n">${z(sell(x.it) * (1 + cfg.oc / 100))}</td><td><a href="#mapa-${esc(x.code)}">${esc(mapName(x.code))}</a><div class="zsub">${fmt(Math.round(x.q))} por hora</div></td>${tri(x.zh)}</tr>`).join('');
    $('#ztab').innerHTML = h || '<tr><td class="muted">Nada com esses filtros.</td></tr>';
    document.querySelectorAll('#ztab .zmr').forEach(tr => tr.onclick = e => { if (e.target.closest('a')) return; const d = document.querySelector(`#ztab [data-zd="${tr.dataset.zm}"]`); if (d) d.hidden = !d.hidden; });
  }
  const presets = ['500', '3000', '12000', '40000'];
  $('#zdps').value = presets.includes(String(cfg.dps)) ? String(cfg.dps) : 'c'; $('#zdpsc').hidden = $('#zdps').value !== 'c'; $('#zdpsv').value = cfg.dps;
  $('#zcls').value = cfg.cls; $('#zmin').value = cfg.min; $('#zlv').value = cfg.lv; $('#zoc').value = cfg.oc; $('#zeq').value = cfg.eq; $('#zag').value = cfg.ag;
  $('#zdps').onchange = e => { const v = e.target.value; $('#zdpsc').hidden = v !== 'c'; if (v !== 'c') { cfg.dps = +v; draw(); } else $('#zdpsv').focus(); };
  $('#zdpsv').oninput = e => { cfg.dps = +e.target.value || 3000; draw(); };
  $('#zlv').oninput = e => { cfg.lv = Math.min(99, Math.max(1, +e.target.value || 99)); draw(); };
  const fillSk = () => { const L = SK[cfg.cls] || SK['']; if (!L[cfg.sk]) cfg.sk = 0; $('#zsk').innerHTML = L.map((x, i) => `<option value="${i}">${esc(x[0])}${x[1] > 1 ? ' (área)' : ''}</option>`).join(''); $('#zsk').value = cfg.sk; $('#zhit').value = cfg.hit; };
  fillSk();
  $('#zsk').onchange = e => { cfg.sk = +e.target.value; cfg.hit = ((SK[cfg.cls] || SK[''])[cfg.sk] || [, 1])[1]; $('#zhit').value = cfg.hit; draw(); };
  $('#zhit').oninput = e => { cfg.hit = Math.min(8, Math.max(1, +e.target.value || 1)); draw(); };
  $('#zcls').onchange = e => { cfg.cls = e.target.value; cfg.sk = 0; cfg.hit = (SK[cfg.cls] || SK[''])[0][1]; fillSk(); if (MERC.includes(cfg.cls)) { cfg.oc = 24; $('#zoc').value = 24; } draw(); };
  for (const [id, k] of [['zmin', 'min'], ['zoc', 'oc'], ['zeq', 'eq'], ['zag', 'ag']]) $('#' + id).onchange = e => { cfg[k] = +e.target.value; draw(); };
  document.querySelectorAll('[data-zt]').forEach(b => b.onclick = () => { tab = b.dataset.zt; document.querySelectorAll('[data-zt]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
};

RENDER.agenda = () => {
  $('#v-agenda').innerHTML = `<style>
  .agc .mvc{display:grid;gap:8px;align-content:start}
  .evbig{padding:14px 16px;border:2px solid var(--line);background:var(--card);display:grid;gap:4px}
  .evbig .hd2{display:flex;gap:12px;align-items:center}.evbig .ic{font-size:34px;line-height:1;flex:none;width:42px;text-align:center}.evbig b.n{font-family:var(--px);font-size:22px;color:var(--moon)}.evbig .cd{font-family:var(--px);font-size:20px}
  .evbig.live{border-color:var(--green);background:linear-gradient(135deg,#13261f,var(--card))}
  .evr{display:grid;grid-template-columns:52px 24px 1fr auto auto;gap:8px;align-items:center;padding:8px 10px;border:1px solid var(--line);background:var(--card);border-radius:10px}
  .evr b.t{font-family:var(--px);color:var(--moon);font-size:15px}.evr .e{font-size:17px;text-align:center}.evr.past{opacity:.35}.evr.live{border-color:var(--green);background:#13261f}.evr .bell{cursor:pointer;opacity:.35;font-size:14px;background:none;border:0;padding:0}.evr .bell.on{opacity:1}.evr .in{font-size:12px;color:var(--dim);white-space:nowrap}
  .mini{display:flex;gap:4px;margin-left:auto}.mini button{height:24px;padding:0 9px;border:1px solid var(--line);background:none;color:var(--dim);cursor:pointer;font:12px var(--px)}.mini button.on{border-color:var(--moon);color:var(--moon)}
  .inst{padding:12px 14px;border:2px solid var(--line);background:var(--card);display:grid;gap:6px}.inst.ok{border-color:var(--green)}.inst.wait{border-color:#c8963c}
  .inst .nm{display:flex;justify-content:space-between;gap:8px;align-items:baseline}.inst .nm b{font-size:16px}.inst .st{font-family:var(--px);font-size:18px}.inst.ok .st{color:var(--green)}.inst.wait .st{color:#ffc46a}
  .inst .bar{height:6px;background:#2a2450;border-radius:3px;overflow:hidden}.inst .bar i{display:block;height:100%;background:linear-gradient(90deg,#c8963c,#ffd76a)}
  .inst .bt{display:flex;gap:6px}
  .agx{margin-top:18px;border:2px solid var(--line);background:#0e0b26}.agx>summary{cursor:pointer;padding:12px 14px;font-family:var(--px);color:var(--lav);font-size:15px}.agx[open]>summary{color:var(--moon);border-bottom:1px solid var(--line)}.agx>div{padding:12px 14px}
  .evmods{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}.evm{display:grid;grid-template-columns:34px 1fr auto;gap:8px;align-items:center;padding:10px 12px;border:1px solid var(--line);background:var(--card);border-radius:12px}
  .evm .e{font-size:24px}.evm b{font-size:14px}.evm small{display:block;font-size:11.5px;color:var(--dim)}.evm.off{opacity:.5}
  .sw{position:relative;width:40px;height:22px;border-radius:11px;background:#3a3270;border:0;cursor:pointer;flex:none}.sw::after{content:'';position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#cfc6ff;transition:.15s}.sw.on{background:var(--green)}.sw.on::after{left:21px;background:#fff}
  .wk{display:grid;grid-template-columns:repeat(7,minmax(118px,1fr));gap:6px;overflow-x:auto}.wk>div{border:1px solid var(--line);background:var(--card);border-radius:10px;padding:8px;display:grid;gap:3px;align-content:start}.wk h4{margin:0 0 4px;font-family:var(--px);color:var(--moon);font-size:13px}.wk>div.today{border-color:var(--moon)}
  .wk span{font-size:12px;display:flex;gap:5px;align-items:center;white-space:nowrap}.wk span i{font-style:normal;color:var(--dim);font-variant-numeric:tabular-nums}.wk span.mute{opacity:.4}
  .evset{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin:0 0 12px}.evset label{display:flex;gap:6px;align-items:center;font-size:13px;color:var(--dim)}
  </style><div class="wrap">
  <h2 class="h2">Agenda</h2><p class="lead">Eventos do MoonRO no horário de Brasília (<a href="https://moonro.com.br/eventos.html" target="_blank">cronograma oficial</a>) e suas instâncias. O programa conta 5, 4, 3, 2, 1 antes de cada evento com 🔔.</p>
  <div class="mvcols agc">
   <section class="mvc"><h3 class="mvh on">✦ Agora e em breve</h3><div id="evnow" style="display:grid;gap:8px"></div></section>
   <section class="mvc"><h3 class="mvh">📅 <span id="evdl" style="margin:0;background:none;border:0;padding:0;font-size:16px;color:inherit">Hoje</span><span class="mini" style="background:none;border:0;padding:0"><button data-et="hoje">Hoje</button><button data-et="amanha">Amanhã</button></span></h3><div id="evbody" class="tl2" style="display:grid;gap:6px"></div></section>
   <section class="mvc"><h3 class="mvh">🗝 Instâncias e voto</h3><div id="insl" style="display:grid;gap:8px"></div></section>
  </div>
  <details class="agx" id="agav"><summary>🔔 Avisos dos eventos</summary><div id="evav"></div></details>
  <details class="agx"><summary>🗓 Semana completa</summary><div id="evwk"></div></details>
  <details class="agx"><summary>⚔ WoE e BG (opcional)</summary><div id="evwb"></div></details>
  <div id="desk" style="margin-top:18px"></div></div>`;
  $('#v-agenda').querySelectorAll('[data-et]').forEach(b => b.onclick = () => { window._evtab = b.dataset.et; $('#evbody')._h = ''; paintAgenda(); });
  paintAgenda(); paintAgendaExtra(); paintDesk();
};
const evCfg = () => Object.assign({count: true, win: true, start: true, sound: true, mods: {}}, store.get('mr-evn', {}));
const evOn = n => evCfg().mods[n] !== false;
const evIc = n => ((window.EVMOD || {})[n] || ['📅'])[0], evCo = n => ((window.EVMOD || {})[n] || [, '#888'])[1];
function evRow(o, now, showIn) { const past = o.f <= now, live = now >= o.s && now < o.f; return `<div class="evr ${past ? 'past' : ''} ${live ? 'live' : ''}" style="border-left:4px solid ${evCo(o.ev.ev)}"><b class="t">${hhmm(o.s)}</b><span class="e">${evIc(o.ev.ev)}</span><span><b>${esc(o.ev.t)}</b>${live ? ' <span class="small" style="color:var(--green)">agora</span>' : ''}</span><span class="in">${showIn && !past && !live ? 'em ' + dur(o.s - now) : ''}</span><button class="bell ${evOn(o.ev.ev) ? 'on' : ''}" data-bell="${esc(o.ev.ev)}" title="${evOn(o.ev.ev) ? 'Avisando sobre ' : 'Sem aviso para '}${esc(o.ev.ev)}. Clique para trocar.">${evOn(o.ev.ev) ? '🔔' : '🔕'}</button></div>`; }
function bindBells(root) { root.querySelectorAll('[data-bell],[data-sw]').forEach(b => b.onclick = () => { const n = b.dataset.bell || b.dataset.sw; const c = evCfg(); c.mods[n] = !evOn(n); store.set('mr-evn', c); refreshAgenda(); }); }
function refreshAgenda() { for (const id of ['evnow', 'evbody', 'evav', 'evwk']) { const el = document.getElementById(id); if (el) el._h = ''; } paintAgenda(); paintAgendaExtra(); }
function paintAgenda() {
  const now = Date.now(), M = window.EVMOD || {};
  const nw = $('#evnow');
  if (nw) {
    const occ = occurrences(now - 15 * 60000, 2); const live = occ.filter(o => now >= o.s && now < o.f), nxt = occ.filter(o => o.s > now);
    const big = live[0] || nxt[0];
    const html = (big ? `<div class="evbig ${live[0] ? 'live' : ''}" style="border-left:6px solid ${evCo(big.ev.ev)}"><span class="small muted">${live[0] ? 'Acontecendo agora' : 'Próximo evento'}</span><div class="hd2"><span class="ic">${evIc(big.ev.ev)}</span><div><b class="n">${esc(big.ev.t)}</b><div class="small muted">${esc((M[big.ev.ev] || [, , ''])[2])}</div></div></div><span class="cd">${live[0] ? 'começou às ' + hhmm(big.s) : 'em ' + dur(big.s - now) + ' · ' + hhmm(big.s)}</span><span class="small">${evOn(big.ev.ev) ? '🔔 Você vai ser avisado' : '🔕 Sem aviso para este evento'}</span></div>` : '')
      + nxt.filter(o => o !== big).slice(0, 6).map(o => evRow(o, now, true)).join('');
    if (nw._h !== html) { nw.innerHTML = html; nw._h = html; bindBells(nw); }
  }
  const body = $('#evbody');
  if (body) {
    const tab = window._evtab || 'hoje'; const b0 = new Date(now - BRT); const d0 = Date.UTC(b0.getUTCFullYear(), b0.getUTCMonth(), b0.getUTCDate() + (tab === 'amanha' ? 1 : 0)) + BRT, d1 = d0 + 86400e3;
    const html = occurrences(d0 - 1, 2).filter(o => o.s >= d0 && o.s < d1).map(o => evRow(o, now, false)).join('');
    if (body._h !== html) { body.innerHTML = html; body._h = html; bindBells(body); const dl = $('#evdl'); if (dl) dl.textContent = tab === 'amanha' ? 'Amanhã' : 'Hoje'; document.querySelectorAll('#v-agenda [data-et]').forEach(x => x.classList.toggle('on', x.dataset.et === tab)); if (tab === 'hoje') { const l = body.querySelector('.evr.live') || body.querySelector('.evr:not(.past)'); if (l) body.scrollTop = Math.max(0, l.offsetTop - body.offsetTop - 60); } }
  }
  const il = $('#insl'); if (!il) return;
  const ih = window.INST.map(it => { const d = INSTD[it.k]; const cd = it.cd * 60000, ok = d ? d + cd : 0; const st = !d ? 'none' : now >= ok ? 'ok' : 'wait'; const pct = st === 'wait' ? Math.round(100 * (now - d) / cd) : 0;
    return `<div class="inst ${st === 'ok' ? 'ok' : st === 'wait' ? 'wait' : ''}"><div class="nm"><b>${esc(it.t)}</b><span class="small muted">Nível ${esc(it.lv)}</span></div><span class="st">${st === 'none' ? '<span class="small muted" style="font-family:inherit">Ainda não marcou · volta a cada ' + dur(cd) + '</span>' : st === 'ok' ? 'Liberado ✔' : 'em ' + dur(ok - now)}</span>${st === 'wait' ? `<div class="bar"><i style="width:${pct}%"></i></div><span class="small muted">Libera ${dayTxt(ok)} às ${hhmm(ok)}</span>` : ''}<div class="bt"><button class="btn sm pri" data-did="${it.k}">Fiz agora</button>${d ? `<button class="btn sm" data-clr="${it.k}">Limpar</button>` : ''}</div></div>`; }).join('');
  if (il._h !== ih) { il.innerHTML = ih; il._h = ih;
    il.querySelectorAll('[data-did]').forEach(b => b.onclick = () => { INSTD[b.dataset.did] = Date.now(); store.set('mr-inst', INSTD); paintAgenda(); });
    il.querySelectorAll('[data-clr]').forEach(b => b.onclick = () => { delete INSTD[b.dataset.clr]; store.set('mr-inst', INSTD); paintAgenda(); }); }
}
function paintAgendaExtra() {
  const now = Date.now(), M = window.EVMOD || {}, C = evCfg();
  const av = $('#evav');
  if (av) { const html = `<div class="evset"><label><input type="checkbox" id="evcount" ${C.count ? 'checked' : ''}> Contagem 5, 4, 3, 2, 1 (a entrada abre aos 3 min)</label><label><input type="checkbox" id="evwin" ${C.win ? 'checked' : ''}> Notificação do Windows aos 5 e aos 3 min</label><label><input type="checkbox" id="evstart" ${C.start ? 'checked' : ''}> Avisar quando começar</label><label><input type="checkbox" id="evsound" ${C.sound ? 'checked' : ''}> Com som</label><button class="btn sm" id="evtest">Testar aviso</button><button class="btn sm" id="evall">Ligar todos</button><button class="btn sm" id="evnone">Desligar todos</button></div>
      <div class="evmods">${Object.keys(M).map(n => { const cnt = window.AGENDA.filter(e => e.ev === n).reduce((s, e) => s + e.dow.length, 0); return `<div class="evm ${evOn(n) ? '' : 'off'}" style="border-left:4px solid ${evCo(n)}"><span class="e">${evIc(n)}</span><span><b>${esc(n)}</b><small>${esc(M[n][2])}</small><small>${cnt}x por semana</small></span><button class="sw ${evOn(n) ? 'on' : ''}" data-sw="${esc(n)}" title="Avisar"></button></div>`; }).join('')}</div>`;
    if (av._h !== html) { av.innerHTML = html; av._h = html; bindBells(av);
      const setC = f => { const c = evCfg(); f(c); store.set('mr-evn', c); refreshAgenda(); };
      $('#evcount').onchange = e => setC(c => { c.count = e.target.checked; }); $('#evwin').onchange = e => setC(c => { c.win = e.target.checked; });
      $('#evstart').onchange = e => setC(c => { c.start = e.target.checked; }); $('#evsound').onchange = e => setC(c => { c.sound = e.target.checked; });
      $('#evall').onclick = () => setC(c => { c.mods = {}; }); $('#evnone').onclick = () => setC(c => { for (const n in M) c.mods[n] = false; });
      $('#evtest').onclick = () => { const ev = window.AGENDA[0]; let m = 5; const step = () => { evAlert(ev, m, ''); if (evCfg().sound) chime(m === 3 ? 'aviso' : m ? 'msg' : 'nasceu'); if (m-- > 0) setTimeout(step, 1200); }; step(); }; } }
  const wk = $('#evwk');
  if (wk) { const todayDow = new Date(now - BRT).getUTCDay(); const html = `<div class="wk">${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="${d === todayDow ? 'today' : ''}"><h4>${DOW[d][0].toUpperCase() + DOW[d].slice(1)}</h4>${window.AGENDA.filter(e => e.dow.includes(d)).sort((a, b) => a.ini.localeCompare(b.ini)).map(e => `<span class="${evOn(e.ev) ? '' : 'mute'}"><i>${e.ini}</i>${evIc(e.ev)} ${esc(e.t)}</span>`).join('')}</div>`).join('')}</div>`; if (wk._h !== html) { wk.innerHTML = html; wk._h = html; } }
  const wb = $('#evwb');
  if (wb && !wb._h) { wb._h = 1; wb.innerHTML = `<p class="small muted" style="margin:0 0 8px">Só para consulta, sem aviso.</p><div style="display:grid;gap:6px">${(window.AGENDA_WB || []).map(e => `<div class="evr" style="grid-template-columns:1fr auto"><span><b>${esc(e.t)}</b></span><span class="small muted">${e.dow.length === 7 ? 'todo dia' : e.dow.map(d => DOW[d]).join(', ')} · ${e.ini} às ${e.fim}</span></div>`).join('')}</div>`; }
}
async function paintDesk() {
  const el = $('#desk'); if (!el) return;
  const prefs = store.get('mr-notif', {woe: true, bg: true, mvp: true, inst: true});
  const toggles = `<div class="filters" style="margin:10px 0 0">${[['ev', 'Eventos'], ['mvp', 'Timers de MVP'], ['inst', 'Instâncias']].map(([k, t]) => `<label class="btn sm"><input type="checkbox" data-np="${k}" ${prefs[k] !== false ? 'checked' : ''}> ${t}</label>`).join('')}</div>`;
  if (window.moonDesk) {
    let su = false; try { su = await window.moonDesk.getStartup(); } catch (e) {}
    el.innerHTML = `<div class="card"><b>Programa Moonlight instalado.</b> Os avisos chegam como notificação do Windows, e o programa continua na bandeja quando você fecha a janela. <label class="btn sm" style="margin-top:10px"><input type="checkbox" id="dstart" ${su ? 'checked' : ''}> Abrir junto com o Windows</label> <button class="btn sm" id="dupd" style="margin-top:10px">Procurar atualização</button> <span class="small muted" id="dver"></span>${toggles}</div>`;
    $('#dstart').onchange = e => window.moonDesk.setStartup(e.target.checked);
    $('#dupd').onclick = () => { window.moonDesk.checkUpdate(); toast('Procurando atualização...'); };
    fetch('data/novidades.json').then(r => r.json()).then(L => { $('#dver').textContent = `Moonlight versão ${L[0].rot || L[0].v}. Atualiza sozinho.`; }).catch(() => {});
  } else if (DESK?.notification) {
    let st = {};
    try { st = await DESK.permissions.state(); } catch (e) {}
    const ok = st.notifications === 'granted';
    el.innerHTML = `<div class="card"><b>App de desktop ativo.</b> ${ok ? 'Notificações ligadas.' : 'Libere as notificações e o ícone na bandeja para receber os avisos.'} ${ok ? '' : '<button class="btn pri sm" id="dperm">Ativar avisos</button>'} ${st.notifications === 'denied' ? '<button class="btn sm" id="dman">Permissões</button>' : ''}${toggles}</div>`;
    $('#dperm')?.addEventListener('click', () => DESK.permissions.request(['notifications', 'menu-bar']).then(() => { paintDesk(); setTray(); }).catch(() => toast('Não consegui pedir a permissão.')));
    $('#dman')?.addEventListener('click', () => DESK.permissions.manage().then(paintDesk).catch(() => {}));
  } else {
    let s = 'unavailable';
    try { s = await DESK?.install?.state() || 'unavailable'; } catch (e) {}
    el.innerHTML = `<div class="card"><b>Quer os avisos mesmo com o guia fechado?</b> ${s === 'available' ? 'Instale como app no computador:' : s === 'installed' ? 'O app já está instalado neste computador.' : 'Instale o programa Moonlight para Windows (peça o arquivo ao líder da guild). Ele roda com ícone próprio, notifica WoE, Happy Hour, MVP e instâncias e fica na bandeja.'} ${s === 'available' ? '<button class="btn pri sm" id="dinst">Instalar app Moonlight</button>' : s === 'installed' && DESK?.install?.open ? '<button class="btn pri sm" id="dopen">Abrir app</button>' : ''}${toggles}</div>`;
    $('#dinst')?.addEventListener('click', () => DESK.install.request().then(r => { if (r === 'installed') toast('App instalado.'); paintDesk(); }).catch(() => {}));
    $('#dopen')?.addEventListener('click', () => DESK.install.open().catch(() => {}));
  }
  el.querySelectorAll('[data-np]').forEach(c => c.onchange = () => { const p = store.get('mr-notif', {}); p[c.dataset.np] = c.checked; store.set('mr-notif', p); });
}

// Sistemas
RENDER.sistemas = () => {
  $('#v-sistemas').innerHTML = `<style>
  .sg{columns:2 420px;column-gap:16px}.sg .card{break-inside:avoid;margin-bottom:16px}
  .sg h3{font-size:21px;margin-bottom:10px;color:var(--moon)}.sg dl{margin:0;display:grid;gap:8px}.sg dt{font-weight:800}.sg dd{margin:0;color:var(--dim)}
  .toc{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:20px}
  </style><div class="wrap"><h2 class="h2">Sistemas do MoonRO</h2><p class="lead">Tudo que a wiki oficial explica, resumido. Os /navi funcionam direto no chat do jogo.</p>
  <div class="toc">${window.WIKI.map(w => `<a class="chip" href="#sis-${w.id}" style="text-decoration:none">${esc(w.t)}</a>`).join('')}</div>
  <div class="sg">${window.WIKI.map(w => `<div class="card" id="w-${w.id}"><h3>${esc(w.t)}</h3><dl>${w.rows.map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl></div>`).join('')}</div></div>`;
};

// Bônus aleatórios
RENDER.bonus = () => {
  const keys = Object.keys(BA.tipos);
  const RC = {'Comum': 'var(--dim)', 'Raro': 'var(--blue)', 'Mítico': 'var(--lav)', 'Lendário': 'var(--moon)'};
  $('#v-bonus').innerHTML = `<div class="wrap"><h2 class="h2">Bônus aleatórios</h2><p class="lead">${esc(BA.dist)}</p>
  <div class="bt" id="bat" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">${keys.map((k, i) => `<button class="btn sm ${i ? '' : 'pri'}" data-t="${k}">${esc(BA.tipos[k].nome)}</button>`).join('')}</div><div id="bab"></div></div>`;
  const draw = k => {
    const t = BA.tipos[k];
    document.querySelectorAll('#bat button').forEach(b => b.classList.toggle('pri', b.dataset.t === k));
    $('#bab').innerHTML = `<div class="card"><p class="muted" style="margin-top:0">${esc(t.itens)}</p><div class="scroll"><table class="stack"><thead><tr><th>Posição</th><th>Propriedade</th><th>Valor</th><th>Raridade</th></tr></thead><tbody>${t.props.map(p => `<tr><td>${esc(p[0])}</td><td><b>${esc(p[1])}</b></td><td>${esc(p[2])}</td><td style="color:${RC[p[3]] || 'inherit'};font-weight:800">${esc(p[3])}</td></tr>`).join('')}</tbody></table></div></div>`;
  };
  document.querySelectorAll('#bat button').forEach(b => b.onclick = () => draw(b.dataset.t));
  draw(keys[0]);
};

// ---------- quests ----------
const QBY = new Map();
const ART = {ready: false, idx: {}, buf: null, url: {}};
async function loadArt() {
  if (ART.loading) return; ART.loading = true;
  try {
    const [idx, buf] = await Promise.all([fetch('data/arte.json').then(r => r.json()), fetch('data/arte.dat').then(r => r.arrayBuffer())]);
    ART.idx = idx; ART.buf = buf; ART.ready = true;
    document.querySelectorAll('[data-art]').forEach(el => { el.outerHTML = artImg(IT.get(+el.dataset.art), +el.dataset.sz); });
  } catch (e) {}
}
function artImg(i, sz = 150) {
  return `<span class="qicon">${itSp(i, sz >= 140 ? 72 : 64)}</span>`;
  if (ART.ready && ART.idx[i.id]) {
    if (!ART.url[i.id]) { const [o, l] = ART.idx[i.id]; ART.url[i.id] = URL.createObjectURL(new Blob([ART.buf.slice(o, o + l)], {type: 'image/webp'})); }
    return `<img class="art" src="${ART.url[i.id]}" alt="" style="max-height:${sz}px">`;
  }
  return `<span class="artph" data-art="${i.id}" data-sz="${sz}">${itSp(i, 48)}</span>`;
}
const HEADS = ['Topo', 'Meio', 'Baixo'];
// chapéu que ocupa mais de um espaço aparece só no espaço de cima (Topo > Meio > Baixo)
const headMain = i => HEADS.find(h => (i.loc || []).includes(h));
const locMatch = (i, l) => HEADS.includes(l) && i.t !== 'Carta' ? headMain(i) === l : (i.loc || []).includes(l);
let IMPSET = null;
const MINIHIDE = new Set([1320, 1700, 1701, 1702, 1703, 1709, 1710, 1711, 1712, 1720, 1783, 1833, 1870, 1918, 1919, 1920, 1921, 1932, 1933, 1640, 1641, 1642, 1643, 1644, 1645, 1681, 1704, 1705, 1706, 1707, 1754, 1755, 1765, 1829, 1830, 1831, 1839, 1990, 1991, 1626]);
const IMPMOB = new Set([1720, 1096, 1582, 1120, 1388, 1289, 1765, 1302, 1090, 1093, 1092, 1091, 1089, 1203, 1204, 1205, 1259, 1262]);
function mobImportant(m) {
  if (!IMPSET) { IMPSET = new Set(); for (const c of BUILDS) for (const b of c.builds || []) { for (const w of b.weapon || []) IMPSET.add(+w.i); for (const k in b.gear || {}) for (const g of b.gear[k] || []) { IMPSET.add(+g.i); for (const x of g.c || []) IMPSET.add(+x); } } }
  return IMPMOB.has(+m.id) || m.dr.some(([iid]) => IMPSET.has(+iid));
}
const PREFMOB = {909: 1097}; // Jellopy: Ovo de Andre (indicação do caum, fácil e muitos no Formigueiro)
function matWhere(id) {
  const i = IT.get(id); if (!i) return '';
  const drops = (DROPS.get(id) || []).filter(([m]) => natural(m).length);
  const normal = drops.filter(([m]) => m.b === 0);
  const spawn = m => Math.max(0, ...natural(m).map(x => x[1]));
  // mais chance primeiro; empate, o que tem mais no mapa (ex.: Jellopy no Ovo de Andre, 87 no Formigueiro)
  const pick = [...(normal.length ? normal : drops)].sort((a, b) => (PREFMOB[id] === b[0].id) - (PREFMOB[id] === a[0].id) || Math.min(100, b[1]) - Math.min(100, a[1]) || spawn(b[0]) - spawn(a[0])).slice(0, 3);
  const shop = i.src.filter(x => x[0] === 'Loja NPC').slice(0, 1);
  const parts = pick.map(([m, r]) => { const w = weak(m)[0]; const mp = natural(m).sort((a, b) => b[1] - a[1])[0];
    return `<a class="mw" href="#mob-${m.id}">${mobSp(m, 40)}<span><b>${esc(m.n)}</b>${m.b ? ' ' + bossChip(m) : ''} <span class="rtx">${rateTxt(r)}</span><br><span class="small muted">${mp ? esc(mapName(mp[0])) + ' (' + esc(mp[0]) + ')' + (mp[1] ? ' · ' + mp[1] + ' no mapa' : '') : ''}${w ? ' · fraco a ' + esc(w[0]) : ''}</span></span></a>`; });
  for (const x of shop) parts.push(`<div class="mw"><span class="chip" style="flex:none">loja</span><span><b>Loja: ${esc(x[1])}</b><br><span class="small muted">${esc(x[2])}${i.buy ? ' · ' + fmt(i.buy) + 'z' : ''}</span></span></div>`);
  if (!parts.length) { const o = i.src[0]; parts.push(`<div class="mw"><span class="small muted">${o ? esc(o[0] + ': ' + o[1]) : i.box.length ? 'Sai de caixa: ' + esc(i.box[0]) : 'Sem fonte de drop registrada'}</span></div>`); }
  return parts.join('');
}
const QCSS = `<style>
.mats{display:grid;gap:10px}.mat2{display:grid;grid-template-columns:minmax(0,240px) minmax(0,1fr);gap:12px;padding:12px;background:var(--card);border:2px solid var(--line)}
.mat2 .q{display:flex;gap:10px;align-items:center}.mat2 .q b{font-family:var(--px);color:var(--moon);font-size:20px}
.mw{display:flex;gap:10px;align-items:center;padding:4px 0;color:var(--ink);text-decoration:none}.mw .rtx{font-family:var(--px);color:var(--green)}
.navi{display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap}
.qicon{display:inline-flex;padding:14px;background:radial-gradient(circle,#2c2160 0,#17123a 70%);border:2px solid var(--line)}.qicon .ic{filter:drop-shadow(2px 3px 0 #05030f)}
@media(max-width:600px){.mat2{grid-template-columns:1fr}}
</style>`;
function copyBtn(t) { return t ? `<button class="btn sm" data-copy="${esc(t)}">Copiar ${esc(t)}</button>` : ''; }
function bindCopy(root) { root.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { navigator.clipboard?.writeText(b.dataset.copy).then(() => toast('Copiado: ' + b.dataset.copy), () => toast(b.dataset.copy)); }); }
function matsHtml(m) {
  return `<div class="mats">${m.map(([id, c]) => { const x = IT.get(id); if (!x) return ''; return `<div class="mat2"><a class="q" href="#item-${id}" style="color:var(--ink);text-decoration:none">${itSp(x, 32)}<span><b>${fmt(c)}×</b><br>${esc(x.n)}</span></a><div>${matWhere(id)}</div></div>`; }).join('')}</div>`;
}
function openQuest(id) {
  fillQBY(); const i = IT.get(id); const qs = QBY.get(id) || [];
  const facts = [i.loc.join(', '), i.sl ? i.sl + ' slot' + (i.sl > 1 ? 's' : '') : '', i.a ? 'ATQ ' + i.a : '', i.m ? 'ATQM ' + i.m : '', i.df ? 'DEF ' + i.df : '', i.lv ? 'Nível ' + i.lv : ''].filter(Boolean);
  openModal(MCSS + QCSS + `<div class="mh" style="align-items:center"><div style="min-width:110px;display:flex;justify-content:center">${artImg(i, 150)}</div><div><h2>${esc(i.n)}</h2><div class="chips">${facts.map(f => `<span class="chip">${esc(f)}</span>`).join('')}</div></div></div>
  <div class="mb">${i.d ? `<pre class="desc">${esc(i.d)}</pre>` : ''}
  ${qs.map(q => `<div><h3>O que precisa · ${esc(q.npc)}</h3><div class="navi" style="margin-bottom:12px">${q.nv ? `<span class="chip">${esc(q.nv)}</span>` + copyBtn(q.nv) : ''}${q.z ? `<span class="chip">${fmt(q.z)} zeny</span>` : ''}</div>${q.d ? `<p class="small muted">${esc(q.d)}</p>` : ''}${matsHtml(q.m)}</div>`).join('')}
  </div>`);
  bindCopy($('#mbody'));
}
function fillQBY() { if (QBY.size) return; for (const c of QUESTS.cats) for (const q of c.q) { if (!QBY.has(q.id)) QBY.set(q.id, []); QBY.get(q.id).push(q); } }
RENDER.quests = () => {
  fillQBY();
  const f = store.get('mr-fq', {c: QUESTS.cats[0].k, q: ''});
  $('#v-quests').innerHTML = `<style>
  .qg{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px}
  .qc{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 10px 12px;background:var(--card) url(img/estrelas.png);border:2px solid var(--line);box-shadow:var(--sh);color:var(--ink);text-decoration:none;min-height:270px;overflow:hidden}
  .qc .ph{flex:1;display:flex;align-items:center;justify-content:center;min-height:150px}
  .qc .nm{font-family:var(--px);text-align:center;font-size:14px;line-height:1.3}
  .qc .ov{position:absolute;inset:6px;background:#f4f1ff;color:#1c1640;border:2px solid #6a4bd8;box-shadow:4px 4px 0 #05030f;display:flex;flex-direction:column;opacity:0;transform:translateY(6px);transition:opacity .15s,transform .15s;overflow:auto;font-size:12.5px;text-align:left;z-index:2}
  .qc:hover .ov,.qc:focus-visible .ov{opacity:1;transform:none}.qc:hover{border-color:var(--moon)}
  .ov .hd{background:#6a4bd8;color:#fff;font-family:var(--px);font-size:13px;padding:5px 8px;display:flex;justify-content:space-between;gap:6px}
  .ov .bd2{display:grid;grid-template-columns:auto 1fr;gap:8px;padding:8px}.ov .bd2 .ic{background-color:#fff;border:1px solid #c9bff2}
  .ov .fx{white-space:pre-line;line-height:1.35}.ov .lb{font-family:var(--px);color:#6a4bd8;font-size:12px;padding:0 8px}
  .ov .mm{display:flex;flex-wrap:wrap;gap:4px;padding:4px 8px 8px}.ov .mm span{display:inline-flex;align-items:center;gap:3px;background:#e4dcff;padding:1px 6px;font-family:var(--px);font-size:11px;color:#1c1640}
  .ov .np{padding:0 8px 8px;color:#5a5480;font-size:11.5px}
  .qtabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px}
  @media(hover:none){.qc .ov{display:none}}
  </style><div class="wrap"><h2 class="h2">Quests</h2><p class="lead">Passe o mouse para ver o efeito e o que precisa. Clique para abrir a quest com cada material, onde dropa, o mapa e a fraqueza do bicho.</p>
  <div class="qtabs" id="qtabs">${QUESTS.cats.map(c => `<button class="btn sm" data-c="${c.k}">${esc(c.t)} <span style="opacity:.7">${c.q.length}</span></button>`).join('')}</div>
  <div class="filters"><input id="qq" type="search" placeholder="Buscar item, material ou ID (ex.: 5013) em todas as quests" value="${esc(f.q)}" aria-label="Buscar quest"></div>
  <p class="small muted" style="margin:0 0 10px">Dica: Ctrl + rodinha do mouse aumenta ou diminui os cards. Ctrl + 0 volta ao normal.</p><div class="qg" id="qlist"></div></div>`;
  let cur = QUESTS.cats.some(c => c.k === f.c) ? f.c : QUESTS.cats[0].k;
  const draw = () => {
    const q = norm($('#qq').value); store.set('mr-fq', {c: cur, q: $('#qq').value});
    document.querySelectorAll('#qtabs button').forEach(b => b.classList.toggle('pri', b.dataset.c === cur && !q));
    let L = q ? QUESTS.cats.flatMap(c => c.q) : QUESTS.cats.find(c => c.k === cur).q;
    if (q) { const qid = /^#?\d+$/.test(q) ? +q.replace('#', '') : 0; L = L.filter(x => { const i = IT.get(x.id); return i && (qid ? +x.id === qid || x.m.some(([id]) => +id === qid) : norm(i.n).includes(q) || x.m.some(([id]) => norm(IT.get(id)?.n).includes(q))); }); }
    const seen = new Set(); L = L.filter(x => !seen.has(x.id) && seen.add(x.id));
    $('#qlist').innerHTML = L.map(x => { const i = IT.get(x.id); if (!i) return '';
      const lines = i.d.split('\n').filter(l => l.trim() && !/^(Tipo|Classe|Peso|Defesa|Equipa em|Nível|Classes|Combina|Força de Ataque|Ataque|Slots?|Este item)\b/i.test(l)); const eff = lines.filter(l => /\d|%/.test(l)); const fx = (eff.length ? eff : lines).slice(0, 4).join('\n');
      return `<a class="qc" href="#quest-${i.id}"><div class="ph">${artImg(i, 140)}</div><div class="nm">${esc(i.n)}${i.sl ? ` [${i.sl}]` : ''} <span class="qid">#${i.id}</span></div>
       <div class="ov"><div class="hd"><span>${esc(i.n)}${i.sl ? ` [${i.sl}]` : ''}</span><span>#${i.id}</span></div><div class="bd2">${itSp(i, 32)}<div class="fx">${esc(fx)}</div></div><div class="lb">Precisa</div><div class="mm">${x.m.map(([id, c]) => { const y = IT.get(id); return y ? `<span>${itSp(y)}${fmt(c)}× ${esc(y.n)}</span>` : ''; }).join('')}${x.z ? `<span>${fmt(x.z)}z</span>` : ''}</div><div class="np">${esc(x.npc)} ${esc(x.nv)}</div></div></a>`; }).join('') || '<p class="muted">Nada encontrado.</p>';
  };
  document.querySelectorAll('#qtabs button').forEach(b => b.onclick = () => { cur = b.dataset.c; $('#qq').value = ''; draw(); });
  $('#qq').addEventListener('input', draw);
  draw();
};

function openAccess(k) {
  const a = QUESTS.acc.find(x => x.k === k);
  const mobs = [...new Map(a.maps.flatMap(c => (ONMAP.get(c) || []).map(([m]) => [m.id, m]))).values()].sort((x, y) => x.lv - y.lv);
  openModal(MCSS + QCSS + `<div class="mh" style="background:#120c30 url(img/ceu.png) center bottom/cover"><div><h2>${esc(a.t)}</h2><p class="muted" style="margin:6px 0 0;color:#e3dbff">${esc(a.sub)}</p><div class="chips">${a.maps.map(c => `<a class="chip" href="#mapa-${encodeURIComponent(c)}" style="text-decoration:none">${esc(mapName(c))}</a>`).join('')}</div></div></div>
  <div class="mb"><div><h3>Onde entregar</h3><div class="navi"><span class="chip">Quests de acesso · /navi prontera 160/192</span>${copyBtn('/navi prontera 160/192')}</div><p class="small muted">Os itens são consumidos na entrega. A teleportadora da Guild Point ignora as quests de acesso.</p>${a.note ? `<p class="small" style="color:var(--moon)">${esc(a.note)}</p>` : ''}</div>
  <div><h3>O que precisa e onde dropa</h3>${matsHtml(a.mats)}</div>
  <div><h3>Monstros que você vai encontrar lá</h3><div style="display:flex;flex-wrap:wrap;gap:10px">${mobs.slice(0, 30).map(m => `<a href="#mob-${m.id}" title="${esc(m.n)}" style="display:flex;flex-direction:column;align-items:center;width:84px;text-align:center;color:var(--ink);text-decoration:none;font-size:12px">${mobSp(m, 64)}${esc(m.n)}<span class="muted">nv ${m.lv}</span></a>`).join('')}</div></div></div>`);
  bindCopy($('#mbody'));
}
RENDER.acesso = () => {
  $('#v-acesso').innerHTML = `<style>
  .ag2{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr));gap:16px}
  .ac{display:block;background:var(--card);border:2px solid var(--line);box-shadow:var(--sh);color:var(--ink);text-decoration:none;overflow:hidden}
  .ac:hover{border-color:var(--moon)}.ac .top2{padding:14px 16px 12px}.ac h3{font-size:22px;color:var(--moon);margin:0}.ac p{margin:4px 0 0;color:var(--dim);font-size:14px}
  .ac .crew2{display:flex;align-items:flex-end;justify-content:center;gap:6px;height:100px;padding:6px 8px 8px;background:#0b0820;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
  .ac .foot{display:flex;justify-content:space-between;gap:8px;padding:10px 16px;font-size:14px}
  .ac .foot b{font-family:var(--px);color:var(--moon)}
  </style><div class="wrap"><h2 class="h2">Quests de acesso</h2><p class="lead">Clique no lugar que quer liberar para ver tudo que precisa entregar, quem dropa cada item, o mapa e a fraqueza. Entrega no NPC em /navi prontera 160/192.</p>
  <div class="ag2">${QUESTS.acc.map(a => { const mobs = [...new Map(a.maps.flatMap(c => (ONMAP.get(c) || []).map(([m, n]) => [m.id, [m, n]]))).values()].sort((x, y) => y[1] - x[1]).map(x => x[0]).filter(m => m.b === 0).slice(0, 5);
    return `<a class="ac" href="#acesso-${a.k}"><div class="top2"><h3>${esc(a.t)}</h3><p>${esc(a.sub)} · ${a.maps.length} mapa${a.maps.length > 1 ? 's' : ''}</p></div><div class="crew2">${mobs.map(m => mobSp(m, 72)).join('')}</div><div class="foot"><span>${a.mats.length} ${a.mats.length > 1 ? 'itens diferentes' : 'item'}</span><b>Ver o que precisa</b></div></a>`; }).join('')}</div></div>`;
};

// ---------- pets ----------
const petBonus = p => p.b.replace(/^(Com|B[ôo]nus (para|com)) lealdade[^:]*:\s*/i, '');
function openPet(mid) {
  const p = PETS.find(x => x.mob === mid), m = MB.get(mid);
  const it = id => IT.get(id);
  const tame = it(p.tame), egg = it(p.egg), food = it(p.food), acc = it(p.acc);
  const meals = Math.ceil((910 - 250) / (p.fed || 50)), every = p.full ? Math.max(1, Math.round(20 / p.full)) : 0;
  const maps = natural(m).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const row = (n, title, body) => `<div class="mat2" style="grid-template-columns:44px minmax(0,1fr)"><b style="font-family:var(--px);font-size:26px;color:var(--moon)">${n}</b><div><h3 style="font-size:17px;margin-bottom:8px">${title}</h3>${body}</div></div>`;
  const itl = x => x ? `<a href="#item-${x.id}" style="display:inline-flex;gap:6px;align-items:center;color:var(--ink);text-decoration:none;font-weight:800">${itSp(x)}${esc(x.n)}</a>` : '<span class="muted">-</span>';
  openModal(MCSS + QCSS + `<div class="mh" style="background:#120c30 url(img/ceu.png) center bottom/cover;align-items:flex-end">${mobSp(m, 130)}<div><h2>${esc(m.n)}</h2><div class="chips"><span class="chip">Nv ${m.lv}</span>${elChip(m.e, m.el)}<span class="chip">${esc(m.r)}</span><span class="chip">Captura base ${String(p.rate).replace('.', ',')}%</span></div></div></div>
  <div class="mb">
   <div class="card" style="border-color:var(--moon)"><span class="muted small">Bônus com lealdade alta</span><div style="font-family:var(--px);font-size:22px;color:var(--moon);margin-top:4px">${esc(petBonus(p))}</div></div>
   <div><h3>Como pegar</h3><div class="mats">
    ${row(1, 'Consiga o item de captura: ' + (tame ? esc(tame.n) : '?'), tame ? `<div>${itl(tame)}</div><div style="margin-top:6px">${matWhere(tame.id)}</div>` : '')}
    ${row(2, 'Use o item no ' + esc(m.n), `<p style="margin:0 0 8px">Clique no item e depois no monstro. A chance base é ${String(p.rate).replace('.', ',')}% e sobe com o seu nível acima do dele, com SOR e quando o bicho está com pouco HP. Se falhar, o item some: leve vários.</p>${maps.length ? maps.map(x => `<a class="mw" href="#mapa-${encodeURIComponent(x[0])}"><span style="color:var(--moon);width:20px;text-align:center">◆</span><span><b>${esc(mapName(x[0]))}</b> <span class="muted small">${esc(x[0])} · ${x[1]}×</span></span></a>`).join('') : '<span class="muted">Não nasce em mapa fixo.</span>'}`)}
    ${row(3, 'Choque o ovo', `<div>${itl(egg)}</div><p style="margin:6px 0 0">Use uma Incubadora (Loja de Utilidades) para chocar. Para guardar, use Voltar ao ovo no menu do pet.</p>`)}
    ${row(4, 'Alimente até ficar leal', `<div>Comida: ${itl(food)}</div><div style="margin-top:6px">${food ? matWhere(food.id) : ''}</div><p style="margin:8px 0 0">Dê comida quando ele estiver com fome. Comida demais tira lealdade. Cada refeição dá +${p.fed} de lealdade: são cerca de ${meals} refeições até chegar em Leal${every ? `, uma a cada ~${every} min (estimativa)` : ''}.</p>`)}
    ${acc ? row(5, 'Acessório (opcional)', `<div>${itl(acc)}</div><div style="margin-top:6px">${matWhere(acc.id)}</div>`) : ''}
   </div></div>
   <p class="small muted" style="margin:0">MVPs e chefes não podem ser capturados. Se o pet ficar com fome por muito tempo, a lealdade cai e ele pode fugir.</p>
  </div>`);
}
RENDER.pets = () => {
  const keys = ['ATQ', 'FOR', 'AGI', 'VIT', 'INT', 'DES', 'SOR', 'Crítico', 'Esquiva', 'Precisão', 'HP', 'SP', 'DEF', 'resistência', 'dano'];
  $('#v-pets').innerHTML = `<style>
  .pg{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}
  .pc{position:relative;display:flex;flex-direction:column;background:var(--card);border:2px solid var(--line);box-shadow:var(--sh);color:var(--ink);text-decoration:none;overflow:hidden}
  .pc:hover{border-color:var(--moon)}
  .pc .sky{height:130px;background:#120c30 url(img/ceu.png) center bottom/cover;display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px}
  .pc .bd{padding:10px 12px 12px;display:grid;gap:6px}.pc .nm{font-family:var(--px);font-size:17px;color:var(--moon)}
  .pc .bn{font-size:14px;color:#e3dbff}.pc .tm{display:flex;gap:6px;align-items:center;font-size:13px;color:var(--dim)}
  .pc .ov{position:absolute;inset:0;background:rgba(10,8,32,.96);padding:12px;display:grid;align-content:start;gap:8px;opacity:0;transition:opacity .15s;font-size:13px}
  .pc:hover .ov{opacity:1}.pc .ov b{font-family:var(--px);color:var(--moon)}.pc .ov div{display:flex;gap:6px;align-items:center}
  @media(hover:none){.pc .ov{display:none}}
  </style><div class="wrap"><h2 class="h2">Pets</h2><p class="lead">Como pegar cada pet, quem dropa o item de captura, a comida e o bônus quando ele fica leal. Passe o mouse para o resumo, clique para o passo a passo.</p>
  <div class="filters"><input id="pq" type="search" placeholder="Buscar pet, bônus ou item" aria-label="Buscar pet"><select id="pb" aria-label="Bônus"><option value="">Qualquer bônus</option>${keys.map(k => `<option>${k}</option>`).join('')}</select><select id="po" aria-label="Ordem"><option value="rate">Mais fácil de pegar</option><option value="lv">Nível</option><option value="n">Nome</option></select></div>
  <div class="pg" id="plist"></div></div>`;
  const draw = () => {
    const q = norm($('#pq').value), b = norm($('#pb').value), o = $('#po').value;
    let L = PETS.map(p => ({p, m: MB.get(p.mob)})).filter(x => x.m);
    if (q) L = L.filter(({p, m}) => norm(m.n + ' ' + p.b + ' ' + (IT.get(p.tame)?.n || '') + ' ' + (IT.get(p.food)?.n || '')).includes(q));
    if (b) L = L.filter(({p}) => norm(p.b).includes(b));
    L.sort(o === 'rate' ? (x, y) => y.p.rate - x.p.rate : o === 'lv' ? (x, y) => x.m.lv - y.m.lv : (x, y) => x.m.n.localeCompare(y.m.n));
    $('#plist').innerHTML = L.map(({p, m}) => { const t = IT.get(p.tame), f = IT.get(p.food), a = IT.get(p.acc);
      return `<a class="pc" href="#pet-${m.id}"><div class="sky">${mobSp(m, 100)}</div><div class="bd"><span class="nm">${esc(m.n)}</span><span class="bn">${esc(petBonus(p))}</span><span class="tm">${t ? itSp(t) + esc(t.n) : ''}</span></div>
       <div class="ov"><b>${esc(m.n)}</b><span style="color:#e3dbff">${esc(petBonus(p))}</span><span class="muted">Captura base ${String(p.rate).replace('.', ',')}% · Nv ${m.lv}</span>${t ? `<div>${itSp(t)}<span>Pegar com: ${esc(t.n)}</span></div>` : ''}${f ? `<div>${itSp(f)}<span>Comida: ${esc(f.n)}</span></div>` : ''}${a ? `<div>${itSp(a)}<span>Acessório: ${esc(a.n)}</span></div>` : ''}<span class="muted">Clique para ver onde dropa</span></div></a>`; }).join('') || '<p class="muted">Nenhum pet.</p>';
  };
  ['pq', 'pb', 'po'].forEach(id => $('#' + id).addEventListener('input', draw));
  draw();
};

// ---------- atualização automática (programa) ----------
if (window.moonDesk?.onGuideUpdate) {
  const bar = document.createElement('div'); bar.id = 'upd';
  bar.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:120px;z-index:45;background:var(--card);border:2px solid var(--moon);box-shadow:var(--sh);padding:10px 14px;display:none;gap:12px;align-items:center;max-width:94vw;flex-wrap:nowrap;white-space:nowrap';
  document.body.append(bar);
  const showBar = html => { bar.innerHTML = html; bar.style.display = 'flex'; };
  const hb = $('#hupd'); const hupd = (txt, fn, title) => { if (!hb) return; if (!txt) { hb.hidden = true; return; } hb.hidden = false; hb.textContent = txt; hb.title = title || ''; hb.onclick = fn; };
  window.moonDesk.onGuideUpdate(d => {
    if (d.state === 'baixando') hupd('⟳ Baixando...', null, 'Baixando a versão nova do guia');
    if (d.state === 'baixando') showBar(`<span>Baixando a versão ${d.v} do guia...</span>`);
    else if (d.state === 'pronto') { hupd('⟳ Atualizar', () => window.moonDesk.applyUpdate(), (d.restart ? 'Reinicia o programa e atualiza. ' : '') + (d.notes || 'Versão nova pronta')); showBar(`<span><b style="font-family:var(--px);color:var(--moon)">Guia atualizado</b> ${d.notes ? '· ' + esc(d.notes) : ''}</span><button class="btn sm pri" id="updgo">${d.restart ? 'Reiniciar e atualizar' : 'Recarregar agora'}</button><button class="btn sm" id="updx">Depois</button>`); $('#updgo').onclick = () => window.moonDesk.applyUpdate(); $('#updx').onclick = () => bar.style.display = 'none'; }
    else if (d.state === 'ok') { if (window._quietChk) { window._quietChk = false; return; } toast('O guia já está na versão mais nova.'); bar.style.display = 'none'; }
    else if (d.state === 'erro') { if (window._quietChk) { window._quietChk = false; return; } toast('Não consegui verificar atualização: ' + d.msg); bar.style.display = 'none'; }
  });
  let appShown = false;
  window.moonDesk.onAppUpdate(d => { if (appShown) return; appShown = true;
    const auto = !!window.moonDesk.installApp;
    showBar(`<span>Tem uma versão nova do programa (${esc(d.app)}).${auto ? ' Ele baixa e instala sozinho, leva uns segundos.' : ''}</span>${auto ? '<button class="btn sm pri" id="updapp">Atualizar agora</button>' : `<a class="btn sm pri" href="${esc(d.url)}">Baixar instalador</a>`}<button class="btn sm" id="updx2">Depois</button>`);
    $('#updx2').onclick = () => bar.style.display = 'none';
    if (auto) $('#updapp').onclick = () => { window.moonDesk.installApp(d.url); showBar('<span>Baixando a versão nova do programa...</span>'); };
    hupd('⟳ Atualizar', () => { if (auto) { window.moonDesk.installApp(d.url); showBar('<span>Baixando a versão nova do programa...</span>'); hupd('⟳ Baixando...', null); } else location.href = d.url; }, 'Versão nova do programa: ' + d.app);
  });
  if (window.moonDesk.onAppProgress) window.moonDesk.onAppProgress(d => { if (d.state === 'instalando') showBar('<span>Instalando... o programa fecha e abre de novo sozinho.</span>'); else if (d.state === 'erro') { showBar(`<span>Não consegui atualizar sozinho (${esc(d.msg || '')}).</span><a class="btn sm pri" href="https://github.com/mlpcaum/moonlight/raw/atualizacao/Moonlight-Setup.exe">Baixar instalador</a><button class="btn sm" id="updx3">Fechar</button>`); $('#updx3').onclick = () => bar.style.display = 'none'; } });
}

// ---------- criador de builds ----------
const BC = (() => {
  let T = null, cur = null, tabNow = 'guild', recDone = false;
  const STN = ['FOR', 'AGI', 'VIT', 'INT', 'DES', 'SOR'];
  const SLOTS = [['Topo', 'Topo'], ['Meio', 'Meio'], ['Baixo', 'Baixo'], ['Armadura', 'Armadura'], ['Arma', 'Arma'], ['Escudo', 'Escudo'], ['Capa', 'Capa'], ['Sapato', 'Sapato'], ['Ac1', 'Acessório'], ['Ac2', 'Acessório']];
  const SN = {Topo: 'Topo', Meio: 'Meio', Baixo: 'Baixo', Armadura: 'Armadura', Arma: 'Arma', Escudo: 'Escudo', Capa: 'Capa', Sapato: 'Sapato', Ac1: 'Acessório 1', Ac2: 'Acessório 2'};
  const REF = new Set(['Topo', 'Armadura', 'Arma', 'Escudo', 'Capa', 'Sapato']);
  const CARDLOC = {Topo: 'Topo', Meio: 'Topo', Baixo: 'Topo', Armadura: 'Armadura', Arma: 'Arma', Escudo: 'Escudo', Capa: 'Capa', Sapato: 'Sapato', Ac1: 'Acessório', Ac2: 'Acessório'};
  const PH = [['early', 'Early'], ['mid', 'Mid'], ['late', 'Late']];
  const BAT = {Staff: 'arma_magica', '2hStaff': 'arma_magica', Book: 'arma_magica', Dagger: 'arma_leve', '1hSword': 'arma_leve', Mace: 'arma_leve', Katar: 'arma_leve', Knuckle: 'arma_leve', Whip: 'arma_leve', Musical: 'arma_leve', '2hSword': 'arma_pesada', '2hAxe': 'arma_pesada', '2hSpear': 'arma_pesada', '1hSpear': 'arma_pesada', '1hAxe': 'arma_pesada', Bow: 'arco', Revolver: 'arma_disparo', Rifle: 'arma_disparo', Shotgun: 'arma_disparo', Gatling: 'arma_disparo', Grenade: 'arma_disparo', Huuma: 'arma_disparo'};
  const baType = (slot, i) => slot === 'Arma' ? BAT[i.st] || 'arma_forjada' : slot === 'Armadura' ? 'armadura' : slot === 'Escudo' ? 'escudo' : slot === 'Capa' || slot === 'Sapato' ? 'sapato_capa' : slot === 'Ac1' || slot === 'Ac2' ? 'acessorio' : null;
  const baProps = (slot, i) => { const t = baType(slot, i); return t && BA && BA.tipos[t] ? BA.tipos[t].props : []; };
  const baTxt = (slot, i, k) => { const p = baProps(slot, i)[k]; return p ? p[1] + ' ' + p[2] : ''; };
  const phEq = (b, ph) => { if (!b.ph) b.ph = {mid: b.eq || {}}; if (!b.ph[ph]) b.ph[ph] = {}; return b.ph[ph]; };
  const mine = () => store.get('mr-mybuilds', []), saveMine = l => store.set('mr-mybuilds', l);
  const guild = () => store.get('mr-gbuilds', []), saveGuild = l => store.set('mr-gbuilds', l);
  const cost = v => Math.floor((v - 1) / 10) + 2;
  const total = (lv, tr) => { let p = tr ? 100 : 48; for (let l = 1; l < lv; l++) p += Math.floor(l / 5) + 3; return p; };
  const spent = st => st.reduce((a, v) => { for (let x = 1; x < v; x++) a += cost(x); return a; }, 0);
  const cls = b => T.cls.find(c => c.n === b.cls) || T.cls[0];
  const fixB = b => { if (!b.ph) { b.ph = {mid: b.eq || {}}; } delete b.eq; return b; };
  const skn = id => T.sk[id] || ('Habilidade ' + id);
  const uidb = () => Math.random().toString(36).slice(2, 10);
  async function load() { if (!T) T = await (await fetch('data/skilltree.json')).json(); }
  const isTwo = i => i && (i.loc || []).includes('Duas mãos');
  function iref(id, size = 24) { const i = IT.get(+id); if (!i) return '<span class="muted">?</span>'; return `<a class="ref bi" href="#item-${i.id}" data-ref="i:${i.id}">${itSp(i, size)}${esc(i.n)}</a>`; }
  function where(id) {
    const i = IT.get(+id); if (!i) return '';
    const q = i.src.find(x => /quest|troca/i.test(x[0])); if (q) return 'Quest: ' + esc(q[1]) + (q[2] ? ' · ' + esc(q[2]) : '');
    const dr = (DROPS.get(i.id) || []).filter(([m]) => natural(m).length).sort((a, b) => (a[0].b - b[0].b) || b[1] - a[1]);
    if (dr.length) { const [m, r] = dr[0]; const mp = natural(m).sort((a, b) => b[1] - a[1])[0]; const w = weak(m)[0]; return `Dropa de <a href="#mob-${m.id}">${esc(m.n)}</a> (${rateTxt(r)})${mp ? ' em ' + esc(mapName(mp[0])) : ''}${w ? ' · fraco a ' + esc(w[0]) : ''}`; }
    const sh = i.src.find(x => x[0] === 'Loja NPC'); if (sh) return 'Loja: ' + esc(sh[1]) + (sh[2] ? ' · ' + esc(sh[2]) : '');
    if (i.src[0]) return esc(i.src[0][0] + ': ' + i.src[0][1]);
    if (i.box.length) return 'Sai de caixa: ' + esc(i.box[0]);
    return '<span class="muted">Sem fonte conhecida</span>';
  }
  // ----- lista -----
  function shell() {
    $('#v-builds').innerHTML = `<div class="wrap"><div style="display:flex;flex-wrap:wrap;gap:12px;align-items:end;justify-content:space-between"><div><h2 class="h2">Builds</h2><p class="lead" style="margin-bottom:0">Monte sua build com atributos, habilidades, equipamentos, refino e cartas, e poste para a guild. Clique em qualquer item ou carta para ver onde dropa.</p></div>
      <button class="btn pri" id="bnew" style="font-size:18px;padding:12px 20px">+ Criar build</button></div>
      <div class="bt bctabs" style="margin:18px 0 14px"><button data-t="guild">Da guild</button><button data-t="mine">Minhas</button><button data-t="rec">Recomendadas</button><button data-t="imp">Importar código</button></div>
      <div id="bmain"></div><div id="brec" hidden></div></div>`;
    $('#bnew').onclick = () => edit(null);
    document.querySelectorAll('.bctabs button').forEach(b => b.onclick = () => tab(b.dataset.t));
  }
  function tab(t) {
    tabNow = t; if (!$('#bmain')) return;
    document.querySelectorAll('.bctabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    $('#brec').hidden = t !== 'rec'; $('#bmain').hidden = t === 'rec';
    if (t === 'rec') { if (!recDone) { recDone = true; renderRecBuilds(); } return; }
    if (t === 'imp') { $('#bmain').innerHTML = `<div class="card"><p class="small muted" style="margin-top:0">Cole aqui o código de uma build que alguém te mandou (no Discord, por exemplo).</p><textarea id="bimp" rows="4" style="width:100%" placeholder="moonlight-build:..."></textarea><p><button class="btn pri" id="bimpgo">Importar</button></p></div>`;
      $('#bimpgo').onclick = () => { try { const raw = $('#bimp').value.trim().replace(/^moonlight-build:/, ''); const b = unpack(JSON.parse(decodeURIComponent(escape(atob(raw))))); b.id = uidb(); b.sh = 0; b.u = SYN.uid; b.by = SYN.nick() || ''; const l = mine(); l.unshift(b); saveMine(l); toast('Build importada para Minhas builds.'); tab('mine'); } catch (e) { toast('Código inválido.'); } }; return; }
    list();
  }
  function card(b) { fixB(b); const c = T.cls.find(x => x.n === b.cls); const we = ['late', 'mid', 'early'].map(p => (b.ph[p] || {}).Arma).find(x => x && x.i); const wep = we && IT.get(+we.i);
    return `<a class="bcard" href="#" data-b="${esc(b.id)}"><div class="bc1"><b>${esc(b.n || 'Sem nome')}</b><span class="chip">${esc(b.cls)}</span></div><div class="small muted">por ${esc(b.by || 'alguém')} · ${b.st.map((v, k) => STN[k] + ' ' + v).join(' · ')}</div>${wep ? `<div class="small" style="margin-top:4px">${itSp(wep, 18)} ${esc(wep.n)}${we.r ? ' +' + we.r : ''} <span class="muted">· ${PH.filter(([p]) => Object.keys(b.ph[p] || {}).length).map(x => x[1]).join(' / ')}</span></div>` : ''}</a>`; }
  function list() {
    const src = tabNow === 'mine' ? mine() : guild().concat(mine().filter(b => b.sh && !guild().some(g => g.id === b.id)));
    const fc = store.get('mr-bcf', ''), fq = store.get('mr-bcq', '');
    const L = src.filter(b => (!fc || b.cls === fc) && (!fq || norm(b.n + ' ' + b.by + ' ' + b.cls).includes(norm(fq)))).sort((a, b) => b.t - a.t);
    $('#bmain').innerHTML = `<div class="filters"><input id="bq" type="search" placeholder="Nome da build ou autor" value="${esc(fq)}"><select id="bcf"><option value="">Todas as classes</option>${T.cls.map(c => `<option ${c.n === fc ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></div>
      <div class="bgrid">${L.map(card).join('') || `<p class="muted">${tabNow === 'mine' ? 'Você ainda não criou nenhuma build. Clique em "Criar build".' : 'Ninguém postou build ainda. Crie a sua e poste para a guild.'}</p>`}</div>`;
    $('#bq').oninput = e => { store.set('mr-bcq', e.target.value); const p = e.target.selectionStart; list(); const q = $('#bq'); q.focus(); q.setSelectionRange(p, p); };
    $('#bcf').onchange = e => { store.set('mr-bcf', e.target.value); list(); };
    document.querySelectorAll('.bcard').forEach(a => a.onclick = e => { e.preventDefault(); const b = src.find(x => x.id === a.dataset.b); if (b) view(b); });
  }
  // ----- ver -----
  function view(b) {
    const c = cls(b); const me = b.u === SYN.uid || mine().some(x => x.id === b.id);
    const tot = total(b.lv, c.tr), sp = spent(b.st);
    fixB(b);
    const phs = PH.filter(([p]) => Object.values(b.ph[p] || {}).some(e => e && e.i) || ((b.pn || {})[p] || '').trim());
    const eqRows = ph => SLOTS.filter(([k]) => (b.ph[ph] || {})[k] && b.ph[ph][k].i).map(([k]) => { const e = b.ph[ph][k]; const it = IT.get(+e.i);
      const bas = (e.ba || []).map(x => it && x >= 0 ? baTxt(k, it, x) : '').filter(Boolean);
      return `<tr><td class="muted small">${SN[k]}</td><td>${e.r ? `<b class="rfn">+${e.r}</b> ` : ''}${iref(e.i)}<div class="small muted">${where(e.i)}</div>${(e.c || []).filter(Boolean).map(cid => `<div class="bcrd">${iref(cid, 18)} <span class="small muted">${where(cid)}</span></div>`).join('')}${bas.length ? `<div class="bba">✦ ${bas.map(esc).join(' · ')}</div>` : ''}${e.nt ? `<div class="bnt">✎ ${esc(e.nt)}</div>` : ''}</td></tr>`; }).join('');
    const skT = c.tiers.map(t => { const on = t[2].filter(x => b.sk[x[0]] > 0); if (!on.length) return ''; return `<div class="small" style="margin:8px 0 4px;color:var(--lav);font-weight:700">${esc(t[0])}</div><div style="display:flex;flex-wrap:wrap;gap:4px">${on.map(x => `<span class="chip">${esc(skn(x[0]))} ${b.sk[x[0]]}</span>`).join('')}</div>`; }).join('');
    openModal(`<div class="bview"><div class="mhead" style="padding:22px 24px 10px"><h2 style="font-size:30px;color:var(--moon)">${esc(b.n || 'Sem nome')}</h2><div class="small muted">${esc(b.cls)}${c.tr ? ' (transclasse)' : ''} · nível ${b.lv} · por ${esc(b.by || 'alguém')}${b.t ? ' · ' + dayTxt(b.t) + ' ' + hhmm(b.t) : ''}</div></div>
      <div style="padding:0 24px 24px">
      ${b.nt ? `<div class="card" style="white-space:pre-wrap;margin-bottom:14px"><b style="color:var(--lav)">Resumo</b><br>${esc(b.nt)}</div>` : ''}
      <h3 class="bh">Atributos</h3><div class="stats6">${b.st.map((v, k) => `<div><b>${v}</b><span>${STN[k]}</span></div>`).join('')}</div><p class="small muted">${sp} de ${tot} pontos usados</p>
      <h3 class="bh">Equipamentos</h3>${phs.length ? `<div class="bctabs bvph">${phs.map(([p, n], k) => `<button data-vp="${p}" class="${k === phs.length - 1 ? 'on' : ''}">${n}</button>`).join('')}</div>${phs.map(([p, n], k) => `<div data-vt="${p}" ${k === phs.length - 1 ? '' : 'hidden'}>${((b.pn || {})[p] || '').trim() ? `<div class="card bpn"><b>Como jogar no ${n}</b><div>${esc(b.pn[p])}</div></div>` : ''}<table class="btab">${eqRows(p)}</table></div>`).join('')}` : '<p class="muted">Sem equipamentos.</p>'}
      <h3 class="bh">Habilidades</h3>${skT || '<p class="muted">Sem habilidades marcadas.</p>'}
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:20px">
        ${me ? '<button class="btn pri" id="bved">Editar</button>' : '<button class="btn pri" id="bvcp">Copiar para minhas builds</button>'}
        ${me ? (b.sh ? '<button class="btn" id="bvun">Tirar da guild</button>' : '<button class="btn" id="bvsh">Postar para a guild</button>') : ''}
        <button class="btn" id="bvcode">Copiar código</button>${me ? '<button class="btn" id="bvdel" style="color:var(--red)">Excluir</button>' : ''}</div></div></div>`);
    document.querySelectorAll('.bvph [data-vp]').forEach(x => x.onclick = () => { document.querySelectorAll('.bvph [data-vp]').forEach(y => y.classList.toggle('on', y === x)); document.querySelectorAll('.bview [data-vt]').forEach(t => t.hidden = t.dataset.vt !== x.dataset.vp); });
    const q = id => document.getElementById(id);
    if (q('bved')) q('bved').onclick = () => { closeModal(); edit(b); };
    if (q('bvcp')) q('bvcp').onclick = () => { const nb = JSON.parse(JSON.stringify(b)); nb.id = uidb(); nb.u = SYN.uid; nb.sh = 0; nb.n = b.n + ' (cópia)'; nb.by = SYN.nick() || ''; const l = mine(); l.unshift(nb); saveMine(l); toast('Copiada para Minhas builds.'); closeModal(); tab('mine'); };
    if (q('bvsh')) q('bvsh').onclick = () => { share(b); closeModal(); };
    if (q('bvun')) q('bvun').onclick = () => { unshare(b); closeModal(); };
    if (q('bvdel')) q('bvdel').onclick = () => { if (!confirmDel(b)) return; closeModal(); };
    q('bvcode').onclick = () => { const code = 'moonlight-build:' + btoa(unescape(encodeURIComponent(JSON.stringify(pack(b))))); navigator.clipboard.writeText(code).then(() => toast('Código copiado. Cole no Discord para quem quiser importar.'), () => toast('Não consegui copiar.')); };
  }
  function confirmDel(b) { const del = $('#bvdel'); if (del.dataset.ok !== '1') { del.dataset.ok = '1'; del.textContent = 'Clique de novo para excluir'; return false; }
    saveMine(mine().filter(x => x.id !== b.id)); if (b.sh) unshare(b, true); toast('Build excluída.'); list(); return true; }
  // ----- compactar para enviar -----
  const pack = b => ({i: b.id, n: b.n, c: b.cls, l: b.lv, s: b.st, k: Object.entries(b.sk).filter(([, v]) => v > 0).map(([id, v]) => [+id, v]), e: (fixB(b), PH.flatMap(([p]) => Object.entries(b.ph[p] || {}).filter(([, e]) => e && e.i).map(([k, e]) => [k, +e.i, e.r || 0, (e.c || []).map(x => +x || 0), p[0], (e.ba || []).map(x => x >= 0 ? x : -1), (e.nt || '').slice(0, 80)]))), t: b.nt || '', pn: {e: ((b.pn || {}).early || '').slice(0, 400), m: ((b.pn || {}).mid || '').slice(0, 400), l: ((b.pn || {}).late || '').slice(0, 400)}});
  function unpack(p) {
    const b = {id: String(p.i || uidb()).slice(0, 12), n: String(p.n || '').slice(0, 40), cls: String(p.c || ''), lv: Math.min(99, Math.max(1, +p.l || 99)), st: (p.s || []).slice(0, 6).map(v => Math.min(99, Math.max(1, +v || 1))), sk: {}, ph: {}, nt: String(p.t || '').slice(0, 500)};
    while (b.st.length < 6) b.st.push(1);
    if (!T.cls.some(c => c.n === b.cls)) throw new Error('classe');
    for (const [id, v] of p.k || []) if (T.sk[id]) b.sk[+id] = Math.min(10, Math.max(0, +v || 0));
    b.ph = {}; delete b.eq; b.pn = {early: String((p.pn || {}).e || '').slice(0, 400), mid: String((p.pn || {}).m || '').slice(0, 400), late: String((p.pn || {}).l || '').slice(0, 400)};
    for (const [k, i, r, c, ph, ba, nt] of p.e || []) { const P = {e: 'early', m: 'mid', l: 'late'}[ph] || 'mid'; if (SN[k] && IT.has(+i)) { b.ph[P] = b.ph[P] || {}; b.ph[P][k] = {i: +i, r: Math.min(10, Math.max(0, +r || 0)), c: (c || []).slice(0, 4).map(x => IT.has(+x) ? +x : 0), ba: (ba || []).slice(0, 3).map(x => Number.isInteger(+x) && +x >= 0 && +x < 30 ? +x : -1), nt: String(nt || '').slice(0, 80)}; } }
    return b;
  }
  async function share(b, quiet) {
    const body = JSON.stringify({k: 'build', u: SYN.uid, by: SYN.nick() || b.by || '', b: pack(b)});
    if (body.length > (window.moonDesk?.synImg ? 3700 : 1990)) { toast('A build ficou grande demais para enviar. Diminua os textos das notas.'); return; }
    const ok = await SYN.post(body); if (ok && !quiet) try { PROF.bump('bld'); } catch (e) {}
    if (!ok) { if (!quiet) toast(window.moonDesk ? 'Não consegui postar agora. Confira a internet.' : 'Postar para a guild funciona no programa da Moonlight para PC.'); return; }
    const l = mine(); const x = l.find(y => y.id === b.id); if (x) { x.sh = 1; x.pt = Date.now(); saveMine(l); }
    if (!quiet) toast('Build postada para a guild.');
    if ($('#bmain')) list();
  }
  async function unshare(b, quiet) {
    await SYN.post(JSON.stringify({k: 'bdel', u: SYN.uid, id: b.id}));
    const l = mine(); const x = l.find(y => y.id === b.id); if (x) { x.sh = 0; saveMine(l); }
    saveGuild(guild().filter(g => g.id !== b.id)); if (!quiet) toast('Build tirada da guild.'); if ($('#bmain')) list();
  }
  async function recv(msg) {
    try { await load(); } catch (e) { return; }
    if (msg.k === 'bdel') { const id = String(msg.id || ''); const g = guild(); const x = g.find(b => b.id === id); if (x && x.u === msg.u) { saveGuild(g.filter(b => b.id !== id)); if ($('#bmain') && tabNow === 'guild') list(); } return; }
    let b; try { b = unpack(msg.b || {}); } catch (e) { return; }
    b.u = msg.u; b.by = String(msg.by || '').replace(/[^\p{L}\p{N} ._\-\[\]()]/gu, '').slice(0, 24); b.t = (msg.time || 0) * 1000 || Date.now();
    if (b.u === SYN.uid) return;
    const g = guild().filter(x => !(x.id === b.id && x.u === b.u)); g.push(b); saveGuild(g.slice(-300));
    if ($('#bmain') && tabNow === 'guild') list();
  }
  function keepAlive() { for (const b of mine()) if (b.sh && Date.now() - (b.pt || 0) > 10 * 3600e3) share(b, true); }
  // ----- editor -----
  async function edit(b0) {
    await load();
    const b = b0 ? JSON.parse(JSON.stringify(b0)) : {id: uidb(), n: '', cls: T.cls[13].n, lv: 99, st: [1, 1, 1, 1, 1, 1], sk: {}, ph: {early: {}, mid: {}, late: {}}, nt: '', by: SYN.nick() || '', u: SYN.uid};
    fixB(b); cur = b; curPh = b0 ? (PH.map(x => x[0]).reverse().find(p => Object.keys(b.ph[p] || {}).length) || 'mid') : 'early';
    $('#bmain').hidden = false; $('#brec').hidden = true; document.querySelectorAll('.bctabs button').forEach(x => x.classList.remove('on'));
    $('#bmain').innerHTML = `<div class="card bed">
      <div class="cg"><label>Nome da build<input id="ben" maxlength="40" value="${esc(b.n)}" placeholder="Ex.: Tyr de grind"></label><label>Classe<select id="becl">${T.cls.map(c => `<option ${c.n === b.cls ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></label><label>Nível de base<input id="belv" type="number" min="1" max="99" value="${b.lv}"></label></div>
      <h3 class="bh">Atributos <span class="small muted" id="bpts"></span></h3><div class="srow" id="best"></div>
      <h3 class="bh">Equipamentos</h3><p class="small muted" style="margin-top:-4px">Monte o equipamento de cada fase (early, mid e late) para mostrar as trocas. Digite para buscar; clique no nome do item para ver onde dropa ou onde fazer a quest.</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px"><div class="bctabs" id="bephs">${PH.map(([p, n]) => `<button data-ph="${p}">${n}</button>`).join('')}</div><button class="btn sm" id="bephcp">Copiar da fase anterior</button></div>
      <label class="small" style="display:grid;gap:4px;font-weight:700;color:var(--dim);margin-bottom:10px"><span id="bepnl">Como jogar nesta fase</span><textarea id="bepn" rows="3" maxlength="400" placeholder="Onde upar, rotação de skills, o que trocar..."></textarea></label><div id="beeq"></div>
      <h3 class="bh">Habilidades</h3><div id="besk"></div>
      <h3 class="bh">Resumo da build (opcional)</h3><textarea id="bent" rows="3" maxlength="500" style="width:100%" placeholder="Para que serve a build, ideia geral...">${esc(b.nt || '')}</textarea>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:16px"><button class="btn pri" id="besv">Salvar</button><button class="btn pri" id="besh">Salvar e postar para a guild</button><button class="btn" id="bex">Cancelar</button></div></div>`;
    $('#ben').oninput = e => b.n = e.target.value; $('#bent').oninput = e => b.nt = e.target.value; 
    $('#belv').oninput = e => { b.lv = Math.min(99, Math.max(1, +e.target.value || 1)); paintSt(); };
    $('#becl').onchange = e => { b.cls = e.target.value; const ok = new Set(cls(b).tiers.flatMap(t => t[2].map(x => x[0]))); for (const id in b.sk) if (!ok.has(+id)) delete b.sk[id]; paintSt(); paintSk(); };
    const saveB = () => { b.n = b.n.trim() || 'Build de ' + b.cls; b.t = Date.now(); const l = mine().filter(x => x.id !== b.id); l.unshift(b); saveMine(l); return b; };
    const byLock = () => { if (SYN.nickLocked()) b.by = SYN.nick(); };
    $('#besv').onclick = () => { byLock(); saveB(); if (b.sh) share(b, true); toast('Build salva.'); tab('mine'); view(b); };
    $('#besh').onclick = async () => { byLock(); saveB(); await share(b); tab('guild'); };
    $('#bex').onclick = () => tab(tabNow);
    b.pn = b.pn || {early: '', mid: '', late: ''};
    const phUI = () => { document.querySelectorAll('#bephs [data-ph]').forEach(x => x.classList.toggle('on', x.dataset.ph === curPh)); $('#bepnl').textContent = 'Como jogar no ' + PH.find(p => p[0] === curPh)[1]; $('#bepn').value = b.pn[curPh] || ''; };
    $('#bepn').oninput = e => { b.pn[curPh] = e.target.value.slice(0, 400); };
    document.querySelectorAll('#bephs [data-ph]').forEach(x => x.onclick = () => { curPh = x.dataset.ph; const k = PH.findIndex(p => p[0] === curPh); if (k > 0 && !Object.keys(b.ph[curPh] || {}).length && Object.keys(b.ph[PH[k - 1][0]] || {}).length) { b.ph[curPh] = JSON.parse(JSON.stringify(b.ph[PH[k - 1][0]])); toast('Comecei com o equipamento do ' + PH[k - 1][1] + '. Troque só o que muda.'); } phUI(); paintEq(); });
    $('#bephcp').onclick = () => { const k = PH.findIndex(p => p[0] === curPh); if (k <= 0) { toast('Early é a primeira fase.'); return; } b.ph[curPh] = JSON.parse(JSON.stringify(b.ph[PH[k - 1][0]] || {})); paintEq(); toast('Copiado do ' + PH[k - 1][1] + '. Agora troque só o que muda.'); };
    phUI(); paintSt(); paintEq(); paintSk(); scrollTo(0, $('#bmain').offsetTop - 140);
  }
  function paintSt() {
    const b = cur, c = cls(b), tot = total(b.lv, c.tr), sp = spent(b.st), left = tot - sp;
    $('#bpts').innerHTML = `· <b style="color:${left < 0 ? 'var(--red)' : 'var(--moon)'}">${left}</b> pontos livres de ${tot}${c.tr ? ' (transclasse)' : ''}`;
    $('#best').innerHTML = STN.map((n, k) => `<div class="sbox"><b>${n}</b><div class="sctl"><button data-s="${k}" data-d="-10">«</button><button data-s="${k}" data-d="-1">–</button><input data-s="${k}" type="number" min="1" max="99" value="${b.st[k]}"><button data-s="${k}" data-d="1">+</button><button data-s="${k}" data-d="10">»</button></div><span class="small muted">próximo: ${b.st[k] < 99 ? cost(b.st[k]) : '-'} pts</span></div>`).join('');
    const setV = (k, v) => { b.st[k] = Math.min(99, Math.max(1, v)); paintSt(); };
    $('#best').querySelectorAll('button').forEach(x => x.onclick = () => { const k = +x.dataset.s, d = +x.dataset.d; if (d > 0) { let v = b.st[k]; for (let i = 0; i < d && v < 99; i++) { const free = total(b.lv, c.tr) - spent(b.st.map((y, j) => j === k ? v : y)); if (cost(v) > free) break; v++; } setV(k, v); } else setV(k, b.st[k] + d); });
    $('#best').querySelectorAll('input').forEach(x => x.onchange = () => setV(+x.dataset.s, +x.value || 1));
  }
  function picker(el, items, onPick, ph) {
    el.innerHTML = `<input placeholder="${esc(ph)}" autocomplete="off"><div class="psug" hidden></div>`;
    const inp = el.querySelector('input'), box = el.querySelector('.psug'); let L = [], k = 0;
    const draw = () => { const t = norm(inp.value.trim()); if (t.length < 2 && !/^\d+$/.test(t)) { box.hidden = true; return; }
      L = items().filter(i => norm(i.n).includes(t) || String(i.id) === t).sort((a, c) => (norm(a.n).startsWith(t) ? 0 : 1) - (norm(c.n).startsWith(t) ? 0 : 1) || a.n.length - c.n.length).slice(0, 10); k = 0;
      box.innerHTML = L.map((i, j) => `<div class="cs${j ? '' : ' on'}" data-j="${j}">${itSp(i, 24)}<span class="n">${esc(i.n)}</span><span class="ty">${i.sl ? i.sl + ' slot' + (i.sl > 1 ? 's' : '') : ''}</span></div>`).join('') || '<div class="cs muted">Nada encontrado</div>'; box.hidden = false;
      box.querySelectorAll('[data-j]').forEach(d => d.onmousedown = e => { e.preventDefault(); onPick(L[+d.dataset.j]); }); };
    inp.oninput = draw; inp.onfocus = draw; inp.onblur = () => setTimeout(() => box.hidden = true, 150);
    inp.onkeydown = e => { if (box.hidden || !L.length) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); k = (k + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; box.querySelectorAll('[data-j]').forEach((d, j) => d.classList.toggle('on', j === k)); } else if (e.key === 'Enter') { e.preventDefault(); onPick(L[k]); } };
  }
  let EQL = null, curPh = 'early';
  const eqFor = slot => { if (!EQL) EQL = ITEMS.filter(i => (i.t === 'Equipamento' || i.t === 'Arma') && (i.loc || []).length);
    const loc = SLOTS.find(s => s[0] === slot)[1]; return EQL.filter(i => slot === 'Arma' ? i.loc.includes('Arma') || i.loc.includes('Duas mãos') : locMatch(i, loc)); };
  const cardsFor = slot => ITEMS.filter(i => i.t === 'Carta' && (i.loc || []).includes(CARDLOC[slot]));
  function paintEq() {
    const b = cur, E = phEq(b, curPh); const box = $('#beeq'); const two = isTwo(IT.get(+(E.Arma || {}).i));
    const top = IT.get(+(E.Topo || {}).i), mid = IT.get(+(E.Meio || {}).i);
    const busy = {Escudo: two ? 'Arma de duas mãos' : '', Meio: top && top.loc.includes('Meio') ? 'Ocupado pelo item do topo' : '', Baixo: (top && top.loc.includes('Baixo')) || (mid && mid.loc.includes('Baixo')) ? 'Ocupado por outro chapéu' : ''};
    box.innerHTML = SLOTS.map(([k]) => { const e = E[k]; const i = e && IT.get(+e.i);
      if (busy[k]) return `<div class="eqr"><span class="eqs">${SN[k]}</span><span class="muted small">${busy[k]}</span></div>`;
      if (!i) return `<div class="eqr"><span class="eqs">${SN[k]}</span><div class="pick" data-pk="${k}"></div></div>`;
      return `<div class="eqr"><span class="eqs">${SN[k]}</span><div class="eqi">${REF.has(k) ? `<select data-rf="${k}">${Array.from({length: 11}, (_, r) => `<option value="${r}" ${r === (e.r || 0) ? 'selected' : ''}>+${r}</option>`).join('')}</select>` : ''}${iref(i.id)}<button class="btn sm" data-rm="${k}">Trocar</button>
        <div class="small muted" style="flex-basis:100%">${where(i.id)}</div>
        ${baProps(k, i).length ? `<div class="crow"><span class="small" style="color:var(--lav);font-weight:700">Bônus aleatórios / encantamento:</span>${[0, 1, 2].map(n => `<select data-ba="${k}:${n}"><option value="-1">Slot ${n + 1}: nenhum</option>${baProps(k, i).map((p, pi) => p[0] === 'Slot ' + (n + 1) || !/^Slot \d/.test(p[0]) ? `<option value="${pi}" ${(e.ba || [])[n] === pi ? 'selected' : ''}>${esc(p[1] + ' ' + p[2])}</option>` : '').join('')}</select>`).join('')}</div>` : ''}
        <div class="crow"><input data-nt="${k}" maxlength="80" placeholder="Nota: preferência de encantamento, troca, etc. (ex.: BG FOR +3)" value="${esc(e.nt || '')}" style="flex:1;max-width:520px"></div>
        ${Array.from({length: Math.min(4, +i.sl || 0)}, (_, s) => { const cid = (e.c || [])[s]; return `<div class="crow">${cid ? `${iref(cid, 18)} <button class="lnk" data-cr="${k}:${s}">remover</button> <span class="small muted">${where(cid)}</span>` : `<div class="pick" data-pc="${k}:${s}"></div>`}</div>`; }).join('')}</div></div>`; }).join('');
    box.querySelectorAll('[data-pk]').forEach(el => { const k = el.dataset.pk; picker(el, () => eqFor(k), i => { E[k] = {i: i.id, r: 0, c: []}; if (k === 'Arma' && isTwo(i)) delete E.Escudo; paintEq(); }, 'Buscar item para ' + SN[k]); });
    box.querySelectorAll('[data-pc]').forEach(el => { const [k, s] = el.dataset.pc.split(':'); picker(el, () => cardsFor(k), i => { const e = E[k]; e.c = e.c || []; e.c[+s] = i.id; paintEq(); }, 'Carta (slot ' + (+s + 1) + ')'); });
    box.querySelectorAll('[data-rf]').forEach(el => el.onchange = () => { E[el.dataset.rf].r = +el.value; });
    box.querySelectorAll('[data-ba]').forEach(el => el.onchange = () => { const [k, n] = el.dataset.ba.split(':'); const e = E[k]; e.ba = e.ba || [-1, -1, -1]; e.ba[+n] = +el.value; });
    box.querySelectorAll('[data-nt]').forEach(el => el.oninput = () => { E[el.dataset.nt].nt = el.value.slice(0, 80); });
    box.querySelectorAll('[data-rm]').forEach(el => el.onclick = () => { delete E[el.dataset.rm]; paintEq(); });
    box.querySelectorAll('[data-cr]').forEach(el => el.onclick = () => { const [k, s] = el.dataset.cr.split(':'); E[k].c[+s] = 0; paintEq(); });
  }
  function paintSk() {
    const b = cur, c = cls(b); const all = c.tiers.flatMap(t => t[2]); const by = new Map(all.map(x => [x[0], x]));
    const raise = (id, lv) => { const x = by.get(id); if (!x) return; b.sk[id] = Math.max(b.sk[id] || 0, lv); for (const [rid, rl] of x[2]) raise(rid, rl); };
    const fix = () => { let ch = true; while (ch) { ch = false; for (const x of all) if ((b.sk[x[0]] || 0) > 0 && x[2].some(([rid, rl]) => (b.sk[rid] || 0) < rl)) { b.sk[x[0]] = 0; ch = true; } } };
    $('#besk').innerHTML = c.tiers.map((t, ti) => { const used = t[2].reduce((a, x) => a + (b.sk[x[0]] || 0), 0) - (ti === 0 ? 0 : 0);
      return `<div class="sktier"><div class="skh"><b>${esc(t[0])}</b><span class="${used > t[1] ? 'bad' : ''}">${used} / ${t[1]} pontos</span></div><div class="skg">${t[2].map(x => { const lv = b.sk[x[0]] || 0; const reqs = x[2].map(([rid, rl]) => skn(rid) + ' ' + rl).join(', ');
        return `<label class="sk${lv ? ' on' : ''}" title="${reqs ? 'Precisa: ' + esc(reqs) : ''}"><span>${esc(skn(x[0]))}</span><select data-sk="${x[0]}">${Array.from({length: x[1] + 1}, (_, l) => `<option value="${l}" ${l === lv ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`; }).join('')}</div></div>`; }).join('');
    $('#besk').querySelectorAll('[data-sk]').forEach(el => el.onchange = () => { const id = +el.dataset.sk, lv = +el.value; if (lv > 0) raise(id, lv); b.sk[id] = lv; fix(); paintSk(); });
  }
  RENDER.builds = async () => {
    shell(); $('#bmain').innerHTML = '<p class="muted">Carregando...</p>';
    try { await load(); } catch (e) { $('#bmain').innerHTML = '<p class="muted">Não consegui carregar as habilidades.</p>'; return; }
    tab(curClass ? 'rec' : tabNow); if (curClass) pickClass(curClass);
  };
  setTimeout(keepAlive, 20000); setInterval(keepAlive, 3600e3);
  return {recv, tab, edit};
})();
window.BC = BC;

// ---------- timers compartilhados da guild (ntfy.sh, guarda 12h) ----------
// ---------- Firebase (chat, timers, builds, online e perfis sem limite diário) ----------
const FB = (() => {
  const CFG = {apiKey: 'AIzaSyAiw5ySo84S4-DunoEMij0Jzu_XUHpwC40', authDomain: 'moonlight-guild.firebaseapp.com', databaseURL: 'https://moonlight-guild-default-rtdb.firebaseio.com', projectId: 'moonlight-guild', storageBucket: 'moonlight-guild.firebasestorage.app', messagingSenderId: '170091028828', appId: '1:170091028828:web:5648e2c4bf8d4c1c46e199'};
  let ready = null, db = null, auid = null;
  const TS = () => firebase.database.ServerValue.TIMESTAMP;
  function init() {
    if (ready) return ready;
    if (!window.moonDesk || !window.firebase || !firebase.database) return (ready = Promise.resolve(false));
    ready = (async () => {
      try {
        if (!firebase.apps.length) firebase.initializeApp(CFG);
        const au = firebase.auth();
        const u = await new Promise(res => { const off = au.onAuthStateChanged(x => { off(); res(x); }); });
        auid = (u || (await au.signInAnonymously()).user).uid; db = firebase.database();
        setTimeout(clean, 30000 + Math.random() * 60000);
        return true;
      } catch (e) { console.error('firebase', e); return false; }
    })();
    return ready;
  }
  async function post(topic, body) { if (!(await init())) return false; try { await db.ref('q/' + topic).push({b: body, t: TS(), a: auid}); return true; } catch (e) { console.warn('fb post', e); return false; } }
  function listen(topic, cb) { init().then(ok => { if (!ok) return; db.ref('q/' + topic).orderByChild('t').startAt(Date.now() - 12 * 3600e3).on('child_added', s => { const v = s.val() || {}; if (typeof v.b === 'string') cb({id: 'f' + s.key, time: Math.floor((v.t || Date.now()) / 1000), message: v.b}); }); }); }
  async function setKey(path, k, body, presence) {
    if (!(await init())) return false;
    try { const r = db.ref(path + '/' + k); if (presence) await r.onDisconnect().remove(); await r.set({b: body, t: TS(), a: auid}); return true; } catch (e) { console.warn('fb set', e); return false; }
  }
  async function delKey(path, k) { if (!(await init())) return; try { await db.ref(path + '/' + k).remove(); } catch (e) {} }
  function listenKeys(path, onSet, onDel) { init().then(ok => { if (!ok) return; const r = db.ref(path); const f = s => { const v = s.val() || {}; if (typeof v.b === 'string') onSet(s.key, v); }; r.on('child_added', f); r.on('child_changed', f); if (onDel) r.on('child_removed', s => onDel(s.key)); }); }
  async function clean() { try { const s = await db.ref('q/m').orderByChild('t').endAt(Date.now() - 12.5 * 3600e3).limitToFirst(60).once('value'); const up = {}; s.forEach(c => { up[c.key] = null; }); if (Object.keys(up).length) await db.ref('q/m').update(up); } catch (e) {} }
  return {init, post, listen, setKey, delKey, listenKeys, on: () => !!window.moonDesk && !!window.firebase};
})();

const SYN = (() => {
  const TOPIC = 'moonlight-guild-d8340048c635e535', URL0 = 'https://ntfy.sh/' + TOPIC;
  const uid = store.get('mr-uid', null) || (() => { const u = Math.random().toString(36).slice(2, 10); store.set('mr-uid', u); return u; })();
  const cfg = () => store.get('mr-sync', {on: true, nick: ''});
  const seen = new Set(store.get('mr-synseen', []));
  const boot0 = Date.now();
  let es = null, status = 'desligado';
  const setSt = t => { status = t; const el = document.getElementById('synst'); if (el) el.textContent = t; };
  const same = (a, b) => a.id === b.id && a.map === b.map;
  function apply(msg) {
    if (!msg || seen.has(msg.mid)) return; seen.add(msg.mid); store.set('mr-synseen', [...seen].slice(-300));
    if (msg.k === 'chat') { CHAT.recv(msg); return; }
    if (msg.k === 'react') { CHAT.react(msg); return; }
    if (msg.k === 'build' || msg.k === 'bdel') { BC.recv(msg); return; }
    const d0 = msg.d; if (!d0 || typeof d0 !== 'object') return;
    const m = MB.get(+d0.id); if (!m || !m.b) return;
    const spot = natural(m).find(x => x[0] === d0.map); if (!spot) return;
    const now = Date.now(), t = +d0.t;
    if (!Number.isFinite(t) || t > now + 120000 || t < now - 12 * 3600e3) return;
    const d = {id: m.id, map: spot[0], t, r: Math.min(1440, Math.max(1, Math.round(+d0.r) || spot[2] || 10)), by: String(d0.by || '').replace(/[^\p{L}\p{N} ._\-\[\]()]/gu, '').slice(0, 24)};
    if (msg.k === 'kill') { const recent = (window._synRate = (window._synRate || []).filter(x => now - x < 60000)); if (recent.length > 20) return; recent.push(now); }
    if (msg.k === 'kill') {
      const cur = TIMERS.find(t => same(t, d));
      if (cur && cur.t >= d.t) return;
      TIMERS = TIMERS.filter(t => !same(t, d)); TIMERS.push({id: d.id, map: d.map, t: d.t, r: d.r || 60, by: d.by || '', me: msg.u === uid ? 1 : 0}); saveT();
      if (msg.u !== uid && msg.time * 1000 > boot0 - 5000) {
        const txt = `${d.by || 'Alguém da guild'} marcou ${m.n} em ${mapName(d.map)}: nasce às ${hhmm(d.t + (d.r || 60) * 60000)}.`;
        toast(txt); if (window.moonDesk) window.moonDesk.notify(txt);
      }
    } else if (msg.k === 'del') {
      const n = TIMERS.length; TIMERS = TIMERS.filter(t => !(same(t, d) && Math.abs(t.t - d.t) < 1000)); if (TIMERS.length !== n) saveT();
    }
    if (typeof paintTimers === 'function') paintTimers(); popPush();
  }
  let synBound = false, failT = 0;
  const DESK = !!window.moonDesk, NEW = !!(window.moonDesk && window.moonDesk.synStart);
  function onMsgs(list) { for (const x of list) { try {
    let raw = x.message || ''; let att = null;
    if (raw.startsWith('mlimg:')) { raw = decodeURIComponent(escape(atob(raw.slice(6)))); att = x.attachment && /^https:\/\/ntfy\.sh\/file\/[A-Za-z0-9_.\-]+$/.test(x.attachment.url) ? x.attachment.url : null; if (!att) continue; }
    const b = JSON.parse(raw); if (att) { if (b.k !== 'chat') continue; b.img = att; b.imgExp = (x.attachment.expires || 0) * 1000; }
    apply({...b, mid: x.id, time: x.time}); } catch (er) {} } }
  function connect() {
    if (es) { es.close(); es = null; }
    if (NEW) window.moonDesk.synStop();
    if (!cfg().on) { setSt('Compartilhamento desligado. Seus timers ficam só neste computador.'); return; }
    if (!DESK) { setSt('Os timers da guild funcionam no programa da Moonlight para PC. Aqui no navegador eles ficam só para você.'); return; }
    setSt('Conectando...');
    if (NEW) {
      if (!synBound) { synBound = true; window.moonDesk.onSyn(d => { if (!d.ok) { setSt('Sem conexão com a guild agora. Tentando de novo...'); return; } setSt('Conectado: os timers que alguém da guild marcar aparecem aqui.'); onMsgs(d.msgs || []); }); }
      window.moonDesk.synStart(URL0); if (!window._fbm) { window._fbm = 1; FB.listen('m', x => onMsgs([x])); }
      try { es = new EventSource(URL0 + '/sse?since=12h'); es.onmessage = e => { try { const x = JSON.parse(e.data); if (x.event === 'message') onMsgs([x]); } catch (er) {} }; } catch (er) {}
      return;
    }
    es = new EventSource(URL0 + '/sse?since=12h');
    es.onopen = () => setSt('Recebendo os timers da guild. Para enviar os seus, instale o programa 1.8.');
    es.onerror = () => setSt('Sem conexão com a guild agora. Tentando de novo...');
    es.onmessage = e => { try { const x = JSON.parse(e.data); if (x.event !== 'message') return; onMsgs([x]); } catch (er) {} };
  }
  async function send(k, t) {
    if (!cfg().on || !DESK) return;
    const body = JSON.stringify({k, u: uid, d: {id: t.id, map: t.map, t: t.t, r: t.r, by: t.by || cfg().nick || ''}});
    let ok = false;
    if (FB.on()) ok = await FB.post('m', body);
    if (!ok && window.moonDesk.synPost) ok = await window.moonDesk.synPost(URL0, body);
    else { try { ok = (await fetch(URL0, {method: 'POST', body})).ok; } catch (e) { ok = false; } }
    if (!ok && Date.now() - failT > 30000) { failT = Date.now(); toast(window.moonDesk.synPost ? 'Não consegui enviar o timer para a guild agora. Confira a internet.' : 'Para enviar timers para a guild, instale o programa 1.8 (aparece o aviso "Baixar instalador").'); }
  }
  function bindUI() {
    const on = document.getElementById('synon'), nk = document.getElementById('synnick'); if (!on || on.dataset.b) return; on.dataset.b = 1;
    const c = cfg(); on.checked = c.on; nk.value = c.nick || '';
    on.onchange = () => { const c = cfg(); c.on = on.checked; store.set('mr-sync', c); connect(); };
    nk.oninput = () => SYN.setNick(nk.value.trim().slice(0, 24));
    if (status !== 'desligado') setSt(status);
  }
  const postImg = async (b64, body) => { if (!DESK || !window.moonDesk.synImg) return false; return window.moonDesk.synImg(URL0, b64, 'mlimg:' + btoa(unescape(encodeURIComponent(body)))); };
  const postTo = async (url, body) => { if (!DESK) return false; if (window.moonDesk.synPost) return window.moonDesk.synPost(url, body); try { return (await fetch(url, {method: 'POST', body})).ok; } catch (e) { return false; } };
  return {uid, postImg, postTo, URL0, post: async body => { if (!DESK) return false; if (FB.on() && await FB.post('m', body)) return true; if (window.moonDesk.synPost) return window.moonDesk.synPost(URL0, body); try { return (await fetch(URL0, {method: 'POST', body})).ok; } catch (e) { return false; } }, connect, send, bindUI, nick: () => { const d = store.get('mr-id', null); const dn = d && d.user && (d.user.global_name || d.user.username); return dn ? String(dn).slice(0, 24) : (window.moonDesk ? '' : cfg().nick); }, nickLocked: () => { const d = store.get('mr-id', null); return !!(d && d.user); }, setNick: (n, force) => { if (!force && SYN.nickLocked()) return; const c = cfg(); c.nick = n; store.set('mr-sync', c); for (const id of ['synnick', 'chatnick', 'hnick', 'knick']) { const el = document.getElementById(id); if (el && el !== document.activeElement) el.value = n; } if (window.moonDesk?.ovPush) window.moonDesk.ovPush({t: 'nick', nick: n}); const hn = document.getElementById('hnick'); if (hn) hn.parentElement.classList.toggle('need', !n); clearTimeout(window._nkT); window._nkT = setTimeout(() => { try { PRES.hbNow(); PRES.paint(); } catch (e) {} }, 2500); }};
})();

// ---------- identidade verificada pelo Discord ----------
const ID = (() => {
  const CLIENT = '1585007631217725652';
  const te = new TextEncoder();
  const b64 = u8 => btoa(String.fromCharCode(...new Uint8Array(u8))), ub64 = s2 => Uint8Array.from(atob(s2), c => c.charCodeAt(0));
  const b64u = u8 => b64(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), ub64u = s2 => ub64(s2.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s2.length + 3) % 4));
  let KP = null; const VER = {}; let JWKS = null; const listeners = [];
  async function keys() {
    if (KP) return KP; const k = store.get('mr-idk', null);
    if (k) { KP = {priv: await crypto.subtle.importKey('jwk', k.priv, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']), pub: k.pub}; return KP; }
    const g = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
    const pub = b64(await crypto.subtle.exportKey('raw', g.publicKey)); store.set('mr-idk', {priv: await crypto.subtle.exportKey('jwk', g.privateKey), pub});
    KP = {priv: g.privateKey, pub}; return KP;
  }
  const nonceOf = async pub => b64u(await crypto.subtle.digest('SHA-256', te.encode('moonlight:' + pub)));
  const me = () => store.get('mr-id', null);
  const label = u => (u && (u.global_name || u.username)) || '';
  let LASTWHY = null;
  async function verifyJwt(jwt, pub) {
    const why = {}; LASTWHY = why;
    try {
      const [h, p, sg] = String(jwt).split('.'); const hd = JSON.parse(new TextDecoder().decode(ub64u(h))); const c = JSON.parse(new TextDecoder().decode(ub64u(p)));
      why.alg = hd.alg; why.kid = hd.kid; why.campos = Object.keys(c); why.aud = c.aud; why.nonce_veio = !!c.nonce;
      if (window.moonDesk?.discordVerify) {
        const r = await window.moonDesk.discordVerify(jwt); Object.assign(why, (r && r.why) || {});
        if (!r || !r.ok) { if (!why.parou) why.parou = 'assinatura não confere'; return null; }
      } else {
        if (!JWKS && window.moonDesk?.discordKeys) JWKS = await window.moonDesk.discordKeys();
        if (!JWKS) { why.parou = 'não baixou as chaves do Discord'; return null; }
        const ks = Array.isArray(JWKS) ? JWKS : (JWKS.keys || []); why.chaves = ks.map(k => (k.kty || '?') + '/' + (k.alg || '?') + '/' + (k.kid || '?'));
        const jwk = ks.find(k => k.kid === hd.kid) || ks.find(k => !k.alg || k.alg === hd.alg) || ks[0]; if (!jwk) { why.parou = 'nenhuma chave'; return null; }
        let ok;
        if (jwk.kty === 'EC' || /^ES/.test(hd.alg)) {
          const key = await crypto.subtle.importKey('jwk', {kty: 'EC', crv: jwk.crv || 'P-256', x: jwk.x, y: jwk.y, ext: true}, {name: 'ECDSA', namedCurve: jwk.crv || 'P-256'}, false, ['verify']);
          ok = await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, key, ub64u(sg), te.encode(h + '.' + p));
        } else if (jwk.kty === 'OKP' || hd.alg === 'EdDSA') {
          const key = await crypto.subtle.importKey('jwk', {kty: 'OKP', crv: 'Ed25519', x: jwk.x, ext: true}, {name: 'Ed25519'}, false, ['verify']);
          ok = await crypto.subtle.verify({name: 'Ed25519'}, key, ub64u(sg), te.encode(h + '.' + p));
        } else {
          const key = await crypto.subtle.importKey('jwk', {kty: 'RSA', n: jwk.n, e: jwk.e, ext: true}, {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['verify']);
          ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, ub64u(sg), te.encode(h + '.' + p));
        }
        if (!ok) { why.parou = 'assinatura não confere'; return null; }
      }
      const aud = Array.isArray(c.aud) ? c.aud : [c.aud]; if (!aud.map(String).includes(CLIENT)) { why.parou = 'aud diferente'; return null; }
      if (c.nonce !== await nonceOf(pub)) { why.parou = c.nonce ? 'nonce diferente' : 'Discord não devolveu o nonce'; return null; }
      why.parou = 'ok'; return c;
    } catch (e) { why.parou = 'erro: ' + (e && e.message || e); return null; }
  }
  async function login() {
    if (!window.moonDesk?.discordLogin) { toast('Entrar com Discord precisa do programa atualizado. Clique em Atualizar e reinicie.'); return; }
    const k = await keys(); const r = await window.moonDesk.discordLogin(await nonceOf(k.pub));
    if (!r || r.error) { toast('Não deu para entrar com o Discord: ' + ((r && r.error) || 'erro')); return; }
    const claims = r.id_token ? await verifyJwt(r.id_token, k.pub) : null;
    store.set('mr-id', {jwt: r.id_token || null, user: r.user, pub: k.pub, claims: claims || null, at: r.at || '', rt: r.rt || '', exp: r.exp || 0});
    if (label(r.user)) SYN.setNick(label(r.user).slice(0, 24), true);
    VER[SYN.uid] = null; await seen(SYN.uid, pubObj()); try { PRES.hbNow(); } catch (e) {}
    paintBtn(); try { PROF.onLogin(); } catch (e) {}
    if (claims) { toast('Conta do Discord verificada ✔ Bem-vindo, ' + label(r.user) + '.'); return; }
    openModal(`<div style="padding:48px 24px 24px;max-width:520px"><h2 style="color:var(--moon);margin:0 0 8px">${claims ? '✔ Conta verificada' : 'Conectado ao Discord'}</h2>
      <p>Você entrou como <b>${esc(label(r.user))}</b> (@${esc(r.user.username || '')}).</p>
      <p class="small muted">${claims ? 'O Discord assinou a sua identidade. Suas mensagens no chat saem com o selo ✔ e ninguém consegue se passar por você.' : 'O Discord não entregou a identidade assinada, então o selo ✔ ainda não fica ativo. O seu nome do Discord foi colocado no nick.'}</p>
      <details class="small muted"><summary>Detalhes técnicos</summary><pre style="white-space:pre-wrap;font-size:11px">${esc(JSON.stringify({id_token: !!r.id_token, scope: r.scope, verificacao: LASTWHY, nome_na_assinatura: claims ? (claims.preferred_username || claims.name || claims.global_name || claims.username || null) : null}, null, 1))}</pre></details></div>`);
    paintBtn();
  }
  function logout() { store.set('mr-id', null); lockInputs(); try { PROF.gate(); PROF.chip(); } catch (e) {} delete VER[SYN.uid]; paintBtn(); toast('Você saiu da conta do Discord.'); try { PRES.hbNow(); } catch (e) {} }
  const pubObj = () => { const m = me(); return m && m.jwt ? {jwt: m.jwt, pub: m.pub, user: m.user} : null; };
  async function seen(u, o) {
    if (!u || !o || !o.jwt || !o.pub) return; if (VER[u] && VER[u].jwt === o.jwt) return;
    const c = await verifyJwt(o.jwt, o.pub); if (!c) { VER[u] = {ok: false, jwt: o.jwt}; return; }
    const signed = c.preferred_username || c.name || c.global_name || c.username || '';
    VER[u] = {ok: true, jwt: o.jwt, pub: o.pub, sub: c.sub, name: signed || label(o.user), nameSigned: !!signed, avatar: o.user && o.user.avatar};
    listeners.forEach(f => { try { f(u); } catch (e) {} });
  }
  async function sign(str) { const k = await keys(); if (!me() || !me().jwt) return ''; return b64(await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, k.priv, te.encode(str))); }
  async function check(u, str, sig) {
    const v = VER[u]; if (!sig || !v || !v.ok) return null;
    try { const key = await crypto.subtle.importKey('raw', ub64(v.pub), {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify']); return await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, key, ub64(sig), te.encode(str)); } catch (e) { return false; }
  }
  const NICKIDS = ['synnick', 'chatnick', 'hnick', 'knick', 'beby'];
  function lockInputs() {
    const lk = SYN.nickLocked(), n = SYN.nick() || '';
    for (const id of NICKIDS) { const el = document.getElementById(id); if (!el) continue; el.readOnly = lk; el.classList.toggle('nlock', lk); if (lk) { el.value = n; el.title = 'Nick do Discord. Para trocar, saia da conta pelo botão do Discord no topo.'; } }
    const hn = $('#hnick'); if (hn) hn.parentElement.classList.toggle('need', !n);
    if (window.moonDesk?.ovPush) window.moonDesk.ovPush({t: 'nick', nick: n, lock: lk});
  }
  document.addEventListener('focusin', e => { if (SYN.nickLocked() && NICKIDS.includes(e.target.id)) lockInputs(); });
  new MutationObserver(() => { if (SYN.nickLocked() && NICKIDS.some(id => { const el = document.getElementById(id); return el && !el.readOnly; })) lockInputs(); }).observe(document.body, {childList: true, subtree: true});
  function paintBtn() {
    lockInputs();
    const b = $('#hdisc'); if (!b) return; const m = me();
    b.classList.toggle('on', !!m); b.innerHTML = m ? `<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M20 4.5A18 18 0 0 0 15.6 3l-.2.4a16 16 0 0 1 4 1.6 14 14 0 0 0-11-.1 15 15 0 0 1 4.2-1.6L12.4 3A18 18 0 0 0 8 4.5C5 9 4.2 13.3 4.6 17.6a18 18 0 0 0 5.4 2.7l.7-1.1a11 11 0 0 1-1.8-.9l.4-.3a12.7 12.7 0 0 0 11 0l.4.3a11 11 0 0 1-1.8.9l.7 1.1a18 18 0 0 0 5.4-2.7c.5-5-.8-9.3-3.4-13.1zM9.7 15c-1 0-1.8-1-1.8-2.1s.8-2.1 1.8-2.1 1.8 1 1.8 2.1-.8 2.1-1.8 2.1zm4.6 0c-1 0-1.8-1-1.8-2.1s.8-2.1 1.8-2.1 1.8 1 1.8 2.1-.8 2.1-1.8 2.1z"/></svg>${m.jwt ? '✔' : ''}` : '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M20 4.5A18 18 0 0 0 15.6 3l-.2.4a16 16 0 0 1 4 1.6 14 14 0 0 0-11-.1 15 15 0 0 1 4.2-1.6L12.4 3A18 18 0 0 0 8 4.5C5 9 4.2 13.3 4.6 17.6a18 18 0 0 0 5.4 2.7l.7-1.1a11 11 0 0 1-1.8-.9l.4-.3a12.7 12.7 0 0 0 11 0l.4.3a11 11 0 0 1-1.8.9l.7 1.1a18 18 0 0 0 5.4-2.7c.5-5-.8-9.3-3.4-13.1zM9.7 15c-1 0-1.8-1-1.8-2.1s.8-2.1 1.8-2.1 1.8 1 1.8 2.1-.8 2.1-1.8 2.1zm4.6 0c-1 0-1.8-1-1.8-2.1s.8-2.1 1.8-2.1 1.8 1 1.8 2.1-.8 2.1-1.8 2.1z"/></svg>';
    b.title = m ? `Conectado ao Discord como ${label(m.user)}${m.jwt ? ' (verificado)' : ''}. Clique para sair.` : 'Entrar com Discord (verifica que você é você)';
    b.onclick = () => m ? logout() : login();
  }
  let lastRef = 0;
  async function refresh(manual) {
    const m = me(); if (!m || !window.moonDesk) return;
    if (!m.at || !window.moonDesk.discordMe) { if (manual) login(); return; }
    if (!manual && Date.now() - lastRef < 120000) return; lastRef = Date.now();
    const r = await window.moonDesk.discordMe(m.at, m.rt); const cur = me(); if (!cur) return;
    if (!r || r.error) { if (manual) { if (r && r.expired) login(); else toast('Não consegui falar com o Discord agora.'); } return; }
    const old = label(cur.user) + '|' + (cur.user.avatar || ''); cur.user = {...cur.user, ...r.user}; if (r.at) { cur.at = r.at; cur.rt = r.rt; cur.exp = r.exp; } store.set('mr-id', cur);
    if (old !== label(cur.user) + '|' + (cur.user.avatar || '')) { SYN.setNick(label(cur.user).slice(0, 24), true); lockInputs(); try { PROF.chip(); PROF.publish(); PRES.hbNow(); } catch (e) {} if (manual) toast('Nome e foto atualizados do Discord.'); }
    else if (manual) toast('Já está igual ao Discord.');
  }
  function init() { paintBtn(); const m = me(); if (m) seen(SYN.uid, pubObj()); setTimeout(() => refresh(), 3000); setInterval(() => refresh(), 20 * 60000); addEventListener('focus', () => refresh()); }
  return {init, login, logout, refresh, sign, check, seen, pubObj, info: u => VER[u], onVerified: f => listeners.push(f)};
})();

// ---------- reações: emojis e carinhas no estilo do Ragnarok ----------
const RXN = (() => {
  const BUB = ['................', '..KKKKKKKKKKKK..', '.KWWWWWWWWWWWWK.', '.KWWWWWWWWWWWWK.', '.KWWWWWWWWWWWWK.', '.KWWWWWWWWWWWWK.', '.KWWWWWWWWWWWWK.', '.KWWWWWWWWWWWWK.', '.KWWWWWWWWWWWWK.', '.KWWWWWWWWWWWWK.', '.KWWWWWWWWWWWWK.', '..KKKKWWKKKKKK..', '......KWK.......', '......KK........'];
  const BP = {K: '#2a1f5a', W: '#ffffff'};
  const mk = (icon, pal, cls) => { let r = ''; BUB.forEach((row, y) => [...row].forEach((c, x) => { if (BP[c]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${BP[c]}"/>`; }));
    icon.forEach((row, y) => [...row].forEach((c, x) => { if (pal[c]) r += `<rect x="${x + 2}" y="${y + 2}" width="1.02" height="1.02" fill="${pal[c]}"/>`; }));
    return `<svg class="roe ${cls}" viewBox="0 0 16 16" shape-rendering="crispEdges">${r}</svg>`; };
  const face = {o: '#7a4a10', F: '#ffd34d', e: '#2a1a10', m: '#a03a2a', L: '#ff4f7a'};
  const D = {
    '!': mk(['.....RR.....', '.....RR.....', '.....RR.....', '.....RR.....', '.....RR.....', '............', '.....RR.....', '.....RR.....'], {R: '#e03b3b'}, 'shk'),
    '?': mk(['....BBBB....', '...BB..BB...', '.......BB...', '......BB....', '.....BB.....', '.....BB.....', '............', '.....BB.....'], {B: '#2f6fe0'}, 'tilt'),
    'lv': mk(['............', '..PPP..PPP..', '.PPhPPPPPPP.', '.PhPPPPPPPP.', '.PPPPPPPPPP.', '..PPPPPPPP..', '...PPPPPP...', '....PPPP....', '.....PP.....'], {P: '#ff4f7a', h: '#ffd0dc'}, 'pulse'),
    'ho': mk(['.....MMMMMM.', '.....M....M.', '.....M....M.', '.....M....M.', '..MMMM..MMMM', '.MMMMM.MMMMM', '.MMMM..MMMM.'], {M: '#7a4bd8'}, 'bob'),
    'swt': mk(['......D.....', '.....DD.....', '....DDDD....', '...DDDDDD...', '...DhDDDD...', '...DhDDDD...', '....DDDD....'], {D: '#4fb7ff', h: '#d8f1ff'}, 'drip'),
    'ic': mk(['....YYYY....', '...YYYYYY...', '...YYhYYY...', '...YYYYYY...', '....YYYY....', '.....gg.....', '....gggg....', '.....gg.....'], {Y: '#ffd23a', h: '#fff6c0', g: '#8a8aa0'}, 'blink'),
    'an': mk(['............', '...RR..RR...', '...R....R...', '..RR....RR..', '............', '..RR....RR..', '...R....R...', '...RR..RR...'], {R: '#e03b3b'}, 'pulse'),
    'heh': mk(['...oooooo...', '..oFFFFFFo..', '.oFFeFFeFFo.', '.oFFFFFFFFo.', '.oFmFFFFmFo.', '.oFFmmmmFFo.', '..oFFFFFFo..', '...oooooo...'], face, 'bob'),
    'omg': mk(['...oooooo...', '..oFFFFFFo..', '.oFeeFFeeFo.', '.oFeeFFeeFo.', '.oFFFmmFFFo.', '.oFFFmmFFFo.', '..oFFFFFFo..', '...oooooo...'], face, 'shk'),
    'kis': mk(['...oooooo...', '..oFFFFFFo..', '.oFeeFFeeFo.', '.oFFFFFFFFo.', '.oFFFFFLLFo.', '.oFFFFFLLFo.', '..oFFFFFFo..', '...oooooo...'], face, 'pulse'),
    'zzz': mk(['.......ZZZZ.', '.........Z..', '........Z...', '.......ZZZZ.', '..ZZZ.......', '....Z.......', '...Z........', '..ZZZ.......'], {Z: '#6a6aa0'}, 'bob'),
    'money': mk(['....GGGG....', '..GGllllGG..', '..GlldddlG..', '..GldlllllG.', '..GllddllG..', '..GlllldlG..', '..GldddllG..', '..GGllllGG..', '....GGGG....'], {G: '#c98a10', l: '#ffd84a', d: '#8a5a00'}, 'spin'),
    'gg': mk(['............', '.GGGG..GGGG.', '.G.....G....', '.G.GG..G.GG.', '.G..G..G..G.', '.GGGG..GGGG.'], {G: '#2fa060'}, 'pulse'),
    'no1': mk(['....oo......', '...oSo......', '...oSo......', '..ooSoooooo.', '.oSSSSSSSSo.', '.oSSSSSSSSo.', '.oSSSSSSSo..', '..ooooooo...'], {o: '#7a4a20', S: '#ffcf9a'}, 'bob'),
  };
  const RO = Object.keys(D);
  const EM = ['👍', '❤️', '😂', '😮', '😢', '🔥', '💀', '🎉', '🙏', '😡', '👀', '🌙'];
  const ok = k => RO.includes(k) || EM.includes(k);
  const icon = k => D[k] ? D[k] : `<span class="rxe">${k}</span>`;
  const name = k => D[k] ? '/' + k : k;
  return {RO, EM, ok, icon, name};
})();

// ---------- chat da guild (janela flutuante) ----------
const CHAT = (() => {
  let OVON = false; let pendImg = null;
  const saveL = () => store.set('mr-chat', L.filter(m => !m.pend).map(m => m.img && m.img.startsWith('data:') ? {...m, img: ''} : m));
  const BASE = [['geral', 'geral'], ['mvp', 'mvp'], ['trocas', 'trocas'], ['ajuda', 'ajuda']];
  let ROOMS = store.get('mr-rooms', []); const RK = {}; let encQ = [];
  let CHS = BASE.concat(ROOMS.map(r => ['r_' + r.id, r.n]));
  const isRoom = k => String(k).startsWith('r_');
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u8 => btoa(String.fromCharCode(...u8)), ub64 = s2 => Uint8Array.from(atob(s2), c => c.charCodeAt(0));
  async function roomKey(n, pw) { const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({name: 'PBKDF2', salt: te.encode('moonlight-sala:' + n.toLowerCase().trim()), iterations: 120000, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']); }
  async function roomId(n, pw) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('id:' + n.toLowerCase().trim() + ':' + pw))); return [...h.slice(0, 8)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  async function keyOf(id) { if (RK[id]) return RK[id]; const r = ROOMS.find(x => x.id === id); if (!r) return null; RK[id] = await roomKey(r.n, r.p); return RK[id]; }
  async function enc(id, obj) { const k = await keyOf(id); const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, k, te.encode(JSON.stringify(obj)))); const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12); return b64(out); }
  async function dec(id, data) { const k = await keyOf(id); if (!k) return null; try { const u = ub64(data); return JSON.parse(td.decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: u.slice(0, 12)}, k, u.slice(12)))); } catch (er) { return null; } }
  const syncCHS = () => { CHS = BASE.concat(ROOMS.map(r => ['r_' + r.id, r.n])); };
  async function joinRoom(n, pw) {
    n = String(n || '').trim().slice(0, 24); pw = String(pw || ''); if (!n || pw.length < 4) { toast('Coloque um nome e uma senha com pelo menos 4 caracteres.'); return false; }
    const id = await roomId(n, pw); if (!ROOMS.some(r => r.id === id)) { ROOMS.push({id, n, p: pw}); store.set('mr-rooms', ROOMS); }
    syncCHS(); try { PRES.hbNow(); } catch (e) {} const q = encQ; encQ = []; for (const m of q) await recv(m); setCh('r_' + id); toast('Você está na sala ' + n + '. Só quem tem a senha lê as mensagens.'); return true;
  }
  function leaveRoom(id) { const r = ROOMS.find(x => x.id === id); ROOMS = ROOMS.filter(x => x.id !== id); delete RK[id]; store.set('mr-rooms', ROOMS); L = L.filter(m => m.ch !== 'r_' + id); saveL(); syncCHS(); try { PRES.hbNow(); } catch (e) {} setCh('geral'); if (r) toast('Você saiu da sala ' + r.n + '.'); }
  function roomPrompt() {
    if (!window.moonDesk) { toast('Salas com senha funcionam no programa da Moonlight para PC.'); return; }
    openModal(`<div style="padding:48px 24px 24px;max-width:460px"><h2 style="color:var(--moon);font-size:26px;margin:0 0 6px">🔒 Sala com senha</h2><p class="small muted" style="margin:0 0 14px">Para criar, escolha um nome e uma senha. Para entrar numa sala que já existe, use o mesmo nome e a mesma senha que te passaram. As mensagens saem embaralhadas: quem não tem a senha não consegue ler.</p>
      <label class="small" style="display:grid;gap:4px;margin-bottom:10px">Nome da sala<input id="rmn" maxlength="24" placeholder="Ex.: Oficiais" style="height:40px"></label>
      <label class="small" style="display:grid;gap:4px;margin-bottom:14px">Senha<input id="rmp" type="password" maxlength="64" placeholder="Pelo menos 4 caracteres" style="height:40px"></label>
      <button class="btn pri" id="rmgo">Entrar na sala</button></div>`);
    const go = async () => { if (await joinRoom($('#rmn').value, $('#rmp').value)) { closeModal(); open(true); } };
    $('#rmgo').onclick = go; $('#rmp').onkeydown = e => { if (e.key === 'Enter') go(); }; setTimeout(() => $('#rmn').focus(), 50);
  }
  let curCh = store.get('mr-chch', 'geral');
  const unr = {}; const chOf = m => m.ch && (isRoom(m.ch) || BASE.some(c => c[0] === m.ch)) ? m.ch : 'geral';
  let L = store.get('mr-chat', []); let unread = 0; let replyTo = null; const ment = {}; let mentAll = 0; let pendPaint = false; let lastSend = 0; let refs = []; let sug = []; let sugK = 0;
  const now0 = Date.now();
  const clean = t => String(t || '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, 600);
  const badge = () => { const b = $('#chatn'); if (b) { const n = mentAll || unread; b.hidden = !n; b.textContent = mentAll ? '@' + (mentAll > 9 ? '9+' : mentAll) : (unread > 99 ? '99+' : unread); b.classList.toggle('soft', !mentAll); } chTabs(); try { window.moonDesk?.ovPush?.({t: 'ment', n: mentAll}); } catch (e) {} };
  const chTabs = () => { const el = $('#chchs'); const html = CHS.map(([k, n]) => `<button data-ch="${k}" class="${k === curCh ? 'on' : ''}${isRoom(k) ? ' room' : ''}" ${isRoom(k) ? 'title="Sala com senha. Clique com o botão direito para sair."' : ''}>${isRoom(k) ? '🔒' : '#'} ${esc(n)}${ment[k] && k !== curCh ? `<i class="mt">@${ment[k]}</i>` : unr[k] && k !== curCh ? `<i class="soft">${unr[k] > 99 ? '99+' : unr[k]}</i>` : ''}</button>`).join('') + '<button data-ch="+" title="Criar ou entrar numa sala com senha">+ sala</button>'; if (el) el.innerHTML = html;
    if (window.moonDesk?.ovPush) window.moonDesk.ovPush({t: 'chans', html}); };
  const setCh = k => { if (k === '+') { roomPrompt(); return; } if (!CHS.some(c => c[0] === k)) return; curCh = k; store.set('mr-chch', k); unr[k] = 0; if (isOpen()) { mentAll -= ment[k] || 0; ment[k] = 0; } badge(); try { PRES.paint(); PRES.hbSoon(); } catch (e) {} paint(true); const i = $('#chattx'); if (i) i.placeholder = isRoom(k) ? 'Mensagem na sala ' + (CHS.find(c => c[0] === k) || [, ''])[1] + ' (com senha)' : 'Mensagem em #' + k; };
  const fmt = ms => { const d = new Date(ms - BRT); return dayTxt(ms) === 'hoje' ? hhmm(ms) : String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + ' ' + hhmm(ms); };
  const refName = (k, v) => k === 'u' ? (PRES.nameOf(v) || PROF.nameOf(v, '') || null) : k === 'i' ? IT.get(+v)?.n : k === 'm' ? MB.get(+v)?.n : k === 'p' ? (MAPS[v] ? MAPS[v] + ' (' + v + ')' : null) : null;
  const refLink = (k, v) => {
    if (k === 'u') return `<span class="ment${v === SYN.uid ? ' me' : ''}" data-pu="${esc(v)}">@${esc(refName('u', v) || 'alguém')}</span>`;
    const n = refName(k, v); if (!n) return esc('{' + k + ':' + v + '}');
    const href = k === 'i' ? '#item-' + v : k === 'm' ? '#mob-' + v : '#mapa-' + encodeURIComponent(v);
    const ic = k === 'i' ? itSp(IT.get(+v), 18) : k === 'm' ? '<span class="rk">☠</span>' : '<span class="rk">⌖</span>';
    return `<a class="ref" href="${href}" data-ref="${k}:${esc(v)}">${ic}${esc(n)}</a>`;
  };
  const isImgUrl = u => /^https:\/\/[^\s"'<>]+\.(gif|png|jpe?g|webp)(\?[^\s"'<>]*)?$/i.test(u) || /^https:\/\/(media\d*\.tenor\.com|c\.tenor\.com|media\d*\.giphy\.com|i\.giphy\.com|cdn\.discordapp\.com\/attachments|media\.discordapp\.net\/attachments)\/[^\s"'<>]+$/i.test(u);
  const linkify = h => h.replace(/https:\/\/[^\s<"]+/g, m => { const u = m.replace(/&amp;/g, '&'); return isImgUrl(u) ? `<a class="cimg" href="#" data-img="${esc(u)}"><img src="${esc(u)}" alt="gif" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.outerHTML='<span class=&quot;muted small&quot;>imagem indisponível</span>'"></a>` : `<a href="${esc(u)}" target="_blank" rel="noopener">${m}</a>`; });
  const render = tx => linkify(esc(tx).replace(/\{([impu]):([a-z0-9_@\-]{1,24})\}/gi, (_, k, v) => refLink(k.toLowerCase(), v)));
  const plain = tx => String(tx || '').replace(/\{([impu]):([^}]+)\}/g, (_, k, v) => (k === 'u' ? '@' : '') + (refName(k, v) || v));
  const rxHtml = m => { if (m.pend || !m.mid || String(m.mid).startsWith('local-')) return ''; const rx = m.rx || {};
    const chips = Object.entries(rx).filter(([, us]) => Object.keys(us).length).map(([k, us]) => { const names = Object.values(us).map(x => x || 'sem nick'); const mine = !!us[SYN.uid];
      return `<button class="rx${mine ? ' me' : ''}" data-react="${esc(m.mid)}|${esc(k)}" data-who="${esc(RXN.name(k) + ': ' + names.join(', '))}">${RXN.icon(k)}<b>${names.length}</b></button>`; }).join('');
    const bar = `<div class="rhov">${['❤️', '🔥', '😂'].map(k => `<button data-react="${esc(m.mid)}|${k}" data-who="">${k}</button>`).join('')}<button data-rpick="${esc(m.mid)}" title="Mais reações">☺</button><button data-reply="${esc(m.mid)}" title="Responder">↩</button></div>`;
    return bar + (chips ? `<div class="rxs">${chips}</div>` : ''); };
  const whoHtml = m => { const inf = m.u ? ID.info(m.u) : null;
    if (m.v && inf && inf.ok) return `<span class="vok" title="Verificado pelo Discord${inf.nameSigned ? '' : ' (ID ' + esc(inf.sub) + ')'}">${esc(inf.name || m.by || 'Sem nick')} <i>✔</i></span>`;
    return `${esc(m.by || 'Sem nick')}${m.sg && m.v === false && inf && inf.ok ? ' <i class="vbad" title="Assinatura não confere">⚠</i>' : ''}`; };
  ID.onVerified(async u => { let ch = false; for (const m of L) if (m.u === u && m.sg && m.v !== true) { m.v = await ID.check(u, m.cn, m.sg); ch = true; } if (ch) { saveL(); paint(); } });
  const logHtml = () => L.filter(m => chOf(m) === curCh).length ? L.filter(m => chOf(m) === curCh).map(m => `<div class="cm${m.me ? ' me' : ''}${m.pend ? ' pend' : ''}${!m.me && (String(m.tx || '').includes('{u:' + SYN.uid + '}') || (m.re && m.re.u === SYN.uid)) ? ' tome' : ''}" data-mid="${esc(m.mid || '')}">${m.re ? `<div class="crq" data-jump="${esc(m.re.m)}">↩ <b>${esc(m.re.by)}</b> ${esc(m.re.tx)}</div>` : ''}<div class="who" data-pu="${esc(m.u || '')}" data-pn="${esc(m.by || '')}">${m.u ? `<img class="cav" src="${esc(PROF.avSrc(m.u))}" alt="" onerror="this.remove()">` : ''}${whoHtml(m)}<span>${fmt(m.t)}</span></div>${m.img ? `<a class="cimg" href="#" data-img="${esc(m.img)}"><img src="${esc(m.img)}" alt="print" loading="lazy" onerror="this.parentNode.outerHTML='<span class=&quot;muted small&quot;>print expirou (ficam 3 horas)</span>'"></a>` : ''}${m.tx ? `<div class="tx">${render(m.tx)}</div>` : ''}${rxHtml(m)}</div>`).join('')
      : '<div class="cm sys">Ninguém falou nada neste canal nas últimas 12 horas. Manda o primeiro oi.<br>Dica: digite " e o nome de um item, monstro ou mapa para marcar.</div>';
  function paint(stick) {
    const html = logHtml();
    if (window.moonDesk?.ovPush) window.moonDesk.ovPush({t: 'log', html});
    const el = $('#chatlog'); if (!el) return;
    const sel = getSelection(); if (!stick && sel && !sel.isCollapsed && el.contains(sel.anchorNode)) { pendPaint = true; return; } pendPaint = false;
    const atEnd = stick || el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    el.innerHTML = html;
    if (atEnd) el.scrollTop = el.scrollHeight;
  }
  const isOpen = () => document.body.classList.contains('chaton');
  function open(on) {
    document.body.classList.toggle('chaton', on); $('#copen').classList.toggle('on', on);
    if (on) { unread = 0; unr[curCh] = 0; mentAll -= ment[curCh] || 0; ment[curCh] = 0; badge(); paint(true); setTimeout(() => $('#chattx').focus(), 0); }
    store.set('mr-chatopen', on); try { PRES.hbSoon(); } catch (e) {}
  }
  function showWho(el) { let t = $('#rwho'); if (!t) { t = document.createElement('div'); t.id = 'rwho'; document.body.append(t); } t.textContent = el.dataset.who; t.hidden = false; const r = el.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, r.left)) + 'px'; t.style.top = (r.top - t.offsetHeight - 6) + 'px'; }
  function react(msg) {
    const k = String(msg.e || ''); if (!RXN.ok(k)) return; const tgt = L.find(m => m.mid === String(msg.m || '')); if (!tgt) return;
    const u = String(msg.u || '').slice(0, 12); if (!u) return; const by = String(msg.by || '').replace(/[^\p{L}\p{N} ._\-\[\]()]/gu, '').slice(0, 24);
    tgt.rx = tgt.rx || {}; tgt.rx[k] = tgt.rx[k] || {};
    if (msg.off) delete tgt.rx[k][u]; else tgt.rx[k][u] = by;
    if (!Object.keys(tgt.rx[k]).length) delete tgt.rx[k];
    saveL(); paint();
  }
  function sendReact(mid, k) {
    const tgt = L.find(m => m.mid === mid); if (!tgt || !RXN.ok(k)) return;
    if (!window.moonDesk) { toast('Reagir funciona no programa da Moonlight para PC.'); return; }
    const off = !!(tgt.rx && tgt.rx[k] && tgt.rx[k][SYN.uid]);
    react({e: k, m: mid, u: SYN.uid, by: SYN.nick(), off: off ? 1 : 0}); if (!off) try { PROF.bump('rx'); } catch (e) {}
    SYN.post(JSON.stringify({k: 'react', u: SYN.uid, by: SYN.nick() || '', m: mid, e: k, off: off ? 1 : 0}));
  }
  function picker(anchor, mid) {
    let pk = $('#rpk'); if (!pk) { pk = document.createElement('div'); pk.id = 'rpk'; document.body.append(pk); document.addEventListener('mousedown', e => { if (!e.target.closest('#rpk') && !e.target.closest('[data-rpick]')) pk.hidden = true; }); }
    const tab = store.get('mr-rpkt', 'ro');
    pk.innerHTML = `<div class="rpt"><button data-t="ro" class="${tab === 'ro' ? 'on' : ''}">Ragnarok</button><button data-t="em" class="${tab === 'em' ? 'on' : ''}">Emojis</button></div><div class="rpg">${(tab === 'ro' ? RXN.RO : RXN.EM).map(k => `<button data-k="${esc(k)}" title="${esc(RXN.name(k))}">${RXN.icon(k)}</button>`).join('')}</div>`;
    pk.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { store.set('mr-rpkt', b.dataset.t); picker(anchor, mid); });
    pk.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { sendReact(mid, b.dataset.k); pk.hidden = true; });
    pk.hidden = false; const r = anchor.getBoundingClientRect(); const w = 260, h = pk.offsetHeight;
    pk.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left - w / 2)) + 'px'; pk.style.top = (r.top - h - 6 < 8 ? r.bottom + 6 : r.top - h - 6) + 'px';
  }
  function members(on) { const w = $('#chatw'); if (!w) return; w.classList.toggle('mem', on); store.set('mr-cmem', on); PRES.paint(); }
  const canon = p => [p.u, p.c, p.ch || 'geral', p.enc || p.tx || '', p.enc ? '' : (p.by || '')].join('|');
  async function recv(msg) {
    const cn = msg.sg ? canon(msg) : '';
    if (msg.enc) {
      const id = String(msg.ch || '').slice(2); if (!ROOMS.some(r => r.id === id)) { if (encQ.length < 400) encQ.push(msg); return; }
      const d = await dec(id, String(msg.enc)); if (!d) return; msg = {...msg, by: d.by, tx: d.tx, re: d.re, enc: undefined, ch: 'r_' + id};
    }
    const tx = clean(msg.tx); const img = typeof msg.img === 'string' ? msg.img : ''; if (!tx.trim() && !img) return;
    const by = String(msg.by || '').replace(/[^\p{L}\p{N} ._\-\[\]()]/gu, '').slice(0, 24);
    const re = msg.re && typeof msg.re === 'object' ? {m: String(msg.re.m || '').slice(0, 40), by: String(msg.re.by || '').slice(0, 24), tx: String(msg.re.tx || '').slice(0, 90), u: String(msg.re.u || '').slice(0, 12)} : null;
    const t = (msg.time || 0) * 1000 || Date.now();
    if (L.some(m => m.mid === msg.mid)) return;
    const me = msg.u === SYN.uid;
    if (msg.c) { const loc = L.find(m => m.c === String(msg.c) && m.me); if (loc && me) { loc.mid = msg.mid; loc.pend = false; loc.t = t; loc.u = SYN.uid; if (msg.sg) { loc.sg = msg.sg; loc.cn = cn; } if (img) { loc.img = img; loc.exp = msg.imgExp || 0; } saveL(); paint(); return; } }
    const ch = isRoom(msg.ch) ? (ROOMS.some(r => 'r_' + r.id === msg.ch) ? msg.ch : null) : BASE.some(c => c[0] === msg.ch) ? msg.ch : 'geral'; if (!ch) return;
    const v = msg.sg ? await ID.check(String(msg.u || '').slice(0, 12), cn, msg.sg) : false;
    L.push({mid: msg.mid, by, tx, re, t, me, img, exp: msg.imgExp || 0, ch, u: String(msg.u || '').slice(0, 12), sg: msg.sg || '', cn, v}); try { PRES.seenMsg(msg.u, by, t); } catch (e) {} L.sort((a, b) => a.t - b.t); L = L.filter(m => Date.now() - m.t < 12 * 3600e3).slice(-300); saveL();
    if (!me && t > now0 - 5000) {
      if (!isOpen()) unread++; if (!isOpen() || ch !== curCh) unr[ch] = (unr[ch] || 0) + 1; badge();
      const toMe = tx.includes('{u:' + SYN.uid + '}') || (re && re.u === SYN.uid);
      if (toMe && !(isOpen() && ch === curCh && document.hasFocus())) { ment[ch] = (ment[ch] || 0) + 1; mentAll++; badge(); }
      if (store.get('mr-chatnot', true) || toMe) chime('msg');
      if (false) window.moonDesk.notify(`${by || 'Alguém'}: ${tx.replace(/\{([imp]):([^}]+)\}/g, (_, k, v) => refName(k, v) || v).slice(0, 120)}`);
    }
    paint();
  }
  // sugestões ao digitar "nome
  function query() {
    const inp = $('#chattx'); const pos = inp.selectionStart; const before = inp.value.slice(0, pos);
    const q = before.lastIndexOf('"'); const count = (before.match(/"/g) || []).length;
    if (q < 0 || count % 2 === 0) return null;
    const term = before.slice(q + 1); if (term.length < 2 || term.length > 40) return null;
    return {q, term, pos};
  }
  function findRefs(term) {
    const t = norm(term); const out = [];
    const score = n => { const a = norm(n); return a.startsWith(t) ? 0 : a.includes(t) ? 1 : 9; };
    for (const i of ITEMS) { const sc = score(i.n); if (sc < 9) out.push([sc, 0, 'i', +i.id, i.n]); }
    for (const m of MOBS) { const sc = score(m.n); if (sc < 9) out.push([sc, m.b === 2 ? -1 : 1, 'm', +m.id, m.n]); }
    for (const c in MAPS) { const sc = Math.min(score(MAPS[c]), norm(c).startsWith(t) ? 0 : 9); if (sc < 9 && ONMAP.has(c)) out.push([sc, 2, 'p', c, MAPS[c] + ' (' + c + ')']); }
    out.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[4].length - b[4].length);
    return out.slice(0, 8);
  }
  const sugIcon = r => r[2] === 'i' ? itSp(IT.get(r[3]), 24) : r[2] === 'm' ? mobSp({...MB.get(r[3]), g: null}, 24) : '<span class="rk big">⌖</span>';
  const sugType = r => r[2] === 'i' ? esc((IT.get(r[3]) || {}).t || 'Item') : r[2] === 'm' ? ((MB.get(r[3]) || {}).b === 2 ? 'MVP' : 'Monstro') : 'Mapa';
  function mquery(inp) {
    inp = inp || $('#chattx'); const pos = inp.selectionStart; const before = inp.value.slice(0, pos);
    const m = before.match(/(^|\s)@([^\s@"]{0,24})$/u); if (!m) return null; return {q: pos - m[2].length - 1, term: m[2], pos, at: true};
  }
  function people(term) {
    const t = norm(term || ''); const inRoom = isRoom(curCh) ? curCh.slice(2) : null;
    return PRES.people().filter(([u, by, on, rm]) => u !== SYN.uid && by && (!t || norm(by).includes(t)) && (!inRoom || (rm || []).includes(inRoom)))
      .sort((a, b) => (b[2] - a[2]) || a[1].localeCompare(b[1])).slice(0, 8).map(([u, by, on]) => [0, on ? 0 : 1, 'u', u, by]);
  }
  function suggest() {
    const box = $('#csug'); const mx = mquery();
    if (mx) { sug = people(mx.term); sugK = 0; if (!sug.length) { box.hidden = true; return; }
      box.innerHTML = sug.map((r, k) => `<div class="cs${k === 0 ? ' on' : ''}" data-k="${k}"><img class="cav" style="width:24px;height:24px" src="${esc(PROF.avSrc(r[3]))}" onerror="this.src='img/emblema.gif'"><span class="n">@${esc(r[4])}</span><span class="ty">${r[1] ? 'offline' : 'online'}</span></div>`).join('');
      box.hidden = false; box.querySelectorAll('.cs').forEach(d => d.onmousedown = e => { e.preventDefault(); pick(+d.dataset.k); }); return; }
    const x = query(); if (!x) { box.hidden = true; sug = []; return; }
    sug = findRefs(x.term); sugK = 0;
    if (!sug.length) { box.hidden = true; return; }
    box.innerHTML = sug.map((r, k) => `<div class="cs${k === 0 ? ' on' : ''}" data-k="${k}">${r[2] === 'i' ? itSp(IT.get(r[3]), 24) : r[2] === 'm' ? mobSp({...MB.get(r[3]), g: null}, 28) : '<span class="rk big">⌖</span>'}<span class="n">${esc(r[4])}</span><span class="ty">${r[2] === 'i' ? esc((IT.get(r[3]) || {}).t || 'Item') : r[2] === 'm' ? ((MB.get(r[3]) || {}).b === 2 ? 'MVP' : 'Monstro') : 'Mapa'}</span></div>`).join('');
    box.hidden = false;
    box.querySelectorAll('.cs').forEach(d => d.onmousedown = e => { e.preventDefault(); pick(+d.dataset.k); });
  }
  function pick(k) {
    const r = sug[k]; if (r && r[2] === 'u') { const x = mquery(); if (!x) return; const inp = $('#chattx'); const lab = '@' + r[4]; inp.value = inp.value.slice(0, x.q) + lab + ' ' + inp.value.slice(x.pos); refs.push([lab, 'u', r[3]]); const p = x.q + lab.length + 1; inp.setSelectionRange(p, p); inp.focus(); $('#csug').hidden = true; sug = []; return; }
    const x = query(); if (!r || !x) return;
    const inp = $('#chattx'); const label = refName(r[2], r[3]);
    inp.value = inp.value.slice(0, x.q) + '"' + label + '" ' + inp.value.slice(x.pos);
    refs.push([label, r[2], r[3]]);
    const p = x.q + label.length + 3; inp.setSelectionRange(p, p); inp.focus(); $('#csug').hidden = true; sug = [];
  }
  function encode(tx) {
    for (const [label, k, v] of refs.slice().sort((a, b) => b[0].length - a[0].length)) tx = k === 'u' ? tx.split(label).join('{u:' + v + '}') : tx.split('"' + label + '"').join('{' + k + ':' + v + '}');
    return tx;
  }
  function compress(src, max = 1600, q = 0.82) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); let d = c.toDataURL('image/jpeg', q); if (d.length > 2.6e6) d = c.toDataURL('image/jpeg', 0.6); res(d); }; im.onerror = rej; im.src = src; }); }
  async function setImg(src, fromOv) {
    if (!window.moonDesk?.synImg) { toast('Mandar print precisa do programa 1.10 ou mais novo (atualize pelo aviso).'); return; }
    if (/^data:image\/gif/.test(src)) { if (src.length > 5.9e6) { toast('Esse GIF passa de 4 MB. Mande um menor.'); return; } pendImg = src; } else
    try { pendImg = await compress(src); } catch (e) { toast('Não consegui abrir essa imagem.'); return; }
    const pv = $('#cprev'); if (pv) { pv.hidden = false; pv.innerHTML = `<img src="${pendImg}" alt=""><span>Print pronto. Escreva algo (opcional) e envie.</span><button class="ib" id="cpx" title="Tirar">✕</button>`; $('#cpx').onclick = clearImg; }
    if (window.moonDesk?.ovPush) window.moonDesk.ovPush({t: 'preview', src: pendImg});
    if (!fromOv) $('#chattx')?.focus();
  }
  function clearImg() { pendImg = null; const pv = $('#cprev'); if (pv) { pv.hidden = true; pv.innerHTML = ''; } if (window.moonDesk?.ovPush) window.moonDesk.ovPush({t: 'preview', src: ''}); }
  async function shot(fromOv) { if (!window.moonDesk?.shot) { toast('Print da tela precisa do programa 1.10 ou mais novo.'); return; } const b64 = await window.moonDesk.shot(); if (!b64) { toast('Não consegui tirar o print.'); return; } if (!fromOv) open(true); setImg('data:image/jpeg;base64,' + b64, fromOv); }
  function setReply(mid) {
    const m = mid ? L.find(x => x.mid === mid) : null; replyTo = m ? {m: m.mid, by: m.by || '', tx: plain(m.tx).replace(/\s+/g, ' ').slice(0, 80) || (m.img ? '[print]' : ''), u: m.u || ''} : null;
    const bar = $('#crep'); const html = replyTo ? `<span>↩ Respondendo <b>${esc(replyTo.by)}</b>: ${esc(replyTo.tx)}</span><button class="ib" data-noreply title="Cancelar (Esc)">✕</button>` : '';
    if (bar) { bar.hidden = !replyTo; bar.innerHTML = html; } if (window.moonDesk?.ovPush) window.moonDesk.ovPush({t: 'reply', html});
    if (replyTo) $('#chattx')?.focus();
  }
  function msgMenu(e, cm) {
    const m = L.find(x => x.mid === cm.dataset.mid); if (!m) return; e.preventDefault();
    const sel = String(getSelection() || ''); document.querySelector('.pmenu')?.remove();
    const mn = document.createElement('div'); mn.className = 'pmenu';
    mn.innerHTML = `${sel ? '<button data-a="sel">Copiar seleção</button>' : ''}<button data-a="cp">Copiar mensagem</button>${m.pend ? '' : '<button data-a="re">Responder</button>'}${m.u && !m.me ? '<button data-a="at">Marcar @' + esc(m.by) + '</button><button data-a="pf">Ver perfil</button>' : ''}`;
    mn.style.left = Math.min(e.clientX, innerWidth - 180) + 'px'; mn.style.top = Math.min(e.clientY, innerHeight - 160) + 'px'; document.body.append(mn);
    mn.onclick = ev => { const a = ev.target.dataset.a; mn.remove(); if (!a) return;
      if (a === 'sel') copyTxt(sel); else if (a === 'cp') copyTxt(plain(m.tx)); else if (a === 're') setReply(m.mid); else if (a === 'pf') PROF.view(m.u);
      else if (a === 'at') { const inp = $('#chattx'); const lab = '@' + m.by; inp.value = (inp.value && !/\s$/.test(inp.value) ? inp.value + ' ' : inp.value) + lab + ' '; refs.push([lab, 'u', m.u]); inp.focus(); } };
  }
  function copyTxt(t) { t = String(t || ''); if (!t) return; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }); toast('Copiado.'); }
  addEventListener('focus', () => { if (isOpen() && ment[curCh]) { mentAll -= ment[curCh]; ment[curCh] = 0; badge(); } });
  document.addEventListener('selectionchange', () => { if (pendPaint && getSelection().isCollapsed) paint(); });
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName || '')) { const t = String(getSelection() || ''); if (t) { e.preventDefault(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(() => document.execCommand('copy')); } } });
  async function send(fromOv) {
    const inp = $('#chattx'); const raw = clean(fromOv ? fromOv.raw : inp.value).trim(); if (!raw && !pendImg) return;
    if (fromOv) for (const r of (fromOv.refs || []).slice(0, 20)) if (Array.isArray(r) && refName(r[1], r[2])) refs.push([String(r[0]), r[1], String(r[2])]);
    if (!window.moonDesk) { toast('O chat funciona no programa da Moonlight para PC.'); return; }
    if (!SYN.nick()) { toast('Entre com o Discord para mandar mensagem.'); return; }
    if (Date.now() - lastSend < 350) return; lastSend = Date.now();
    const tx = encode(raw); if (!fromOv) inp.value = ''; refs = []; $('#csug').hidden = true;
    const c = Math.random().toString(36).slice(2, 10);
    if (isRoom(curCh) && pendImg) { toast('Print ainda não pode ir para sala com senha. Mande num canal normal.'); return; }
    const im = pendImg; if (im) clearImg();
    const re = replyTo ? {...replyTo} : undefined; setReply(null); if (ment[curCh]) { mentAll -= ment[curCh]; ment[curCh] = 0; badge(); }
    try { PROF.bump('msg'); } catch (e) {} const loc = {mid: 'local-' + c, c, by: SYN.nick(), tx, re, t: Date.now(), me: true, pend: true, img: im || '', ch: curCh}; L.push(loc); paint(true);
    const pl = isRoom(curCh) ? {k: 'chat', u: SYN.uid, c, ch: curCh, enc: await enc(curCh.slice(2), {by: SYN.nick(), tx, re})} : {k: 'chat', u: SYN.uid, by: SYN.nick(), tx, c, ch: curCh, re};
    const sg = await ID.sign(canon(pl)); if (sg) { pl.sg = sg; loc.v = true; }
    const body = JSON.stringify(pl);
    const ok = im ? await SYN.postImg(im.split(',')[1], body) : await SYN.post(body);
    if (ok) { loc.pend = false; saveL(); paint(); }
    else { L = L.filter(m => m !== loc); paint(); if (!fromOv) inp.value = raw; const st = window.moonDesk.synStatus ? await window.moonDesk.synStatus() : 0;
      toast(st === 429 ? 'O servidor gratuito do chat bloqueou sua internet por hoje: passou do limite de 250 envios por dia. Volta sozinho em algumas horas. Sua mensagem voltou para a caixa de texto.' : st ? 'O servidor do chat recusou a mensagem (erro ' + st + '). Sua mensagem voltou para a caixa de texto.' : 'Não consegui mandar a mensagem. Confira a internet.'); }
  }
  // tooltip das marcações
  function tipHtml(k, v) {
    if (k === 'i') { const i = IT.get(+v); if (!i) return ''; const dr = (DROPS.get(i.id) || []).slice().sort((a, b) => b[1] - a[1]).filter(([m]) => m.b !== 2).slice(0, 3);
      const lines = String(i.d || '').split('\n').filter(l => l.trim()).slice(0, 5);
      return `<div class="th">${itSp(i, 24)}<b>${esc(i.n)}</b><span>#${i.id}</span></div><div class="tm">${esc(i.t || '')}${i.sl > 0 ? ' · ' + i.sl + ' slot' + (i.sl > 1 ? 's' : '') : ''}</div>${lines.map(l => `<div class="tl2">${esc(l)}</div>`).join('')}${dr.length ? '<div class="tsub">Dropa de</div>' + dr.map(([m, r]) => `<div class="tl2">${esc(m.n)} · ${rateTxt(r)}</div>`).join('') : ''}<div class="tfoot">Clique para abrir</div>`; }
    if (k === 'm') { const m = MB.get(+v); if (!m) return ''; const w = weak(m)[0]; const mp = natural(m).slice(0, 2);
      return `<div class="th">${mobSp({...m, g: null}, 40)}<div><b>${esc(m.n)}</b><div class="tm">Nv ${m.lv} · ${(+m.hp).toLocaleString('pt-BR')} HP · ${esc(m.r || '')}</div><div class="tm">${esc(EL[m.el] || '')} ${m.e || ''}${w ? ' · fraco a ' + esc(w[0]) + ' ' + w[1] + '%' : ''}</div></div></div>${mp.map(x => `<div class="tl2">${esc(mapName(x[0]))} (${esc(x[0])})</div>`).join('')}<div class="tfoot">Clique para abrir</div>`; }
    if (k === 'p') { const list = (ONMAP.get(v) || []).slice().sort((a, b) => b[1] - a[1]).slice(0, 5);
      return `<div class="th"><span class="rk big">⌖</span><b>${esc(MAPS[v] || v)}</b><span>${esc(v)}</span></div>${list.map(([m, n]) => `<div class="tl2">${esc(m.n)} × ${n}</div>`).join('')}<div class="tfoot">Clique para abrir</div>`; }
    return '';
  }
  function bindTip() {
    const tip = document.createElement('div'); tip.id = 'reftip'; document.body.append(tip);
    document.addEventListener('mouseover', e => {
      const a = e.target.closest && e.target.closest('a.ref'); if (!a) return;
      const [k, v] = a.dataset.ref.split(':'); const h = tipHtml(k, v); if (!h) return;
      tip.innerHTML = h; tip.style.display = 'block';
      const r = a.getBoundingClientRect(); const tw = tip.offsetWidth, th = tip.offsetHeight;
      let x = Math.min(innerWidth - tw - 10, Math.max(10, r.left)); let y = r.top - th - 8; if (y < 10) y = r.bottom + 8;
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
    });
    document.addEventListener('mouseout', e => { if (e.target.closest && e.target.closest('a.ref')) tip.style.display = 'none'; });
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('a.ref')) tip.style.display = 'none'; });
  }
  function build() {
    const w = document.createElement('div'); w.id = 'chatw';
    w.innerHTML = `<div class="ch"><b>Chat da guild</b><label title="Som e notificação de mensagem nova"><input type="checkbox" id="chatnot"> 🔔</label>${window.moonDesk?.ovToggle ? '<button id="chatov" title="Chat por cima do jogo">⧉</button><select id="chatkey" title="Atalho do chat por cima do jogo" style="height:26px;background:var(--bg);color:var(--ink);border:1px solid var(--line);font:12px var(--px)"></select>' : ''}<button id="cmemb" title="Quem está no chat">👥 <span id="cmemn">0</span></button><button id="chatx" title="Minimizar">–</button></div>
      <div class="chchs" id="chchs"></div>
      <div class="cbody"><div class="chatlog" id="chatlog"></div><div class="cmem" id="cmem"></div></div><div id="csug" hidden></div><button id="ccite" hidden></button>
      <div id="crep" hidden></div><div id="cprev" hidden></div><div class="chatin">${window.moonDesk ? '<button class="ib cbt" id="cshot" title="Tirar print da tela (esconde o programa e fotografa o jogo)">📸</button><button class="ib cbt" id="cfile" title="Mandar imagem do computador">🖼</button><input type="file" id="cfin" accept="image/*" hidden>' : ''}<input id="chattx" maxlength="600" placeholder="${window.moonDesk ? 'Escreva aqui...' : 'O chat funciona no programa da Moonlight para PC'}" autocomplete="off"><button class="btn sm pri" id="chatgo">Enviar</button></div>`;
    document.body.append(w);
    
    $('#chatnot').checked = store.get('mr-chatnot', true); $('#chatnot').onchange = e => store.set('mr-chatnot', e.target.checked);
    $('#chatx').onclick = () => open(false);
    $('#cmemb').onclick = () => members(!w.classList.contains('mem'));
    if (store.get('mr-cmem', true)) w.classList.add('mem');
    if ($('#chatov')) $('#chatov').onclick = () => window.moonDesk.ovToggle();
    const keyUI = d => { const sel = $('#chatkey'); if (!sel || !d || !d.keys) return; sel.innerHTML = Object.entries(d.keys).map(([k, l]) => `<option value="${esc(k)}" ${k === d.key ? 'selected' : ''}>${esc(l)}</option>`).join(''); $('#chatov').title = 'Chat por cima do jogo (' + d.label + ')'; };
    if (window.moonDesk?.ovKey) { window.moonDesk.ovKey().then(keyUI).catch(() => {}); $('#chatkey').onchange = e => window.moonDesk.ovKey(e.target.value).then(d => { keyUI(d); toast('Atalho do chat: ' + d.label); }); }
    if (window.moonDesk?.onOv) window.moonDesk.onOv(d => {
      if (d.t === 'state') { OVON = !!d.on; try { PRES.hbSoon(); } catch (e) {} return; }
      if (d.t === 'key') { const sel = $('#chatkey'); if (sel) sel.value = d.key; return; }
      if (d.t === 'ready') { paint(); chTabs(); window.moonDesk.ovPush({t: 'emotes', ro: RXN.RO.map(k => [k, RXN.icon(k), RXN.name(k)]), em: RXN.EM}); window.moonDesk.ovPush({t: 'nick', nick: SYN.nick() || ''}); try { PRES.paint(); } catch (e) {} return; }
      if (d.t === 'send') { if (!SYN.nick()) { window.moonDesk.ovPush({t: 'log', html: logHtml() + '<div class="cm sys" style="color:#ff7a8a">Coloque seu nick no campo do topo antes de mandar.</div>'}); return; } send({raw: String(d.raw || ''), refs: d.refs}); return; }
      if (d.t === 'ch') { setCh(String(d.ch || '')); return; }
      if (d.t === 'shot') { shot(true); return; }
      if (d.t === 'react') { sendReact(String(d.mid || ''), String(d.k || '')); return; }
      if (d.t === 'img') { if (typeof d.data === 'string' && d.data.startsWith('data:image/')) setImg(d.data, true); return; }
      if (d.t === 'clearimg') { clearImg(); return; }
      if (d.t === 'nick') { SYN.setNick(String(d.nick || '').slice(0, 24)); return; }
      if (d.t === 'open') { const h = String(d.href || ''); if (h === '#sala') { setCh('+'); return; } if (h.startsWith('#perfil-')) { PROF.view(h.slice(8)); return; } if (/^#(item|mob|mapa)-/.test(h)) location.hash = h; return; }
      if (d.t === 'sug' && d.at) { window.moonDesk.ovPush({t: 'sug', list: people(String(d.term || '')).map(r => ({k: 'u', v: r[3], lb: r[4], ty: r[1] ? 'offline' : 'online', ic: `<img src="${esc(PROF.avSrc(r[3]))}" style="width:22px;height:22px;border-radius:5px">`}))}); return; }
      if (d.t === 'reply') { setReply(String(d.mid || '')); return; }
      if (d.t === 'sug') { const list = findRefs(String(d.term || '')).map(r => ({k: r[2], v: String(r[3]), lb: refName(r[2], r[3]), ty: sugType(r), ic: sugIcon(r)})); window.moonDesk.ovPush({t: 'sug', list}); }
    }); $('#copen').onclick = () => open(!isOpen());
    $('#chatgo').onclick = () => send();
    $('#chchs').addEventListener('click', e => { const b = e.target.closest('[data-ch]'); if (b) setCh(b.dataset.ch); });
    $('#chchs').addEventListener('contextmenu', e => { const b = e.target.closest('[data-ch^="r_"]'); if (!b) return; e.preventDefault(); const r = ROOMS.find(x => 'r_' + x.id === b.dataset.ch); if (r && confirm('Sair da sala ' + r.n + '? Para voltar, precisa do nome e da senha de novo.')) leaveRoom(r.id); }); chTabs(); $('#chattx').placeholder = 'Mensagem em #' + curCh;
    if ($('#cshot')) { $('#cshot').onclick = () => shot(); $('#cfile').onclick = () => $('#cfin').click(); $('#cfin').onchange = e => { const f = e.target.files[0]; if (f) { const r = new FileReader(); r.onload = () => setImg(r.result); r.readAsDataURL(f); } e.target.value = ''; }; }
    const fromFiles = files => { const f = [...(files || [])].find(x => x.type.startsWith('image/')); if (!f) return false; const r = new FileReader(); r.onload = () => setImg(r.result); r.readAsDataURL(f); return true; };
    const gifFrom = dt => { if (!dt) return ''; const h = dt.getData('text/html') || ''; const m = h.match(/<img[^>]+src="(https:\/\/[^"]+)"/i); const u = (m && m[1].replace(/&amp;/g, '&')) || (dt.getData('text/uri-list') || dt.getData('text/plain') || '').trim().split(/\s/)[0]; return u && isImgUrl(u) && /\.gif|tenor|giphy/i.test(u) ? u : ''; };
    const putUrl = u => { const i = $('#chattx'); i.value = (i.value && !/\s$/.test(i.value) ? i.value + ' ' : i.value) + u + ' '; i.focus(); toast('GIF colado como link: vai animado para todo mundo.'); };
    $('#chattx').addEventListener('paste', e => { const g = gifFrom(e.clipboardData); if (g) { e.preventDefault(); putUrl(g); return; } if (fromFiles(e.clipboardData && e.clipboardData.files)) e.preventDefault(); });
    w.addEventListener('dragover', e => e.preventDefault()); w.addEventListener('drop', e => { e.preventDefault(); const f = [...((e.dataTransfer && e.dataTransfer.files) || [])].find(x => x.type.startsWith('image/')); if (f && f.type === 'image/gif') { fromFiles(e.dataTransfer.files); return; } const g = gifFrom(e.dataTransfer); if (g) { putUrl(g); return; } fromFiles(e.dataTransfer && e.dataTransfer.files); });
    w.addEventListener('click', e => { const rp = e.target.closest('[data-rpick]'); if (rp) { picker(rp, rp.dataset.rpick); return; } const rc = e.target.closest('[data-react]'); if (rc) { const [mid, k] = rc.dataset.react.split('|'); sendReact(mid, k); } });
    w.addEventListener('contextmenu', e => { const rc = e.target.closest('[data-react]'); if (rc) { e.preventDefault(); e.stopPropagation(); showWho(rc); return; } if (e.target.closest('[data-pu]')) return; const cm = e.target.closest('.cm[data-mid]'); if (cm && cm.dataset.mid) msgMenu(e, cm); });
    w.addEventListener('click', e => { const rp = e.target.closest('[data-reply]'); if (rp) { setReply(rp.dataset.reply); return; } if (e.target.closest('[data-noreply]')) { setReply(null); return; }
      const j = e.target.closest('[data-jump]'); if (j) { const t = document.querySelector('#chatlog .cm[data-mid="' + CSS.escape(j.dataset.jump) + '"]'); if (t) { t.scrollIntoView({block: 'center'}); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1200); } } });
    w.addEventListener('mouseover', e => { const rc = e.target.closest('.rx[data-react]'); if (rc) showWho(rc); });
    w.addEventListener('mouseout', e => { if (e.target.closest('[data-react]')) { const t = $('#rwho'); if (t) t.hidden = true; } });
    w.addEventListener('click', e => { const a = e.target.closest('a.cimg'); if (!a) return; e.preventDefault(); openModal(`<div style="padding:44px 16px 16px;text-align:center"><img src="${esc(a.dataset.img)}" style="max-width:100%;max-height:80vh;border:2px solid var(--line)"></div>`); });
    const inp = $('#chattx');
    inp.addEventListener('input', suggest); inp.addEventListener('click', suggest);
    inp.addEventListener('keydown', e => {
      const box = $('#csug');
      if (!box.hidden && sug.length) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sugK = (sugK + (e.key === 'ArrowDown' ? 1 : -1) + sug.length) % sug.length; box.querySelectorAll('.cs').forEach((d, k) => d.classList.toggle('on', k === sugK)); return; }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(sugK); return; }
        if (e.key === 'Escape') { box.hidden = true; return; }
      }
      if (e.key === 'Escape' && replyTo) { setReply(null); return; }
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
    });
    inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) $('#csug').hidden = true; }, 150));
    const cite = () => { const h = decodeURIComponent(location.hash.slice(1)); let m; const b = $('#ccite');
      const r = (m = h.match(/^item-(\d+)$/)) ? ['i', m[1]] : (m = h.match(/^mob-(\d+)$/)) ? ['m', m[1]] : (m = h.match(/^mapa-(.+)$/)) ? ['p', m[1]] : (m = h.match(/^quest-(\d+)$/)) ? ['i', m[1]] : null;
      const n = r && refName(r[0], r[1]); b.hidden = !n; if (!n) return;
      b.innerHTML = '+ Citar no chat: <b>' + esc(n) + '</b>';
      b.onclick = () => { const inp = $('#chattx'); const lab = refName(r[0], r[1]); inp.value = (inp.value && !/\s$/.test(inp.value) ? inp.value + ' ' : inp.value) + '"' + lab + '" '; refs.push([lab, r[0], r[1]]); inp.focus(); };
    };
    addEventListener('hashchange', cite); cite(); window._cite = cite;
    bindTip(); paint(true); if (store.get('mr-chatopen', false)) open(true);
  }
  return {recv, react, build, open, cur: () => curCh, viewing: () => (isOpen() || OVON) ? curCh : '', roomIds: () => ROOMS.map(r => r.id), setReply, members: on => { const w = $('#chatw'); if (w) { w.classList.toggle('mem', on); store.set('mr-cmem', on); PRES.paint(); } }};
})();

// ---------- perfil (Discord, bonequinhos, capas, conquistas) ----------
const PROF = (() => {
  const URLP = 'https://ntfy.sh/moonlight-guild-d8340048c635e535f';
  // bonequinhos: [roupa, detalhe, capa, chapéu, arma]
  const LOOK = {
    'Aprendiz': ['#c8a878', '#7a5a3a', '', 'none', 'dagger'], 'Super Aprendiz': ['#e0b040', '#3a5aa8', '', 'cap', 'dagger'],
    'Cavaleiro': ['#8a94a8', '#3b5fa8', '#2b4a9a', 'helm', 'sword'], 'Lorde': ['#6a6a80', '#d8b040', '#8a1a1a', 'helm', 'sword'],
    'Templário': ['#e8e8f0', '#c03030', '#b02828', 'helm', 'spear'], 'Paladino': ['#f0f0f8', '#d8b040', '#c03030', 'helm', 'spear'],
    'Sacerdote': ['#2a2a3a', '#e8d8a0', '', 'none', 'mace'], 'Sumo Sacerdote': ['#f0f0f0', '#3a5aa8', '#e8d8a0', 'mitre', 'mace'],
    'Monge': ['#c87830', '#5a3a20', '', 'none', 'fist'], 'Mestre': ['#a02a2a', '#d8b040', '', 'none', 'fist'],
    'Bruxo': ['#4a2a7a', '#d8b040', '#2a1a4a', 'wizard', 'staff'], 'Arquimago': ['#2a2a6a', '#c03030', '#1a1a3a', 'wizard', 'staff'],
    'Sábio': ['#3a6a4a', '#d8c890', '#2a4a3a', 'cap', 'book'], 'Professor': ['#6a3a8a', '#d8c890', '#3a2a5a', 'cap', 'book'],
    'Ferreiro': ['#8a5a30', '#d8a040', '', 'bandana', 'axe'], 'Mestre-Ferreiro': ['#5a3a20', '#f0a030', '', 'bandana', 'axe'],
    'Alquimista': ['#e8e8e0', '#4a7a3a', '#3a6a2a', 'none', 'potion'], 'Criador': ['#f0f0f0', '#a02a8a', '#6a2a6a', 'none', 'potion'],
    'Caçador': ['#4a7a3a', '#8a6a3a', '', 'feather', 'bow'], 'Atirador de Elite': ['#2a5a3a', '#d8b040', '', 'feather', 'bow'],
    'Bardo': ['#3a5aa8', '#d8b040', '#8a2a2a', 'beret', 'guitar'], 'Menestrel': ['#6a2a6a', '#d8b040', '#2a2a6a', 'beret', 'guitar'],
    'Odalisca': ['#d84a8a', '#f0d060', '', 'none', 'whip'], 'Cigana': ['#a02a6a', '#f0d060', '', 'none', 'whip'],
    'Mercenário': ['#3a3a4a', '#a02a2a', '', 'none', 'katar'], 'Algoz': ['#2a2a3a', '#6a2a8a', '', 'none', 'katar'],
    'Arruaceiro': ['#6a4a2a', '#2a2a2a', '#4a2a1a', 'bandana', 'dagger'], 'Desordeiro': ['#3a2a2a', '#c03030', '#2a1a1a', 'bandana', 'dagger'],
    'Taekwon': ['#f0f0f0', '#2a2a2a', '', 'none', 'fist'], 'Mestre Taekwon': ['#f0f0f0', '#c03030', '', 'none', 'fist'],
    'Espiritualista': ['#2a3a6a', '#c8a8f0', '#e8e8f0', 'hood', 'staff'], 'Ninja': ['#2a2a3a', '#a02a2a', '', 'hood', 'shuriken'], 'Justiceiro': ['#6a4a2a', '#2a2a2a', '', 'cowboy', 'gun'],
  };
  const HAIRS = ['#3a2418', '#1a1a22', '#c89a3a', '#e8d8a8', '#b03a2a', '#7a8ab0', '#e890b8', '#e8e8f0', '#5a9a4a'];
  const CLASSES = Object.keys(LOOK);
  const sprCache = {};
  const gU = id => (GIF.ready && GIF.idx[id]) ? gifUrl(id) : '';
  function chibi(cls, g, hair) {
    const key = cls + g + hair; if (sprCache[key]) return sprCache[key];
    const [body, acc, cape, hat, wp] = LOOK[cls] || LOOK['Aprendiz']; const H = HAIRS[hair | 0] || HAIRS[0]; const SK = '#f4c8a0', SK2 = '#d8a078';
    const W = 26, Hh = 34, px = Array.from({length: Hh}, () => Array(W).fill(null));
    const r = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (j >= 0 && j < Hh && i >= 0 && i < W) px[j][i] = c; };
    const p = (x, y, c) => r(x, y, 1, 1, c);
    if (cape) { r(7, 14, 12, 13, cape); r(6, 16, 1, 10, cape); r(19, 16, 1, 10, cape); }
    if (g === 'f' && hat !== 'hood') { r(6, 7, 3, 12, H); r(17, 7, 3, 12, H); }
    r(10, 23, 2, 6, '#3a3040'); r(14, 23, 2, 6, '#3a3040'); r(9, 28, 3, 2, '#4a2a1a'); r(14, 28, 3, 2, '#4a2a1a');
    r(9, 14, 8, 9, body); if (g === 'f') r(8, 20, 10, 4, body); r(9, 19, 8, 1, acc); p(12, 15, acc); p(13, 15, acc); p(12, 17, acc); p(13, 17, acc);
    r(7, 15, 2, 5, body); r(17, 15, 2, 5, body); r(7, 15, 2, 1, acc); r(17, 15, 2, 1, acc); r(7, 20, 2, 2, SK); r(17, 20, 2, 2, SK);
    r(8, 4, 10, 10, SK); r(9, 13, 8, 1, SK2);
    r(8, 3, 10, 3, H); r(7, 5, 2, 5, H); r(17, 5, 2, 5, H); r(9, 6, 3, 1, H); r(14, 6, 2, 1, H);
    r(10, 9, 1, 2, '#2a1a2a'); r(15, 9, 1, 2, '#2a1a2a'); p(10, 9, '#ffffff'); p(15, 9, '#ffffff'); p(9, 11, '#f0a0a0'); p(16, 11, '#f0a0a0'); p(12, 12, '#b0706a'); p(13, 12, '#b0706a');
    const G = '#c0c8d8', GD = '#7a8296', GO = '#e8c050', BR = '#7a4a2a';
    if (hat === 'helm') { r(8, 2, 10, 4, G); r(7, 4, 2, 5, G); r(17, 4, 2, 5, G); r(12, 1, 2, 2, acc); r(8, 5, 10, 1, GD); }
    else if (hat === 'wizard') { r(7, 4, 12, 2, body); r(9, 2, 8, 2, body); r(11, 0, 5, 2, body); p(16, 0, body); r(9, 4, 8, 1, acc); }
    else if (hat === 'cap') { r(8, 2, 10, 3, acc); r(17, 4, 3, 1, acc); }
    else if (hat === 'bandana') { r(8, 3, 10, 2, acc); p(18, 5, acc); p(19, 6, acc); }
    else if (hat === 'feather') { r(8, 2, 10, 3, '#5a7a3a'); r(17, 0, 1, 4, '#e84a3a'); r(18, 0, 1, 2, '#e84a3a'); }
    else if (hat === 'beret') { r(8, 2, 11, 3, acc); r(17, 1, 2, 1, acc); }
    else if (hat === 'mitre') { r(10, 0, 6, 4, '#f0f0f0'); r(12, 0, 2, 4, GO); r(9, 3, 8, 2, '#f0f0f0'); }
    else if (hat === 'hood') { r(7, 2, 12, 4, acc); r(6, 5, 2, 9, acc); r(18, 5, 2, 9, acc); if (cls === 'Ninja') r(9, 11, 8, 3, acc); }
    else if (hat === 'cowboy') { r(5, 4, 16, 1, BR); r(8, 1, 10, 3, BR); r(8, 3, 10, 1, '#2a1a10'); }
    if (wp === 'sword') { r(20, 8, 1, 12, G); r(21, 8, 1, 12, GD); r(19, 19, 4, 1, GO); r(20, 20, 2, 2, BR); }
    else if (wp === 'spear') { r(20, 2, 1, 22, BR); r(19, 2, 3, 1, G); r(20, 0, 1, 2, G); }
    else if (wp === 'staff') { r(20, 4, 1, 20, BR); r(19, 1, 3, 3, acc); p(20, 2, '#ffffff'); }
    else if (wp === 'mace') { r(20, 12, 1, 10, BR); r(19, 9, 3, 3, GO); }
    else if (wp === 'book') { r(18, 17, 5, 5, acc); r(19, 18, 3, 3, '#f0e8d0'); }
    else if (wp === 'axe') { r(20, 8, 1, 14, BR); r(21, 8, 3, 5, G); r(21, 12, 2, 1, GD); }
    else if (wp === 'potion') { r(19, 17, 3, 4, '#d84a4a'); p(20, 16, '#e8e8e8'); p(19, 17, '#ff9a9a'); }
    else if (wp === 'bow') { r(21, 8, 1, 14, BR); p(20, 7, BR); p(20, 22, BR); r(19, 9, 1, 12, '#e8e8e8'); }
    else if (wp === 'guitar') { r(19, 16, 4, 5, '#c07a3a'); r(21, 9, 1, 7, BR); p(20, 18, '#3a2010'); }
    else if (wp === 'whip') { r(19, 19, 1, 3, BR); p(20, 22, acc); p(21, 23, acc); p(22, 22, acc); p(23, 21, acc); }
    else if (wp === 'katar') { r(18, 18, 2, 3, GD); r(19, 13, 2, 5, G); p(19, 12, G); r(5, 18, 2, 3, GD); r(5, 13, 2, 5, G); }
    else if (wp === 'dagger') { r(19, 15, 1, 5, G); r(18, 20, 3, 1, GO); }
    else if (wp === 'shuriken') { p(21, 17, G); r(20, 18, 3, 1, G); p(21, 19, G); p(21, 18, GD); }
    else if (wp === 'gun') { r(18, 19, 6, 2, '#4a4a52'); r(18, 21, 2, 2, BR); }
    else if (wp === 'fist') { r(17, 20, 3, 2, acc); r(6, 20, 3, 2, acc); }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const x = cv.getContext('2d');
    for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
      if (px[j][i]) { x.fillStyle = px[j][i]; x.fillRect(i, j, 1, 1); }
      else if ([[0, 1], [1, 0], [0, -1], [-1, 0]].some(([a, b]) => px[j + b] && px[j + b][i + a])) { x.fillStyle = '#1a1022'; x.fillRect(i, j, 1, 1); }
    }
    return (sprCache[key] = cv.toDataURL());
  }
  const COVERS = {
    lua: ['Noite de lua', 'radial-gradient(circle at 82% 30%,#fff6c8 0 18px,#f6d97a33 19px 60px,transparent 61px),linear-gradient(160deg,#1a1440,#3a2a7a 60%,#7a4aa8)'],
    prontera: ['Prontera', 'linear-gradient(180deg,#5a9ad8,#a8d0f0 60%,#e8d8a8 61%,#c8b080)'],
    geffen: ['Geffen', 'radial-gradient(circle at 30% 70%,#a07af066,transparent 50%),linear-gradient(160deg,#1a2a5a,#4a3a9a,#2a1a4a)'],
    payon: ['Payon', 'linear-gradient(180deg,#f0b070,#c86a3a 55%,#3a5a2a 56%,#2a3a1a)'],
    glast: ['Glast Heim', 'radial-gradient(circle at 50% 120%,#8a2a2a,transparent 60%),linear-gradient(180deg,#0a0a14,#2a1a2a)'],
    juno: ['Juno', 'linear-gradient(180deg,#f8e8b0,#d8c8f0 50%,#a8b8e8)'],
    nifl: ['Niflheim', 'radial-gradient(circle at 70% 40%,#5aa87a55,transparent 45%),linear-gradient(170deg,#0e1a14,#1a2a2a,#2a1a3a)'],
    aurora: ['Aurora', 'linear-gradient(120deg,#0a1a3a,#1a6a6a 40%,#5ad8a0 55%,#3a2a8a 75%,#0a0a2a)'],
    sangue: ['Guerra do Emperium', 'linear-gradient(150deg,#2a0a0a,#8a1a1a 50%,#e8a040)'],
  };
  const ICONS = ['img/emblema.gif', 'img/icone.png'];
  const MOBAV = [1002, 1031, 1063, 1090, 1096, 1113, 1120, 1242, 1039, 1038, 1046, 1059, 1086, 1087, 1112, 1115, 1147, 1150, 1157, 1159, 1190, 1251, 1252, 1272, 1312, 1373, 1389, 1418, 1492, 1511, 1583, 1623, 1630, 1685, 1708, 1719, 1734, 1751, 1768, 1785];
  const BADGES = [['mvp', 'Caçador de MVP', '☠', [1, 10, 50, 150, 500], 'MVPs marcados no timer'], ['msg', 'Voz da guild', '✉', [10, 100, 500, 2000, 8000], 'mensagens no chat'],
    ['bld', 'Arquiteto', '⚒', [1, 3, 8, 15, 30], 'builds compartilhadas'], ['day', 'Fiel à Lua', '☾', [3, 15, 45, 120, 300], 'dias usando o programa'], ['rx', 'Expressivo', '♥', [10, 100, 400, 1500, 5000], 'reações no chat']];
  const TIER = [['Bronze', '#c88a5a'], ['Prata', '#c8d0e0'], ['Ouro', '#f0c850'], ['Platina', '#8ae8e0'], ['Lendário', '#e88af0']];
  const tierOf = (b, n) => { let t = -1; b[3].forEach((v, i) => { if (n >= v) t = i; }); return t; };
  const me = () => store.get('mr-id', null);
  const mine = () => { const p = store.get('mr-prof', null) || {av: {t: 'discord'}, cv: 'lua', ti: '', bio: '', ch: [], st: {}}; p.st = p.st || {}; p.ch = p.ch || []; return p; };
  const today = () => new Date().toISOString().slice(0, 10);
  let PR = store.get('mr-profs', {});
  const saveAll = () => { const ks = Object.keys(PR); if (ks.length > 120) ks.sort((a, b) => (PR[a].t || 0) - (PR[b].t || 0)).slice(0, ks.length - 120).forEach(k => delete PR[k]); store.set('mr-profs', PR); };
  const dav = d => d && d.id ? (d.av ? `https://cdn.discordapp.com/avatars/${d.id}/${d.av}.png?size=128` : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(d.id) >> 22n) % 6n)}.png`) : 'img/emblema.gif';
  const avSrc = p => { const a = p.av || {}; if (a.t === 'img' && a.v) return a.v; if (a.t === 'icon' && a.v) return a.v; if (a.t === 'mob' && a.v) return gU(+a.v) || 'img/emblema.gif'; return dav(p.d); };
  const discOf = () => { const m = me(); return m && m.user ? {id: m.user.id, av: m.user.avatar || '', un: m.user.username || '', gn: m.user.global_name || ''} : null; };
  const pack = () => { const p = mine(); return {av: p.av, cv: p.cv, ti: p.ti, bio: p.bio, ch: p.ch.slice(0, 8), st: p.st, pio: p.pio || 0, d: discOf()}; };
  function bump(k, n = 1) { if (!me()) return; const p = mine(); p.st[k] = (p.st[k] || 0) + n; store.set('mr-prof', p); dirty(); }
  let dT = 0; const dirty = () => { if (Date.now() - (store.get('mr-proft', 0) || 0) < 3 * 3600e3) return; clearTimeout(dT); dT = setTimeout(() => publish(), 60000); };
  let lastPub = 0;
  async function publish() {
    if (!window.moonDesk || !me()) return; lastPub = Date.now(); store.set('mr-proft', lastPub);
    const p = pack(); let body = {k: 'prof', u: SYN.uid, by: SYN.nick(), p}; const canon = () => 'prof|' + SYN.uid + '|' + JSON.stringify(body.p);
    body.sg = await ID.sign(canon()); let s = JSON.stringify(body);
    if (s.length > 3800 && p.av && p.av.t === 'img') { body.p = {...p, av: {t: 'discord'}}; body.sg = await ID.sign(canon()); s = JSON.stringify(body); }
    PR[SYN.uid] = {p: body.p, by: SYN.nick(), t: Date.now(), v: true}; saveAll();
    if (!(FB.on() && await FB.setKey('f', SYN.uid, s))) await SYN.postTo(URLP, s);
  }
  async function recv(b, t) {
    if (!b || !b.u || !b.p) return; const u = String(b.u).slice(0, 12); if (u === SYN.uid) return;
    const cur = PR[u]; if (cur && cur.t > t) return;
    PR[u] = {p: b.p, by: String(b.by || '').slice(0, 24), t, sg: b.sg, cn: 'prof|' + u + '|' + JSON.stringify(b.p), v: null}; saveAll();
    try { PR[u].v = await ID.check(u, PR[u].cn, b.sg); saveAll(); } catch (e) {}
  }
  ID.onVerified(async u => { const x = PR[u]; if (x && x.sg && x.v !== true) { x.v = await ID.check(u, x.cn, x.sg); saveAll(); } });
  const get = u => u === SYN.uid ? {p: pack(), by: SYN.nick(), v: true, me: true} : PR[u] || null;
  const nameOf = (u, fb) => { const x = get(u); const d = x && x.p && x.p.d; return (d && (d.gn || d.un)) || (x && x.by) || fb || 'Sem nome'; };
  const titleHtml = p => { const b = BADGES.find(x => x[0] === p.ti); if (b) { const t = tierOf(b, (p.st || {})[b[0]] || 0); if (t >= 0) return `<span class="ptitle" style="color:${TIER[t][1]}">${b[2]} ${esc(b[1])} · ${TIER[t][0]}</span>`; } if (p.ti === 'pio' && p.pio) return '<span class="ptitle" style="color:#ffd76a">✦ Pioneiro da Moonlight</span>'; return ''; };
  function chip() {
    const el = $('#pchip'); if (!el) return; const m = me();
    if (!m) { el.innerHTML = '<span class="pcav pdisc">' + DLOGO + '</span><span class="pcn"><b>Entrar</b><small>com Discord</small></span>'; el.onclick = () => ID.login(); return; }
    const p = pack(); const inf = ID.info(SYN.uid);
    el.innerHTML = `<img class="pcav" src="${esc(avSrc(p))}" alt="" onerror="this.src='img/emblema.gif'"><span class="pcn"><b>${esc(SYN.nick())}${inf && inf.ok ? ' <i class="vok">✔</i>' : ''}</b><small>${titleHtml(p) || 'Ver meu perfil'}</small></span>`;
    el.onclick = () => view(SYN.uid);
  }
  const DLOGO = '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.2a18 18 0 0 0-5.5 0L8.6 3a19.5 19.5 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.8 19.8 0 0 0 6 3l1.3-2a12.8 12.8 0 0 1-2-1l.5-.4a14 14 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.7 19.7 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';
  function charCard(c) { const [n, cls, lv, g, h] = c; return `<div class="pchar"><div class="pcspr"><img src="${chibi(cls, g, h)}" alt=""></div><b>${esc(n)}</b><small>${esc(cls)} · Nv ${+lv || 1}</small></div>`; }
  function view(u) {
    const x = get(u); if (!x) { toast('Essa pessoa ainda não mandou o perfil. Aparece quando ela abrir o programa conectada ao Discord.'); return; }
    const p = x.p || {}; const d = p.d || {}; const cov = (COVERS[p.cv] || COVERS.lua)[1]; const inf = ID.info(u); const ok = x.me ? !!(inf && inf.ok) : x.v === true;
    const st = p.st || {}; const bad = BADGES.map(b => { const n = st[b[0]] || 0, t = tierOf(b, n); const nx = b[3][t + 1]; return `<div class="pbad${t < 0 ? ' off' : ''}" title="${esc(b[1])}: ${n} ${esc(b[4])}${nx ? ' · próximo nível em ' + nx : ''}"><span style="color:${t >= 0 ? TIER[t][1] : '#555'}">${b[2]}</span><b>${esc(b[1])}</b><small>${t >= 0 ? TIER[t][0] : 'bloqueada'} · ${n}</small></div>`; }).join('') + (p.pio ? '<div class="pbad"><span style="color:#ffd76a">✦</span><b>Pioneiro</b><small>chegou na 0.5</small></div>' : '');
    openModal(`<div class="prof"><div class="pcov" style="background:${cov}"></div><div class="phead"><img class="pav" src="${esc(avSrc(p))}" alt="" onerror="this.src='img/emblema.gif'"><div class="pnm"><h2>${esc(nameOf(u, x.by))}${ok ? ' <i class="vok" title="Conta do Discord verificada">✔</i>' : ''}</h2><div class="small muted">${d.un ? '@' + esc(d.un) : ''}</div>${titleHtml(p)}</div>${x.me ? '<div class="pact"><button class="btn sm pri" id="pedit">Editar perfil</button><button class="btn sm" id="pref" title="Puxar de novo o nome e a foto do Discord">↻ Discord</button><button class="btn sm" id="pout" title="Sair da conta do Discord">Sair</button></div>' : ''}</div>
      ${p.bio ? `<p class="pbio">${esc(p.bio)}</p>` : ''}
      <h3 class="psec">Personagens</h3><div class="pchars">${(p.ch || []).map(charCard).join('') || `<p class="small muted">${x.me ? 'Você ainda não colocou seus personagens. Clique em Editar perfil.' : 'Nenhum personagem cadastrado.'}</p>`}</div>
      <h3 class="psec">Conquistas</h3><div class="pbads">${bad}</div></div>`);
    if (x.me) { $('#pref').onclick = async () => { await ID.refresh(true); view(SYN.uid); }; $('#pedit').onclick = () => edit(); $('#pout').onclick = () => { closeModal(); ID.logout(); }; }
  }
  function edit() {
    const p = mine(); const ch = p.ch.map(c => c.slice()); let av = {...p.av}; let cv = p.cv || 'lua'; const d = discOf();
    const avs = () => [['discord', dav(d), 'Foto do Discord'], ...ICONS.map(s => ['icon:' + s, s, 'Emblema']), ...MOBAV.map(id => ['mob:' + id, gU(id), ''])].filter(a => a[1]);
    const curK = () => av.t === 'discord' ? 'discord' : av.t === 'img' ? 'img' : av.t + ':' + av.v;
    const draw = () => {
      openModal(`<div class="prof pedit"><h2 style="color:var(--moon);margin:0 0 12px">Editar perfil</h2>
        <h3 class="psec">Foto</h3><div class="pavs">${avs().map(([k, s, t]) => `<button class="pavo${curK() === k ? ' on' : ''}" data-av="${esc(k)}" title="${esc(t)}"><img src="${esc(s)}" alt=""></button>`).join('')}<button class="pavo up${av.t === 'img' ? ' on' : ''}" id="pup" title="Enviar uma imagem do computador">${av.t === 'img' ? `<img src="${esc(av.v)}">` : '＋'}</button><input type="file" id="pupf" accept="image/*" hidden></div>
        <h3 class="psec">Capa</h3><div class="pcovs">${Object.entries(COVERS).map(([k, [n, bg]]) => `<button class="pcovo${k === cv ? ' on' : ''}" data-cv="${k}" style="background:${bg}"><span>${esc(n)}</span></button>`).join('')}</div>
        <div class="cg" style="margin-top:12px"><label>Título<select id="pti"><option value="">Nenhum</option>${BADGES.map(b => { const t = tierOf(b, p.st[b[0]] || 0); return t >= 0 ? `<option value="${b[0]}" ${p.ti === b[0] ? 'selected' : ''}>${b[2]} ${esc(b[1])} · ${TIER[t][0]}</option>` : ''; }).join('')}${p.pio ? `<option value="pio" ${p.ti === 'pio' ? 'selected' : ''}>✦ Pioneiro da Moonlight</option>` : ''}</select></label>
        <label>Frase do perfil<input id="pbio" maxlength="80" value="${esc(p.bio || '')}" placeholder="Ex.: Tyr de Glast, chama pra party"></label></div>
        <h3 class="psec">Personagens <small class="muted">(até 8)</small></h3><div id="pchs">${ch.map((c, i) => `<div class="pcrow"><img src="${chibi(c[1], c[3], c[4])}" alt=""><input data-i="${i}" data-f="0" maxlength="23" value="${esc(c[0])}" placeholder="Nome do personagem"><select data-i="${i}" data-f="1">${CLASSES.map(n => `<option ${n === c[1] ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><input data-i="${i}" data-f="2" type="number" min="1" max="99" value="${+c[2] || 99}" title="Nível"><select data-i="${i}" data-f="3"><option value="m" ${c[3] === 'm' ? 'selected' : ''}>♂</option><option value="f" ${c[3] === 'f' ? 'selected' : ''}>♀</option></select><span class="phair">${HAIRS.map((h, k) => `<button data-i="${i}" data-h="${k}" class="${(c[4] | 0) === k ? 'on' : ''}" style="background:${h}" title="Cor do cabelo"></button>`).join('')}</span><button class="ib" data-del="${i}" title="Tirar">✕</button></div>`).join('')}</div>
        ${ch.length < 8 ? '<button class="btn sm" id="padd">＋ Adicionar personagem</button>' : ''}
        <p style="margin-top:16px;display:flex;gap:8px"><button class="btn pri" id="psave">Salvar perfil</button><button class="btn" id="pcan">Cancelar</button></p></div>`);
      const keep = () => { p.ti = $('#pti').value; p.bio = $('#pbio').value.trim().slice(0, 80); };
      document.querySelectorAll('[data-av]').forEach(b => b.onclick = () => { keep(); const k = b.dataset.av; av = k === 'discord' ? {t: 'discord'} : {t: k.split(':')[0], v: k.slice(k.indexOf(':') + 1)}; draw(); });
      $('#pup').onclick = () => $('#pupf').click();
      $('#pupf').onchange = e => { const f = e.target.files[0]; if (!f) return; const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const s = Math.min(im.width, im.height); c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 64, 64); let q = .8, u = c.toDataURL('image/jpeg', q); while (u.length > 2600 && q > .3) { q -= .1; u = c.toDataURL('image/jpeg', q); } keep(); av = {t: 'img', v: u}; draw(); }; im.src = URL.createObjectURL(f); };
      document.querySelectorAll('[data-cv]').forEach(b => b.onclick = () => { keep(); cv = b.dataset.cv; draw(); });
      document.querySelectorAll('#pchs [data-f]').forEach(el => el.oninput = el.onchange = () => { const i = +el.dataset.i, f = +el.dataset.f; ch[i][f] = f === 2 ? Math.min(99, Math.max(1, +el.value || 1)) : f === 0 ? el.value.slice(0, 23) : el.value; if (f === 1 || f === 3) { keep(); draw(); } });
      document.querySelectorAll('#pchs [data-h]').forEach(b => b.onclick = () => { keep(); ch[+b.dataset.i][4] = +b.dataset.h; draw(); });
      document.querySelectorAll('#pchs [data-del]').forEach(b => b.onclick = () => { keep(); ch.splice(+b.dataset.del, 1); draw(); });
      if ($('#padd')) $('#padd').onclick = () => { keep(); ch.push(['', 'Lorde', 99, 'm', 0]); draw(); setTimeout(() => { const ins = document.querySelectorAll('#pchs input[data-f="0"]'); ins[ins.length - 1]?.focus(); }, 30); };
      $('#pcan').onclick = () => view(SYN.uid);
      $('#psave').onclick = () => { keep(); p.av = av; p.cv = cv; p.ch = ch.filter(c => String(c[0]).trim()).map(c => [String(c[0]).trim().slice(0, 23), c[1], +c[2] || 1, c[3] === 'f' ? 'f' : 'm', c[4] | 0]); store.set('mr-prof', p); chip(); publish(); toast('Perfil salvo.'); view(SYN.uid); };
    };
    draw();
  }
  // menu do botão direito em nomes
  let cm = null; const closeCm = () => { if (cm) { cm.remove(); cm = null; } };
  document.addEventListener('contextmenu', e => {
    const t = e.target.closest && e.target.closest('[data-pu]'); if (!t || !t.dataset.pu) return; e.preventDefault(); closeCm();
    const u = t.dataset.pu; cm = document.createElement('div'); cm.className = 'pmenu'; cm.innerHTML = `<b>${esc(nameOf(u, t.dataset.pn))}</b><button>Ver perfil</button>`;
    cm.style.left = Math.min(e.clientX, innerWidth - 180) + 'px'; cm.style.top = Math.min(e.clientY, innerHeight - 90) + 'px'; document.body.append(cm);
    cm.querySelector('button').onclick = () => { closeCm(); view(u); };
  });
  addEventListener('click', e => { closeCm(); const t = e.target.closest && e.target.closest('.cmu[data-pu],#honl [data-pu]'); if (t && t.dataset.pu) view(t.dataset.pu); }); addEventListener('blur', closeCm);
  // tela de entrada: o programa só funciona conectado ao Discord
  function gate() {
    let g = $('#pgate'); const need = !!window.moonDesk && !me();
    if (!need) { if (g) g.remove(); document.body.classList.remove('gated'); return; }
    document.body.classList.add('gated'); if (g) return;
    g = document.createElement('div'); g.id = 'pgate';
    g.innerHTML = `<div class="pgbox"><img src="img/emblema.gif" width="96" height="96" alt="" style="image-rendering:pixelated"><h1>Moonlight</h1><p>Para usar o programa, entre com a sua conta do Discord. É assim que a guild sabe quem é quem no chat, nos timers de MVP e nas builds.</p><button class="pgbtn" id="pgin">${DLOGO} Entrar com Discord</button><p class="small muted">O programa só vê o seu nome e a sua foto do Discord. Não tem acesso a mensagens nem a servidores.</p></div>`;
    document.body.append(g); $('#pgin').onclick = () => ID.login();
  }
  function onLogin() { const p = mine(); if (!p.pio && Date.now() < Date.UTC(2027, 1, 1)) { p.pio = 1; if (!p.ti) p.ti = 'pio'; store.set('mr-prof', p); } gate(); chip(); setTimeout(publish, 1500); }
  function listen() { FB.listenKeys('f', (u, v) => { try { const b = JSON.parse(v.b); if (b.k === 'prof') recv(b, v.t || Date.now()); } catch (e) {} }); try { const es = new EventSource(URLP + '/sse?since=12h'); es.onmessage = e => { try { const x = JSON.parse(e.data); if (x.event !== 'message') return; const b = JSON.parse(x.message); if (b.k === 'prof') recv(b, x.time * 1000); } catch (er) {} }; } catch (e) {} }
  function start() {
    gate(); chip(); if (window.moonDesk) listen();
    if (me()) { const p = mine(); if (p.lastDay !== today()) { p.lastDay = today(); p.st.day = (p.st.day || 0) + 1; store.set('mr-prof', p); } if (!p.pio && Date.now() < Date.UTC(2027, 1, 1)) { p.pio = 1; if (!p.ti) p.ti = 'pio'; store.set('mr-prof', p); } }
    if (window.moonDesk) { const due = () => Date.now() - (store.get('mr-proft', 0) || 0) > 6 * 3600e3; setTimeout(() => { if (due()) publish(); }, 8000); setInterval(() => { if (due()) publish(); }, 30 * 60000); }
    ID.onVerified(u => { if (u === SYN.uid) chip(); });
  }
  return {start, recv, view, bump, chip, gate, publish, onLogin, nameOf, avSrc: u => { const x = get(u); return x ? avSrc(x.p || {}) : 'img/emblema.gif'; }, chibi};
})();

// ---------- quem está online ----------
const PRES = (() => {
  const URLP = 'https://ntfy.sh/moonlight-guild-d8340048c635e535p', ON = 11.5 * 60000;
  let seen = store.get('mr-seen', {}); let es = null, lastHb = 0; const FBON = new Set();
  const clean = n => String(n || '').replace(/[^\p{L}\p{N} ._\-\[\]()]/gu, '').slice(0, 24);
  const prune = () => { const lim = Date.now() - 7 * 86400e3; for (const k in seen) if (seen[k].t < lim) delete seen[k]; };
  const save = () => { prune(); store.set('mr-seen', seen); };
  const mark = (u, by, t, off, rm, ch) => { if (!u) return; u = String(u).slice(0, 12); const cur = seen[u] || {}; if (t < (cur.t || 0) && !off) return; seen[u] = {by: clean(by) || cur.by || '', t: off ? Math.min(t, Date.now() - ON - 1000) : t, rm: Array.isArray(rm) ? rm.map(x => String(x).slice(0, 16)).slice(0, 20) : (off ? [] : cur.rm || []), ch: off ? '' : ch === undefined ? (cur.ch || '') : String(ch || '').slice(0, 20)}; };
  const online = () => Object.entries(seen).filter(([u, x]) => FBON.has(u) || Date.now() - x.t < ON);
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
  function paint() {
    const me = SYN.uid; if (window.moonDesk && SYN.nick()) mark(me, SYN.nick(), Date.now(), false, CHAT.roomIds(), CHAT.viewing());
    const cur = CHAT.cur(); const room = cur && cur.startsWith('r_') ? cur.slice(2) : null; const inR = x => x.ch === cur;
    const on = online(); const n = on.length; const onR = on.filter(([, x]) => inR(x)); const nR = onR.length; const chName = room ? '🔒 Na sala' : '# ' + cur;
    const pill = $('#online'); if (pill) { pill.hidden = !window.moonDesk && !n; pill.innerHTML = `<i></i>${n} online`; pill.title = on.map(([, x]) => x.by || 'sem nick').join(', ') || 'Ninguém online agora'; }
    const cnt = $('#cmemn'); if (cnt) cnt.textContent = nR;
    const ho = $('#honl'); if (ho) ho.innerHTML = `<div class="olc">${n}<small>${n === 1 ? 'pessoa' : 'pessoas'} com o programa aberto</small></div><div class="ol" style="margin-top:12px">${on.slice(0, 12).map(([u, x]) => `<span data-pu="${esc(u)}" data-pn="${esc(x.by)}"><i></i>${esc(x.by || 'sem nick')}</span>`).join('')}</div>${window.moonDesk ? '' : '<p class="small muted" style="margin-top:10px">Os online aparecem no programa da Moonlight para PC.</p>'}`;
    const box = $('#cmem'); if (box) {
      const all = Object.entries(seen).filter(([, x]) => x.by && inR(x) && Date.now() - x.t < ON).sort((a, b) => (Date.now() - b[1].t < ON) - (Date.now() - a[1].t < ON) || a[1].by.localeCompare(b[1].by));
      box.innerHTML = `<div class="cmh" title="Quem está com o chat aberto neste canal. ${n} com o programa aberto.">${chName} · ${nR}</div>` + (all.map(([u, x]) => { const o = Date.now() - x.t < ON; return `<div class="cmu${o ? ' on' : ''}" data-pu="${esc(u)}" data-pn="${esc(x.by)}" title="${o ? 'Online agora' : 'Visto ' + ago(x.t)}"><i></i><span>${esc(x.by)}${u === me ? ' <em>(você)</em>' : ''}</span>${o ? '' : `<small>${ago(x.t)}</small>`}</div>`; }).join('') || '<div class="muted small" style="padding:6px">Ninguém por aqui ainda.</div>');
    }
    if (window.moonDesk?.ovPush) { const all = Object.entries(seen).filter(([, x]) => x.by && inR(x) && Date.now() - x.t < ON).sort((a, b) => (Date.now() - b[1].t < ON) - (Date.now() - a[1].t < ON) || a[1].by.localeCompare(b[1].by)).slice(0, 40);
      window.moonDesk.ovPush({t: 'online', n: nR, list: all.map(([u, x]) => ({u, by: x.by, on: Date.now() - x.t < ON, ago: ago(x.t), me: u === me}))}); }
  }
  async function hb(force) {
    if (!window.moonDesk || !SYN.uid || !SYN.nick()) return; if (!force && Date.now() - lastHb < 540000) return; lastHb = Date.now();
    const body = JSON.stringify({k: 'hb', u: SYN.uid, by: SYN.nick() || '', rm: CHAT.roomIds(), ch: CHAT.viewing(), id: ID.pubObj() || undefined});
    if (FB.on() && await FB.setKey('p', SYN.uid, body, true)) return;
    await SYN.postTo(URLP, body);
  }
  function connect() {
    FB.listenKeys('p', (u, v) => { try { const b = JSON.parse(v.b); if (b.k !== 'hb' || String(b.u).slice(0, 12) !== u) return; FBON.add(u); mark(u, b.by, Date.now(), false, b.rm, b.ch || ''); if (b.id) ID.seen(u, b.id); save(); paint(); } catch (e) {} }, u => { FBON.delete(u); mark(u, '', Date.now(), true); save(); paint(); });
    try { es = new EventSource(URLP + '/sse?since=6m'); es.onmessage = e => { try { const x = JSON.parse(e.data); if (x.event !== 'message') return; const b = JSON.parse(x.message); if (b.k === 'hb') { mark(b.u, b.by, x.time * 1000, false, b.rm, b.ch || ''); if (b.id) ID.seen(String(b.u).slice(0, 12), b.id); } else if (b.k === 'bye') mark(b.u, b.by, x.time * 1000, true); save(); paint(); } catch (er) {} }; } catch (e) {}
  }
  function start() {
    connect(); setTimeout(() => hb(true), 2500); setInterval(() => hb(), 600000); setInterval(paint, 30000); paint();
    addEventListener('beforeunload', () => { if (FB.on()) { FB.delKey('p', SYN.uid); return; } if (window.moonDesk) SYN.postTo(URLP, JSON.stringify({k: 'bye', u: SYN.uid, by: SYN.nick() || ''})); });
    $('#online')?.addEventListener('click', () => { CHAT.open(true); CHAT.members(true); });
  }
  let soonT = 0, lastForce = 0; const hbSoon = () => { clearTimeout(soonT); paint(); soonT = setTimeout(() => { lastForce = Date.now(); hb(true); }, FB.on() ? 1200 : Math.max(4000, 60000 - (Date.now() - lastForce))); };
  return {start, paint, hbSoon, people: () => Object.entries(seen).map(([u, x]) => [u, x.by, Date.now() - x.t < ON, x.rm || []]), nameOf: u => (seen[u] || {}).by || '', seenMsg: (u, by, t) => { mark(u, by, t); save(); }, hbNow: () => hb(true)};
})();

// comandos do menu da bandeja
if (window.moonDesk?.onPopCmd) {
  window.moonDesk.onPopCmd((cmd, arg) => {
    if (cmd === 'open') { if (arg) location.hash = arg; }
    else if (cmd === 'radio') { if (!$('#radio').classList.contains('on')) $('#ropen').click(); $('#rplay').click(); setTimeout(popPush, 300); }
    else if (cmd === 'rnext') { $('#rnext').click(); setTimeout(popPush, 300); }
    else if (cmd === 'alarm') { const c = alarmCfg(); c.on = !c.on; store.set('mr-alarm', c); const el = $('#alon'); if (el) el.checked = c.on; popPush(); }
  });
  const au = $('#raud'); if (au) for (const ev of ['play', 'pause']) au.addEventListener(ev, () => setTimeout(popPush, 50));
}

// checagem automática enquanto o programa está aberto
if (window.moonDesk?.checkUpdate) {
  let lastChk = Date.now();
  const quiet = () => { if (Date.now() - lastChk < 60e3) return; lastChk = Date.now(); window._quietChk = true; window.moonDesk.checkUpdate(); };
  setInterval(quiet, 3 * 60e3);
  addEventListener('focus', quiet);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) quiet(); });
}

// ---------- proteção e créditos ----------
addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
for (const ev of ['copy', 'cut']) addEventListener(ev, e => { if (e.target.closest && e.target.closest('input,textarea')) return; e.preventDefault(); toast('Conteúdo da Moonlight protegido. Feito por caum.'); });
addEventListener('dragstart', e => { if (!e.target.closest || !e.target.closest('input,textarea')) e.preventDefault(); });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) e.preventDefault(); if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(e.key.toLowerCase()))) e.preventDefault(); });
async function openNovidades() {
  try {
    const L = await fetch('data/novidades.json').then(r => r.json());
    openModal(MCSS + `<div class="mh"><img src="img/emblema.gif" width="72" height="72" alt="" style="image-rendering:pixelated"><div><h2>Notas de atualização</h2><p class="muted" style="margin:6px 0 0">Guia Moonlight · por caum</p></div></div><div class="mb">${L.map(n => `<div class="card"><b style="font-family:var(--px);color:var(--moon)">Versão ${esc(n.rot || n.v)}</b> <span class="small muted">${esc(n.data)}</span><ul style="margin:8px 0 0;padding-left:20px">${n.itens.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div>`);
    store.set('mr-novid', L[0].v);
  } catch (e) {}
}
$('#novid').onclick = e => { e.preventDefault(); openNovidades(); };
fetch('versao.json').then(r => r.json()).then(v => { const seen = store.get('mr-novid', 0); if (seen && v.v > seen) setTimeout(openNovidades, 2500); else if (!seen) store.set('mr-novid', v.v); }).catch(() => {});

// Zoom com Ctrl + rodinha em Itens e Quests
{
  const Z = {ilist: ['--zi', 'mr-zi'], qlist: ['--zq', 'mr-zq'], mvcols: ['--zm', 'mr-zm']};
  for (const k in Z) document.documentElement.style.setProperty(Z[k][0], store.get(Z[k][1], 1));
  let zt; const zbadge = document.createElement('div'); zbadge.id = 'zbadge'; document.body.append(zbadge);
  const setZ = (k, z) => { z = Math.round(Math.min(1.5, Math.max(0.4, z)) * 10) / 10; document.documentElement.style.setProperty(Z[k][0], z); store.set(Z[k][1], z); zbadge.textContent = 'Zoom ' + Math.round(z * 100) + '%'; zbadge.style.opacity = 1; clearTimeout(zt); zt = setTimeout(() => zbadge.style.opacity = 0, 1200); };
  const cur = () => ['ilist', 'qlist', 'mvcols'].find(id => { const el = document.getElementById(id); return el && el.offsetParent; });
  window.addEventListener('wheel', e => { if (!e.ctrlKey) return; const k = cur(); if (!k) return; e.preventDefault(); setZ(k, store.get(Z[k][1], 1) + (e.deltaY < 0 ? 0.1 : -0.1)); }, {passive: false});
  window.addEventListener('keydown', e => { if (!e.ctrlKey) return; const k = cur(); if (!k) return; if (e.key === '0') { e.preventDefault(); setZ(k, 1); } else if (e.key === '-' ) { e.preventDefault(); setZ(k, store.get(Z[k][1], 1) - 0.1); } else if (e.key === '=' || e.key === '+') { e.preventDefault(); setZ(k, store.get(Z[k][1], 1) + 0.1); } });
}

boot();
}

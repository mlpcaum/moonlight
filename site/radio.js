{
'use strict';
const $ = s => document.querySelector(s);
const st = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const au = $('#raud');
let list = [], order = [], pos = 0, shuffle = st.get('mr-rshuf', true), rep = st.get('mr-rrep', false), q = '';
au.volume = st.get('mr-rvol', 0.5); $('#rvol').value = au.volume;
const label = n => n.replace(/\.(mp3|ogg|wav|m4a|flac)$/i, '').replace(/^(\d+)$/, 'Faixa $1');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const tm = s => !isFinite(s) ? '0:00' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function mkOrder(keep) {
  order = list.map((_, i) => i);
  if (shuffle) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  pos = 0; if (keep != null) { const k = order.indexOf(keep); if (k >= 0) { order.splice(k, 1); order.unshift(keep); } }
}
const curIdx = () => list.length ? order[pos] : -1;
function paintList() {
  const el = $('#rlist');
  if (!list.length) { el.innerHTML = `<div class="rempty">Escolha a pasta <b>BGM</b> que fica dentro da pasta do MoonRO no seu computador.<br><button class="btn sm pri" id="rpick2">📁 Escolher pasta</button></div>`; $('#rpick2').onclick = pick; $('#rcount').textContent = ''; return; }
  const c = curIdx(), qq = q.toLowerCase();
  const L = list.map((t, i) => [t, i]).filter(([t]) => !qq || label(t.name).toLowerCase().includes(qq));
  el.innerHTML = L.map(([t, i]) => `<div class="rti${i === c ? ' cur' : ''}" data-i="${i}"><span class="n">${i === c && !au.paused ? '▶' : i + 1}</span><span class="t">${esc(label(t.name))}</span></div>`).join('') || '<div class="rempty">Nenhuma faixa com esse nome.</div>';
  $('#rcount').textContent = list.length + ' faixas';
  el.querySelectorAll('.rti').forEach(d => d.onclick = () => { const i = +d.dataset.i; const k = order.indexOf(i); pos = k >= 0 ? k : 0; play(); });
}
function paint() {
  $('#rshuf').classList.toggle('on', shuffle); $('#rrep').classList.toggle('on', rep);
  $('#rplay').textContent = au.paused ? '▶\ufe0e' : '⏸\ufe0e'; $('#rplay').setAttribute('aria-label', au.paused ? 'Tocar' : 'Pausar');
  $('#radio').classList.toggle('play', !au.paused);
  if (!list.length) { $('#rtitle').textContent = 'Rádio Moonlight'; $('#rsub').textContent = 'Escolha a pasta BGM do seu cliente MoonRO'; $('#rnum').textContent = '♪'; }
  else { const i = curIdx(), t = list[i]; $('#rtitle').textContent = label(t.name); $('#rsub').textContent = `${i + 1} de ${list.length} · ${shuffle ? 'aleatório' : 'em ordem'}${rep ? ' · repetindo' : ''}`; $('#rnum').textContent = '#' + (i + 1); }
  paintList();
}
function play() {
  if (!list.length) { pick(); return; }
  const t = list[curIdx()];
  if (au.dataset.src !== t.url) { au.src = t.url; au.dataset.src = t.url; }
  au.play().catch(() => {}); paint();
  const el = document.querySelector('.rti.cur'); if (el) el.scrollIntoView({block: 'nearest'});
}
function setList(l, autoplay) {
  list = l.filter(x => /\.(mp3|ogg|wav|m4a|flac)$/i.test(x.name)).sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true}));
  mkOrder(); paint();
  if (list.length && autoplay) play(); else if (!list.length && l.length) $('#rsub').textContent = 'Nenhuma música nessa pasta. Procure a pasta BGM dentro do MoonRO.';
}
async function pick() {
  if (window.moonDesk) { const l = await window.moonDesk.pickBgm(); if (l) setList(l, true); return; }
  $('#rfiles').click();
}
$('#rfiles').addEventListener('change', e => { for (const x of list) if (x.url.startsWith('blob:')) URL.revokeObjectURL(x.url); setList([...e.target.files].map(f => ({name: f.name, url: URL.createObjectURL(f)})), true); });
$('#rpick').onclick = pick;
$('#rplay').onclick = () => { if (au.paused || !au.src) play(); else { au.pause(); paint(); } };
$('#rnext').onclick = () => { if (!list.length) return; pos = (pos + 1) % list.length; play(); };
$('#rprev').onclick = () => { if (!list.length) return; if (au.currentTime > 4) { au.currentTime = 0; return; } pos = (pos - 1 + list.length) % list.length; play(); };
$('#rshuf').onclick = () => { shuffle = !shuffle; st.set('mr-rshuf', shuffle); mkOrder(curIdx() >= 0 ? curIdx() : null); paint(); };
$('#rrep').onclick = () => { rep = !rep; st.set('mr-rrep', rep); paint(); };
$('#rvol').oninput = e => { au.volume = +e.target.value; st.set('mr-rvol', au.volume); };
$('#rq').oninput = e => { q = e.target.value.trim(); paintList(); };
au.addEventListener('ended', () => { if (rep) { au.currentTime = 0; au.play().catch(() => {}); } else $('#rnext').onclick(); });
au.addEventListener('play', paint); au.addEventListener('pause', paint);
au.addEventListener('timeupdate', () => { $('#rprog i').style.width = (au.duration ? au.currentTime / au.duration * 100 : 0) + '%'; $('#rcur').textContent = tm(au.currentTime); $('#rdur').textContent = tm(au.duration); });
$('#rprog').onclick = e => { if (au.duration) au.currentTime = e.offsetX / e.currentTarget.clientWidth * au.duration; };
const open = on => { $('#radio').classList.toggle('on', on); $('#ropen').classList.toggle('on', on); if (on) { const el = document.querySelector('.rti.cur'); if (el) el.scrollIntoView({block: 'nearest'}); } };
$('#ropen').onclick = () => open(!$('#radio').classList.contains('on'));
$('#rclose').onclick = () => open(false);
if (window.moonDesk) window.moonDesk.listBgm().then(l => { if (l && l.length) setList(l, false); }).catch(() => {});
paint();
}

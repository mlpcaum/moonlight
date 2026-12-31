{
'use strict';
const $ = s => document.querySelector(s);
const st = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const au = $('#raud');
let list = [], order = [], pos = 0, shuffle = st.get('mr-rshuf', true);
au.volume = st.get('mr-rvol', 0.5); $('#rvol').value = au.volume;
const label = n => n.replace(/\.(mp3|ogg|wav|m4a|flac)$/i, '').replace(/^(\d+)$/, 'Faixa $1');
function mkOrder() {
  order = list.map((_, i) => i);
  if (shuffle) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  pos = 0;
}
function paint() {
  $('#rshuf').classList.toggle('on', shuffle);
  $('#rplay').textContent = au.paused ? '▶' : '⏸';
  $('#rplay').setAttribute('aria-label', au.paused ? 'Tocar' : 'Pausar');
  if (!list.length) { $('#rtitle').textContent = 'Rádio Moonlight'; $('#rsub').textContent = 'Escolha a pasta BGM do seu cliente MoonRO (dentro da pasta do jogo)'; return; }
  const t = list[order[pos]];
  $('#rtitle').textContent = label(t.name); $('#rsub').textContent = `${pos + 1} de ${list.length} · ${shuffle ? 'aleatório' : 'em ordem'}`;
}
function play() {
  if (!list.length) { pick(); return; }
  const t = list[order[pos]];
  if (au.dataset.src !== t.url) { au.src = t.url; au.dataset.src = t.url; }
  au.play().catch(() => {}); paint();
}
function setList(l) {
  list = l.filter(x => /\.(mp3|ogg|wav|m4a|flac)$/i.test(x.name)).sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true}));
  mkOrder(); paint();
  if (list.length) play(); else $('#rsub').textContent = 'Nenhuma música nessa pasta. Procure a pasta BGM dentro do MoonRO.';
}
async function pick() {
  if (window.moonDesk) { const l = await window.moonDesk.pickBgm(); if (l) setList(l); return; }
  $('#rfiles').click();
}
$('#rfiles').addEventListener('change', e => {
  for (const x of list) if (x.url.startsWith('blob:')) URL.revokeObjectURL(x.url);
  setList([...e.target.files].map(f => ({name: f.name, url: URL.createObjectURL(f)})));
});
$('#rpick').onclick = pick;
$('#rplay').onclick = () => { if (au.paused || !au.src) play(); else { au.pause(); paint(); } };
$('#rnext').onclick = () => { if (!list.length) return; pos = (pos + 1) % list.length; play(); };
$('#rprev').onclick = () => { if (!list.length) return; if (au.currentTime > 4) { au.currentTime = 0; return; } pos = (pos - 1 + list.length) % list.length; play(); };
$('#rshuf').onclick = () => { shuffle = !shuffle; st.set('mr-rshuf', shuffle); const cur = order[pos]; mkOrder(); if (cur != null) pos = Math.max(0, order.indexOf(cur)); paint(); };
$('#rvol').oninput = e => { au.volume = +e.target.value; st.set('mr-rvol', au.volume); };
au.addEventListener('ended', () => $('#rnext').onclick());
au.addEventListener('play', paint); au.addEventListener('pause', paint);
au.addEventListener('timeupdate', () => { $('#rprog i').style.width = (au.duration ? au.currentTime / au.duration * 100 : 0) + '%'; });
$('#rprog').onclick = e => { if (au.duration) au.currentTime = e.offsetX / e.currentTarget.clientWidth * au.duration; };
const open = on => { $('#radio').classList.toggle('on', on); document.body.classList.toggle('radio', on); $('#ropen').classList.toggle('on', on); };
$('#ropen').onclick = () => open(!$('#radio').classList.contains('on'));
$('#rclose').onclick = () => { au.pause(); open(false); };
if (window.moonDesk) window.moonDesk.listBgm().then(l => { if (l && l.length) { list = []; setList(l); au.pause(); open(true); paint(); } }).catch(() => {});
paint();
}

const hex = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].map(b=>b.toString(16).padStart(2,'0')).join('');
const db = await (await fetch('/assets/data/moonro-database.json',{cache:'no-store'})).arrayBuffer();
const j = JSON.parse(new TextDecoder().decode(db));
const pages = ['sistemas','multi-rate','quests-de-lvl','woe','battleground','quests','instancias','eventos','comandos','comercio','sobre','wiki'];
const ph = {};
for (const p of pages) { try { const t = await (await fetch('/'+p+'.html',{cache:'no-store'})).text(); const txt = t.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<style[\s\S]*?<\/style>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').replace(/Atualizado em [^ ]+ [^ ]+/g,''); ph[p] = (await hex(new TextEncoder().encode(txt))).slice(0,16); } catch(e) { ph[p]='err'; } }
({db: (await hex(db)).slice(0,16), bytes: db.byteLength, counts: j.counts, pages: ph})

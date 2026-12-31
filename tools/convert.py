# Converte a database do MoonRO para o formato do moonbot.
import json, re, sys
src = json.load(open('sys.argv[2] if len(sys.argv)>2 else 'raw/moonro-database.json''))
old = json.load(open('__import__('os').path.join(__import__('os').path.dirname(__file__),'ref/moonbot-db.json')'))
RACE = {'Demihuman':'Humanoide','Formless':'Amorfo','Brute':'Bruto','Demon':'Demônio','Plant':'Planta','Insect':'Inseto','Undead':'Morto-Vivo','Fish':'Peixe','Angel':'Anjo','Dragon':'Dragão'}
ELE = {'Earth':'Terra','Neutral':'Neutro','Dark':'Sombrio','Fire':'Fogo','Wind':'Vento','Water':'Água','Undead':'Morto-Vivo','Ghost':'Fantasma','Poison':'Veneno','Holy':'Sagrado'}
SIZE = {'Medium':'Médio','Large':'Grande','Small':'Pequeno'}
MAPN = src['mapNames']
IT = {i['id']: i for i in src['items']}
MO = {m['id']: m for m in src['monsters']}

def clean(d):
    d = re.sub(r'\^[0-9a-fA-F]{6}', '', d or '')
    out = []
    for ln in d.split('\n'):
        ln = ln.strip()
        if not ln or re.match(r'^(Peso|Classe|Classes que utilizam|Defesa|Ataque|Nível|Nivel|Propriedade|Slots?|Força de Ataque|Nível da arma|Nível necessário|Equipa em|Local)\s*:', ln, re.I):
            continue
        out.append(ln)
    return ' '.join(out)

def mapn(code):
    return MAPN.get(code, code)

# nomes únicos para itens
names = {}
for i in src['items']:
    n = i['name'].strip()
    if n in names and names[n] != i['id']:
        n = f"{n} ({i['id']})"
    names[n] = i['id']
IDNAME = {v: k for k, v in names.items()}

mobs = []
for m in src['monsters']:
    if m.get('class') in ('Battlefield', 'Guardian'):
        continue
    maps = []
    resp = []
    for mp in m.get('maps') or []:
        cnt = mp.get('count') or sum(r.get('count', 0) for r in mp.get('respawns') or [])
        maps.append([mapn(mp['map']), mp['map'], cnt])
        for r in mp.get('respawns') or []:
            base = r.get('baseMs') or 0
            if base >= 600000 and (m.get('mvp') or m.get('bossType') == 'miniboss'):
                resp.append([mapn(mp['map']), mp['map'], round(base / 60000), max(1, round((r.get('randomMs') or 0) / 60000))])
    maps.sort(key=lambda x: -x[2])
    drops = []
    for d in m.get('drops') or []:
        it = IT.get(d['item'])
        if not it: continue
        drops.append([IDNAME.get(d['item'], it['name']), round(d['rate'] / 100, 2)])
    el = ELE.get(m['element'], m['element']) + str(m.get('elementLevel') or 1)
    o = dict(n=m['name'].strip(), en=m.get('aegis', ''), id=m['id'], lv=m['level'], hp=m['hp'], be=m['baseExp'], je=m['jobExp'],
             race=RACE.get(m['race'], m['race']), el=el, size=SIZE.get(m['size'], m['size']), agg=bool(m.get('aggressive')),
             flee=m['level'] + (m.get('agi') or 0), hit=m['level'] + (m.get('dex') or 0), defn=m.get('def') or 0, mdef=m.get('mdef') or 0,
             atk=[m.get('atk') or 0, m.get('atk2') or 0], mvp=bool(m.get('mvp')), boss=m.get('class') == 'Boss',
             maps=maps, drops=drops)
    if resp:
        o['respawn'] = sorted(resp, key=lambda r: r[2])
    mobs.append(o)

names_with_maps = {m['n'] for m in mobs if m['maps']}
for m in mobs:
    if not m['maps'] and m['n'] in names_with_maps:
        m['n'] = m['n'] + ' (evento/instância)'
mobs_by_id = {m['id']: m for m in mobs}
items = {}
for i in src['items']:
    n = IDNAME.get(i['id'], i['name'])
    srcs = []
    for d in i.get('droppedBy') or []:
        m = mobs_by_id.get(d['mob'])
        if not m: continue
        srcs.append([m['n'], m['lv'], round(d['rate'] / 100, 2), m['maps'][:2], m['boss']])
    srcs.sort(key=lambda s: -s[2])
    loc = list((i.get('locations') or {}).keys())
    items[n] = dict(en=i.get('original', ''), id=i['id'], t=i['type'], sub=i.get('subType') or None, slots=i.get('slots') or 0,
                    atk=i.get('attack') or None, matk=i.get('magicAttack') or None, df=i.get('defense') or None,
                    lv=i.get('level') or None, wlv=i.get('weaponLevel') or None, fx=clean(i.get('description'))[:400],
                    src=srcs, loc=loc, buy=i.get('buy'), sell=i.get('sell'))
db = dict(mobs=mobs, items=items, attr=old['attr'], server='MoonRO')
json.dump(db, open(sys.argv[1], 'w'), ensure_ascii=False, separators=(',', ':'))
print('mobs', len(mobs), 'mvp', sum(m['mvp'] for m in mobs), 'com respawn', sum('respawn' in m for m in mobs), 'items', len(items))

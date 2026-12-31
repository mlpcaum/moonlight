// Conteúdo dos sistemas do MoonRO (wiki oficial, dezembro de 2026)
window.WIKI = [
 {id:'rates', t:'Modalidades 1x, 25x e 50x', tags:'rate multi-rate modalidade exp drop', rows:[
  ['1x · Clássico','+20% de drop, Relíquia de Classe visual ao chegar no nível máximo, equipamentos do Éden e +50% de EXP no Battle Pass.'],
  ['25x · Equilibrado','+5% de drop e +20% de EXP no Battle Pass.'],
  ['50x · Acelerado','Evolução acelerada. As chances de drop da database são as do 50x.'],
  ['Mundo','As três modalidades dividem o mesmo mundo pré-renewal 99/70 com transclasse. EXP de MVP 2x.']]},
 {id:'comandos', t:'Comandos', tags:'comando @ autoloot noks whereis whodrops', rows:[
  ['@noks','Impede que jogadores fora do grupo roubem seus monstros.'],
  ['@autoloot · @alootid','Pega itens automaticamente, todos ou só os IDs escolhidos.'],
  ['@ignoreloot','Tira IDs do autoloot. @ignoreloot 569 ignora, -569 remove, list mostra, reset limpa.'],
  ['@showexp','Mostra a EXP de cada monstro morto.'],
  ['@whereis · @whodrops','Onde o monstro nasce e quem dropa um item.'],
  ['@go','Teleporte para cidades.'],
  ['@mvprank · @pvprank · @bgrank','Rankings de MVP, PvP e Battleground.'],
  ['@presenca','Contador de presença (1 ponto a cada 30 min online) e loja.'],
  ['@bp','Battle Pass.'],
  ['@joinbg · @leavebg','Entra e sai da fila da Battleground.'],
  ['@evento','Central e loja de eventos.'],
  ['@storage · @storage2 a 5','Armazém. O 2 é VIP; do 3 ao 5 com Ticket de Expansão de Armazém (por conta).'],
  ['@vip · @buff','Sala VIP e buffs VIP.'],
  ['@homstats','Atributos do homúnculo.'],
  ['@die','Mata o próprio personagem (perde EXP).'],
  ['Atalhos','Alt + P: Conquistas. Alt + U: Missões. Alt + D: Guia Rápido.']]},
 {id:'npcs', t:'NPCs de Prontera', tags:'npc navi prontera localização', rows:[
  ['Mestre das Instâncias','/navi prontera 182/215'],['Quests de LVL','/navi prontera 170/227'],['Teleporte da Caverna Elemental','/navi prontera 170/192'],
  ['Quests de acesso','/navi prontera 160/192'],['Kafra do Éden (1x)','/navi prontera 156/200'],['Casa do Ferreiro','/navi prontera 178/185'],
  ['Batista, refino seguro','/navi prt_in 63/54'],['Mestre de Classes','/navi prontera 152/192'],['Habilidades de Platina','/navi prontera 127/213'],
  ['Plagiador','/navi prontera 166/231'],['Mercado Negro','/navi prontera 186/195'],['Guild Point','/navi prontera 186/211'],
  ['Informações da WoE','/navi prontera 155/216'],['Batalha Campal','/navi prontera 146/174'],['Loja da Batalha','/navi prontera 143/178'],
  ['Consumíveis BG','/navi prontera 146/168'],['Encantador BG','/navi prontera 138/166'],['Ranking MVP / PvP / BG','/navi prontera 168/202 · 173/202 · 178/202'],
  ['Loja de Votos','/navi prontera 139/181'],['Quest dos Dragões','/navi prontera 128/202'],['Reciclador de Galhos','/navi prontera 131/217'],
  ['Conversora de Visuais','/navi prontera 165/168'],['Garota Negociante (carrinho, falcão, peco)','/navi prontera 123/209'],['Estilista','/navi prontera 165/174'],
  ['Celebrante (casamento)','/navi prontera 193/173'],['Cassino','/navi prontera 132/182'],['Balões Poring','/navi jupe_ele 36/34']]},
 {id:'instancias', t:'Instâncias', tags:'instancia santuario torre sem fim nidhogg orcs bafome', rows:[
  ['Como entrar','Mestre das Instâncias em /navi prontera 182/215. Grupo de 2 ou mais, todos na faixa de nível. O líder cria, os outros entram.'],
  ['Santuário Selado · 75+','Até 2 h, nova tentativa em 12 h. Ache o Pingente do Espírito nas lápides, 10 Essências de Fogo (só o líder) e um Medalhão do Apóstolo para cada membro. No 2º andar, o altar em 79/65 inicia o Bafomé selado: siga os avisos e use os selos.'],
  ['Torre Sem Fim · 50+','Até 4 h, nova tentativa em 7 dias. Limpe cada andar para abrir o portal. Cinzas da Escuridão no braseiro do 1º andar pulam para os andares 26, 51 ou 76. No fim: Entweihen Crothen e Naght Sieger. As duas Lâminas Gêmeas viram Terror Violeta.'],
  ['Ninho de Nidhoggur · 70+','Até 1 h, nova tentativa em 3 dias. Mate 6 Rhyncho e 6 Phylla em 30 min, atravesse o labirinto e derrote a Sombra de Nidhogg.'],
  ['Memória dos Orcs · 30 a 80','Até 1 h, nova tentativa em 2 h. Não mate tudo no 1º andar (gera reforços). No 2º, o líder acende as tochas em 3 sequências de 4. Chefes finais: Shaman Cargalache e Orc Herói.']]},
 {id:'bg', t:'Battleground', tags:'bg battleground emblema bravura valor guerra happy hour', rows:[
  ['Entrar','@joinbg ou /navi prontera 146/174. Nível 90+ e classe trans ou expandida (Super Aprendiz, Justiceiro, Ninja, Taekwon, Mestre Taekwon, Espiritualista). Equipamento completo. Uma conta por IP.'],
  ['Fila','Começa com 4 jogadores, até 20. Sair no meio dá bloqueio de 5 minutos.'],
  ['Modos','Team vs Team, Destroy the Emperium, Capture the Flag, King of Emperium e Castle Siege. Rounds de 5 min, melhor de 3.'],
  ['Vitória','15 Guerra, 30 Bravura, 30 Valor, 15.000 EXP de passe, 3 pontos de ranking.'],
  ['Empate','10 Guerra, 20 Bravura, 20 Valor, 10.000 EXP de passe, 2 pontos.'],
  ['Derrota','5 Guerra, 10 Bravura, 10 Valor, 5.000 EXP de passe, 1 ponto.'],
  ['Happy Hour','20h30 às 21h30 (Brasília): emblemas em dobro. Quem entra atrasado ganha metade.'],
  ['Encantador BG','/navi prontera 138/166. Armas: atributo escolhido +1/+2/+3. Defesa: resistência a Humanoide 1/2/3%. 2.500 Guerra por etapa, ou 3.000 Bravura/Valor.'],
  ['Lojas','Loja da Batalha 143/178 (169 trocas) e Consumíveis 146/168.']]},
 {id:'woe', t:'Guerra do Emperium', tags:'woe guerra emperium castelo', rows:[
  ['Terça 22h às 23h · WoE 1.0','Rothenburg (Al De Baran) e Bergel (Geffen).'],
  ['Quinta 22h às 23h · WoE 1.0','Altar Sagrado (Payon) e Kriemhild (Prontera).'],
  ['Sábado 21h às 23h · WoE 2.0','Mardol (Rachel) e Hljod (Yuno).'],
  ['Guild Dungeons','Quem tem um dos seis castelos entra de graça nas dungeons ligadas enquanto segurar o castelo.'],
  ['Guild Point','/navi prontera 186/211. Só o líder aluga: 15.000.000 de zeny por 15 dias. Membros usam @guildpoint. A teleportadora de lá ignora as quests de acesso.'],
  ['Guild Pack','Equipamentos [PG] de Diabolus e das Valquírias, Luvas de Orleans e caixas de Bomba Ácida, Guerra Elite, Poção do Vento e Veneno Mortal.']]},
 {id:'eden', t:'Grupo do Éden (só 1x)', tags:'eden kafra 1x equipamento', rows:[
  ['Onde','Kafra do Éden, /navi prontera 156/200. Peças vêm das Conquistas (Alt + P).'],
  ['Conjunto','Armadura, botas e capa do Éden juntas: todos os atributos +1 e +5% de EXP base e classe.'],
  ['Evolução','Uniforme e Botas 2 no nível 40 (1 moeda), 3 no 60 (5 moedas), 4 no 80 (15 moedas). Capa 2 e Chapéu 2 no 80 (15 moedas).'],
  ['Armas','Nível 1 por 1 ticket, nível 2 por 3, nível 3 por 10. Desmontar devolve os tickets.']]},
 {id:'progressao', t:'Relíquias, Conquistas e Quests de nível', tags:'reliquia conquista carta 1000 quest lvl', rows:[
  ['Relíquias','18 relíquias para a conta. Cada uma alterna +drop e +EXP. Completas: +10% de drop e +10% de EXP para todos os personagens da conta.'],
  ['Conquistas','Alt + P. 1.000 mortes de um mesmo monstro dão a carta dele (391 monstros valem). Só conta monstro de nascimento natural.'],
  ['Quests de LVL','/navi prontera 170/227. Caçadas de 50, 100 ou 150 monstros e entregas de itens. Veja a tabela completa em Onde upar.'],
  ['Mestre de Classes','/navi prontera 152/192. Gaste todos os pontos antes de mudar de classe. Habilidades de platina no NPC 127/213. Renascimento e baby liberados; terceiras classes desativadas.']]},
 {id:'bp', t:'Battle Pass', tags:'battle pass bp moeda ouro prata', rows:[
  ['Como','Ative com um Battle Pass Ticket e acompanhe com @bp. 20 níveis de 100.000 EXP; limite de 100.000 por dia; prazo de 30 dias.'],
  ['EXP do passe','Monstro normal: EXP base ÷ 8,5 (+50% no 1x, +20% no 25x). MVP até 800 mil HP: 5.000. Até 1,5 milhão: 10.000. Acima: 15.000. BG: 15.000 / 10.000 / 5.000.'],
  ['Dezembro 2026','Nível 20 dá a Moeda de Ouro, usada no Espírito do Dragão de Ouro.']]},
 {id:'dragoes', t:'Quest dos Dragões', tags:'dragao bronze prata ouro chapeu bebe', rows:[
  ['Onde','/navi prontera 128/202. Sem custo de zeny.'],
  ['Chapéu de Bebê Dragão','2.000 Crina de Dragão + 100 Chifre de Dragão. DES +2 e Ataque Duplo nv 5.'],
  ['Moeda de Bronze','1 Chapéu de Bebê Dragão + 50 Cabeça de Dragão de Três Cabeças.'],
  ['Espírito do Dragão de Bronze','200 Moedas de Presença + 10 Escama de Dragão de Fogo + Moeda de Bronze. Todos os atributos +2, ASPD +5%, -5% de dano de Humanoide.'],
  ['Espírito do Dragão de Prata','300 Moedas de Presença + o Bronze + Moeda de Prata. Todos +2, ASPD +7%, -7% de Humanoide, +3% de dano em Humanoide.'],
  ['Espírito do Dragão de Ouro','500 Moedas de Presença + o Prata + Moeda de Ouro. Todos +3, ASPD +10%, -10% de Humanoide, +5% de dano em Humanoide.']]},
 {id:'elemental', t:'Caverna Elemental e Brasilis', tags:'elemental caverna brasilis pedra carta mvp', rows:[
  ['Acesso','Teleportadora: Calabouços > Caverna Elemental, ou NPC em /navi prontera 170/192.'],
  ['Fogo · mag_dun03','Vulring, Charcoaring, Volcaring, Ashring, Ashhopper, Bulgasari.'],
  ['Água · iz_dun05','Sedora, Sropho, Miau Espada, Sereia, Dramoh Rei, Polvo Gigante.'],
  ['Terra · ein_dun03','Basiliscos Guarda, Guerreiro e General, Sting Poluto, Angústia Torturante, General Daehyun.'],
  ['Vento · 1@exhn','Cenere, Menblat, Tikbalang, Andarilho Poluto, Gioia, Petal.'],
  ['Trocas','250 pedras do elemento por troca, nos 4 NPCs do salão (2@exds). 11 itens por elemento: equipamentos de Brasilis, visuais e cartas.'],
  ['Cartas','4 conjuntos de 4 cartas (não dão bônus sozinhas; crítico extra só em ataque básico, exige SOR 50+), 4 raras (dano por classe contra monstros) e 4 MVP (ignoram 30% da DEF e DEFM de monstros, até MVP).']]},
 {id:'ferreiro', t:'Casa do Ferreiro e refino', tags:'refino seguro batista ferreiro slot encantar forja', rows:[
  ['Casa do Ferreiro','/navi prontera 178/185. Mayke (Elunium e Oridecon), Judith (materiais), Jurandir (adiciona slot), Henrique (minério enriquecido e Bênção do Luar), Carla (encanta armadura), Howard (refino).'],
  ['Refino seguro (Batista)','Armadura +4 · arma nv 1 +7 · nv 2 +6 · nv 3 +5 · nv 4 +4. Ele refina tudo do inventário até o limite seguro.'],
  ['Forja','Toda arma forjada vem com 4 bônus aleatórios. Até 3 modificadores: 1 elemento e Fragmentos Estelares (+5, +10, +40).'],
  ['Visuais','Converter chapéu em visual: 10.000.000 de zeny (perde carta, refino e bônus). Pode encantar visual com até +5% de drop.']]},
 {id:'vip', t:'VIP e serviços', tags:'vip reset carta remover reciclar encantar', rows:[
  ['Sala VIP','@vip. Lojas de classe (Ninja, Guns, Alquimista, flechas), Mestre-Cuca, Estilista, utilidades com Bala de Guaraná e Poção do Vento.'],
  ['Reset','Grátis até o nível 59. Depois: 1.000.000 atributos, 1.000.000 habilidades, 2.000.000 os dois.'],
  ['Remover carta','200.000 + 25.000 por carta, 1 Fragmento Estelar e 1 Gema Amarela. 92% de recuperar tudo; nos 8% perde a parte que você não protegeu.'],
  ['Reciclar cartas','10 cartas viram 1 Velho Álbum de Cartas.'],
  ['Encantador Elemental','Fogo, Água, Terra, Vento ou Sagrado na arma por 30 min: 150.000 de zeny.'],
  ['Curandeira','Cura total, Bênção e Agilidade 10 (3 min; VIP 5 min). VIP também ganha Magnificat, Impositio, Glória e comidas +3. Cura automática nos 43 pontos quando o SP está abaixo de 50%.']]},
 {id:'presenca', t:'Presença, votos e eventos', tags:'presenca voto evento moeda poring', rows:[
  ['Presença','1 ponto a cada 30 min online, por conta. @presenca. Loja: Moeda de Presença (1), Seguro de Vida (30), Manual de Campo (100), Galho Sangrento (250), visuais (300 a 500), Ticket de Inventário (500), Cesta de Piquenique (2.000).'],
  ['Votos','Vote a cada 24 h no TopRagnarok. Loja em /navi prontera 139/181: Ticket VIP 1D (2), Caixa de Balões (6), Caixa de Chapéus (9), Manual de Campo (9), Galho Sangrento (30), Caixa de Bonecas (30).'],
  ['Eventos','Ache o Poring e Bombring (3 moedas), PvP e Tarot (5), Corrida Poring (5/3/1), MVP vs MVP (2 por acerto). Também Caça ao Tucano, Disfarce, Lebre Sortuda e Quiz. Fique de olho nos anúncios.'],
  ['Loja de Eventos','@evento, com Moedas Poring: Moeda de Elunium (250), Lendárias Asas de Anjo (75), Chapéu Goma de Mascar (75), Passe Antigravitacional (40), Grimório de Combate (15), Amuleto de Ziegfried (15), Manual de Combate (5).'],
  ['Galhos','Reciclador em /navi prontera 131/217: 100 Galhos Secos + 5kk = 1 Galho Sangrento.']]},
 {id:'skills', t:'Habilidades alteradas', tags:'habilidade skill alterada mudança', rows:[
  ['Lorde · Impacto de Tyr','5x5 (era 3x3), sem conjuração variável, bordas do mapa não afetam o empurrão.'],
  ['Templário · Sacrifício do Mártir','Ignora esquiva perfeita.'],
  ['Mercador · Mammonita','Metade do custo de zeny.'],
  ['Ferreiro','Manejo Perfeito, Força Violenta e Adrenalina: 120 s no nível 5. Força Violenta e Violentíssima não quebram arma.'],
  ['Alquimista · Terror Ácido','Dano dobrado em monstros.'],
  ['Desordeiro · Preservar','Não sai com Desencantar. Dura até morrer ou relogar.'],
  ['Caçador','Armadilhas não pegam aliados. Visão Real dura 1 minuto.'],
  ['Bardo','Crepúsculo Sangrento, Poema de Bragi e Maçãs de Idun: 60 s.'],
  ['Odalisca','Sibilo, Beijo da Sorte e Dança Cigana: 60 s. Não me Abandones não interage com Poção do Vento. Escândalo e Piada Infame não pegam aliados em PvP, BG e cidades.'],
  ['Dueto · Banquete de Njord','Buff de grupo de 60 s.'],
  ['Bruxo · Pântano dos Mortos','Não afeta aliados.'],
  ['Sábio','Prisão de Teia bloqueia Passo Etéreo. Desencantar cancela Asura carregando e remove músicas. Proteger Terreno sem dano nas bordas. Enlouquecedor no grupo. Estudo de Livros com o dobro de ASPD base.'],
  ['Noviço','Bênção, Agilidade, Impositio e Suffragium no grupo inteiro, recarga de 10 s. Teleporte deixa escolher nível 1 ou 2.'],
  ['Monge · Passo Etéreo','Usado em cima de armadilha, você fica preso.'],
  ['Super Aprendiz','No 99: +1500 HP e +200 SP.'],
  ['Mestre Taekwon','Sombra Solar, Lunar e Estelar sem cegueira.'],
  ['Espiritualista','Espírito do Espiritualista pode ser usado em si mesmo.']]},
 {id:'acesso', t:'Quests de acesso', tags:'acesso biolab gefenia moscovia rachel quest', rows:[
  ['Onde','/navi prontera 160/192. A teleportadora da Guild Point ignora essas quests.'],
  ['BioLab','200 Jellopy. Libera os três níveis.'],
  ['Outras','Fábrica de Robôs (6 materiais), Santuário de Rachel (2), Morroc Dimensional 21 e 22 (2), Calabouço de Moscovia (8), Ayothaya (5), Gefenia (23).']]},
 {id:'outros', t:'Outros sistemas', tags:'casamento homunculo moontools armazem mercado', rows:[
  ['MoonTools','Versão oficial do 4RTools no Discord do MoonRO: autopot, Yggdrasil, spam de tecla, timers de buff. Use só a oficial.'],
  ['Homúnculos','Recebem buffs de Bardo e Cigana. Configure com a MoonAI oficial.'],
  ['Mercado Negro','/navi prontera 186/195: armas e equipamentos de NPC do pré-renewal.'],
  ['Casamento','Nível 45+, grupo de 2 em Prontera. Traje 1,2kk a 1,3kk + anel de diamante. Saudades de Você funciona em qualquer mapa. Divórcio unilateral.'],
  ['Plagiador','/navi prontera 166/231. Com Plágio aprendido, escolha a habilidade copiada entre 12 categorias. Desligue o Preservar antes.']]}
];

// Quests de nível (EXP para pacote de 50; 100 e 150 multiplicam por 2 e 3)
window.QLVL = [
 ['Fabre','2–20',770,60],['Pupa','2–20',770,60],['Peco Peco','10–30',8000,4000],['Creamy','15–45',5900,2250],['Coco','18–60',7200,7810],
 ['Caramelo','25–60',20850,12544],['Golem','25–60',28000,18000],['Hode','25–60',31550,22500],['Frilldora','30–65',60000,46000],['Dokebi','35–70',42000,36000],
 ['Gato de Folha','35–60',25740,31512],['Alligator','45–80',172375,108250],['Cogumelo Demoníaco','60–74',250266,144452],['Dríade','60–85',234855,126905],
 ['Bode','70–85',258489,155155],['Medusa','75–95',515700,352275],['Golem de Lava','75–95',484800,290700],['Deleter','75–95',387734,232733],['Draco','75–95',610000,410000],
 ['Anubis','95–99',2800000,2200000],['Pinguicula','95–99',684000,342000],['Tatacho','95–99',2370000,1382500],['Titã de Gelo','95–99',1387200,792800],
 ['Pesadelo Sombrio','95–99',668300,435900],['Kasa','95–99',4900000,3800000],['Salamandra','95–99',7200000,5500000],['Bio3 (Seyren Windsor)','95–99',10000000,12000000]];
window.QENT = [
 ['Bico de Ave',25,'10–30',4000,2000],['Avelã',25,'18–59',3600,3905],['Folha Gigante',50,'36–65',25740,31512],['Brasão',25,'30–65',30000,23000],
 ['Chifre de Dokebi',50,'35–70',42000,36000],['Pele de Anolian',20,'45–80',68950,43300],['Bactérias',50,'60–74',250266,144452],['Chifre de Bode',50,'70–84',258490,155155],
 ['Folha Afiada',50,'60–85',262485,141835],['Bijuteria Azul',50,'85–90',750000,250000],['Bijuteria Amarela',25,'91–95',1500000,500000],['Cristal da Escuridão',50,'96–99',2500000,4000000]];

// Agenda fixa em horário de Brasília. dow: 0 domingo ... 6 sábado
// Eventos do MoonRO (moonro.com.br/eventos.html), horário de Brasília. dow: 0 domingo ... 6 sábado. Fim = início + 15 min (o site não informa a duração).
window.AGENDA = [{"k": "caaaotuc0000", "t": "Caça ao Tucano", "ev": "Caça ao Tucano", "dow": [1, 3, 5, 0], "ini": "00:00", "fim": "00:15", "tipo": "ev"}, {"k": "mvpvsmvp0045", "t": "MVP vs MVP", "ev": "MVP vs MVP", "dow": [1, 3, 5, 0], "ini": "00:45", "fim": "01:00", "tipo": "ev"}, {"k": "acheopor0100", "t": "Ache o Poring", "ev": "Ache o Poring", "dow": [1, 3, 5, 0], "ini": "01:00", "fim": "01:15", "tipo": "ev"}, {"k": "pvp0200", "t": "PvP", "ev": "PvP", "dow": [1, 3, 5, 0], "ini": "02:00", "fim": "02:15", "tipo": "ev"}, {"k": "quiz0300", "t": "Quiz", "ev": "Quiz", "dow": [1, 3, 5, 0], "ini": "03:00", "fim": "03:15", "tipo": "ev"}, {"k": "lebresor0400", "t": "Lebre Sortuda", "ev": "Lebre Sortuda", "dow": [1, 3, 5, 0], "ini": "04:00", "fim": "04:15", "tipo": "ev"}, {"k": "tarot0600", "t": "Tarot", "ev": "Tarot", "dow": [1, 3, 5, 0], "ini": "06:00", "fim": "06:15", "tipo": "ev"}, {"k": "disfarce0800", "t": "Disfarce", "ev": "Disfarce", "dow": [1, 3, 5, 0], "ini": "08:00", "fim": "08:15", "tipo": "ev"}, {"k": "bombring0900", "t": "Bombring", "ev": "Bombring", "dow": [1, 3, 5, 0], "ini": "09:00", "fim": "09:15", "tipo": "ev"}, {"k": "lebresor1000", "t": "Lebre Sortuda", "ev": "Lebre Sortuda", "dow": [1, 3, 5, 0], "ini": "10:00", "fim": "10:15", "tipo": "ev"}, {"k": "corridap1200", "t": "Corrida Poring", "ev": "Corrida Poring", "dow": [1, 3, 5, 0], "ini": "12:00", "fim": "12:15", "tipo": "ev"}, {"k": "pvp1300", "t": "PvP", "ev": "PvP", "dow": [1, 3, 5, 0], "ini": "13:00", "fim": "13:15", "tipo": "ev"}, {"k": "caaaotuc1500", "t": "Caça ao Tucano", "ev": "Caça ao Tucano", "dow": [1, 3, 5, 0], "ini": "15:00", "fim": "15:15", "tipo": "ev"}, {"k": "bombring1700", "t": "Bombring", "ev": "Bombring", "dow": [1, 3, 5, 0], "ini": "17:00", "fim": "17:15", "tipo": "ev"}, {"k": "quiz1800", "t": "Quiz", "ev": "Quiz", "dow": [1, 3, 5, 0], "ini": "18:00", "fim": "18:15", "tipo": "ev"}, {"k": "pvp1900", "t": "PvP", "ev": "PvP", "dow": [1, 3, 5, 0], "ini": "19:00", "fim": "19:15", "tipo": "ev"}, {"k": "mvpvsmvp1945", "t": "MVP vs MVP", "ev": "MVP vs MVP", "dow": [1, 3, 5, 0], "ini": "19:45", "fim": "20:00", "tipo": "ev"}, {"k": "disfarce2000", "t": "Disfarce", "ev": "Disfarce", "dow": [1, 3, 5, 0], "ini": "20:00", "fim": "20:15", "tipo": "ev"}, {"k": "lebresor2100", "t": "Lebre Sortuda", "ev": "Lebre Sortuda", "dow": [1, 3, 5, 0], "ini": "21:00", "fim": "21:15", "tipo": "ev"}, {"k": "quiz2200", "t": "Quiz", "ev": "Quiz", "dow": [1, 3, 5, 0], "ini": "22:00", "fim": "22:15", "tipo": "ev"}, {"k": "tarot2300", "t": "Tarot", "ev": "Tarot", "dow": [1, 3, 5, 0], "ini": "23:00", "fim": "23:15", "tipo": "ev"}, {"k": "disfarce0000", "t": "Disfarce", "ev": "Disfarce", "dow": [2, 4, 6], "ini": "00:00", "fim": "00:15", "tipo": "ev"}, {"k": "tarot0045", "t": "Tarot", "ev": "Tarot", "dow": [2, 4, 6], "ini": "00:45", "fim": "01:00", "tipo": "ev"}, {"k": "quiz0100", "t": "Quiz", "ev": "Quiz", "dow": [2, 4, 6], "ini": "01:00", "fim": "01:15", "tipo": "ev"}, {"k": "pvp0200", "t": "PvP", "ev": "PvP", "dow": [2, 4, 6], "ini": "02:00", "fim": "02:15", "tipo": "ev"}, {"k": "acheopor0300", "t": "Ache o Poring", "ev": "Ache o Poring", "dow": [2, 4, 6], "ini": "03:00", "fim": "03:15", "tipo": "ev"}, {"k": "lebresor0400", "t": "Lebre Sortuda", "ev": "Lebre Sortuda", "dow": [2, 4, 6], "ini": "04:00", "fim": "04:15", "tipo": "ev"}, {"k": "mvpvsmvp0600", "t": "MVP vs MVP", "ev": "MVP vs MVP", "dow": [2, 4, 6], "ini": "06:00", "fim": "06:15", "tipo": "ev"}, {"k": "caaaotuc0800", "t": "Caça ao Tucano", "ev": "Caça ao Tucano", "dow": [2, 4, 6], "ini": "08:00", "fim": "08:15", "tipo": "ev"}, {"k": "quiz0900", "t": "Quiz", "ev": "Quiz", "dow": [2, 4, 6], "ini": "09:00", "fim": "09:15", "tipo": "ev"}, {"k": "lebresor1000", "t": "Lebre Sortuda", "ev": "Lebre Sortuda", "dow": [2, 4, 6], "ini": "10:00", "fim": "10:15", "tipo": "ev"}, {"k": "caaaotuc1200", "t": "Caça ao Tucano", "ev": "Caça ao Tucano", "dow": [2, 4, 6], "ini": "12:00", "fim": "12:15", "tipo": "ev"}, {"k": "pvp1300", "t": "PvP", "ev": "PvP", "dow": [2, 4, 6], "ini": "13:00", "fim": "13:15", "tipo": "ev"}, {"k": "corridap1500", "t": "Corrida Poring", "ev": "Corrida Poring", "dow": [2, 4, 6], "ini": "15:00", "fim": "15:15", "tipo": "ev"}, {"k": "quiz1700", "t": "Quiz", "ev": "Quiz", "dow": [2, 4, 6], "ini": "17:00", "fim": "17:15", "tipo": "ev"}, {"k": "bombring1800", "t": "Bombring", "ev": "Bombring", "dow": [2, 4, 6], "ini": "18:00", "fim": "18:15", "tipo": "ev"}, {"k": "pvp1900", "t": "PvP", "ev": "PvP", "dow": [2, 4, 6], "ini": "19:00", "fim": "19:15", "tipo": "ev"}, {"k": "tarot1945", "t": "Tarot", "ev": "Tarot", "dow": [2, 4, 6], "ini": "19:45", "fim": "20:00", "tipo": "ev"}, {"k": "quiz2000", "t": "Quiz", "ev": "Quiz", "dow": [2, 4, 6], "ini": "20:00", "fim": "20:15", "tipo": "ev"}, {"k": "lebresor2100", "t": "Lebre Sortuda", "ev": "Lebre Sortuda", "dow": [2, 4, 6], "ini": "21:00", "fim": "21:15", "tipo": "ev"}, {"k": "acheopor2200", "t": "Ache o Poring", "ev": "Ache o Poring", "dow": [2, 4, 6], "ini": "22:00", "fim": "22:15", "tipo": "ev"}, {"k": "mvpvsmvp2300", "t": "MVP vs MVP", "ev": "MVP vs MVP", "dow": [2, 4, 6], "ini": "23:00", "fim": "23:15", "tipo": "ev"}];
window.EVMOD = {"Caça ao Tucano": ["🦜", "#f0a040", "Encontrar ou caçar o alvo conforme as instruções anunciadas."], "MVP vs MVP": ["⚔️", "#e5484d", "Disputa de MVPs. Vitória rende 2 Moedas Poring, empate rende 1."], "Ache o Poring": ["🔍", "#f08ac0", "Encontrar o Poring escondido antes dos outros."], "PvP": ["🗡️", "#c04040", "Enfrentar outros jogadores seguindo as regras da disputa."], "Quiz": ["❓", "#5aa8ff", "Responder às perguntas e disputar as recompensas."], "Lebre Sortuda": ["🐇", "#8ae070", "Participar e concorrer às recompensas."], "Tarot": ["🃏", "#b07af0", "Desafio de cartas do Tarot."], "Disfarce": ["🎭", "#e0c050", "Identificar o personagem ou monstro disfarçado."], "Bombring": ["💣", "#ff7a3a", "Sobreviver às bombas e buscar a vitória."], "Corrida Poring": ["🏁", "#5ad8c0", "Participar da corrida e acompanhar o resultado dos Porings."]};
// WoE e BG: só para consulta, opcional na agenda (sem aviso)
window.AGENDA_WB = [
 {t:'WoE 1.0 · Rothenburg e Bergel', dow:[2], ini:'22:00', fim:'23:00'},
 {t:'WoE 1.0 · Altar Sagrado e Kriemhild', dow:[4], ini:'22:00', fim:'23:00'},
 {t:'WoE 2.0 · Mardol e Hljod', dow:[6], ini:'21:00', fim:'23:00'},
 {t:'Happy Hour da BG · emblemas em dobro', dow:[0,1,2,3,4,5,6], ini:'20:30', fim:'21:30'}
];
window.INST = [
 {k:'santuario', t:'Santuário Selado', cd:12*60, lv:'75+'},
 {k:'torre', t:'Torre Sem Fim', cd:7*24*60, lv:'50+'},
 {k:'nidhogg', t:'Ninho de Nidhoggur', cd:3*24*60, lv:'70+'},
 {k:'orcs', t:'Memória dos Orcs', cd:2*60, lv:'30–80'},
 {k:'voto', t:'Voto no TopRagnarok', cd:24*60, lv:'todos'}
];

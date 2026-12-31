# Rotina semanal de atualização (Moonlight)

1. Abrir https://moonro.com.br/database.html no navegador embutido e rodar o script de hash (abaixo) no console da página.
2. Comparar com tools/baseline.json. Se nada mudou: atualizar só "checado" e parar.
3. Se a database mudou: salvar o JSON (/assets/data/moonro-database.json) em raw/, comparar itens e monstros novos ou alterados e atualizar site/data/mobs.json e items.json só nesses ids (sprites novos via tools/ref/spriteidx.json; agressividade via tools/ref/mob_ai.json).
4. Se uma página mudou: ler a página e atualizar site/wiki.js, quests.json, pets.json ou builds.json conforme o conteúdo.
5. Publicar:
   - subir site/versao.json (v+1) e adicionar a nota em site/data/novidades.json; regenerar PATCH-NOTES.md
   - `python3 tools/make_pack.py site release/guia.pack "nota"` e gerar versao.json {v, app, notas}
   - branch `atualizacao`: guia.pack + versao.json (manter Moonlight-Setup.exe), commit --amend, push -f
   - branch main: commit e push
   - atualizar o artifact 19b98edb-1a72-4487-a086-efc1b14daea9 com os arquivos mudados
6. Atualizar tools/baseline.json com os hashes novos.

Script de hash: ver tools/hash.js

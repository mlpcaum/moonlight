// Moonlight: inicializador. Carrega o código do programa que veio pela atualização (pasta do guia),
// e volta para o código instalado se a versão nova falhar ao abrir.
const { app } = require('electron');
const path = require('path'), fs = require('fs');
global.MOON_APPDIR = __dirname;
const cfgP = () => path.join(app.getPath('userData'), 'config.json');
let c = {}; try { c = JSON.parse(fs.readFileSync(cfgP(), 'utf8')); } catch (e) {}
const readV = d => { try { return JSON.parse(fs.readFileSync(path.join(d, 'versao.json'), 'utf8')).v || 0; } catch (e) { return 0; } };
let core = path.join(__dirname, 'main.js');
try {
  const live = c.live, bun = path.join(__dirname, 'site');
  if (live && readV(live) > readV(bun) && fs.existsSync(path.join(live, 'desk', 'main.js')) && fs.existsSync(path.join(live, 'desk', 'preload.js'))) {
    const v = readV(live);
    if (c.coreTry === v && c.coreOk !== v) { c.coreBad = v; }
    else if (c.coreBad !== v) { core = path.join(live, 'desk', 'main.js'); global.MOON_CORE_V = v; c.coreTry = v; }
    fs.writeFileSync(cfgP(), JSON.stringify(c));
  }
} catch (e) {}
try { require(core); } catch (e) {
  if (core === path.join(__dirname, 'main.js')) throw e;
  try { c.coreBad = global.MOON_CORE_V; c.coreTry = 0; fs.writeFileSync(cfgP(), JSON.stringify(c)); } catch (er) {}
  global.MOON_CORE_V = 0; require('./main.js');
}

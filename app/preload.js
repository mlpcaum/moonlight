const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('moonDesk', {
  notify: text => ipcRenderer.send('notify', text),
  setTray: text => ipcRenderer.send('tray', text),
  getStartup: () => ipcRenderer.invoke('getStartup'),
  setStartup: on => ipcRenderer.invoke('setStartup', on),
  listBgm: () => ipcRenderer.invoke('listBgm'),
  pickBgm: () => ipcRenderer.invoke('pickBgm'),
  onGuideUpdate: cb => ipcRenderer.on('guide-update', (e, d) => cb(d)),
  onAppUpdate: cb => ipcRenderer.on('app-update', (e, d) => cb(d)),
  applyUpdate: () => ipcRenderer.send('apply-update'),
  checkUpdate: () => ipcRenderer.send('check-update'),
  popState: d => ipcRenderer.send('pop-state', d),
  popCmd: (cmd, arg) => ipcRenderer.send('pop-cmd', cmd, arg),
  popSize: h => ipcRenderer.send('pop-size', h),
  onPopState: cb => ipcRenderer.on('pop-state', (e, d) => cb(d)),
  synPost: (url, body) => ipcRenderer.invoke('syn-post', url, body),
  synStart: url => ipcRenderer.send('syn-start', url),
  synStop: () => ipcRenderer.send('syn-stop'),
  onSyn: cb => ipcRenderer.on('syn', (e, d) => cb(d)),
  onPopCmd: cb => ipcRenderer.on('pop-cmd', (e, c, a) => cb(c, a))
});

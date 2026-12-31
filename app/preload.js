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
  checkUpdate: () => ipcRenderer.send('check-update')
});

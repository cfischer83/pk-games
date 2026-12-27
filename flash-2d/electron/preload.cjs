const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  setFullscreen: on => ipcRenderer.invoke('set-fullscreen', on),
  isFullscreen: () => ipcRenderer.invoke('is-fullscreen'),
  onFullscreen: fn => ipcRenderer.on('fullscreen', (_e, on) => fn(on)),
  quit: () => ipcRenderer.send('quit'),
});

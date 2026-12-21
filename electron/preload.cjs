const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('frameforge', {
  pickVideos: () => ipcRenderer.invoke('videos:pick'),
  checkSystem: () => ipcRenderer.invoke('system:check'),
  chooseFolder: () => ipcRenderer.invoke('folder:choose'),
  startJob: job => ipcRenderer.invoke('job:start', job),
  cancelJob: id => ipcRenderer.invoke('job:cancel', id),
  onProgress: callback => { const listener = (_event, payload) => callback(payload); ipcRenderer.on('job:progress', listener); return () => ipcRenderer.removeListener('job:progress', listener); }
});

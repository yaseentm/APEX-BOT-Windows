const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('apex', {
  askAI: (payload) => ipcRenderer.invoke('apex:ask-ai', payload),
  saveApiKey: (key) => ipcRenderer.invoke('apex:save-key', key),
  hasApiKey: () => ipcRenderer.invoke('apex:has-key')
});
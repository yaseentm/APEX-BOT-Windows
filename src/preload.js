const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('apex', {
  askAI: (payload) => ipcRenderer.invoke('apex:ask-ai', payload),
  speak: (text) => ipcRenderer.invoke('apex:speak', text),
  saveApiKey: (key) => ipcRenderer.invoke('apex:save-key', key),
  hasApiKey: () => ipcRenderer.invoke('apex:has-key')
});

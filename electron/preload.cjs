const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('hairmaxxingDesktop', {
  isElectron: true,
  platform: process.platform,
});

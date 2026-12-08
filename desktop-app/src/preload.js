const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('novacordDesktop', {
  login: (email, password) => ipcRenderer.invoke('login', { email, password }),
  status: () => ipcRenderer.invoke('status'),
  onStatus: (callback) => {
    const listener = (_event, message) => callback(message)
    ipcRenderer.on('status', listener)
    return () => ipcRenderer.removeListener('status', listener)
  },
  setEnabled: (enabled) => ipcRenderer.invoke('set-enabled', enabled),
  toggle: (running) => ipcRenderer.invoke('toggle', running),
  logout: () => ipcRenderer.invoke('logout'),
})

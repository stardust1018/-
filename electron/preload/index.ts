import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  openDirectory: () => ipcRenderer.invoke('dialog:openDirectory'),
  readDirectory: (dirPath: string) => ipcRenderer.invoke('fs:readDirectory', dirPath),
  copyFile: (sourcePath: string, targetPath: string) => ipcRenderer.invoke('fs:copyFile', sourcePath, targetPath)
})

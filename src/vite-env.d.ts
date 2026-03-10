export interface ImageItem {
  name: string
  path: string
  size: number
  mtime: Date
  printStatus: 'unprinted' | 'pending' | 'printed'
}

declare global {
  interface Window {
    electronAPI: {
      openDirectory: () => Promise<string>
      readDirectory: (dirPath: string) => Promise<Omit<ImageItem, 'printStatus'>[]>
      copyFile: (sourcePath: string, targetPath: string) => Promise<boolean>
    }
  }
}

export {}

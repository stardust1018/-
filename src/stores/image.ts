import { defineStore } from 'pinia'
import type { ImageItem } from '../vite-env.d'

export const useImageStore = defineStore('image', {
  state: () => ({
    currentDir: '',
    images: [] as ImageItem[],
    currentIndex: 0,
    scale: 1,
    rotation: 0,
    showThumbnail: true
  }),
  getters: {
    currentImage: (state) => state.images[state.currentIndex],
    pendingImages: (state) => state.images.filter(img => img.printStatus === 'pending')
  },
  actions: {
    async loadDirectory(dirPath: string) {
      this.currentDir = dirPath
      const rawImages = await window.electronAPI.readDirectory(dirPath)
      this.images = rawImages.map(img => ({
        ...img,
        printStatus: 'unprinted'
      }))
      this.currentIndex = 0
      this.resetTransform()
    },
    setCurrentIndex(index: number) {
      if (index >= 0 && index < this.images.length) {
        this.currentIndex = index
        this.resetTransform()
      }
    },
    nextImage() {
      this.setCurrentIndex(this.currentIndex + 1)
    },
    prevImage() {
      this.setCurrentIndex(this.currentIndex - 1)
    },
    zoomIn() {
      this.scale = Math.min(this.scale + 0.1, 3)
    },
    zoomOut() {
      this.scale = Math.max(this.scale - 0.1, 0.1)
    },
    rotateLeft() {
      this.rotation = (this.rotation - 90) % 360
    },
    rotateRight() {
      this.rotation = (this.rotation + 90) % 360
    },
    resetTransform() {
      this.scale = 1
      this.rotation = 0
    },
    setPrintStatus(status: 'unprinted' | 'pending' | 'printed') {
      if (this.currentImage) {
        this.currentImage.printStatus = status
      }
    },
    async exportPendingImages(targetDir: string) {
      for (const img of this.pendingImages) {
        const targetPath = `${targetDir}/${img.name}`
        await window.electronAPI.copyFile(img.path, targetPath)
      }
      return this.pendingImages.length
    }
  }
})

<template>
  <el-container class="main-container">
    <el-header class="header">
      <div class="header-left">
        <el-button type="primary" @click="openDir">
          <el-icon><FolderOpened /></el-icon> 打开目录
        </el-button>
        <span class="dir-path" v-if="imageStore.currentDir">{{ imageStore.currentDir }}</span>
      </div>
      <div class="header-right">
        <el-button @click="exportPending" type="success" :disabled="imageStore.pendingImages.length === 0">
          <el-icon><Download /></el-icon> 导出待打印 ({{ imageStore.pendingImages.length }})
        </el-button>
      </div>
    </el-header>
    <el-container class="content-container">
      <el-aside width="220px" class="sidebar">
        <div class="thumb-list">
          <div 
            v-for="(img, index) in imageStore.images" 
            :key="img.path"
            class="thumb-item"
            :class="{ active: index === imageStore.currentIndex }"
            @click="imageStore.setCurrentIndex(index)"
          >
            <img :src="thumbUrls[img.path] || img.path" alt="" @load="async () => { if ((img.path.toLowerCase().endsWith('.heic') || img.path.toLowerCase().endsWith('.heif')) && !thumbUrls[img.path]) { thumbUrls[img.path] = await convertHeic(img.path) } }" />
            <div class="thumb-status" :class="img.printStatus">
              <el-icon v-if="img.printStatus === 'pending'"><Clock /></el-icon>
              <el-icon v-if="img.printStatus === 'printed'"><Check /></el-icon>
            </div>
          </div>
        </div>
      </el-aside>
      <el-main class="image-area">
        <div v-if="imageStore.currentImage" class="image-container">
          <img 
            :src="currentImageUrl" 
            alt=""
            :style="{ transform: `scale(${imageStore.scale}) rotate(${imageStore.rotation}deg)` }"
          />
        </div>
        <div v-else class="empty-tip">
          <el-icon size="80"><Picture /></el-icon>
          <p>请选择图片目录开始使用</p>
        </div>
      </el-main>
      <el-aside width="180px" class="toolbar">
        <div class="tool-group">
          <h4>图片操作</h4>
          <el-button @click="imageStore.prevImage" :disabled="imageStore.currentIndex === 0" block>
            <el-icon><ArrowLeft /></el-icon> 上一张
          </el-button>
          <el-button @click="imageStore.nextImage" :disabled="imageStore.currentIndex === imageStore.images.length - 1" block>
            <el-icon><ArrowRight /></el-icon> 下一张
          </el-button>
          <el-button @click="imageStore.zoomIn" block>
            <el-icon><ZoomIn /></el-icon> 放大
          </el-button>
          <el-button @click="imageStore.zoomOut" block>
            <el-icon><ZoomOut /></el-icon> 缩小
          </el-button>
          <el-button @click="imageStore.rotateLeft" block>
            <el-icon><RefreshLeft /></el-icon> 左旋
          </el-button>
          <el-button @click="imageStore.rotateRight" block>
            <el-icon><RefreshRight /></el-icon> 右旋
          </el-button>
          <el-button @click="imageStore.resetTransform" block>
            <el-icon><Refresh /></el-icon> 重置
          </el-button>
        </div>
        <div class="tool-group">
          <h4>打印状态</h4>
          <el-button @click="imageStore.setPrintStatus('unprinted')" type="info" block plain :disabled="!imageStore.currentImage">
            未打印
          </el-button>
          <el-button @click="imageStore.setPrintStatus('pending')" type="warning" block plain :disabled="!imageStore.currentImage">
            待打印
          </el-button>
          <el-button @click="imageStore.setPrintStatus('printed')" type="success" block plain :disabled="!imageStore.currentImage">
            已打印
          </el-button>
        </div>
        <div class="info-group" v-if="imageStore.currentImage">
          <h4>图片信息</h4>
          <p>名称: {{ imageStore.currentImage.name }}</p>
          <p>大小: {{ formatSize(imageStore.currentImage.size) }}</p>
          <p>修改时间: {{ formatTime(imageStore.currentImage.mtime) }}</p>
        </div>
      </el-aside>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { useImageStore } from './stores/image'
import { ref, watch } from 'vue'
import heic2any from 'heic2any'

const imageStore = useImageStore()
const currentImageUrl = ref('')
const thumbUrls = ref<Record<string, string>>({})

const convertHeic = async (path: string) => {
  if (path.toLowerCase().endsWith('.heic') || path.toLowerCase().endsWith('.heif')) {
    try {
      const res = await fetch(path)
      const blob = await res.blob()
      const converted = await heic2any({ blob, toType: 'image/jpeg', quality: 0.8 }) as Blob
      return URL.createObjectURL(converted)
    } catch (e) {
      console.error('HEIC转换失败', e)
      return path
    }
  }
  return path
}

watch(() => imageStore.currentImage, async (img) => {
  if (img) {
    currentImageUrl.value = await convertHeic(img.path)
  } else {
    currentImageUrl.value = ''
  }
}, { immediate: true })

watch(() => imageStore.images, async (images) => {
  for (const img of images) {
    if ((img.path.toLowerCase().endsWith('.heic') || img.path.toLowerCase().endsWith('.heif')) && !thumbUrls.value[img.path]) {
      thumbUrls.value[img.path] = await convertHeic(img.path)
    }
  }
}, { immediate: true })

const openDir = async () => {
  const dirPath = await window.electronAPI.openDirectory()
  if (dirPath) {
    await imageStore.loadDirectory(dirPath)
  }
}

const exportPending = async () => {
  const targetDir = await window.electronAPI.openDirectory()
  if (targetDir) {
    const count = await imageStore.exportPendingImages(targetDir)
    ElMessage.success(`成功导出 ${count} 张图片到待打印目录`)
  }
}

const formatSize = (size: number) => {
  if (size < 1024) return size + ' B'
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB'
  return (size / (1024 * 1024)).toFixed(1) + ' MB'
}

const formatTime = (time: Date) => {
  return new Date(time).toLocaleString()
}
</script>

<style scoped>
.main-container {
  height: 100vh;
}
.content-wrapper {
  height: calc(100vh - 60px);
  overflow: hidden;
}
.sidebar {
  background: #f5f7fa;
  border-right: 1px solid #e4e7ed;
  overflow-y: auto !important;
  height: 100%;
}
.content-container {
  height: calc(100vh - 60px);
  overflow: hidden;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 20px;
  padding-top: 36px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
}
.dir-path {
  margin-left: 20px;
  color: #666;
  font-size: 14px;
}

.thumb-list {
  padding: 10px;
}
.thumb-item {
  margin-bottom: 10px;
  cursor: pointer;
  border-radius: 4px;
  overflow: hidden;
  position: relative;
  border: 2px solid transparent;
}
.thumb-item.active {
  border-color: #409eff;
}
.thumb-item img {
  width: 100%;
  height: 80px;
  object-fit: cover;
}
.thumb-status {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 12px;
}
.thumb-status.pending {
  background: #e6a23c;
}
.thumb-status.printed {
  background: #67c23a;
}
.image-area {
  background: #2c2c2c;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}
.image-container {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.image-container img {
  max-width: 100%;
  max-height: 100%;
  transition: transform 0.2s ease;
  user-select: none;
}
.empty-tip {
  color: #999;
  text-align: center;
}
.empty-tip p {
  margin-top: 20px;
  font-size: 16px;
}
.toolbar {
  background: #fff;
  border-left: 1px solid #e4e7ed;
  padding: 15px;
  overflow-y: auto;
}
.tool-group {
  margin-bottom: 25px;
}
.tool-group h4 {
  margin-bottom: 10px;
  color: #333;
  font-size: 14px;
}
.tool-group .el-button {
  margin-bottom: 8px;
}
.info-group {
  font-size: 12px;
  color: #666;
  line-height: 1.8;
}
.info-group h4 {
  margin-bottom: 10px;
  color: #333;
  font-size: 14px;
}
</style>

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
          <el-button @click="imageStore.prevImage" :disabled="imageStore.currentIndex === 0" class="tool-btn">
            <el-icon><ArrowLeft /></el-icon> 上一张
          </el-button>
          <el-button @click="imageStore.nextImage" :disabled="imageStore.currentIndex === imageStore.images.length - 1" class="tool-btn">
            <el-icon><ArrowRight /></el-icon> 下一张
          </el-button>
          <el-button @click="imageStore.zoomIn" class="tool-btn">
            <el-icon><ZoomIn /></el-icon> 放大
          </el-button>
          <el-button @click="imageStore.zoomOut" class="tool-btn">
            <el-icon><ZoomOut /></el-icon> 缩小
          </el-button>
          <el-button @click="imageStore.rotateLeft" class="tool-btn">
            <el-icon><RefreshLeft /></el-icon> 左旋
          </el-button>
          <el-button @click="imageStore.rotateRight" class="tool-btn">
            <el-icon><RefreshRight /></el-icon> 右旋
          </el-button>
          <el-button @click="imageStore.resetTransform" class="tool-btn">
            <el-icon><Refresh /></el-icon> 重置
          </el-button>
        </div>
        <div class="tool-group">
          <h4>打印状态</h4>
          <el-button @click="imageStore.setPrintStatus('unprinted')" type="info" plain :disabled="!imageStore.currentImage" class="tool-btn">
            <el-icon><Clock /></el-icon> 未打印
          </el-button>
          <el-button @click="imageStore.setPrintStatus('pending')" type="warning" plain :disabled="!imageStore.currentImage" class="tool-btn">
            <el-icon><Clock /></el-icon> 待打印
          </el-button>
          <el-button @click="imageStore.setPrintStatus('printed')" type="success" plain :disabled="!imageStore.currentImage" class="tool-btn">
            <el-icon><Check /></el-icon> 已打印
          </el-button>
        </div>
        <div class="info-group" v-if="imageStore.currentImage">
          <h4>基础信息</h4>
          <p>名称: {{ imageStore.currentImage.name }}</p>
          <p>大小: {{ formatSize(imageStore.currentImage.size) }}</p>
          <p>修改时间: {{ formatTime(imageStore.currentImage.mtime) }}</p>
        </div>
        <div class="info-group" v-if="exifInfo.make || exifInfo.model || exifInfo.dateTime">
          <h4>EXIF拍摄信息</h4>
          <p v-if="exifInfo.make || exifInfo.model">相机: {{ exifInfo.make }} {{ exifInfo.model }}</p>
          <p v-if="exifInfo.dateTime">拍摄时间: {{ exifInfo.dateTime }}</p>
          <p v-if="exifInfo.exposureTime">快门: {{ exifInfo.exposureTime }}s</p>
          <p v-if="exifInfo.fNumber">光圈: f/{{ exifInfo.fNumber }}</p>
          <p v-if="exifInfo.iso">ISO: {{ exifInfo.iso }}</p>
          <p v-if="exifInfo.focalLength">焦距: {{ exifInfo.focalLength }}mm</p>
        </div>
        <div class="info-group" v-if="exifInfo.gpsLat && exifInfo.gpsLng">
          <h4>GPS位置</h4>
          <p>纬度: {{ exifInfo.gpsLat }}</p>
          <p>经度: {{ exifInfo.gpsLng }}</p>
        </div>
      </el-aside>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { useImageStore } from './stores/image'
import { ref, watch } from 'vue'
import heic2any from 'heic2any'
import ExifReader from 'exifreader'

const imageStore = useImageStore()
const currentImageUrl = ref('')
const thumbUrls = ref<Record<string, string>>({})
const exifInfo = ref<any>({})

// 转换GPS度分秒为十进制
const convertGps = (gpsArr: number[], ref: string) => {
  if (!gpsArr || gpsArr.length !== 3) return ''
  const degrees = gpsArr[0]
  const minutes = gpsArr[1] / 60
  const seconds = gpsArr[2] / 3600
  let result = degrees + minutes + seconds
  if (ref === 'S' || ref === 'W') result = -result
  return result.toFixed(6)
}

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
  exifInfo.value = {}
  if (img) {
    currentImageUrl.value = await convertHeic(img.path)
    // 读取EXIF信息
    try {
      const res = await fetch(img.path)
      const buffer = await res.arrayBuffer()
      const tags = ExifReader.load(buffer)
      exifInfo.value = {
        make: tags.Make?.description || '',
        model: tags.Model?.description || '',
        dateTime: tags.DateTimeOriginal?.description || tags.DateTime?.description || '',
        exposureTime: tags.ExposureTime?.description || '',
        fNumber: tags.FNumber?.description || '',
        iso: tags.ISOSpeedRatings?.description || '',
        focalLength: tags.FocalLength?.description || '',
        gpsLat: tags.GPSLatitude ? convertGps(tags.GPSLatitude.value, tags.GPSLatitudeRef?.value) : '',
        gpsLng: tags.GPSLongitude ? convertGps(tags.GPSLongitude.value, tags.GPSLongitudeRef?.value) : ''
      }
    } catch (e) {
      console.error('读取EXIF失败', e)
    }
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
/* 莫兰迪风格界面样式 */

.main-container {
  height: 100vh;
}

.content-container {
  height: calc(100vh - 60px);
  overflow: hidden;
}

/* 侧边栏 - 缩略图列表 */
.sidebar {
  background: var(--morandi-sidebar);
  border-right: 1px solid var(--morandi-border);
  overflow-y: auto !important;
  height: 100%;
}

.thumb-list {
  padding: 12px;
}

.thumb-item {
  margin-bottom: 12px;
  cursor: pointer;
  border-radius: 8px;
  overflow: hidden;
  position: relative;
  border: 2px solid transparent;
  transition: all 0.25s ease;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.thumb-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.thumb-item.active {
  border-color: var(--morandi-primary);
  box-shadow: 0 4px 16px rgba(139, 157, 195, 0.35);
}

.thumb-item img {
  width: 100%;
  height: 85px;
  object-fit: cover;
  display: block;
}

.thumb-status {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 12px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.2);
}

.thumb-status.pending {
  background: var(--morandi-warning);
}

.thumb-status.printed {
  background: var(--morandi-success);
}

.thumb-status.unprinted {
  background: var(--morandi-unprinted);
  opacity: 0;
}

/* 主区域 - 图片查看 */
.image-area {
  background: var(--morandi-dark);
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
  transition: transform 0.25s ease;
  user-select: none;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  border-radius: 4px;
}

.empty-tip {
  color: #9a9a9a;
  text-align: center;
}

.empty-tip .el-icon {
  color: var(--morandi-primary);
  opacity: 0.6;
}

.empty-tip p {
  margin-top: 20px;
  font-size: 16px;
  color: #8a8a8a;
}

/* 工具栏 */
.toolbar {
  background: var(--morandi-card);
  border-left: 1px solid var(--morandi-border);
  padding: 18px 14px;
  overflow-y: auto;
  height: 100%;
}

.tool-group {
  margin-bottom: 24px;
  display: flex;
  flex-direction: column;
}

.tool-group h4 {
  margin-bottom: 12px;
  color: var(--morandi-text);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.5px;
  padding-left: 8px;
  border-left: 3px solid var(--morandi-primary);
}

.tool-group :deep(.tool-btn) {
  width: 100% !important;
  height: 36px !important;
  min-height: 36px !important;
  line-height: 36px !important;
  padding: 0 14px !important;
  margin: 0 0 8px 0 !important;
  text-align: left !important;
  display: flex !important;
  align-items: center !important;
  justify-content: flex-start !important;
  font-size: 13px !important;
  font-weight: normal !important;
  border-radius: 8px !important;
  border: 1px solid var(--morandi-border) !important;
  background: var(--morandi-bg) !important;
  color: var(--morandi-text) !important;
  box-sizing: border-box !important;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04) !important;
  transition: all 0.2s ease !important;
}

.tool-group :deep(.tool-btn:hover:not(:disabled)) {
  background: var(--morandi-primary) !important;
  border-color: var(--morandi-primary) !important;
  color: #fff !important;
  transform: translateX(4px);
}

.tool-group :deep(.tool-btn:disabled) {
  opacity: 0.5;
  cursor: not-allowed;
}

.tool-group :deep(.tool-btn.is-success:not(.is-plain)) {
  background: var(--morandi-success) !important;
  border-color: var(--morandi-success) !important;
  color: #fff !important;
}

.tool-group :deep(.tool-btn.is-warning:not(.is-plain)) {
  background: var(--morandi-warning) !important;
  border-color: var(--morandi-warning) !important;
  color: #fff !important;
}

.tool-group :deep(.tool-btn .el-icon) {
  width: 16px !important;
  height: 16px !important;
  margin-right: 8px !important;
  flex-shrink: 0 !important;
  font-size: 15px !important;
}

.tool-group :deep(.tool-btn span) {
  line-height: 36px !important;
  flex-shrink: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
}

/* 信息区域 */
.info-group {
  font-size: 12px;
  color: var(--morandi-text-light);
  line-height: 1.9;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--morandi-border);
}

.info-group:first-of-type {
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}

.info-group h4 {
  margin-bottom: 10px;
  color: var(--morandi-text);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.5px;
  padding-left: 8px;
  border-left: 3px solid var(--morandi-secondary);
}

.info-group p {
  padding: 2px 0;
  word-break: break-all;
}

/* 头部样式 */
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 50px 20px 14px 20px;
  background: var(--morandi-card);
  border-bottom: 1px solid var(--morandi-border);
  height: auto;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.header-left {
  display: flex;
  align-items: center;
}

.header-right {
  display: flex;
  align-items: center;
}

.dir-path {
  margin-left: 16px;
  color: var(--morandi-text-light);
  font-size: 13px;
  background: var(--morandi-bg);
  padding: 6px 12px;
  border-radius: 6px;
  max-width: 400px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 按钮主题色 */
:deep(.el-button--primary) {
  background: var(--morandi-primary) !important;
  border-color: var(--morandi-primary) !important;
}

:deep(.el-button--primary:hover) {
  background: var(--morandi-primary-dark) !important;
  border-color: var(--morandi-primary-dark) !important;
}

:deep(.el-button--success) {
  background: var(--morandi-success) !important;
  border-color: var(--morandi-success) !important;
}
</style>

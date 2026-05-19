<template>
  <div class="dashboard" :class="{ 'no-bg': !background }" :style="backgroundStyle">
    <!-- 顶部栏 -->
    <header class="header" :style="glassStyle">
      <div class="header-inner">
        <div class="header-left">
          <i class="fa fa-th-large header-logo-icon"></i>
          <span class="header-title">{{ headerTitle }}</span>
        </div>
        <!-- 系统状态栏 -->
        <div class="system-status-bar">
          <div class="status-item">
            <i class="fa fa-microchip status-icon"></i>
            <span class="status-value" :class="getCpuColor()">{{ systemStatus.cpu.usage }}%</span>
            <span class="status-label">CPU</span>
          </div>
          <div class="status-divider"></div>
          <div class="status-item">
            <i class="fa fa-server status-icon"></i>
            <span class="status-value" :class="getMemoryColor()">{{ formatBytes(systemStatus.memory.used) }}</span>
            <span class="status-label">{{ getMemoryStatus() }}</span>
          </div>
          <div class="status-divider"></div>
          <div class="status-item">
            <i class="fa fa-hdd-o status-icon"></i>
            <span class="status-value" :class="getDiskColor()">{{ formatBytes(systemStatus.disk.total) }}</span>
            <span class="status-label">{{ getDiskStatus() }}</span>
          </div>
        </div>
        <div class="header-right">
          <!-- 搜索 -->
          <div class="search-wrapper">
            <i class="fa fa-search search-icon"></i>
            <input
              type="text"
              placeholder="搜索..."
              v-model="searchKeyword"
              class="search-input"
            />
            <button v-if="searchKeyword" class="search-clear" @click="searchKeyword = ''">
              <i class="fa fa-times"></i>
            </button>
          </div>
          <!-- 内外网切换 pill -->
          <div class="network-pill">
            <button
              class="pill-option"
              :class="{ active: isInternalNetwork }"
              @click="setNetwork(true)"
            >内网</button>
            <button
              class="pill-option"
              :class="{ active: !isInternalNetwork }"
              @click="setNetwork(false)"
            >外网</button>
          </div>
          <!-- 主题切换 -->
          <button class="icon-btn" @click="switchTheme(theme === 'dark' ? 'light' : 'dark')">
            <i :class="theme === 'dark' ? 'fa fa-sun-o' : 'fa fa-moon-o'"></i>
          </button>
          <!-- 设置 -->
          <button class="icon-btn" @click="openSettingsModal">
            <i class="fa fa-cog"></i>
          </button>
        </div>
      </div>
    </header>

    <!-- 主内容区 -->
    <div class="dashboard-content">
      <!-- 系统概览条 -->
      <div class="stats-bar" :style="glassStyle">
        <span class="stat-item">全部 <span class="stat-num accent">{{ services.length }}</span></span>
        <span class="stat-divider"></span>
        <span class="stat-item">在线 <span class="stat-num online">{{ onlineCount }}</span></span>
        <span class="stat-divider"></span>
        <span class="stat-item">离线 <span class="stat-num offline">{{ offlineCount }}</span></span>
      </div>

      <!-- 分类标签栏 -->
      <div class="category-bar" :style="glassStyle">
        <button
          class="cat-tab"
          :class="{ active: selectedCategory === 'all' }"
          @click="selectedCategory = 'all'"
        >全部</button>
        <button
          v-for="cat in categories"
          :key="cat.id"
          class="cat-tab"
          :class="{ active: selectedCategory == cat.id }"
          @click="selectedCategory = cat.id"
          @contextmenu.prevent="showCategoryContextMenu($event, cat)"
        >{{ cat.name }}</button>
        <button class="cat-tab cat-add" @click="openAddCategoryModal">
          <i class="fa fa-plus"></i>
        </button>
      </div>

      <!-- 服务分组区域 -->
      <template v-if="selectedCategory === 'all'">
        <div v-for="(group, groupId) in servicesByCategory" :key="groupId" class="service-group">
          <div class="group-title">
            <span>{{ group.name }}</span>
          </div>
          <div class="service-grid" :class="`grid-${cardSize}`">
            <div
              v-for="service in group.services"
              :key="service.id"
              class="service-card"
              :style="cardGlassStyle"
              draggable="true"
              @dragstart="onDragStart($event, service.id)"
              @dragend="onDragEnd($event)"
              @dragover.prevent
              @drop="onDrop($event, service.id)"
              @contextmenu.prevent="showServiceContextMenu($event, service)"
              @click="openService(service)"
            >
              <div class="service-icon-box">
                <img v-if="service.logo" :src="getIconUrl(service.logo)" class="service-icon" alt="" @error="handleImgError($event, service.name)" />
                <i v-else class="fa fa-server default-icon"></i>
              </div>
              <div class="service-info">
                <div class="service-name">{{ service.name }}</div>
                <div class="service-url" :class="{ visible: expandedCards.has(service.id) }">{{ getServiceUrl(service) }}</div>
              </div>
              <div class="service-right">
                <span class="status-indicator" :class="service.status === 'online' ? 'online' : 'offline'"></span>
                <button class="eye-btn" @click.stop="toggleUrlExpand(service.id)">
                  <i :class="expandedCards.has(service.id) ? 'fa fa-eye-slash' : 'fa fa-eye'"></i>
                </button>
              </div>
            </div>
            <div class="service-card add-card" @click="openAddServiceModal">
              <span class="add-icon">+</span>
            </div>
          </div>
        </div>
      </template>

      <!-- 单分类视图 -->
      <template v-else>
        <div class="service-grid" :class="`grid-${cardSize}`">
          <div
            v-for="service in filteredServices"
            :key="service.id"
            class="service-card"
            :style="cardGlassStyle"
            draggable="true"
            @dragstart="onDragStart($event, service.id)"
            @dragend="onDragEnd($event)"
            @dragover.prevent
            @drop="onDrop($event, service.id)"
            @contextmenu.prevent="showServiceContextMenu($event, service)"
            @click="openService(service)"
          >
            <div class="service-icon-box">
              <img v-if="service.logo" :src="getIconUrl(service.logo)" class="service-icon" alt="" @error="handleImgError($event, service.name)" />
              <i v-else class="fa fa-server default-icon"></i>
            </div>
            <div class="service-info">
              <div class="service-name">{{ service.name }}</div>
              <div class="service-url" :class="{ visible: expandedCards.has(service.id) }">{{ getServiceUrl(service) }}</div>
            </div>
            <div class="service-right">
              <span class="status-indicator" :class="service.status === 'online' ? 'online' : 'offline'"></span>
              <button class="eye-btn" @click.stop="toggleUrlExpand(service.id)">
                <i :class="expandedCards.has(service.id) ? 'fa fa-eye-slash' : 'fa fa-eye'"></i>
              </button>
            </div>
          </div>
          <div class="service-card add-card" @click="openAddServiceModal">
            <span class="add-icon">+</span>
          </div>
        </div>
      </template>

      <!-- 书签区域 -->
      <div class="bookmarks-section" v-if="!searchKeyword || filteredBookmarks.length > 0">
        <div class="group-title bookmarks-title-bar" @click="bookmarksCollapsed = !bookmarksCollapsed">
          <span><i class="fa fa-bookmark"></i> 书签</span>
          <button class="collapse-btn">
            <i :class="bookmarksCollapsed ? 'fa fa-chevron-down' : 'fa fa-chevron-up'"></i>
          </button>
        </div>
        <div v-show="!bookmarksCollapsed" class="bookmarks-grid">
          <div
            v-for="bookmark in filteredBookmarks"
            :key="bookmark.id || bookmark.name"
            class="bookmark-card"
            :style="cardGlassStyle"
            draggable="true"
            @dragstart="onBookmarkDragStart($event, bookmark.id)"
            @dragend="onBookmarkDragEnd($event)"
            @dragover.prevent
            @drop="onBookmarkDrop($event, bookmark.id)"
            @contextmenu.prevent="showBookmarkContextMenu($event, bookmark)"
            @click="openBookmark(bookmark)"
          >
            <div class="bookmark-icon-box">
              <img v-if="bookmark.icon" :src="getIconUrl(bookmark.icon)" class="bookmark-icon" alt="" @error="handleImgError($event, bookmark.name)" />
              <i v-else class="fa fa-bookmark default-icon-sm"></i>
            </div>
            <span class="bookmark-name">{{ bookmark.name }}</span>
          </div>
          <div class="bookmark-card add-card" @click="openAddBookmarkModal">
            <span class="add-icon">+</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部状态栏 -->
    <footer class="footer-bar" :style="glassStyle">
      <span class="footer-time">{{ currentTime }}</span>
      <span class="footer-status">{{ isInternalNetwork ? '内网模式' : '外网模式' }} • {{ connectionStatus ? '已连接' : '未连接' }}</span>
    </footer>

    <!-- ==================== 模态框系统 ==================== -->

    <!-- 新增/编辑服务模态框 -->
    <div v-if="showAddService || showEditService" class="modal-overlay" @click.self="closeServiceModal">
      <div class="modal-panel">
        <div class="modal-header">
          <h3>{{ showEditService ? '编辑服务' : '新增服务' }}</h3>
          <button class="modal-close" @click="closeServiceModal"><i class="fa fa-times"></i></button>
        </div>
        <form @submit.prevent="saveService" class="modal-body">
          <div class="form-field">
            <label>服务名称 <span class="req">*</span></label>
            <input type="text" v-model="serviceForm.name" placeholder="例如：文件管理" required />
          </div>
          <div class="form-field">
            <label>分类</label>
            <select v-model="serviceForm.category">
              <option v-for="cat in categories" :key="cat.id" :value="cat.id">{{ cat.name }}</option>
            </select>
          </div>
          <div class="form-row">
            <div class="form-field">
              <label>内网地址</label>
              <input type="text" v-model="serviceForm.internal_url" placeholder="http://192.168.1.100:8080" />
            </div>
            <div class="form-field">
              <label>外网地址</label>
              <input type="text" v-model="serviceForm.external_url" placeholder="https://nas.example.com" />
            </div>
          </div>
          <div class="form-field">
            <label>图标设置</label>
            <div class="icon-tabs">
              <button type="button" :class="{ active: iconMode === 'upload' }" @click="iconMode = 'upload'">
                <i class="fa fa-upload"></i> 上传
              </button>
              <button type="button" :class="{ active: iconMode === 'favicon' }" @click="iconMode = 'favicon'">
                <i class="fa fa-globe"></i> 从URL获取
              </button>
            </div>
            <div v-if="iconMode === 'upload'" class="icon-upload-area">
              <input type="file" ref="serviceIconInput" accept="image/*" @change="handleServiceIconUpload" class="hidden" />
              <button type="button" class="upload-btn" @click="$refs.serviceIconInput.click()">
                <i class="fa fa-cloud-upload"></i> 选择图片
              </button>
            </div>
            <div v-else class="icon-fetch-area">
              <input type="text" v-model="faviconUrl" placeholder="输入网站URL" />
              <button type="button" @click="fetchServiceFavicon"><i class="fa fa-download"></i> 获取</button>
            </div>
            <div v-if="serviceForm.logo" class="icon-preview">
              <img :src="getIconUrl(serviceForm.logo)" alt="预览" />
              <button type="button" class="remove-icon-btn" @click="serviceForm.logo = ''"><i class="fa fa-trash"></i></button>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="closeServiceModal">取消</button>
            <button type="submit" class="btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 新增/编辑分类模态框 -->
    <div v-if="showAddCategory || showEditCategory" class="modal-overlay" @click.self="closeCategoryModal">
      <div class="modal-panel modal-sm">
        <div class="modal-header">
          <h3>{{ showEditCategory ? '编辑分类' : '新增分类' }}</h3>
          <button class="modal-close" @click="closeCategoryModal"><i class="fa fa-times"></i></button>
        </div>
        <form @submit.prevent="saveCategory" class="modal-body">
          <div class="form-field">
            <label>分类名称 <span class="req">*</span></label>
            <input type="text" v-model="categoryForm.name" placeholder="输入分类名称" required />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="closeCategoryModal">取消</button>
            <button type="submit" class="btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 新增/编辑书签模态框 -->
    <div v-if="showAddBookmark || showEditBookmark" class="modal-overlay" @click.self="closeBookmarkModal">
      <div class="modal-panel">
        <div class="modal-header">
          <h3>{{ showEditBookmark ? '编辑书签' : '新增书签' }}</h3>
          <button class="modal-close" @click="closeBookmarkModal"><i class="fa fa-times"></i></button>
        </div>
        <form @submit.prevent="saveBookmark" class="modal-body">
          <div class="form-field">
            <label>书签名称 <span class="req">*</span></label>
            <input type="text" v-model="bookmarkForm.name" placeholder="输入书签名称" required />
          </div>
          <div class="form-field">
            <label>链接地址 <span class="req">*</span></label>
            <input type="text" v-model="bookmarkForm.url" placeholder="https://example.com" required />
          </div>
          <div class="form-field">
            <label>图标设置</label>
            <div class="icon-tabs">
              <button type="button" :class="{ active: bookmarkIconMode === 'upload' }" @click="bookmarkIconMode = 'upload'">
                <i class="fa fa-upload"></i> 上传
              </button>
              <button type="button" :class="{ active: bookmarkIconMode === 'favicon' }" @click="bookmarkIconMode = 'favicon'">
                <i class="fa fa-globe"></i> 从URL获取
              </button>
            </div>
            <div v-if="bookmarkIconMode === 'upload'" class="icon-upload-area">
              <input type="file" ref="bookmarkIconInput" accept="image/*" @change="handleBookmarkIconUpload" class="hidden" />
              <button type="button" class="upload-btn" @click="$refs.bookmarkIconInput.click()">
                <i class="fa fa-cloud-upload"></i> 选择图片
              </button>
            </div>
            <div v-else class="icon-fetch-area">
              <input type="text" v-model="bookmarkFaviconUrl" placeholder="输入网站URL" />
              <button type="button" @click="fetchBookmarkFavicon"><i class="fa fa-download"></i> 获取</button>
            </div>
            <div v-if="bookmarkForm.icon" class="icon-preview">
              <img :src="getIconUrl(bookmarkForm.icon)" alt="预览" />
              <button type="button" class="remove-icon-btn" @click="bookmarkForm.icon = ''"><i class="fa fa-trash"></i></button>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="closeBookmarkModal">取消</button>
            <button type="submit" class="btn-primary">保存</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 设置面板模态框 -->
    <div v-if="showSettings" class="modal-overlay" @click.self="closeSettingsModal">
      <div class="modal-panel">
        <div class="modal-header">
          <h3>系统设置</h3>
          <button class="modal-close" @click="closeSettingsModal"><i class="fa fa-times"></i></button>
        </div>
        <div class="modal-body">
          <div class="form-field">
            <label>Header 标题</label>
            <input
              v-model="headerTitle"
              type="text"
              class="setting-input"
              placeholder="NAS"
              @blur="saveNames"
            />
          </div>
          <div class="form-field">
            <label>标签页标题</label>
            <input
              v-model="pageTitle"
              type="text"
              class="setting-input"
              placeholder="NAS Dashboard"
              @blur="saveNames"
            />
          </div>
          <div class="form-field">
            <label>背景图片</label>
            <div class="settings-row">
              <input type="file" ref="backgroundInput" accept="image/*" @change="handleBackgroundUpload" class="hidden" />
              <button type="button" class="btn-outline" @click="$refs.backgroundInput.click()">
                <i class="fa fa-picture-o"></i> 上传背景
              </button>
              <button type="button" class="btn-outline danger" @click="clearBackground">
                <i class="fa fa-trash"></i> 清除
              </button>
            </div>
          </div>
          <div class="form-field">
            <label>卡片尺寸</label>
            <div class="size-selector">
              <button type="button" :class="{ active: cardSize === 'small' }" @click="setCardSize('small')">小</button>
              <button type="button" :class="{ active: cardSize === 'medium' }" @click="setCardSize('medium')">中</button>
              <button type="button" :class="{ active: cardSize === 'large' }" @click="setCardSize('large')">大</button>
            </div>
          </div>
          <div class="form-field">
            <label>卡片透明度</label>
            <div style="display: flex; align-items: center; gap: 12px;">
              <input type="range" min="0.3" max="1" step="0.05" v-model.number="cardOpacity" @change="saveAppConfig" style="flex:1;" />
              <span style="font-family: 'JetBrains Mono', monospace; font-size: 13px; min-width: 40px;">{{ Math.round(cardOpacity * 100) }}%</span>
            </div>
          </div>
          <div class="form-field">
            <label>配置管理</label>
            <div class="settings-row">
              <button type="button" class="btn-outline" @click="exportConfig">
                <i class="fa fa-download"></i> 导出配置
              </button>
              <input type="file" ref="configImportInput" accept=".yaml,.yml" @change="importConfig" class="hidden" />
              <button type="button" class="btn-outline" @click="$refs.configImportInput.click()">
                <i class="fa fa-upload"></i> 导入配置
              </button>
            </div>
          </div>
          <div class="modal-actions">
            <button type="button" class="btn-cancel" @click="closeSettingsModal">关闭</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 右键菜单 -->
    <div
      v-if="contextMenu.show"
      class="context-menu"
      :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }"
      @click.stop
    >
      <template v-if="contextMenu.type === 'service'">
        <div class="ctx-item" @click="handleContextMenu('visit')"><i class="fa fa-external-link"></i> 访问服务</div>
        <div class="ctx-item" @click="handleContextMenu('edit')"><i class="fa fa-pencil"></i> 编辑服务</div>
        <div class="ctx-item" @click="handleContextMenu('copy')"><i class="fa fa-copy"></i> 复制链接</div>
        <div class="ctx-divider"></div>
        <div class="ctx-item danger" @click="handleContextMenu('delete')"><i class="fa fa-trash"></i> 删除服务</div>
      </template>
      <template v-if="contextMenu.type === 'bookmark'">
        <div class="ctx-item" @click="handleContextMenu('visit')"><i class="fa fa-external-link"></i> 访问书签</div>
        <div class="ctx-item" @click="handleContextMenu('edit')"><i class="fa fa-pencil"></i> 编辑书签</div>
        <div class="ctx-item" @click="handleContextMenu('copy')"><i class="fa fa-copy"></i> 复制链接</div>
        <div class="ctx-divider"></div>
        <div class="ctx-item danger" @click="handleContextMenu('delete')"><i class="fa fa-trash"></i> 删除书签</div>
      </template>
      <template v-if="contextMenu.type === 'category'">
        <div class="ctx-item" @click="handleContextMenu('edit')"><i class="fa fa-pencil"></i> 编辑分类</div>
        <div class="ctx-divider"></div>
        <div class="ctx-item danger" @click="handleContextMenu('delete')"><i class="fa fa-trash"></i> 删除分类</div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, reactive, watch } from 'vue'
import axios from 'axios'
import YAML from 'yaml'

// ==================== 常量配置 ====================
const API_BASE = 'http://localhost:3002'
const API_BASE_URL = `${API_BASE}/api`

// ==================== 核心状态 ====================
const isInternalNetwork = ref(true)
const services = ref([])
const categories = ref([])
const bookmarks = ref([])
const selectedCategory = ref('all')
const searchKeyword = ref('')
const background = ref('')
const theme = ref('dark')
const cardSize = ref('medium')
const cardOpacity = ref(0.75)
const currentTime = ref('')
const connectionStatus = ref(true)
const bookmarksCollapsed = ref(false)
const headerTitle = ref('NAS')
const pageTitle = ref('NAS Dashboard')

// 监听标签页标题变化，同步到浏览器标签页标题
watch(pageTitle, (val) => {
  document.title = val || 'NAS Dashboard'
}, { immediate: true })

// 系统状态
const systemStatus = ref({
  cpu: { usage: 0, cores: 0 },
  memory: { total: 0, used: 0, free: 0 },
  disk: { total: 0, used: 0, free: 0 }
})

// ==================== 模态框状态 ====================
const showAddService = ref(false)
const showEditService = ref(false)
const showAddCategory = ref(false)
const showEditCategory = ref(false)
const showAddBookmark = ref(false)
const showEditBookmark = ref(false)
const showSettings = ref(false)

// ==================== 表单数据 ====================
const serviceForm = reactive({
  id: null,
  name: '',
  category: 1,
  internal_url: '',
  external_url: '',
  logo: ''
})

const categoryForm = reactive({
  id: null,
  name: ''
})

const bookmarkForm = reactive({
  id: null,
  name: '',
  url: '',
  icon: ''
})

// ==================== 图标设置状态 ====================
const iconMode = ref('upload')
const bookmarkIconMode = ref('upload')
const faviconUrl = ref('')
const bookmarkFaviconUrl = ref('')

// ==================== 右键菜单状态 ====================
const contextMenu = reactive({
  show: false,
  x: 0,
  y: 0,
  item: null,
  type: ''
})

// ==================== URL展开状态 ====================
const expandedCards = ref(new Set())

// ==================== 拖拽状态 ====================
const draggedServiceId = ref(null)
const draggedBookmarkId = ref(null)

// ==================== 计算属性 ====================
const filteredServices = computed(() => {
  let result = services.value
  if (selectedCategory.value !== 'all') {
    result = result.filter(s => s.category == selectedCategory.value)
  }
  if (searchKeyword.value) {
    const kw = searchKeyword.value.toLowerCase()
    result = result.filter(s =>
      s.name.toLowerCase().includes(kw) ||
      (s.internal_url || '').toLowerCase().includes(kw) ||
      (s.external_url || '').toLowerCase().includes(kw)
    )
  }
  return result
})

const servicesByCategory = computed(() => {
  const groups = {}
  const filtered = filteredServices.value
  categories.value.forEach(cat => {
    const catServices = filtered.filter(s => s.category == cat.id)
    if (catServices.length > 0) {
      groups[cat.id] = { name: cat.name, services: catServices }
    }
  })
  const uncategorized = filtered.filter(s => !categories.value.find(c => c.id == s.category))
  if (uncategorized.length > 0) {
    groups['uncategorized'] = { name: '未分类', services: uncategorized }
  }
  return groups
})

const filteredBookmarks = computed(() => {
  if (!searchKeyword.value) return bookmarks.value
  const kw = searchKeyword.value.toLowerCase()
  return bookmarks.value.filter(b =>
    b.name.toLowerCase().includes(kw) ||
    (b.url || '').toLowerCase().includes(kw)
  )
})

const onlineCount = computed(() => services.value.filter(s => s.status === 'online').length)
const offlineCount = computed(() => services.value.filter(s => s.status !== 'online').length)

const backgroundStyle = computed(() => {
  if (background.value) {
    const bgUrl = background.value.startsWith('http')
      ? background.value
      : `${API_BASE}${background.value}`
    return {
      backgroundImage: `url('${bgUrl}')`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
      backgroundAttachment: 'fixed'
    }
  }
  return {}
})

// 毛玻璃样式（仅在有背景图时生效）
const glassStyle = computed(() => {
  if (!background.value) return {}
  const baseColor = theme.value === 'dark' ? '15, 20, 25' : '255, 255, 255'
  return {
    background: `rgba(${baseColor}, ${cardOpacity.value})`,
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)'
  }
})

const cardGlassStyle = computed(() => {
  if (!background.value) return {}
  const baseColor = theme.value === 'dark' ? '26, 35, 50' : '255, 255, 255'
  return {
    background: `rgba(${baseColor}, ${cardOpacity.value})`,
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)'
  }
})

// ==================== 系统状态 ====================
async function fetchSystemStatus() {
  try {
    const res = await axios.get(`${API_BASE_URL}/system-status`)
    systemStatus.value = res.data
  } catch (e) {
    console.error('Failed to fetch system status:', e)
  }
}

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const k = 1024
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  const value = (bytes / Math.pow(k, i)).toFixed(1)
  return `${value} ${units[i]}`
}

function getMemoryStatus() {
  const usage = systemStatus.value.memory.total > 0
    ? (systemStatus.value.memory.used / systemStatus.value.memory.total) * 100
    : 0
  if (usage > 80) return '繁忙'
  if (usage > 50) return '正常'
  return '空闲'
}

function getDiskStatus() {
  const usage = systemStatus.value.disk.total > 0
    ? (systemStatus.value.disk.used / systemStatus.value.disk.total) * 100
    : 0
  if (usage > 90) return '紧张'
  if (usage > 70) return '正常'
  return '空闲'
}

function getCpuColor() {
  const usage = systemStatus.value.cpu.usage
  if (usage > 80) return 'status-danger'
  if (usage > 50) return 'status-warning'
  return 'status-normal'
}

function getMemoryColor() {
  const usage = systemStatus.value.memory.total > 0
    ? (systemStatus.value.memory.used / systemStatus.value.memory.total) * 100
    : 0
  if (usage > 80) return 'status-danger'
  if (usage > 50) return 'status-warning'
  return 'status-normal'
}

function getDiskColor() {
  const usage = systemStatus.value.disk.total > 0
    ? (systemStatus.value.disk.used / systemStatus.value.disk.total) * 100
    : 0
  if (usage > 90) return 'status-danger'
  if (usage > 70) return 'status-warning'
  return 'status-normal'
}

// ==================== API 函数 ====================
async function fetchConfig() {
  try {
    const response = await axios.get(`${API_BASE_URL}/config`)
    const config = response.data

    services.value = config.services || []
    categories.value = config.categories || []
    bookmarks.value = config.bookmarks || []
    isInternalNetwork.value = config.global?.current_mode === 'internal'
    background.value = config.global?.background || ''
    theme.value = config.global?.theme || 'dark'
    cardSize.value = config.global?.card_size || 'medium'
    cardOpacity.value = config.global?.card_opacity ?? 0.75
    headerTitle.value = config.global?.header_title || 'NAS'
    pageTitle.value = config.global?.page_title || 'NAS Dashboard'

    applyTheme()

    if (categories.value.length === 0) {
      categories.value = [
        { id: 1, name: '媒体服务' },
        { id: 2, name: '文件管理' },
        { id: 3, name: '系统工具' }
      ]
    }
  } catch (error) {
    console.error('获取配置失败:', error)
    connectionStatus.value = false
  }
}

async function saveConfig(config) {
  try {
    await axios.post(`${API_BASE_URL}/config`, config)
    return true
  } catch (error) {
    console.error('保存配置失败:', error)
    return false
  }
}

async function checkAllStatus() {
  if (services.value.length === 0) return
  try {
    const response = await axios.post(`${API_BASE_URL}/check-status-batch`, {
      services: services.value
    })
    const results = response.data
    services.value = services.value.map(service => {
      const result = results.find(r => r.id === service.id)
      return result ? { ...service, status: result.status, responseTime: result.responseTime } : service
    })
  } catch (error) {
    console.error('检测服务状态失败:', error)
  }
}

async function toggleNetwork() {
  const newMode = isInternalNetwork.value ? 'external' : 'internal'
  isInternalNetwork.value = !isInternalNetwork.value
  try {
    await axios.post(`${API_BASE_URL}/switch-mode`, { mode: newMode })
    const response = await axios.get(`${API_BASE_URL}/config`)
    const config = response.data
    await saveConfig({
      ...config,
      global: { ...config.global, current_mode: newMode }
    })
  } catch (error) {
    console.error('切换网络模式失败:', error)
    isInternalNetwork.value = !isInternalNetwork.value
  }
}

function setNetwork(internal) {
  if (isInternalNetwork.value === internal) return
  toggleNetwork()
}

async function uploadIcon(file) {
  try {
    const formData = new FormData()
    formData.append('image', file)
    const response = await axios.post(`${API_BASE_URL}/upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    if (response.data.success) return response.data.path
    return null
  } catch (error) {
    console.error('上传图片失败:', error)
    return null
  }
}

async function fetchFavicon(url) {
  try {
    const response = await axios.get(`${API_BASE_URL}/get-favicon`, { params: { url } })
    if (response.data.success) return response.data.path
    return null
  } catch (error) {
    console.error('获取 Favicon 失败:', error)
    return null
  }
}

// ==================== 服务 CRUD ====================
function openAddServiceModal() {
  showAddService.value = true
  showEditService.value = false
  serviceForm.id = null
  serviceForm.name = ''
  serviceForm.category = categories.value.length > 0 ? categories.value[0].id : 1
  serviceForm.internal_url = ''
  serviceForm.external_url = ''
  serviceForm.logo = ''
  iconMode.value = 'upload'
  faviconUrl.value = ''
}

function openEditServiceModal(service) {
  showAddService.value = false
  showEditService.value = true
  serviceForm.id = service.id
  serviceForm.name = service.name
  serviceForm.category = service.category
  serviceForm.internal_url = service.internal_url || ''
  serviceForm.external_url = service.external_url || ''
  serviceForm.logo = service.logo || ''
  iconMode.value = 'upload'
  faviconUrl.value = ''
}

function closeServiceModal() {
  showAddService.value = false
  showEditService.value = false
}

async function saveService() {
  if (!serviceForm.name) return
  if (showEditService.value) {
    const index = services.value.findIndex(s => s.id === serviceForm.id)
    if (index !== -1) services.value[index] = { ...serviceForm }
  } else {
    const newId = services.value.length > 0 ? Math.max(...services.value.map(s => s.id)) + 1 : 1
    services.value.push({ ...serviceForm, id: newId, status: 'offline' })
  }
  const config = await axios.get(`${API_BASE_URL}/config`)
  await saveConfig({ ...config.data, services: services.value })
  closeServiceModal()
  checkAllStatus()
}

async function deleteService(serviceId) {
  if (!confirm('确定要删除这个服务吗？')) return
  services.value = services.value.filter(s => s.id !== serviceId)
  const config = await axios.get(`${API_BASE_URL}/config`)
  await saveConfig({ ...config.data, services: services.value })
}

// ==================== 分类 CRUD ====================
function openAddCategoryModal() {
  showAddCategory.value = true
  showEditCategory.value = false
  categoryForm.id = null
  categoryForm.name = ''
}

function openEditCategoryModal(category) {
  showAddCategory.value = false
  showEditCategory.value = true
  categoryForm.id = category.id
  categoryForm.name = category.name
}

function closeCategoryModal() {
  showAddCategory.value = false
  showEditCategory.value = false
}

async function saveCategory() {
  if (!categoryForm.name) return
  if (showEditCategory.value) {
    const index = categories.value.findIndex(c => c.id === categoryForm.id)
    if (index !== -1) categories.value[index] = { ...categoryForm }
  } else {
    const newId = categories.value.length > 0 ? Math.max(...categories.value.map(c => c.id)) + 1 : 1
    categories.value.push({ ...categoryForm, id: newId })
  }
  const config = await axios.get(`${API_BASE_URL}/config`)
  await saveConfig({ ...config.data, categories: categories.value })
  closeCategoryModal()
}

async function deleteCategory(categoryId) {
  if (!confirm('确定要删除这个分类吗？该分类下的服务将被移到默认分类。')) return
  const defaultCategoryId = categories.value.find(c => c.id !== categoryId)?.id || 1
  services.value = services.value.map(s => {
    if (s.category === categoryId) return { ...s, category: defaultCategoryId }
    return s
  })
  categories.value = categories.value.filter(c => c.id !== categoryId)
  const config = await axios.get(`${API_BASE_URL}/config`)
  await saveConfig({ ...config.data, categories: categories.value, services: services.value })
}

// ==================== 书签 CRUD ====================
function openAddBookmarkModal() {
  showAddBookmark.value = true
  showEditBookmark.value = false
  bookmarkForm.id = null
  bookmarkForm.name = ''
  bookmarkForm.url = ''
  bookmarkForm.icon = ''
  bookmarkIconMode.value = 'upload'
  bookmarkFaviconUrl.value = ''
}

function openEditBookmarkModal(bookmark) {
  showAddBookmark.value = false
  showEditBookmark.value = true
  bookmarkForm.id = bookmark.id
  bookmarkForm.name = bookmark.name
  bookmarkForm.url = bookmark.url
  bookmarkForm.icon = bookmark.icon || ''
  bookmarkIconMode.value = 'upload'
  bookmarkFaviconUrl.value = ''
}

function closeBookmarkModal() {
  showAddBookmark.value = false
  showEditBookmark.value = false
}

async function saveBookmark() {
  if (!bookmarkForm.name || !bookmarkForm.url) return
  if (showEditBookmark.value) {
    const index = bookmarks.value.findIndex(b => b.id === bookmarkForm.id)
    if (index !== -1) bookmarks.value[index] = { ...bookmarkForm }
  } else {
    const newId = bookmarks.value.length > 0 ? Math.max(...bookmarks.value.map(b => b.id || 0)) + 1 : 1
    bookmarks.value.push({ ...bookmarkForm, id: newId })
  }
  const config = await axios.get(`${API_BASE_URL}/config`)
  await saveConfig({ ...config.data, bookmarks: bookmarks.value })
  closeBookmarkModal()
}

async function deleteBookmark(bookmarkId) {
  if (!confirm('确定要删除这个书签吗？')) return
  bookmarks.value = bookmarks.value.filter(b => b.id !== bookmarkId)
  const config = await axios.get(`${API_BASE_URL}/config`)
  await saveConfig({ ...config.data, bookmarks: bookmarks.value })
}

// ==================== 图标处理 ====================
async function handleServiceIconUpload(event) {
  const file = event.target.files[0]
  if (!file) return
  const path = await uploadIcon(file)
  if (path) serviceForm.logo = path
}

async function handleBookmarkIconUpload(event) {
  const file = event.target.files[0]
  if (!file) return
  const path = await uploadIcon(file)
  if (path) bookmarkForm.icon = path
}

async function fetchServiceFavicon() {
  const url = faviconUrl.value || serviceForm.internal_url || serviceForm.external_url
  if (!url) { alert('请先输入服务地址'); return }
  const path = await fetchFavicon(url)
  if (path) { serviceForm.logo = path }
  else {
    try {
      const domain = new URL(url).hostname
      serviceForm.logo = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
    } catch (e) { alert('获取 Favicon 失败') }
  }
}

async function fetchBookmarkFavicon() {
  const url = bookmarkFaviconUrl.value || bookmarkForm.url
  if (!url) { alert('请先输入书签地址'); return }
  const path = await fetchFavicon(url)
  if (path) { bookmarkForm.icon = path }
  else {
    try {
      const domain = new URL(url).hostname
      bookmarkForm.icon = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`
    } catch (e) { alert('获取 Favicon 失败') }
  }
}

function getIconUrl(path) {
  if (!path) return ''
  if (path.startsWith('http')) return path
  return `${API_BASE}${path}`
}

// ==================== 设置功能 ====================
function openSettingsModal() { showSettings.value = true }
function closeSettingsModal() { showSettings.value = false }

async function saveNames() {
  if (!headerTitle.value || !headerTitle.value.trim()) {
    headerTitle.value = 'NAS'
  } else {
    headerTitle.value = headerTitle.value.trim()
  }
  if (!pageTitle.value || !pageTitle.value.trim()) {
    pageTitle.value = 'NAS Dashboard'
  } else {
    pageTitle.value = pageTitle.value.trim()
  }
  await saveAppConfig()
}

async function setCardSize(size) {
  cardSize.value = size
  await saveAppConfig()
}

async function handleBackgroundUpload(event) {
  const file = event.target.files[0]
  if (!file) return
  const path = await uploadIcon(file)
  if (path) { background.value = path; await saveAppConfig() }
}

async function clearBackground() {
  background.value = ''
  await saveAppConfig()
}

function switchTheme(newTheme) {
  theme.value = newTheme
  applyTheme()
  saveAppConfig()
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', theme.value)
}

async function saveAppConfig() {
  try {
    const response = await axios.get(`${API_BASE_URL}/config`)
    const config = response.data
    await saveConfig({
      ...config,
      global: {
        ...config.global,
        current_mode: isInternalNetwork.value ? 'internal' : 'external',
        background: background.value,
        theme: theme.value,
        card_size: cardSize.value,
        card_opacity: cardOpacity.value,
        header_title: headerTitle.value,
        page_title: pageTitle.value
      },
      bookmarks: bookmarks.value
    })
  } catch (error) { console.error('保存配置失败:', error) }
}

async function exportConfig() {
  try {
    const response = await axios.get(`${API_BASE_URL}/config`)
    const config = response.data
    const yamlContent = YAML.stringify(config)
    const blob = new Blob([yamlContent], { type: 'application/yaml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nas-dashboard-config-${new Date().toISOString().split('T')[0]}.yaml`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  } catch (error) { console.error('导出配置失败:', error); alert('导出配置失败') }
}

async function importConfig(event) {
  const file = event.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = async (e) => {
    try {
      const content = e.target.result
      const config = YAML.parse(content)
      await saveConfig(config)
      await fetchConfig()
      alert('配置导入成功')
    } catch (error) { console.error('导入配置失败:', error); alert('配置文件格式错误') }
  }
  reader.readAsText(file)
}

// ==================== 服务访问 ====================
function getServiceUrl(service) {
  return isInternalNetwork.value ? service.internal_url || '未设置' : service.external_url || '未设置'
}

function openService(service) {
  const url = isInternalNetwork.value ? service.internal_url : service.external_url
  if (url) window.open(url, '_blank')
}

function openBookmark(bookmark) {
  if (bookmark.url) window.open(bookmark.url, '_blank')
}

function toggleUrlExpand(serviceId) {
  if (expandedCards.value.has(serviceId)) expandedCards.value.delete(serviceId)
  else expandedCards.value.add(serviceId)
}

// ==================== 右键菜单 ====================
function showServiceContextMenu(event, service) {
  contextMenu.type = 'service'
  contextMenu.item = service
  contextMenu.x = event.clientX
  contextMenu.y = event.clientY
  contextMenu.show = true
}

function showBookmarkContextMenu(event, bookmark) {
  contextMenu.type = 'bookmark'
  contextMenu.item = bookmark
  contextMenu.x = event.clientX
  contextMenu.y = event.clientY
  contextMenu.show = true
}

function showCategoryContextMenu(event, category) {
  contextMenu.type = 'category'
  contextMenu.item = category
  contextMenu.x = event.clientX
  contextMenu.y = event.clientY
  contextMenu.show = true
}

function handleContextMenu(action) {
  const item = contextMenu.item
  contextMenu.show = false
  if (contextMenu.type === 'service') {
    switch (action) {
      case 'visit': openService(item); break
      case 'edit': openEditServiceModal(item); break
      case 'copy': navigator.clipboard.writeText(getServiceUrl(item)); break
      case 'delete': deleteService(item.id); break
    }
  } else if (contextMenu.type === 'bookmark') {
    switch (action) {
      case 'visit': openBookmark(item); break
      case 'edit': openEditBookmarkModal(item); break
      case 'copy': navigator.clipboard.writeText(item.url); break
      case 'delete': deleteBookmark(item.id); break
    }
  } else if (contextMenu.type === 'category') {
    switch (action) {
      case 'edit': openEditCategoryModal(item); break
      case 'delete': deleteCategory(item.id); break
    }
  }
}

// ==================== 拖拽排序 ====================
function onDragStart(event, serviceId) {
  draggedServiceId.value = serviceId
  event.target.style.opacity = '0.5'
}

function onDragEnd(event) {
  event.target.style.opacity = '1'
  draggedServiceId.value = null
}

async function onDrop(event, targetServiceId) {
  event.preventDefault()
  if (!draggedServiceId.value || draggedServiceId.value === targetServiceId) return
  const draggedIndex = services.value.findIndex(s => s.id === draggedServiceId.value)
  const targetIndex = services.value.findIndex(s => s.id === targetServiceId)
  if (draggedIndex !== -1 && targetIndex !== -1) {
    const newServices = [...services.value]
    const [draggedService] = newServices.splice(draggedIndex, 1)
    newServices.splice(targetIndex, 0, draggedService)
    services.value = newServices
    const config = await axios.get(`${API_BASE_URL}/config`)
    await saveConfig({ ...config.data, services: services.value })
  }
  draggedServiceId.value = null
}

function onBookmarkDragStart(event, bookmarkId) {
  draggedBookmarkId.value = bookmarkId
  event.target.style.opacity = '0.5'
}

function onBookmarkDragEnd(event) {
  event.target.style.opacity = '1'
  draggedBookmarkId.value = null
}

async function onBookmarkDrop(event, targetBookmarkId) {
  event.preventDefault()
  if (!draggedBookmarkId.value || draggedBookmarkId.value === targetBookmarkId) return
  const draggedIndex = bookmarks.value.findIndex(b => b.id === draggedBookmarkId.value)
  const targetIndex = bookmarks.value.findIndex(b => b.id === targetBookmarkId)
  if (draggedIndex !== -1 && targetIndex !== -1) {
    const newBookmarks = [...bookmarks.value]
    const [draggedBookmark] = newBookmarks.splice(draggedIndex, 1)
    newBookmarks.splice(targetIndex, 0, draggedBookmark)
    bookmarks.value = newBookmarks
    const config = await axios.get(`${API_BASE_URL}/config`)
    await saveConfig({ ...config.data, bookmarks: bookmarks.value })
  }
  draggedBookmarkId.value = null
}

// ==================== 时间更新 ====================
function updateTime() {
  const now = new Date()
  currentTime.value = now.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit'
  })
}

// ==================== 生命周期 ====================
let statusTimer = null
let clockTimer = null
let systemStatusTimer = null

onMounted(async () => {
  updateTime()
  clockTimer = setInterval(updateTime, 1000)
  await fetchConfig()
  await checkAllStatus()
  await fetchSystemStatus()
  statusTimer = setInterval(checkAllStatus, 60000)
  systemStatusTimer = setInterval(fetchSystemStatus, 10000)
  document.addEventListener('click', closeContextMenu)
})

onUnmounted(() => {
  if (statusTimer) clearInterval(statusTimer)
  if (clockTimer) clearInterval(clockTimer)
  if (systemStatusTimer) clearInterval(systemStatusTimer)
  document.removeEventListener('click', closeContextMenu)
})

function closeContextMenu() { contextMenu.show = false }

// ==================== 图标加载失败 fallback ====================
function handleImgError(event, name) {
  event.target.style.display = 'none'
  const parent = event.target.parentElement
  if (parent && !parent.querySelector('.icon-fallback')) {
    const fallback = document.createElement('div')
    fallback.className = 'icon-fallback'
    fallback.textContent = name ? name.charAt(0).toUpperCase() : '?'
    parent.insertBefore(fallback, event.target)
  }
}
</script>

<style scoped>
/* ==================== 全局容器 ==================== */
.dashboard {
  min-height: 100vh;
  background: var(--bg);
  color: var(--text-primary);
  font-family: 'DM Sans', sans-serif;
  display: flex;
  flex-direction: column;
}
.dashboard-content {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px 80px;
  width: 100%;
}

/* ==================== Header ==================== */
.header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
  height: 56px;
}
.header-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.header-logo-icon {
  font-size: 18px;
  color: var(--accent);
}
.header-title {
  font-family: 'JetBrains Mono', monospace;
  font-weight: 600;
  font-size: 16px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-primary);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* ==================== 搜索 ==================== */
.search-wrapper {
  position: relative;
  width: 180px;
  transition: width 0.3s ease;
}
.search-wrapper:focus-within {
  width: 260px;
}
.search-wrapper .search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 12px;
  color: var(--text-secondary);
}
.search-input {
  width: 100%;
  padding: 6px 28px 6px 30px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-primary);
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.3s ease;
}
.search-input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15);
}
.search-clear {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 12px;
}

/* ==================== 内外网 Pill ==================== */
.network-pill {
  display: flex;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  overflow: hidden;
}
.pill-option {
  padding: 4px 12px;
  font-size: 12px;
  font-weight: 500;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  transition: all 0.15s;
}
.pill-option.active {
  background: var(--accent);
  color: #fff;
}

/* ==================== 图标按钮 ==================== */
.icon-btn {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  transition: all 0.15s;
}
.icon-btn:hover { color: var(--accent); border-color: var(--accent); }

/* ==================== 系统概览条 ==================== */
.stats-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  font-size: 13px;
  color: var(--text-secondary);
}
.stat-num {
  font-family: 'JetBrains Mono', monospace;
  font-weight: 600;
  color: var(--text-primary);
}
.stat-num.accent { color: var(--accent); }
.stat-num.online { color: var(--success); }
.stat-num.offline { color: var(--danger); }
.stat-divider {
  width: 1px;
  height: 14px;
  background: var(--border);
}

/* ==================== 分类栏 ==================== */
.category-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 0 16px;
  flex-wrap: wrap;
}
.cat-tab {
  padding: 5px 12px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.cat-tab:hover {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
  transform: scale(1.05);
}
.cat-tab.active {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.25);
}
.cat-add {
  border-style: dashed;
  padding: 5px 10px;
}
.cat-add:hover {
  background: transparent;
  color: var(--accent);
  border-color: var(--accent);
  transform: scale(1.05);
}

/* ==================== 分组标题 ==================== */
.group-title {
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--accent);
  padding: 16px 0 8px;
  border-left: none;
  padding-left: 0;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  text-align: left;
  gap: 10px;
}
.bookmarks-title-bar {
  justify-content: flex-start;
}
.bookmarks-title-bar span {
  flex: 1;
  text-align: left;
}
.bookmarks-title-bar .collapse-btn {
  margin-left: auto;
}
.group-title::before {
  content: '';
  display: inline-block;
  width: 3px;
  height: 1em;
  background: var(--accent);
  border-radius: 2px;
  flex-shrink: 0;
}

/* ==================== 服务网格 ==================== */
.service-grid {
  display: grid;
  gap: 8px;
}
.service-grid.grid-small { grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); }
.service-grid.grid-medium { grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); }
.service-grid.grid-large { grid-template-columns: repeat(auto-fill, minmax(350px, 1fr)); }

/* ==================== 服务卡片 ==================== */
.service-card {
  display: flex;
  align-items: center;
  padding: 10px 14px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease, background 0.15s;
  animation: fadeInUp 0.4s ease forwards;
  opacity: 0;
}
.service-card:nth-child(1) { animation-delay: 0s; }
.service-card:nth-child(2) { animation-delay: 0.05s; }
.service-card:nth-child(3) { animation-delay: 0.05s; }
.service-card:nth-child(4) { animation-delay: 0.1s; }
.service-card:nth-child(5) { animation-delay: 0.15s; }
.service-card:nth-child(6) { animation-delay: 0.2s; }
.service-card:nth-child(7) { animation-delay: 0.25s; }
.service-card:nth-child(8) { animation-delay: 0.3s; }
.service-card:nth-child(n+9) { animation-delay: 0.35s; }
.service-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 25px rgba(0,0,0,0.08);
  border-color: var(--accent);
  background: var(--surface-hover);
}
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.service-icon-box {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(88,166,255,0.08);
  flex-shrink: 0;
}
.service-icon {
  width: 22px;
  height: 22px;
  object-fit: contain;
  border-radius: 4px;
}
.default-icon {
  font-size: 16px;
  color: var(--accent);
}
.service-info {
  flex: 1;
  margin-left: 12px;
  min-width: 0;
}
.service-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.service-url {
  font-size: 12px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-top: 2px;
  max-height: 0;
  opacity: 0;
  transition: max-height 0.3s ease, opacity 0.3s ease, margin 0.3s ease;
}
.service-url.visible {
  max-height: 40px;
  opacity: 1;
}
.service-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  margin-left: 8px;
}

/* ==================== 状态圆点 ==================== */
.status-indicator {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.status-indicator.online {
  background: var(--success);
  box-shadow: 0 0 6px var(--success);
}
.status-indicator.offline {
  background: var(--danger);
  box-shadow: 0 0 6px var(--danger);
}

/* ==================== 眼睛按钮 ==================== */
.eye-btn {
  width: 22px;
  height: 22px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  transition: color 0.15s;
}
.eye-btn:hover { color: var(--accent); }

/* ==================== 新增卡片（+ 号） ==================== */
.add-card {
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: center; /* 在网格行中垂直居中 */
  border: 1.5px dashed var(--border) !important;
  border-radius: 8px !important;
  cursor: pointer;
  transition: all 0.2s ease;
  max-width: 48px;
  min-height: 36px !important;
  height: 36px;
  background: transparent !important;
  box-shadow: none !important;
  opacity: 1 !important;
  animation: none !important;
}
.add-card:hover {
  border-color: var(--accent) !important;
  background: rgba(59, 130, 246, 0.05) !important;
  transform: translateY(-2px);
  box-shadow: none !important;
}
.add-icon {
  font-size: 18px;
  color: var(--text-secondary);
  font-weight: 300;
  line-height: 1;
  transition: color 0.2s ease;
}
.add-card:hover .add-icon {
  color: var(--accent);
}
:root[data-theme="dark"] .add-card:hover {
  background: rgba(59, 130, 246, 0.1) !important;
}

/* ==================== 书签区域 ==================== */
.bookmarks-section {
  margin-top: 16px;
  border-top: 1px solid var(--border);
  padding-top: 8px;
}
.bookmarks-title-bar {
  cursor: pointer;
}
.bookmarks-title-bar span i { margin-right: 6px; }
.collapse-btn {
  background: none;
  border: none;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 12px;
}
.bookmarks-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 6px;
  padding-top: 8px;
}
.bookmark-card {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease, background 0.15s;
  animation: fadeInUp 0.4s ease forwards;
  opacity: 0;
}
.bookmark-card:nth-child(1) { animation-delay: 0s; }
.bookmark-card:nth-child(2) { animation-delay: 0.05s; }
.bookmark-card:nth-child(3) { animation-delay: 0.1s; }
.bookmark-card:nth-child(4) { animation-delay: 0.15s; }
.bookmark-card:nth-child(n+5) { animation-delay: 0.2s; }
.bookmark-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 25px rgba(0,0,0,0.08);
  border-color: var(--accent);
  background: var(--surface-hover);
}
.bookmark-icon-box {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.bookmark-icon {
  width: 20px;
  height: 20px;
  object-fit: contain;
  border-radius: 3px;
}
.default-icon-sm {
  font-size: 12px;
  color: var(--accent);
}
.bookmark-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ==================== 底部状态栏 ==================== */
.footer-bar {
  margin-top: auto;
  border-top: 1px solid var(--border);
  background: var(--bg);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 24px;
  font-size: 12px;
  color: var(--text-secondary);
  letter-spacing: 0.5px;
}
.footer-time {
  font-family: 'JetBrains Mono', monospace;
}

/* ==================== 模态框 ==================== */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 200;
  padding: 16px;
}
.modal-panel {
  width: 100%;
  max-width: 480px;
  background: var(--surface);
  border-radius: 12px;
  max-height: 90vh;
  overflow-y: auto;
  animation: modalIn 0.2s ease;
}
.modal-panel.modal-sm { max-width: 360px; }
@keyframes modalIn {
  from { opacity: 0; transform: translateY(-10px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px 16px;
  border-bottom: 1px solid var(--border);
}
.modal-header h3 {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}
.modal-close {
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.modal-close:hover { color: var(--text-primary); background: var(--surface-hover); }
.modal-body { padding: 24px; }

/* ==================== 表单 ==================== */
.form-field { margin-bottom: 16px; }
.form-field label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  margin-bottom: 6px;
}
.form-field label .req { color: var(--danger); }
.form-field input,
.form-field select {
  width: 100%;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
  transition: border-color 0.15s;
}
.form-field input:focus,
.form-field select:focus { border-color: var(--accent); }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

/* 图标设置 */
.icon-tabs {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}
.icon-tabs button {
  flex: 1;
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}
.icon-tabs button.active {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
}
.icon-upload-area {
  padding: 16px;
  border: 1px dashed var(--border);
  border-radius: 6px;
  text-align: center;
}
.upload-btn {
  padding: 8px 16px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 13px;
}
.upload-btn:hover { color: var(--accent); }
.icon-fetch-area {
  display: flex;
  gap: 8px;
}
.icon-fetch-area input { flex: 1; }
.icon-fetch-area button {
  padding: 8px 12px;
  border-radius: 6px;
  border: none;
  background: var(--accent);
  color: #fff;
  font-size: 13px;
  cursor: pointer;
}
.icon-preview {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
  padding: 10px;
  background: var(--bg);
  border-radius: 6px;
}
.icon-preview img { width: 40px; height: 40px; object-fit: contain; border-radius: 4px; }
.remove-icon-btn {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: none;
  background: var(--danger);
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}

/* 模态框按钮 */
.modal-actions {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}
.btn-cancel {
  flex: 1;
  padding: 10px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-primary);
  font-size: 14px;
  cursor: pointer;
}
.btn-cancel:hover { border-color: var(--accent); }
.btn-primary {
  flex: 1;
  padding: 10px;
  border-radius: 6px;
  border: none;
  background: var(--accent);
  color: #fff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
}
.btn-primary:hover { opacity: 0.9; }

/* 设置 */
.settings-row { display: flex; gap: 10px; }
.btn-outline {
  padding: 8px 14px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.15s;
}
.btn-outline:hover { border-color: var(--accent); color: var(--accent); }
.btn-outline.danger:hover { border-color: var(--danger); color: var(--danger); }
.size-selector { display: flex; gap: 8px; }
.size-selector button {
  flex: 1;
  padding: 6px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
}
.size-selector button.active {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
}

/* ==================== 右键菜单 ==================== */
.context-menu {
  position: fixed;
  z-index: 300;
  min-width: 160px;
  padding: 6px;
  border-radius: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: 0 8px 24px rgba(0,0,0,0.4);
}
.ctx-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-primary);
  cursor: pointer;
  transition: background 0.1s;
}
.ctx-item:hover { background: var(--surface-hover); }
.ctx-item.danger { color: var(--danger); }
.ctx-item.danger:hover { background: rgba(248,81,73,0.1); }
.ctx-divider { height: 1px; background: var(--border); margin: 4px 0; }

/* ==================== 响应式 ==================== */
@media (max-width: 768px) {
  .service-grid { grid-template-columns: 1fr !important; }
  .header-inner { padding: 0 16px; }
  .dashboard-content { padding: 0 16px 80px; }
  .search-wrapper { width: 120px; }
  .search-wrapper:focus-within { width: 180px; }
  .form-row { grid-template-columns: 1fr; }
  .system-status-bar { display: none; }
}

/* ==================== 系统状态栏（header内联） ==================== */
.system-status-bar {
  display: inline-flex;
  align-items: center;
  gap: 0;
  font-size: 12px;
}
.status-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
}
.status-icon {
  color: var(--text-secondary);
  font-size: 12px;
}
.status-value {
  color: var(--text-primary);
  font-family: 'JetBrains Mono', monospace;
  font-weight: 500;
  font-size: 12px;
}
.status-label {
  color: var(--text-secondary);
  font-size: 11px;
}
.status-divider {
  width: 1px;
  height: 12px;
  background: var(--border);
}

/* ==================== 图标 fallback ==================== */
.icon-fallback {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--accent);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
}
.bookmark-icon-box .icon-fallback {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  font-size: 12px;
}

/* ==================== 站点名称输入框 ==================== */
.setting-input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface);
  color: var(--text-primary);
  font-size: 14px;
  transition: border-color 0.2s ease;
  outline: none;
}
.setting-input:focus {
  border-color: var(--accent);
}

/* ==================== 工具类 ==================== */
.hidden { display: none !important; }

/* ==================== 状态颜色类 ==================== */
.status-danger { color: #ef4444 !important; }
.status-warning { color: #f59e0b !important; }
.status-normal { color: var(--text-primary); }

/* ==================== 浅色模式背景渐变 ==================== */
:root[data-theme="light"] .dashboard.no-bg {
  background: linear-gradient(135deg, #f8fafc 0%, #eef2f7 50%, #f0f4f8 100%);
}

/* ==================== 深色模式 hover 适配 ==================== */
:root[data-theme="dark"] .service-card:hover {
  box-shadow: 0 8px 25px rgba(0,0,0,0.3);
}
:root[data-theme="dark"] .bookmark-card:hover {
  box-shadow: 0 8px 25px rgba(0,0,0,0.3);
}
:root[data-theme="dark"] .search-input:focus {
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25);
}
:root[data-theme="dark"] .cat-tab.active {
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.4);
}
</style>

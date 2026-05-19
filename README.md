# NAS Dashboard

现代化 NAS 服务导航页，帮助快速访问和管理自托管服务。

## 功能特性

- 服务管理：新增/编辑/删除服务，按分类分组展示
- 内外网切换：一键切换内网/外网访问地址
- 连通性检测：实时检测服务在线/离线状态
- 书签管理：快速链接收藏
- 图标管理：支持上传图片或自动获取网站 favicon
- 主题切换：深色/浅色模式
- 背景自定义：支持上传背景图，卡片透明度可调
- 搜索过滤：同时搜索服务和书签
- 拖拽排序：服务和书签支持拖拽重新排序
- 配置持久化：所有配置保存为 YAML 文件
- 配置导入/导出：支持备份和恢复

## 技术栈

**前端**
- Vue 3 (Composition API)
- Vite 5
- Tailwind CSS (CDN)
- Font Awesome 4.7
- Axios

**后端**
- Node.js + Express
- Multer (文件上传)
- YAML 配置存储

## 快速开始

### 安装依赖

```bash
# 前端
cd nas-dashboard
npm install

# 后端
cd server
npm install
```

### 启动开发环境

```bash
# 启动后端（端口 3002）
cd server
node index.js

# 启动前端（端口 5173）
cd nas-dashboard
npm run dev
```

### 构建生产版本

```bash
npm run build
```

## 项目结构

```
nas-dashboard/
├── src/
│   ├── App.vue          # 主应用组件
│   └── main.js          # 应用入口
├── server/
│   ├── index.js         # Express 后端服务
│   ├── config/
│   │   └── config.yaml  # 配置文件
│   └── img/             # 上传图片存储
├── index.html           # HTML 入口
├── package.json
├── vite.config.js
└── .gitignore
```

## API 接口

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/config` | GET | 获取配置 |
| `/api/config` | POST | 保存配置 |
| `/api/check-status-batch` | POST | 批量检测服务状态 |
| `/api/upload` | POST | 上传图片（限 5MB） |
| `/api/get-favicon` | GET | 获取网站 favicon |
| `/api/switch-mode` | POST | 切换内外网模式 |

## 配置说明

配置文件 `server/config/config.yaml` 包含：
- `global`: 全局设置（主题、背景、卡片大小/透明度、网络模式）
- `services`: 服务列表（名称、分类、内网/外网地址、图标）
- `categories`: 分类列表
- `bookmarks`: 书签列表

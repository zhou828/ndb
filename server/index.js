const express = require('express');
const cors = require('cors');
const yaml = require('yamljs');
const fs = require('fs-extra');
const path = require('path');
const multer = require('multer');
const axios = require('axios');

const app = express();
const port = 3002;

// 配置CORS
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 配置静态文件服务
app.use('/img', express.static(path.join(__dirname, 'img')));

// 提供前端 dist 目录（生产环境）
const distPath = path.join(__dirname, '../dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
}

// 配置存储路径
const CONFIG_PATH = path.join(__dirname, 'config', 'config.yaml');
const IMG_DIR = path.join(__dirname, 'img');

// 确保目录存在
fs.ensureDirSync(path.dirname(CONFIG_PATH));
fs.ensureDirSync(IMG_DIR);

// 初始化配置文件
function initConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    const defaultConfig = {
      global: {
        internal_base_url: '',
        external_base_url: '',
        current_mode: 'internal',
        background: '',
        theme: 'light',
        auto_switch_mode: true
      },
      services: [],
      categories: [],
      bookmarks: []
    };
    fs.writeFileSync(CONFIG_PATH, yaml.dump(defaultConfig));
  }
}

// 读取配置
function readConfig() {
  try {
    const config = yaml.load(CONFIG_PATH);
    return config;
  } catch (error) {
    console.error('Error reading config:', error);
    return {
      global: {
        internal_base_url: '',
        external_base_url: '',
        current_mode: 'internal',
        background: '',
        theme: 'light',
        auto_switch_mode: true
      },
      services: [],
      categories: [],
      bookmarks: []
    };
  }
}

// 写入配置
function writeConfig(config) {
  try {
    fs.writeFileSync(CONFIG_PATH, yaml.dump(config));
    return true;
  } catch (error) {
    console.error('Error writing config:', error);
    return false;
  }
}

// 验证配置结构
function validateConfig(config) {
  const requiredFields = ['global', 'services', 'categories', 'bookmarks'];
  for (const field of requiredFields) {
    if (!(field in config)) {
      return { valid: false, message: `Missing required field: ${field}` };
    }
  }
  return { valid: true };
}

// 配置multer存储
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, IMG_DIR);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

// 文件过滤器 - 限制文件类型
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/svg+xml'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only jpg, jpeg, png, gif, webp, ico, svg are allowed.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// 服务连通性检测
async function checkServiceStatus(url) {
  try {
    const response = await axios.get(url, {
      timeout: 5000,
      validateStatus: () => true
    });
    return response.status >= 200 && response.status < 400;
  } catch (error) {
    return false;
  }
}

// 并发控制工具函数
async function asyncPool(concurrency, iterable, iteratorFn) {
  const ret = [];
  const executing = new Set();
  for (const item of iterable) {
    const p = Promise.resolve().then(() => iteratorFn(item));
    ret.push(p);
    executing.add(p);
    const clean = () => executing.delete(p);
    p.then(clean).catch(clean);
    if (executing.size >= concurrency) {
      await Promise.race(executing);
    }
  }
  return Promise.all(ret);
}

// 从HTML中解析favicon URL
function parseFaviconFromHtml(html, baseUrl) {
  // 匹配各种favicon link标签
  const patterns = [
    /<link[^>]*rel=["']icon["'][^>]*href=["']([^"']+)["'][^>]*>/i,
    /<link[^>]*rel=["']shortcut icon["'][^>]*href=["']([^"']+)["'][^>]*>/i,
    /<link[^>]*href=["']([^"']+)["'][^>]*rel=["']icon["'][^>]*>/i,
    /<link[^>]*href=["']([^"']+)["'][^>]*rel=["']shortcut icon["'][^>]*>/i,
    /<link[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["'][^>]*>/i
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match && match[1]) {
      let faviconUrl = match[1];
      // 处理相对路径
      if (faviconUrl.startsWith('//')) {
        faviconUrl = 'https:' + faviconUrl;
      } else if (faviconUrl.startsWith('/')) {
        const parsedUrl = new URL(baseUrl);
        faviconUrl = `${parsedUrl.protocol}//${parsedUrl.hostname}${parsedUrl.port ? ':' + parsedUrl.port : ''}${faviconUrl}`;
      } else if (!faviconUrl.startsWith('http')) {
        const parsedUrl = new URL(baseUrl);
        const basePath = parsedUrl.pathname.endsWith('/') ? parsedUrl.pathname : parsedUrl.pathname + '/';
        faviconUrl = `${parsedUrl.protocol}//${parsedUrl.hostname}${parsedUrl.port ? ':' + parsedUrl.port : ''}${basePath}${faviconUrl}`;
      }
      return faviconUrl;
    }
  }
  return null;
}

// 下载并保存favicon
async function downloadAndSaveFavicon(faviconUrl) {
  try {
    const response = await axios.get(faviconUrl, {
      responseType: 'arraybuffer',
      timeout: 5000,
      maxRedirects: 5,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
      }
    });

    // 确定文件扩展名
    const contentType = response.headers['content-type'] || '';
    let ext = '.ico';
    if (contentType.includes('png')) ext = '.png';
    else if (contentType.includes('jpeg') || contentType.includes('jpg')) ext = '.jpg';
    else if (contentType.includes('gif')) ext = '.gif';
    else if (contentType.includes('svg')) ext = '.svg';
    else if (contentType.includes('webp')) ext = '.webp';

    // 生成文件名
    const filename = `favicon-${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`;
    const filepath = path.join(IMG_DIR, filename);

    // 保存文件
    await fs.writeFile(filepath, response.data);

    return `/img/${filename}`;
  } catch (error) {
    console.error('Error downloading favicon:', error.message);
    return null;
  }
}

// 路由：获取系统状态
app.get('/api/system-status', async (req, res) => {
  try {
    const os = require('os');

    // CPU 使用率
    const cpus = os.cpus();
    const cpuUsage = cpus.reduce((acc, cpu) => {
      const total = Object.values(cpu.times).reduce((a, b) => a + b, 0);
      const idle = cpu.times.idle;
      return acc + ((total - idle) / total) * 100;
    }, 0) / cpus.length;

    // 内存
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    // 磁盘（Windows 下使用 wmic）
    let diskInfo = { total: 0, free: 0, used: 0 };
    try {
      const { execSync } = require('child_process');
      const result = execSync('wmic logicaldisk where "DeviceID=\'C:\'" get Size,FreeSpace /format:csv', { encoding: 'utf8' });
      const lines = result.trim().split('\n').filter(l => l.trim());
      if (lines.length >= 2) {
        const parts = lines[lines.length - 1].split(',');
        if (parts.length >= 3) {
          diskInfo.free = parseInt(parts[1]) || 0;
          diskInfo.total = parseInt(parts[2]) || 0;
          diskInfo.used = diskInfo.total - diskInfo.free;
        }
      }
    } catch (e) {
      // 磁盘信息获取失败，返回 0
    }

    res.json({
      cpu: {
        usage: Math.round(cpuUsage),
        cores: cpus.length
      },
      memory: {
        total: totalMem,
        used: usedMem,
        free: freeMem
      },
      disk: {
        total: diskInfo.total,
        used: diskInfo.used,
        free: diskInfo.free
      }
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get system status' });
  }
});

// 路由：获取配置
app.get('/api/config', (req, res) => {
  try {
    const config = readConfig();
    res.json(config);
  } catch (error) {
    console.error('Error getting config:', error);
    res.status(500).json({ success: false, message: 'Failed to read configuration' });
  }
});

// 路由：保存配置
app.post('/api/config', (req, res) => {
  try {
    const config = req.body;

    // 验证配置结构
    const validation = validateConfig(config);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.message });
    }

    const success = writeConfig(config);
    if (success) {
      res.json({ success: true, message: 'Configuration saved successfully' });
    } else {
      res.status(500).json({ success: false, message: 'Failed to save configuration' });
    }
  } catch (error) {
    console.error('Error saving config:', error);
    res.status(500).json({ success: false, message: 'Failed to save configuration' });
  }
});

// 路由：检测服务状态
app.post('/api/check-status', async (req, res) => {
  const { url } = req.body;
  if (!url) {
    return res.status(400).json({ success: false, message: 'URL is required' });
  }
  const status = await checkServiceStatus(url);
  res.json({ status: status ? 'online' : 'offline' });
});

// 路由：批量检测服务状态
app.post('/api/check-status-batch', async (req, res) => {
  try {
    const { services } = req.body;
    if (!Array.isArray(services)) {
      return res.status(400).json({ success: false, message: 'Services array is required' });
    }

    // 使用并发控制，最多同时5个请求
    const results = await asyncPool(5, services, async (service) => {
      const url = service.internal_url || service.external_url;
      if (!url) return { id: service.id, status: 'offline' };
      const status = await checkServiceStatus(url);
      return { id: service.id, status: status ? 'online' : 'offline' };
    });

    res.json(results);
  } catch (error) {
    console.error('Error in batch status check:', error);
    res.status(500).json({ success: false, message: 'Failed to check status' });
  }
});

// 路由：上传图片
app.post('/api/upload', (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      // Multer错误
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'File size exceeds 5MB limit' });
      }
      return res.status(400).json({ success: false, message: err.message });
    } else if (err) {
      // 其他错误
      return res.status(400).json({ success: false, message: err.message });
    }

    // 没有错误，继续处理
    next();
  });
}, (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'No file uploaded' });
  }
  const imagePath = `/img/${req.file.filename}`;
  res.json({ success: true, path: imagePath });
});

// 路由：获取网页favicon
app.get('/api/get-favicon', async (req, res) => {
  const { url } = req.query;

  if (!url) {
    return res.status(400).json({ success: false, message: 'URL is required' });
  }

  let targetUrl;
  try {
    targetUrl = new URL(url);
  } catch (error) {
    return res.status(400).json({ success: false, message: 'Invalid URL format' });
  }

  const origin = `${targetUrl.protocol}//${targetUrl.hostname}${targetUrl.port ? ':' + targetUrl.port : ''}`;
  const domain = targetUrl.hostname;

  try {
    let localPath = null;

    // 第一步：尝试从HTML中解析favicon
    try {
      const htmlResponse = await axios.get(url, {
        timeout: 5000,
        maxRedirects: 5,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });

      const html = htmlResponse.data;
      const faviconUrl = parseFaviconFromHtml(html, url);

      if (faviconUrl) {
        localPath = await downloadAndSaveFavicon(faviconUrl);
      }
    } catch (error) {
      console.log('Step 1 failed (parse from HTML):', error.message);
    }

    // 第二步：尝试访问 /favicon.ico
    if (!localPath) {
      try {
        const faviconIcoUrl = `${origin}/favicon.ico`;
        localPath = await downloadAndSaveFavicon(faviconIcoUrl);
      } catch (error) {
        console.log('Step 2 failed (favicon.ico):', error.message);
      }
    }

    // 第三步：使用Google API作为回退
    if (!localPath) {
      try {
        const googleFaviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
        localPath = await downloadAndSaveFavicon(googleFaviconUrl);
      } catch (error) {
        console.log('Step 3 failed (Google API):', error.message);
      }
    }

    if (localPath) {
      res.json({ success: true, path: localPath });
    } else {
      res.status(404).json({ success: false, message: 'Failed to fetch favicon from all sources' });
    }

  } catch (error) {
    console.error('Error getting favicon:', error);
    res.status(500).json({ success: false, message: 'Failed to get favicon', error: error.message });
  }
});

// 路由：切换内外网模式
app.post('/api/switch-mode', (req, res) => {
  try {
    const { mode } = req.body;

    if (!mode || !['internal', 'external'].includes(mode)) {
      return res.status(400).json({ success: false, message: 'Invalid mode. Must be "internal" or "external"' });
    }

    const config = readConfig();
    config.global.current_mode = mode;
    const success = writeConfig(config);

    if (success) {
      res.json({ success: true, mode });
    } else {
      res.status(500).json({ success: false, message: 'Failed to save mode' });
    }
  } catch (error) {
    console.error('Error switching mode:', error);
    res.status(500).json({ success: false, message: 'Failed to switch mode' });
  }
});

// SPA 路由回退（放在所有 API 路由之后）
if (fs.existsSync(distPath)) {
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// 全局错误处理中间件
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// 初始化应用
function init() {
  initConfig();
  app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

init();

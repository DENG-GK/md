const express = require('express');
const fs = require('fs');
const path = require('path');

// ============================================================
// 配置加载
// ============================================================
const configPath = path.join(__dirname, 'config.json');
let config;
try {
  config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
} catch (err) {
  console.error('无法读取 config.json，请确保文件存在且格式正确');
  process.exit(1);
}

const DOCS_PATH = path.resolve(config.docsPath);
const PORT = config.port || 3000;
const TITLE = config.title || 'Markdown 文档阅读器';

// 动态获取当前文档路径
function getDocsPath() {
  return path.resolve(config.docsPath);
}

// 动态获取当前标题
function getTitle() {
  return config.title || 'Markdown 文档阅读器';
}

// 验证文档目录是否存在
if (!fs.existsSync(DOCS_PATH)) {
  console.error(`文档目录不存在: ${DOCS_PATH}`);
  console.error('请在 config.json 中配置正确的 docsPath');
  process.exit(1);
}

const app = express();

// ============================================================
// 中间件
// ============================================================
app.use(express.json());

// ============================================================
// 静态文件服务
// ============================================================
app.use(express.static(path.join(__dirname, 'public')));

// ============================================================
// API: 获取目录树
// ============================================================
app.get('/api/tree', (req, res) => {
  try {
    const docsPath = getDocsPath();
    const tree = scanDirectory(docsPath, '');
    res.json({ title: getTitle(), tree });
  } catch (err) {
    res.status(500).json({ error: '扫描目录失败: ' + err.message });
  }
});

/**
 * 递归扫描目录，构建三级目录树
 * @param {string} dirPath  绝对路径
 * @param {string} relPath  相对于 DOCS_PATH 的路径
 * @returns {Array} 目录树节点数组
 */
function scanDirectory(dirPath, relPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const nodes = [];

  // 先收集目录和文件，然后排序
  const dirs = [];
  const files = [];

  for (const entry of entries) {
    // 跳过隐藏文件和特殊目录
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;

    if (entry.isDirectory()) {
      dirs.push(entry);
    } else if (entry.name.endsWith('.md') || entry.name.endsWith('.MD')) {
      files.push(entry);
    }
  }

  // 自然排序：按数字前缀排序
  const naturalSort = (a, b) => {
    return a.name.localeCompare(b.name, 'zh-CN', { numeric: true });
  };

  dirs.sort(naturalSort);
  files.sort(naturalSort);

  // 先添加当前目录下的 md 文件
  for (const file of files) {
    const filePath = relPath ? relPath + '/' + file.name : file.name;
    nodes.push({
      name: file.name.replace(/\.md$/i, ''),
      type: 'file',
      path: filePath
    });
  }

  // 再添加子目录
  for (const dir of dirs) {
    const childRelPath = relPath ? relPath + '/' + dir.name : dir.name;
    const childAbsPath = path.join(dirPath, dir.name);
    const children = scanDirectory(childAbsPath, childRelPath);

    // 只添加包含 md 文件（直接或间接）的目录
    if (children.length > 0) {
      nodes.push({
        name: dir.name,
        type: 'directory',
        path: childRelPath,
        children: children
      });
    }
  }

  return nodes;
}

// ============================================================
// API: 获取文件内容
// ============================================================
app.get('/api/content', (req, res) => {
  const filePath = req.query.path;
  const docsPath = getDocsPath();

  if (!filePath) {
    return res.status(400).json({ error: '缺少 path 参数' });
  }

  // 安全检查：防止路径遍历攻击
  const normalizedPath = path.normalize(filePath).replace(/\\/g, '/');
  if (normalizedPath.includes('..')) {
    return res.status(403).json({ error: '非法路径' });
  }

  const absolutePath = path.join(docsPath, normalizedPath);

  // 确保路径在 docsPath 内
  if (!absolutePath.startsWith(docsPath)) {
    return res.status(403).json({ error: '非法路径' });
  }

  try {
    if (!fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: '文件不存在' });
    }

    const content = fs.readFileSync(absolutePath, 'utf-8');

    // 计算图片基础路径（文件所在目录的相对路径）
    const imageBase = path.dirname(normalizedPath);

    res.json({
      content,
      imageBase,
      path: normalizedPath
    });
  } catch (err) {
    res.status(500).json({ error: '读取文件失败: ' + err.message });
  }
});

// ============================================================
// API: 图片静态服务
// ============================================================
app.get('/api/images/*', (req, res) => {
  // 获取图片相对路径
  const imagePath = req.params[0];
  const docsPath = getDocsPath();

  if (!imagePath) {
    return res.status(400).json({ error: '缺少图片路径' });
  }

  // 安全检查
  const normalizedPath = path.normalize(imagePath);
  if (normalizedPath.includes('..')) {
    return res.status(403).json({ error: '非法路径' });
  }

  const absolutePath = path.join(docsPath, normalizedPath);

  if (!absolutePath.startsWith(docsPath)) {
    return res.status(403).json({ error: '非法路径' });
  }

  if (!fs.existsSync(absolutePath)) {
    return res.status(404).json({ error: '图片不存在' });
  }

  res.sendFile(absolutePath);
});

// ============================================================
// API: 全文搜索
// ============================================================
app.get('/api/search', (req, res) => {
  const query = req.query.q;
  const docsPath = getDocsPath();

  if (!query || query.trim().length === 0) {
    return res.json({ results: [] });
  }

  try {
    const results = searchFiles(docsPath, '', query.toLowerCase(), []);
    res.json({ results: results.slice(0, 50) }); // 最多返回50条结果
  } catch (err) {
    res.status(500).json({ error: '搜索失败: ' + err.message });
  }
});

/**
 * 递归搜索文件内容
 */
function searchFiles(dirPath, relPath, query, results) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;

    const childRelPath = relPath ? relPath + '/' + entry.name : entry.name;
    const childAbsPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      searchFiles(childAbsPath, childRelPath, query, results);
    } else if (entry.name.endsWith('.md') || entry.name.endsWith('.MD')) {
      try {
        const content = fs.readFileSync(childAbsPath, 'utf-8');
        const lowerContent = content.toLowerCase();
        const index = lowerContent.indexOf(query);

        if (index !== -1) {
          // 提取匹配位置附近的上下文
          const start = Math.max(0, index - 40);
          const end = Math.min(content.length, index + query.length + 40);
          let context = content.substring(start, end).replace(/\n/g, ' ');
          if (start > 0) context = '...' + context;
          if (end < content.length) context = context + '...';

          results.push({
            name: entry.name.replace(/\.md$/i, ''),
            path: childRelPath,
            context: context
          });
        }
      } catch (e) {
        // 跳过无法读取的文件
      }
    }
  }

  return results;
}

// ============================================================
// API: 获取配置信息
// ============================================================
app.get('/api/config', (req, res) => {
  res.json({
    title: getTitle(),
    docsPath: config.docsPath
  });
});

// ============================================================
// API: 更新配置（切换文档目录）
// ============================================================
app.post('/api/config', (req, res) => {
  const { docsPath, title } = req.body;

  if (!docsPath) {
    return res.status(400).json({ error: '请提供文档目录路径' });
  }

  // 解析路径
  const newDocsPath = path.resolve(docsPath);

  // 验证目录是否存在
  if (!fs.existsSync(newDocsPath)) {
    return res.status(400).json({ error: `目录不存在: ${newDocsPath}` });
  }

  // 验证是否为目录
  if (!fs.statSync(newDocsPath).isDirectory()) {
    return res.status(400).json({ error: '路径不是一个目录' });
  }

  // 更新内存中的配置
  config.docsPath = docsPath;
  if (title) {
    config.title = title;
  }

  // 保存到配置文件
  try {
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('保存配置失败:', err);
    return res.status(500).json({ error: '保存配置失败' });
  }

  console.log(`✓ 文档目录已切换至: ${newDocsPath}`);

  res.json({
    success: true,
    message: '配置已更新',
    docsPath: config.docsPath,
    title: getTitle()
  });
});

// ============================================================
// SPA 回退：所有未匹配的路由返回 index.html
// ============================================================
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ============================================================
// 启动服务器
// ============================================================
app.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════╗');
  console.log('║    📖 Markdown 文档阅读器已启动!             ║');
  console.log('╠══════════════════════════════════════════════╣');
  console.log(`║  🌐 地址: http://localhost:${PORT}             ║`);
  console.log(`║  📁 文档: ${DOCS_PATH.length > 30 ? '...' + DOCS_PATH.slice(-27) : DOCS_PATH.padEnd(30)}  ║`);
  console.log('╚══════════════════════════════════════════════╝');
  console.log('');
});

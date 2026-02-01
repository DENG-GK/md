# 📖 MD Reader - 在线 Markdown 文档阅读器

一个具有**暗黑科技风格**的本地 Markdown 文档阅读器，支持目录树导航、全文搜索、代码高亮等功能。

![Node.js](https://img.shields.io/badge/Node.js-≥14.0.0-green)
![Express](https://img.shields.io/badge/Express-4.18.2-blue)
![License](https://img.shields.io/badge/License-MIT-yellow)

## ✨ 功能特点

- 🌲 **目录树导航** - 自动扫描并展示多级目录结构
- 🔍 **全文搜索** - 支持搜索所有 Markdown 文件内容
- 🎨 **暗黑科技风** - 炫酷的赛博朋克风格界面
- 💡 **代码高亮** - 支持 Python、C++ 等多种语言语法高亮
- 📱 **响应式设计** - 完美适配桌面端和移动端
- 📁 **目录切换** - 支持在浏览器中直接切换文档目录
- 📑 **文章目录** - 自动生成文章内标题导航 (TOC)
- ⌨️ **快捷键支持** - 键盘快捷键快速操作
- 💾 **阅读进度** - 自动保存和恢复阅读位置

## 🚀 快速开始

### 环境要求

- Node.js >= 14.0.0

### 安装

```bash
# 克隆仓库
git clone https://github.com/DENG-GK/md.git
cd md

# 安装依赖
npm install
```

### 配置

编辑 `config.json` 文件：

```json
{
  "docsPath": "./example-docs",
  "port": 3000,
  "title": "我的文档库"
}
```

| 配置项 | 说明 | 默认值 |
|--------|------|--------|
| `docsPath` | Markdown 文档目录路径 | `./example-docs` |
| `port` | 服务器端口 | `3000` |
| `title` | 网站标题 | `Markdown 文档阅读器` |

### 启动

```bash
npm start
```

然后在浏览器中访问：**http://localhost:3000**

## 📂 项目结构

```
md-reader/
├── server.js          # Express 服务器
├── config.json        # 配置文件
├── package.json       # 项目依赖
├── public/            # 前端静态文件
│   ├── index.html     # 主页面
│   ├── css/           # 样式文件
│   │   ├── main.css       # 主样式
│   │   ├── sidebar.css    # 侧边栏样式
│   │   ├── markdown.css   # Markdown 渲染样式
│   │   └── animations.css # 动画效果
│   └── js/            # JavaScript 文件
│       ├── app.js         # 主应用逻辑
│       ├── renderer.js    # Markdown 渲染器
│       ├── sidebar.js     # 侧边栏逻辑
│       └── navigation.js  # 导航逻辑
└── example-docs/      # 示例文档目录
```

## ⌨️ 快捷键

| 快捷键 | 功能 |
|--------|------|
| `←` / `→` | 切换上一节/下一节 |
| `Ctrl + K` | 聚焦搜索框 |
| `B` | 切换侧边栏 |
| `Esc` | 关闭弹窗/面板 |

## 🔧 在浏览器中切换文档目录

1. 点击侧边栏标题旁的 📁 按钮
2. 输入文档目录的绝对路径（如 `E:\我的文档\笔记`）
3. 可选：设置网站标题
4. 点击"确认切换"

配置会自动保存，下次启动时会使用上次的配置。

## 🛠️ API 接口

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/tree` | GET | 获取目录树 |
| `/api/content?path=xxx` | GET | 获取文件内容 |
| `/api/search?q=xxx` | GET | 全文搜索 |
| `/api/config` | GET | 获取当前配置 |
| `/api/config` | POST | 更新配置（切换目录） |
| `/api/images/*` | GET | 获取图片资源 |

## 📝 License

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---

Made with ❤️ by Claude Code

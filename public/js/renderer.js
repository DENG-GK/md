/**
 * renderer.js - Markdown 渲染器
 * 负责将 Markdown 内容渲染为 HTML，处理代码高亮和图片路径
 */

const Renderer = (() => {
  let imageBase = '';

  /**
   * 初始化 marked 配置
   */
  function init() {
    const renderer = new marked.Renderer();

    // 自定义标题渲染：添加锚点 ID
    renderer.heading = function (text, level) {
      // marked v12 传入对象
      if (typeof text === 'object') {
        level = text.depth;
        text = text.text;
      }
      const id = generateAnchorId(text);
      return `<h${level} id="${id}" class="heading-anchor">${text}</h${level}>`;
    };

    // 自定义图片渲染：转换相对路径
    renderer.image = function (href, title, text) {
      // marked v12 可能传入对象
      if (typeof href === 'object') {
        text = href.text || '';
        title = href.title || '';
        href = href.href || '';
      }
      const src = resolveImagePath(href);
      const titleAttr = title ? ` title="${title}"` : '';
      const alt = text || '';
      return `<img src="${src}" alt="${alt}"${titleAttr} loading="lazy">`;
    };

    // 自定义代码块渲染：添加语言标签和复制按钮
    renderer.code = function (code, lang) {
      // marked v12 可能传入对象
      if (typeof code === 'object') {
        lang = code.lang || '';
        code = code.text || '';
      }
      const language = lang || '';
      let highlighted;

      try {
        if (language && hljs.getLanguage(language)) {
          highlighted = hljs.highlight(code, { language }).value;
        } else {
          highlighted = hljs.highlightAuto(code).value;
        }
      } catch (e) {
        highlighted = escapeHtml(code);
      }

      const langLabel = language
        ? `<span class="code-lang-label">${language}</span>`
        : '';
      const copyBtn = `<button class="copy-btn" onclick="Renderer.copyCode(this)">复制</button>`;

      return `<pre>${langLabel}${copyBtn}<code class="hljs language-${language}">${highlighted}</code></pre>`;
    };

    marked.setOptions({
      renderer,
      gfm: true,
      breaks: true,
    });
  }

  /**
   * 渲染 Markdown 内容
   * @param {string} markdown  Markdown 原文
   * @param {string} imgBase   图片基础路径（相对于文档根目录）
   * @returns {string} HTML 字符串
   */
  function render(markdown, imgBase) {
    imageBase = imgBase || '';
    return marked.parse(markdown);
  }

  /**
   * 解析图片路径
   * 将 Markdown 中的相对图片路径转换为 API 路径
   */
  function resolveImagePath(href) {
    // 已经是绝对 URL（http/https/data）直接返回
    if (/^(https?:|data:|\/api\/)/.test(href)) {
      return href;
    }

    // 组合基础路径
    let fullPath;
    if (imageBase && !href.startsWith('/')) {
      fullPath = imageBase + '/' + href;
    } else {
      fullPath = href;
    }

    // 规范化路径：处理 ./ 和 ../
    const parts = fullPath.split('/').filter(Boolean);
    const resolved = [];
    for (const part of parts) {
      if (part === '.') continue;
      if (part === '..' && resolved.length > 0) {
        resolved.pop();
      } else if (part !== '..') {
        resolved.push(part);
      }
    }

    return '/api/images/' + resolved.join('/');
  }

  /**
   * 生成标题锚点 ID
   */
  function generateAnchorId(text) {
    return text
      .replace(/<[^>]*>/g, '')     // 去除 HTML 标签
      .replace(/[^\w\u4e00-\u9fff\s-]/g, '') // 保留字母、数字、中文、连字符
      .trim()
      .replace(/\s+/g, '-')
      .toLowerCase();
  }

  /**
   * HTML 转义
   */
  function escapeHtml(str) {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    return str.replace(/[&<>"']/g, c => map[c]);
  }

  /**
   * 复制代码块内容
   */
  function copyCode(btn) {
    const code = btn.parentElement.querySelector('code');
    const text = code.textContent;

    navigator.clipboard.writeText(text).then(() => {
      btn.textContent = '已复制!';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = '复制';
        btn.classList.remove('copied');
      }, 2000);
    }).catch(() => {
      // fallback
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      btn.textContent = '已复制!';
      btn.classList.add('copied');
      setTimeout(() => {
        btn.textContent = '复制';
        btn.classList.remove('copied');
      }, 2000);
    });
  }

  /**
   * 从渲染后的 HTML 中提取目录 (TOC)
   * @param {HTMLElement} container  内容容器
   * @returns {Array} 目录项数组 [{id, text, level}]
   */
  function extractTOC(container) {
    const headings = container.querySelectorAll('h1, h2, h3, h4');
    const toc = [];
    headings.forEach(h => {
      const level = parseInt(h.tagName[1]);
      if (level <= 4) {
        toc.push({
          id: h.id,
          text: h.textContent.replace(/^[◈▸]\s*/, ''), // 去除装饰符号
          level
        });
      }
    });
    return toc;
  }

  // 初始化
  init();

  return { render, copyCode, extractTOC };
})();

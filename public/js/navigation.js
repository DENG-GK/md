/**
 * navigation.js - 导航逻辑
 * 负责章节切换、面包屑、TOC、键盘快捷键
 */

const Navigation = (() => {
  let currentFilePath = null;

  // DOM 元素
  let breadcrumb = null;
  let prevBtn = null;
  let nextBtn = null;
  let prevTitle = null;
  let nextTitle = null;
  let bottomNav = null;
  let tocBtn = null;
  let tocPanel = null;
  let tocList = null;
  let tocClose = null;
  let backToTop = null;
  let contentArea = null;

  /**
   * 初始化导航
   */
  function init() {
    breadcrumb = document.getElementById('breadcrumb');
    prevBtn = document.getElementById('prevBtn');
    nextBtn = document.getElementById('nextBtn');
    prevTitle = document.getElementById('prevTitle');
    nextTitle = document.getElementById('nextTitle');
    bottomNav = document.getElementById('bottomNav');
    tocBtn = document.getElementById('tocBtn');
    tocPanel = document.getElementById('tocPanel');
    tocList = document.getElementById('tocList');
    tocClose = document.getElementById('tocClose');
    backToTop = document.getElementById('backToTop');
    contentArea = document.getElementById('contentArea');

    // 上一节/下一节点击事件
    prevBtn.addEventListener('click', () => navigatePrev());
    nextBtn.addEventListener('click', () => navigateNext());

    // 键盘快捷键
    document.addEventListener('keydown', handleKeydown);

    // TOC 按钮
    tocBtn.addEventListener('click', () => toggleTOC());
    tocClose.addEventListener('click', () => closeTOC());

    // 回到顶部
    backToTop.addEventListener('click', () => {
      contentArea.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // 滚动监听：显示/隐藏回到顶部按钮 + TOC 高亮
    contentArea.addEventListener('scroll', () => {
      const scrollTop = contentArea.scrollTop;
      backToTop.style.display = scrollTop > 300 ? '' : 'none';
      updateTOCHighlight();
    });

    // 点击其他区域关闭 TOC
    document.addEventListener('click', (e) => {
      if (tocPanel.style.display !== 'none' &&
          !tocPanel.contains(e.target) &&
          e.target !== tocBtn) {
        closeTOC();
      }
    });
  }

  /**
   * 键盘快捷键处理
   */
  function handleKeydown(e) {
    // 忽略在输入框中的按键
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        navigatePrev();
        break;
      case 'ArrowRight':
        e.preventDefault();
        navigateNext();
        break;
      case 'b':
      case 'B':
        if (!e.ctrlKey && !e.metaKey) {
          Sidebar.toggle();
        }
        break;
    }
  }

  /**
   * 更新导航状态
   */
  function update(filePath) {
    currentFilePath = filePath;
    const fileList = Sidebar.getFileList();
    const index = fileList.findIndex(f => f.path === filePath);

    // 显示底部导航
    bottomNav.style.display = '';

    // 上一节
    if (index > 0) {
      prevBtn.disabled = false;
      prevTitle.textContent = fileList[index - 1].name;
    } else {
      prevBtn.disabled = true;
      prevTitle.textContent = '—';
    }

    // 下一节
    if (index < fileList.length - 1) {
      nextBtn.disabled = false;
      nextTitle.textContent = fileList[index + 1].name;
    } else {
      nextBtn.disabled = true;
      nextTitle.textContent = '—';
    }

    // 更新面包屑
    updateBreadcrumb(filePath);
  }

  /**
   * 更新面包屑导航
   */
  function updateBreadcrumb(filePath) {
    const parts = filePath.replace(/\.md$/i, '').split('/');

    let html = '<span class="breadcrumb-home">📖</span>';
    parts.forEach((part, i) => {
      html += '<span class="breadcrumb-sep">/</span>';
      const isLast = i === parts.length - 1;
      html += `<span class="breadcrumb-item${isLast ? '' : ''}">${escapeHtml(part)}</span>`;
    });

    breadcrumb.innerHTML = html;
  }

  /**
   * 导航到上一节
   */
  function navigatePrev() {
    const fileList = Sidebar.getFileList();
    const index = fileList.findIndex(f => f.path === currentFilePath);
    if (index > 0) {
      App.loadFile(fileList[index - 1].path);
    }
  }

  /**
   * 导航到下一节
   */
  function navigateNext() {
    const fileList = Sidebar.getFileList();
    const index = fileList.findIndex(f => f.path === currentFilePath);
    if (index < fileList.length - 1) {
      App.loadFile(fileList[index + 1].path);
    }
  }

  /**
   * 更新文章内目录 (TOC)
   */
  function updateTOC(container) {
    const toc = Renderer.extractTOC(container);

    if (toc.length <= 1) {
      tocBtn.style.display = 'none';
      closeTOC();
      return;
    }

    tocBtn.style.display = '';

    tocList.innerHTML = toc.map(item => `
      <a class="toc-item" data-level="${item.level}" data-id="${item.id}">
        ${escapeHtml(item.text)}
      </a>
    `).join('');

    // 绑定点击事件
    tocList.querySelectorAll('.toc-item').forEach(a => {
      a.addEventListener('click', () => {
        const id = a.getAttribute('data-id');
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          closeTOC();
        }
      });
    });
  }

  /**
   * 切换 TOC 面板
   */
  function toggleTOC() {
    const isHidden = tocPanel.style.display === 'none';
    tocPanel.style.display = isHidden ? '' : 'none';
  }

  /**
   * 关闭 TOC 面板
   */
  function closeTOC() {
    tocPanel.style.display = 'none';
  }

  /**
   * 更新 TOC 高亮
   */
  function updateTOCHighlight() {
    const headings = document.querySelectorAll('.markdown-body .heading-anchor');
    const tocItems = tocList.querySelectorAll('.toc-item');
    if (headings.length === 0 || tocItems.length === 0) return;

    let activeId = '';
    const scrollTop = contentArea.scrollTop + 80;

    headings.forEach(h => {
      if (h.offsetTop <= scrollTop) {
        activeId = h.id;
      }
    });

    tocItems.forEach(item => {
      item.classList.toggle('active', item.getAttribute('data-id') === activeId);
    });
  }

  /**
   * 保存阅读进度
   */
  function saveProgress(filePath) {
    try {
      localStorage.setItem('md-reader-last-file', filePath);
      localStorage.setItem('md-reader-scroll-' + filePath, contentArea.scrollTop);
    } catch (e) { /* ignore */ }
  }

  /**
   * 恢复阅读进度
   */
  function restoreProgress() {
    try {
      return localStorage.getItem('md-reader-last-file') || null;
    } catch (e) {
      return null;
    }
  }

  /**
   * 恢复滚动位置
   */
  function restoreScroll(filePath) {
    try {
      const pos = localStorage.getItem('md-reader-scroll-' + filePath);
      if (pos) {
        setTimeout(() => {
          contentArea.scrollTo({ top: parseInt(pos), behavior: 'auto' });
        }, 100);
      }
    } catch (e) { /* ignore */ }
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  return {
    init,
    update,
    updateTOC,
    saveProgress,
    restoreProgress,
    restoreScroll
  };
})();

/**
 * sidebar.js - 侧边栏组件
 * 负责目录树渲染、展开/折叠状态管理、搜索功能
 */

const Sidebar = (() => {
  const STORAGE_KEY = 'md-reader-tree-state';

  let treeData = [];
  let flatFiles = [];       // 扁平化的文件列表（用于导航）
  let activeFilePath = null; // 当前选中的文件路径
  let expandedDirs = {};     // 展开状态

  // DOM 元素
  let treeContainer = null;
  let searchInput = null;
  let searchResults = null;
  let treeLoading = null;

  /**
   * 初始化侧边栏
   */
  function init() {
    treeContainer = document.getElementById('treeContainer');
    searchInput = document.getElementById('searchInput');
    searchResults = document.getElementById('searchResults');
    treeLoading = document.getElementById('treeLoading');

    // 加载保存的展开状态
    loadExpandState();

    // 搜索事件
    let searchTimer = null;
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      const query = searchInput.value.trim();

      if (query.length === 0) {
        searchResults.style.display = 'none';
        treeContainer.style.display = '';
        return;
      }

      searchTimer = setTimeout(() => search(query), 300);
    });

    // Ctrl+K 聚焦搜索
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
      }
    });
  }

  /**
   * 加载目录树数据
   */
  async function loadTree() {
    try {
      const res = await fetch('/api/tree');
      const data = await res.json();

      // 设置站点标题
      document.getElementById('siteTitle').textContent = data.title;
      document.title = data.title;

      treeData = data.tree;
      flatFiles = flattenFiles(treeData, []);

      // 渲染目录树
      renderTree();

      // 隐藏加载动画
      treeLoading.style.display = 'none';

      return flatFiles;
    } catch (err) {
      treeLoading.innerHTML = `<span style="color:#ef4444;">加载失败: ${err.message}</span>`;
      return [];
    }
  }

  /**
   * 将树结构扁平化为文件列表（保持顺序）
   */
  function flattenFiles(nodes, result) {
    for (const node of nodes) {
      if (node.type === 'file') {
        result.push(node);
      } else if (node.children) {
        flattenFiles(node.children, result);
      }
    }
    return result;
  }

  /**
   * 渲染目录树
   */
  function renderTree() {
    const fragment = document.createDocumentFragment();
    buildTreeNodes(treeData, fragment, 0);

    // 保留 loading 元素之外的内容
    const existingNodes = treeContainer.querySelectorAll('.tree-node');
    existingNodes.forEach(n => n.remove());

    treeContainer.appendChild(fragment);
  }

  /**
   * 递归构建目录树 DOM
   */
  function buildTreeNodes(nodes, parent, depth) {
    for (const node of nodes) {
      const el = document.createElement('div');
      el.className = 'tree-node';

      if (node.type === 'directory') {
        // 目录节点
        const isExpanded = expandedDirs[node.path] === true;
        const fileCount = countFiles(node);

        const dir = document.createElement('div');
        dir.className = 'tree-dir';
        dir.setAttribute('data-depth', depth);
        dir.innerHTML = `
          <span class="tree-arrow ${isExpanded ? 'expanded' : ''}">▶</span>
          <span class="tree-dir-icon">📁</span>
          <span class="tree-dir-name">${escapeHtml(node.name)}</span>
          <span class="tree-dir-count">${fileCount}</span>
        `;

        const children = document.createElement('div');
        children.className = `tree-children ${isExpanded ? 'expanded' : ''}`;

        // 点击切换展开/折叠
        dir.addEventListener('click', () => {
          const arrow = dir.querySelector('.tree-arrow');
          const isNowExpanded = children.classList.toggle('expanded');
          arrow.classList.toggle('expanded', isNowExpanded);
          expandedDirs[node.path] = isNowExpanded;
          saveExpandState();
        });

        el.appendChild(dir);

        // 递归构建子节点
        buildTreeNodes(node.children, children, depth + 1);
        el.appendChild(children);
      } else {
        // 文件节点
        const file = document.createElement('div');
        file.className = 'tree-file ripple';
        file.setAttribute('data-depth', depth);
        file.setAttribute('data-path', node.path);
        file.innerHTML = `
          <span class="tree-file-icon">📄</span>
          <span class="tree-file-name">${escapeHtml(node.name)}</span>
        `;

        // 选中状态
        if (node.path === activeFilePath) {
          file.classList.add('active');
        }

        // 点击加载文件
        file.addEventListener('click', () => {
          if (typeof App !== 'undefined') {
            App.loadFile(node.path);
          }
        });

        el.appendChild(file);
      }

      parent.appendChild(el);
    }
  }

  /**
   * 统计目录下的文件数量
   */
  function countFiles(node) {
    let count = 0;
    if (node.children) {
      for (const child of node.children) {
        if (child.type === 'file') count++;
        else count += countFiles(child);
      }
    }
    return count;
  }

  /**
   * 设置选中文件
   */
  function setActiveFile(filePath) {
    activeFilePath = filePath;

    // 更新 DOM 中的选中状态
    document.querySelectorAll('.tree-file').forEach(el => {
      el.classList.toggle('active', el.getAttribute('data-path') === filePath);
    });

    // 自动展开选中文件的父级目录
    expandToFile(filePath);

    // 滚动到选中文件
    scrollToActive();
  }

  /**
   * 展开到指定文件的路径
   */
  function expandToFile(filePath) {
    const parts = filePath.split('/');
    let currentPath = '';

    for (let i = 0; i < parts.length - 1; i++) {
      currentPath = currentPath ? currentPath + '/' + parts[i] : parts[i];
      expandedDirs[currentPath] = true;
    }

    saveExpandState();
    renderTree(); // 重新渲染以更新展开状态
  }

  /**
   * 滚动到选中的文件
   */
  function scrollToActive() {
    setTimeout(() => {
      const active = treeContainer.querySelector('.tree-file.active');
      if (active) {
        active.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }, 100);
  }

  /**
   * 搜索功能
   */
  async function search(query) {
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();

      searchResults.style.display = '';
      treeContainer.style.display = 'none';

      if (data.results.length === 0) {
        searchResults.innerHTML = '<div class="search-no-result">没有找到匹配的结果</div>';
        return;
      }

      searchResults.innerHTML = data.results.map(r => `
        <div class="search-result-item" data-path="${escapeHtml(r.path)}">
          <div class="search-result-name">${escapeHtml(r.name)}</div>
          <div class="search-result-context">${highlightQuery(escapeHtml(r.context), query)}</div>
        </div>
      `).join('');

      // 绑定点击事件
      searchResults.querySelectorAll('.search-result-item').forEach(item => {
        item.addEventListener('click', () => {
          const path = item.getAttribute('data-path');
          searchInput.value = '';
          searchResults.style.display = 'none';
          treeContainer.style.display = '';
          if (typeof App !== 'undefined') {
            App.loadFile(path);
          }
        });
      });
    } catch (err) {
      searchResults.innerHTML = `<div class="search-no-result">搜索失败: ${err.message}</div>`;
    }
  }

  /**
   * 高亮搜索关键词
   */
  function highlightQuery(text, query) {
    const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
    return text.replace(regex, '<mark>$1</mark>');
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * HTML 转义
   */
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /**
   * 获取扁平文件列表
   */
  function getFileList() {
    return flatFiles;
  }

  /**
   * 保存展开状态到 localStorage
   */
  function saveExpandState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(expandedDirs));
    } catch (e) { /* ignore */ }
  }

  /**
   * 加载展开状态
   */
  function loadExpandState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        expandedDirs = JSON.parse(saved);
      }
    } catch (e) {
      expandedDirs = {};
    }
  }

  /**
   * 切换侧边栏显示
   */
  function toggle() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    const isOpen = sidebar.classList.toggle('open');
    overlay.classList.toggle('active', isOpen);
  }

  /**
   * 关闭侧边栏 (移动端)
   */
  function close() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
  }

  return {
    init,
    loadTree,
    setActiveFile,
    getFileList,
    toggle,
    close
  };
})();

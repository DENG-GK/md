/**
 * app.js - 主应用逻辑
 * 负责初始化、协调各模块、文件加载
 */

const App = (() => {
  let currentFilePath = null;
  let isLoading = false;

  // DOM 元素
  let contentArea = null;
  let markdownBody = null;
  let welcomeScreen = null;

  // 设置模态框相关
  let settingsModal = null;
  let docsPathInput = null;
  let titleInput = null;
  let formError = null;

  /**
   * 应用初始化
   */
  async function init() {
    contentArea = document.getElementById('contentArea');
    markdownBody = document.getElementById('markdownBody');
    welcomeScreen = document.getElementById('welcomeScreen');

    // 初始化各模块
    Sidebar.init();
    Navigation.init();

    // 侧边栏事件
    document.getElementById('hamburgerBtn').addEventListener('click', () => Sidebar.toggle());
    document.getElementById('sidebarOverlay').addEventListener('click', () => Sidebar.close());

    // 初始化设置模态框
    initSettingsModal();

    // 加载目录树
    await Sidebar.loadTree();

    // 恢复上次阅读位置
    const lastFile = Navigation.restoreProgress();
    if (lastFile) {
      loadFile(lastFile);
    }
  }

  /**
   * 初始化设置模态框
   */
  function initSettingsModal() {
    settingsModal = document.getElementById('settingsModal');
    docsPathInput = document.getElementById('docsPathInput');
    titleInput = document.getElementById('titleInput');
    formError = document.getElementById('formError');

    const settingsBtn = document.getElementById('settingsBtn');
    const modalClose = document.getElementById('modalClose');
    const modalCancel = document.getElementById('modalCancel');
    const modalConfirm = document.getElementById('modalConfirm');

    // 打开模态框
    settingsBtn.addEventListener('click', openSettingsModal);

    // 关闭模态框
    modalClose.addEventListener('click', closeSettingsModal);
    modalCancel.addEventListener('click', closeSettingsModal);
    settingsModal.addEventListener('click', (e) => {
      if (e.target === settingsModal) closeSettingsModal();
    });

    // 确认切换
    modalConfirm.addEventListener('click', confirmSettings);

    // 按 Enter 键确认
    docsPathInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') confirmSettings();
    });
    titleInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') confirmSettings();
    });

    // 按 Escape 键关闭
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && settingsModal.classList.contains('active')) {
        closeSettingsModal();
      }
    });
  }

  /**
   * 打开设置模态框
   */
  async function openSettingsModal() {
    // 获取当前配置
    try {
      const res = await fetch('/api/config');
      const data = await res.json();
      docsPathInput.value = data.docsPath || '';
      titleInput.value = data.title || '';
    } catch (e) {
      console.error('获取配置失败:', e);
    }

    formError.style.display = 'none';
    settingsModal.classList.add('active');
    docsPathInput.focus();
  }

  /**
   * 关闭设置模态框
   */
  function closeSettingsModal() {
    settingsModal.classList.remove('active');
    formError.style.display = 'none';
  }

  /**
   * 确认设置
   */
  async function confirmSettings() {
    const docsPath = docsPathInput.value.trim();
    const title = titleInput.value.trim();

    if (!docsPath) {
      showFormError('请输入文档目录路径');
      docsPathInput.focus();
      return;
    }

    const confirmBtn = document.getElementById('modalConfirm');
    confirmBtn.disabled = true;
    confirmBtn.textContent = '切换中...';

    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docsPath, title: title || undefined })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || '切换失败');
      }

      // 关闭模态框
      closeSettingsModal();

      // 清除当前状态
      currentFilePath = null;

      // 清除阅读进度
      localStorage.removeItem('md-reader-lastFile');

      // 显示欢迎页面
      welcomeScreen.style.display = '';
      markdownBody.style.display = 'none';

      // 更新标题
      document.getElementById('siteTitle').textContent = data.title;

      // 重新加载目录树
      await Sidebar.loadTree();

    } catch (err) {
      showFormError(err.message);
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.textContent = '确认切换';
    }
  }

  /**
   * 显示表单错误
   */
  function showFormError(message) {
    formError.textContent = message;
    formError.style.display = 'block';
  }

  /**
   * 加载并渲染 Markdown 文件
   * @param {string} filePath 文件相对路径
   */
  async function loadFile(filePath) {
    if (isLoading || filePath === currentFilePath) return;
    isLoading = true;

    try {
      // 保存当前文件的滚动位置
      if (currentFilePath) {
        Navigation.saveProgress(currentFilePath);
      }

      // 显示骨架屏
      showSkeleton();

      // 请求文件内容
      const res = await fetch(`/api/content?path=${encodeURIComponent(filePath)}`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();

      // 渲染 Markdown
      const html = Renderer.render(data.content, data.imageBase);

      // 显示内容
      welcomeScreen.style.display = 'none';
      markdownBody.style.display = '';
      markdownBody.innerHTML = html;
      markdownBody.classList.remove('page-enter');
      void markdownBody.offsetWidth; // 强制重排
      markdownBody.classList.add('page-enter');

      // 更新当前路径
      currentFilePath = filePath;

      // 更新侧边栏选中状态
      Sidebar.setActiveFile(filePath);

      // 更新导航
      Navigation.update(filePath);

      // 更新 TOC
      Navigation.updateTOC(markdownBody);

      // 保存阅读进度
      Navigation.saveProgress(filePath);

      // 恢复滚动位置或滚动到顶部
      Navigation.restoreScroll(filePath);

      // 滚动到顶部
      contentArea.scrollTo({ top: 0, behavior: 'auto' });

      // 关闭移动端侧边栏
      Sidebar.close();

    } catch (err) {
      markdownBody.innerHTML = `
        <div style="text-align:center;padding:48px;color:var(--text-muted);">
          <div style="font-size:3rem;margin-bottom:16px;">😥</div>
          <h3 style="color:var(--text-secondary);margin-bottom:8px;">加载失败</h3>
          <p>${escapeHtml(err.message)}</p>
          <p style="margin-top:12px;font-size:0.85rem;">文件路径: ${escapeHtml(filePath)}</p>
        </div>
      `;
      welcomeScreen.style.display = 'none';
      markdownBody.style.display = '';
    } finally {
      isLoading = false;
    }
  }

  /**
   * 显示骨架屏加载效果
   */
  function showSkeleton() {
    welcomeScreen.style.display = 'none';
    markdownBody.style.display = '';
    markdownBody.innerHTML = `
      <div class="skeleton skeleton-title"></div>
      <div class="skeleton skeleton-line" style="width:90%"></div>
      <div class="skeleton skeleton-line" style="width:75%"></div>
      <div class="skeleton skeleton-line" style="width:85%"></div>
      <div class="skeleton skeleton-line" style="width:60%"></div>
      <div class="skeleton skeleton-line" style="width:80%"></div>
    `;
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /**
   * 获取当前文件路径
   */
  function getCurrentFile() {
    return currentFilePath;
  }

  return {
    init,
    loadFile,
    getCurrentFile
  };
})();

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => App.init());

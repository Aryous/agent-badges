// 保留真实链接供新标签、复制和无脚本回退使用。只接管本页工具的普通点击。
export function mountNavigation(ctx, navigate) {
  const nav = ctx.$('[data-brands]');
  const languages = ctx.$('[data-lang-switch]');
  // 切换语言保留当前详情，切换工具不带走原工具的徽章。只改锚点，保留各链接的主题和参数。
  function syncHash(hash) {
    for (const link of languages.children) link.hash = hash;
  }
  syncHash(location.hash);
  ctx.on('badge-anchor', (id) => {
    const url = new URL(location.href);
    url.hash = id;
    syncHash(url.hash);
    // replaceState 不触发 popstate。直链或后退恢复详情时，地址已经正确，无需再写。
    if (url.href === location.href) return;
    try {
      history.replaceState(history.state, '', url);
    } catch {
      // 离线文件预览器可能禁止改写地址，仍可查看徽章、关闭详情和切换语言。
    }
  });

  function follow(url) {
    syncHash(url.hash);
    navigate(url).catch((error) => {
      console.error(error);
      // 已写入历史的目标仍可由原入口独立打开。
      if (url.href === location.href) location.reload();
    });
  }
  nav.addEventListener('click', (event) => {
    const link = event.target.closest('a.brand-tab');
    if (!link || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute('download')) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname) return;
    try {
      if (url.href !== location.href) history.pushState(null, '', url);
    } catch {
      // 某些文件预览器禁止改写地址，交给浏览器原生导航。
      return;
    }
    event.preventDefault();
    follow(url);
  });
  window.addEventListener('popstate', () => follow(new URL(location.href)));
}

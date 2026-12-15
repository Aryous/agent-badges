// 保留真实链接供新标签、复制和无脚本回退使用。只接管本页工具的普通点击。
export function mountNavigation(ctx, navigate) {
  const nav = ctx.$('[data-brands]');
  function follow(url) {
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

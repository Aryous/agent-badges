import { t } from '../viewer/i18n.js';

const KEY = 'agent-badges.wall-theme';
const valid = (value) => value === 'light' || value === 'dark';

function savedTheme() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    // 部分离线文件和隐私窗口禁用本地存储。
    return null;
  }
}

// 显式链接用来并排看两种光线，打开链接本身不改本机偏好。
export function mountTheme(ctx) {
  const os = matchMedia('(prefers-color-scheme: dark)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const button = ctx.$('[data-light-switch]');
  const root = document.documentElement;
  let explicit;
  let choice;
  let unsaved;
  let finish;
  function apply() {
    const theme = valid(choice) ? choice : os.matches ? 'dark' : 'light';
    const previous = root.dataset.theme;
    // 首帧脚本已经设置主题，开关仍需在首次挂载时获得可访问名称。
    button.setAttribute('aria-label', t(theme === 'light' ? 'nav.midnight' : 'nav.daylight'));
    if (theme === previous) return;
    const animate = Boolean(previous) && !reduced.matches;
    clearTimeout(finish);
    root.classList.toggle('relighting', animate);
    root.dataset.theme = theme;
    if (previous) document.dispatchEvent(new CustomEvent('wall-theme', { detail: { theme, animate } }));
    if (animate) finish = setTimeout(() => root.classList.remove('relighting'), 850);
  }
  function updateLinks() {
    // 已保存的偏好不写入普通链接，让跟随系统的页面仍然可以随系统变化。
    const theme = explicit ? choice : unsaved;
    for (const link of document.querySelectorAll('.brand-tab, .lang-seg a')) {
      const url = new URL(link.href);
      if (theme) url.searchParams.set('theme', theme);
      else url.searchParams.delete('theme');
      link.href = url.href;
    }
  }
  function sync(params) {
    // 前进、后退只恢复当前历史项，不能把预览主题写成本机偏好。
    const preview = params.get('theme');
    explicit = valid(preview);
    choice = explicit ? preview : unsaved ?? savedTheme();
    apply();
    updateLinks();
  }
  sync(ctx.params);
  os.addEventListener('change', apply);
  button.addEventListener('click', () => {
    choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
    apply();
    try {
      localStorage.setItem(KEY, choice);
    } catch {
      // 无存储时仍可在当前页面切换。
    }
    unsaved = savedTheme() === choice ? undefined : choice;
    if (explicit) {
      const url = new URL(location.href);
      url.searchParams.set('theme', choice);
      try {
        history.replaceState(history.state, '', url);
      } catch {
        // 部分文件预览器不允许更新地址，仍可把新主题带到下一个链接。
      }
    }
    updateLinks();
  });
  return sync;
}

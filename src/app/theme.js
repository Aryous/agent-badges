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
  const preview = ctx.params.get('theme');
  let choice = valid(preview) ? preview : savedTheme();
  let finish;
  function apply() {
    const theme = valid(choice) ? choice : os.matches ? 'dark' : 'light';
    const previous = root.dataset.theme;
    if (theme === previous) return;
    const animate = Boolean(previous) && !reduced.matches;
    clearTimeout(finish);
    root.classList.toggle('relighting', animate);
    root.dataset.theme = theme;
    button.setAttribute('aria-label', t(theme === 'light' ? 'nav.midnight' : 'nav.daylight'));
    if (previous) document.dispatchEvent(new CustomEvent('wall-theme', { detail: { theme, animate } }));
    if (animate) finish = setTimeout(() => root.classList.remove('relighting'), 850);
  }
  apply();
  os.addEventListener('change', apply);
  button.addEventListener('click', () => {
    choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
    apply();
    try {
      localStorage.setItem(KEY, choice);
    } catch {
      // 无存储时仍可在当前页面切换。
    }
    if (valid(preview)) {
      const url = new URL(location.href);
      url.searchParams.set('theme', choice);
      history.replaceState(history.state, '', url);
    }
    // 本机页面可能没有存储权限，切换语言、工具时仍沿用当前光线。
    if (valid(preview) || savedTheme() !== choice) {
      for (const link of document.querySelectorAll('.brand-tab, .lang-seg a')) {
        const url = new URL(link.href);
        url.searchParams.set('theme', choice);
        link.href = url.href;
      }
    }
  });
}

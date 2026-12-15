import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';
import { mountTheme } from '../src/app/theme.js';
import { t } from '../src/viewer/i18n.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const head = html.split('</head>')[0];
const boot = head.match(/<script>([\s\S]*?)<\/script>/)[1];

afterEach(() => vi.unstubAllGlobals());

it('首屏直接加载样式，操作图标在样式到达之前也有尺寸和填色约束', () => {
  expect(head).toContain('<link rel="stylesheet" href="/src/style.css"');
  const actions = html.split('class="wall-actions"')[1].split('</div>')[0];
  const icons = actions.match(/<svg [^>]+>/g);
  expect(icons.length).toBeGreaterThan(0);
  for (const icon of icons) {
    expect(icon).toMatch(/width="\d+"/);
    expect(icon).toMatch(/height="\d+"/);
    expect(icon).toContain('fill="none"');
  }
});

it.each([
  ['?theme=light', 'dark', true, 'light'],
  ['?theme=other', 'dark', false, 'dark'],
  ['', 'other', false, 'light'],
  ['', null, true, 'dark'],
])('链接 %s、存储 %s、系统深色 %s 时，首帧与开关主题一致', (search, saved, dark, expected) => {
  const root = { dataset: {} };
  const document = { documentElement: root, querySelectorAll: () => [] };
  const matchMedia = query => ({ matches: query === '(prefers-color-scheme: dark)' && dark, addEventListener() {} });
  // 不提供存储对象，模拟离线页面无法访问 localStorage。
  const localStorage = saved === null ? undefined : { getItem: key => key === 'agent-badges.wall-theme' ? saved : null };
  runInNewContext(boot, { location: { search }, URLSearchParams, document, matchMedia, localStorage });
  expect(root.dataset.theme).toBe(expected);
  vi.stubGlobal('document', document);
  vi.stubGlobal('matchMedia', matchMedia);
  vi.stubGlobal('localStorage', localStorage);
  const button = { setAttribute: vi.fn(), addEventListener() {} };
  mountTheme({ params: new URLSearchParams(search), $: () => button });
  expect(button.setAttribute).toHaveBeenCalledWith('aria-label', t(expected === 'light' ? 'nav.midnight' : 'nav.daylight'));
});

function mountSwitch(search, storage) {
  const url = new URL('https://example.invalid/' + search);
  const links = ['?brand=two', '?lang=en#wall'].map(path => ({ href: new URL(path, url).href }));
  const root = { dataset: {}, classList: { toggle() {} } };
  const os = new EventTarget();
  const button = Object.assign(new EventTarget(), { setAttribute() {} });
  vi.stubGlobal('document', { documentElement: root, querySelectorAll: () => links, dispatchEvent() {} });
  vi.stubGlobal('matchMedia', query => query.includes('reduced-motion') ? { matches: true } : os);
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('location', url);
  vi.stubGlobal('history', { replaceState: (_, __, updated) => { url.href = updated.href; } });
  const sync = mountTheme({ params: url.searchParams, $: () => button });
  return {
    sync: query => sync(new URLSearchParams(query)),
    click: () => button.dispatchEvent(new Event('click')),
    darkSystem() {
      os.matches = true;
      os.dispatchEvent(new Event('change'));
    },
    themes: () => [root.dataset.theme, ...links.map(link => new URL(link.href).searchParams.get('theme'))],
  };
}

it('切换工具后切换光线，再后退到原链接，只恢复预览和顶栏链接，本机仍保留最后选择', () => {
  const values = new Map();
  const wall = mountSwitch('?theme=light', { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) });
  wall.sync('?brand=two&theme=light');
  wall.click();
  expect(wall.themes()).toEqual(['dark', 'dark', 'dark']);
  expect(location.searchParams.get('theme')).toBe('dark');
  wall.sync('?theme=light');
  expect(wall.themes()).toEqual(['light', 'light', 'light']);
  expect(values.get('agent-badges.wall-theme')).toBe('dark');
  wall.sync('');
  expect(wall.themes()).toEqual(['dark', null, null]);
});

it('禁用存储时普通链接跟随系统，手动改光线后切换工具仍保留选择', () => {
  const wall = mountSwitch('?theme=dark');
  wall.sync('');
  expect(wall.themes()).toEqual(['light', null, null]);
  wall.darkSystem();
  expect(wall.themes()).toEqual(['dark', null, null]);
  wall.click();
  wall.sync('?brand=two');
  expect(wall.themes()).toEqual(['light', 'light', 'light']);
});

import { afterEach, expect, it, vi } from 'vitest';
import { createContext } from '../src/app/context.js';
import { mountNavigation } from '../src/app/navigation.js';

afterEach(() => vi.unstubAllGlobals());

function wall(address) {
  const page = new URL(address);
  const state = { scroll: 42 };
  const replaceState = vi.fn((_, __, url) => { page.href = url.href; });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('location', page);
  vi.stubGlobal('history', { state, replaceState });
  const ctx = createContext();
  // 每个语言链接已包含实际选中的工具，也可能带有因为无法持久化而单独设置的主题。
  const links = ['zh', 'en'].map(lang => new URL(`?source=mock&brand=${ctx.brand.id}&lang=${lang}&theme=dark`, page));
  const nav = new EventTarget();
  ctx.$ = selector => ({ '[data-brands]': nav, '[data-lang-switch]': { children: links } })[selector];
  const navigate = vi.fn(async () => {});
  mountNavigation(ctx, navigate);
  return { select: id => ctx.emit('badge-anchor', id), links, navigate, replaceState };
}

it('直链关闭后切换语言不再打开旧徽章，新打开的徽章同步至两条语言链接', () => {
  const { select, links, replaceState } = wall('https://example.invalid/demo/?source=mock&lang=zh&preview=unlocked#first-session');
  const urls = links.map(link => link.href.split('#')[0]);
  expect(links.map(link => link.hash)).toEqual(['#first-session', '#first-session']);
  select('first-session');
  expect(replaceState).not.toHaveBeenCalled();
  select('');
  expect(location.hash).toBe('');
  expect(links.map(link => link.href)).toEqual(urls);
  select('marathon');
  expect(location.href).toBe('https://example.invalid/demo/?source=mock&lang=zh&preview=unlocked#marathon');
  expect(links.map(link => link.href)).toEqual(urls.map(url => url + '#marathon'));
  expect(replaceState).toHaveBeenLastCalledWith(history.state, '', location);
});

it('同一工具内前进后退同步语言链接，不改写历史项', () => {
  const { links, navigate, replaceState } = wall('https://example.invalid/?brand=codex&lang=zh');
  for (const hash of ['#compactor', '#heat-slot', '']) {
    location.hash = hash;
    window.dispatchEvent(new Event('popstate'));
    expect(links.map(link => link.hash)).toEqual([hash, hash]);
    expect(navigate).toHaveBeenLastCalledWith(location);
  }
  expect(replaceState).not.toHaveBeenCalled();
});

it('离线预览器拒绝修改地址，语言链接仍能跟随详情开关', () => {
  const { select, links, replaceState } = wall('file:///tmp/wall.html?lang=zh#first-session');
  replaceState.mockImplementation(() => { throw new DOMException('禁止修改地址', 'SecurityError'); });
  select('');
  expect(links[1].hash).toBe('');
  select('marathon');
  expect(links[1].hash).toBe('#marathon');
  expect(location.hash).toBe('#first-session');
});

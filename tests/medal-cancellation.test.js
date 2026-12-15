import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMedals } from '../src/app/medals.js';
import { createBadgeRenderer } from '../src/viewer/badge-renderer.js';
import { artKey } from '../src/viewer/proof-set.js';

// 只替换 WebGL 截图，保留逐帧处理、等待和缓存逻辑。
vi.mock('../src/viewer/badge-renderer.js', () => ({ createBadgeRenderer: vi.fn() }));

const image = vi.fn(config => config.id);
const key = artKey(2026, ['a', 'b']);
const filtered = artKey(2026, ['a']);
const previous = artKey(2025, ['a', 'b']);
const months = year => [0, 1, 2].map(month => ({
  tier: 1, data: { year, month, tokens: 100, days: [], tools: [0] },
}));
const tray = opts => createMedals({ brand: { palette: {} } }, { series: [], start: Promise.resolve(), ...opts });

beforeEach(() => {
  vi.stubGlobal('document', { visibilityState: 'hidden' });
  vi.stubGlobal('window', { devicePixelRatio: 1 });
  createBadgeRenderer.mockReturnValue({ image });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('缩略图尚未完成时切换年份，拉开抽屉只画新年份，同一任务合并并复用整盘', async () => {
  const art = tray({ start: new Promise(() => {}) });
  const old = art.request(previous, months(2025));
  const current = art.request(key, months(2026));
  expect(art.request(key, months(2026))).toBe(current);
  expect(createBadgeRenderer).not.toHaveBeenCalled();
  art.hurry();
  expect(await old).toBeNull();
  const urls = await current;
  expect(urls).toEqual(['medal-2026-01', 'medal-2026-02', 'medal-2026-03']);
  expect(await art.request(key, months(2026))).toBe(urls);
  expect(image).toHaveBeenCalledTimes(3);
});

it('画到一半切换工具又切回，旧任务醒来后不补画、不覆盖同键新任务', async () => {
  const paused = Promise.withResolvers();
  const resume = Promise.withResolvers();
  const pause = vi.fn().mockResolvedValueOnce().mockImplementationOnce(() => {
    paused.resolve();
    return resume.promise;
  });
  const art = tray({ pause });
  const first = art.request(key, months(2026));
  await paused.promise;
  expect(image).toHaveBeenCalledTimes(1);
  const middle = art.request(filtered, months(2026));
  const last = art.request(key, months(2026));
  resume.resolve();
  expect(await first).toBeNull();
  expect(await middle).toBeNull();
  expect(art.request(key, months(2026))).toBe(last);
  expect(await last).toHaveLength(3);
  expect(image).toHaveBeenCalledTimes(4);
});

it.each([true, false])('切换到空托盘或已有缓存时中止旧任务，旧年份可重新生成整盘（空托盘 %s）', async empty => {
  const art = tray();
  const cached = await art.request(key, months(2026));
  let switched;
  image.mockImplementationOnce(() => {
    switched = art.request(empty ? filtered : key, empty ? [] : months(2026));
    return '半成品';
  });
  expect(await art.request(previous, months(2025))).toBeNull();
  expect(await switched).toBe(empty ? null : cached);
  expect(image).toHaveBeenCalledTimes(4);
  expect(await art.request(previous, months(2025))).toEqual(['medal-2025-01', 'medal-2025-02', 'medal-2025-03']);
  expect(image).toHaveBeenCalledTimes(7);
});

it('截图失败后保留 SVG 回退，重试不读半成品', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const art = tray();
  image.mockReturnValueOnce('半成品').mockImplementationOnce(() => { throw new Error('WebGL'); });
  expect(await art.request(key, months(2026))).toBeNull();
  expect(warn).toHaveBeenCalledOnce();
  expect(await art.request(key, months(2026))).toEqual(['medal-2026-01', 'medal-2026-02', 'medal-2026-03']);
  expect(image).toHaveBeenCalledTimes(5);
});

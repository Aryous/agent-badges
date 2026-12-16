import { afterEach, expect, it, vi } from 'vitest';
import { renderThumbnails } from '../src/app/thumbnails.js';
import { createBadgeRenderer } from '../src/viewer/badge-renderer.js';
import { afterPaint } from '../src/viewer/frame.js';

vi.mock('../src/viewer/badge-renderer.js', () => ({ createBadgeRenderer: vi.fn() }));
vi.mock('../src/viewer/frame.js', () => ({ afterPaint: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function wall() {
  const disconnect = vi.fn();
  const signals = new EventTarget();
  vi.stubGlobal('window', signals);
  let notify;
  vi.stubGlobal('IntersectionObserver', class {
    constructor(fn) { notify = fn; }
    observe() {}
    disconnect = disconnect;
  });
  const tile = id => ({ dataset: { id } });
  const items = ['one', 'two', 'three', 'four', 'five', 'six'].map(id => ({ config: { id }, tile: tile(id) }));
  const preview = tile('five');
  const profile = {
    recent: [items[2], items[1]], el: { querySelectorAll: () => [preview] }, setThumbnail: vi.fn(),
  };
  const grid = { setThumbnail: vi.fn() };
  const snapshot = vi.fn(() => 'data:image/png;base64,AA==');
  createBadgeRenderer.mockReturnValue({ snapshot });
  const options = { grid, profile, pause: vi.fn(), mountCoin: vi.fn() };
  const ctx = { stage: {}, items, ensureBuilt: vi.fn(), emit: vi.fn() };
  const run = () => renderThumbnails(ctx, options);
  const show = (target, isIntersecting = true) => notify([{ target, isIntersecting }]);
  return { ctx, options, run, show, preview, snapshot, disconnect };
}

it('展台后跟随可见区域，双入口只出一次图，海报与注册表顺序不动', async () => {
  const { ctx, options, run, show, preview, snapshot, disconnect } = wall();
  const order = [...ctx.items];
  const job = run();
  show(preview);
  show(order[4].tile);
  show(order[4].tile, false); // 同一枚的网格项移出屏幕，预览仍然可见
  ctx.emit.mockImplementation((_, item) => {
    if (item === order[4]) show(order[5].tile); // 滚到页尾
  });
  await job;
  expect(snapshot.mock.calls.map(([item, opts]) => [item.config.id, opts.size])).toEqual([
    ['three', 640], ['two', 640], ['five', 480], ['six', 480], ['one', 480], ['four', 480],
  ]);
  expect(ctx.items).toEqual(order);
  expect(ctx.ensureBuilt).toHaveBeenCalledTimes(order.length);
  expect(options.mountCoin).toHaveBeenCalledOnce();
  expect(options.grid.setThumbnail.mock.calls.map(a => a.slice(1))).toEqual(
    options.profile.setThumbnail.mock.calls.map(a => a.slice(1)));
  expect(disconnect).toHaveBeenCalledOnce();
  window.dispatchEvent(new Event('pagehide'));
});

it('详情占用舞台期间不继续组装，回来后按最新视口补齐，往返缓存不撤销遮罩', async () => {
  const { ctx, options, run, show, snapshot } = wall();
  const revoke = vi.spyOn(URL, 'revokeObjectURL');
  const paused = Promise.withResolvers();
  const resume = Promise.withResolvers();
  options.pause.mockImplementation(() => {
    if (options.pause.mock.calls.length === 3) {
      paused.resolve();
      return resume.promise;
    }
  });
  const job = run();
  await paused.promise;
  expect(snapshot).toHaveBeenCalledTimes(2);
  show(ctx.items[5].tile);
  resume.resolve();
  await job;
  expect(snapshot.mock.calls[2][0]).toBe(ctx.items[5]);
  window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
  expect(revoke).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('pagehide'));
  expect(revoke).toHaveBeenCalledTimes(ctx.items.length);
});

it('旧浏览器没有可见性观察器且没有最近徽章时，按原顺序完成整墙', async () => {
  const { ctx, options, run, snapshot } = wall();
  vi.stubGlobal('IntersectionObserver', undefined);
  options.profile.recent = [];
  await run();
  expect(snapshot.mock.calls.map(([item]) => item)).toEqual(ctx.items);
  expect(options.mountCoin).toHaveBeenCalledOnce();
  window.dispatchEvent(new Event('pagehide'));
});

it('生成失败也会停止监听视口，不悄悄跳过渲染失败', async () => {
  const { run, disconnect } = wall();
  afterPaint.mockRejectedValueOnce(new Error('绘制失败'));
  await expect(run()).rejects.toThrow('绘制失败');
  expect(disconnect).toHaveBeenCalledOnce();
});

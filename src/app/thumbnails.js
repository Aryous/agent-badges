import { createBadgeRenderer } from '../viewer/badge-renderer.js';
import { afterPaint } from '../viewer/frame.js';

const THUMB_SIZE = 480;

// 不把整张 PNG 写进可继承的 CSS 变量。每枚徽章只解码一次，展台和网格共用短地址。
function maskURL(src) {
  const data = src.slice(src.indexOf(',') + 1);
  let bytes;
  if (Uint8Array.fromBase64) {
    bytes = Uint8Array.fromBase64(data);
  } else {
    const binary = atob(data);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  }
  return URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
}

// 只在队列未清空时观察位置。一个徽章可能在「即将解锁」和网格里同时出现。
function visibleBadges(items, profile) {
  if (typeof IntersectionObserver === 'undefined') return { next: queue => queue.shift(), close() {} };
  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
  });
  for (const item of items) observer.observe(item.tile);
  for (const btn of profile.el.querySelectorAll('[data-next] [data-id]')) observer.observe(btn);
  return {
    next(queue) {
      const ids = new Set(Array.from(visible, el => el.dataset.id));
      const i = queue.findIndex(item => ids.has(item.config.id));
      return queue.splice(i < 0 ? 0 : i, 1)[0];
    },
    close: () => observer.disconnect(),
  };
}

/**
 * 展台优先，随后按当前视口补图。筛选隐藏的徽章也会在空闲位置补齐，海报顺序不变。
 * 和详情共用舞台，开启详情、切换展区和换光期间都暂停。画好的模型供单枚查看直接使用。
 */
export async function renderThumbnails(ctx, { grid, profile, pause, mountCoin }) {
  const renderer = createBadgeRenderer(ctx.stage);
  // 切换工具和前进后退缓存都会复用整套节点，只有真正离开文档时才释放。
  const masks = [];
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) masks.forEach(url => URL.revokeObjectURL(url));
  });

  function draw(item, size) {
    ctx.ensureBuilt(item);
    const src = renderer.snapshot(item, { size, fill: 0.92 });
    const mask = maskURL(src);
    masks.push(mask);
    grid.setThumbnail(item, src, mask);
    profile.setThumbnail(item.config.id, src, mask);
    item.thumb = src;
    ctx.emit('thumbnail', item);
  }

  const rest = ctx.items.filter(item => !profile.recent.includes(item));
  const priority = visibleBadges(rest, profile);
  try {
    // 等舞台的环境贴图初始化结束，再让首枚徽章独占一帧。
    await afterPaint();
    for (const item of profile.recent) {
      await pause();
      draw(item, 640);
      await afterPaint();
    }
    mountCoin();
    while (rest.length) {
      await pause();
      draw(priority.next(rest), THUMB_SIZE);
      await afterPaint();
    }
  } finally {
    priority.close();
  }
}

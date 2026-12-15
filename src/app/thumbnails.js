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

/**
 * 逐枚渲染缩略图，每枚之间让出一帧，页面不会卡住。
 * 单枚查看时和展区离开时暂停，关上或回到展区后再接着画，
 * 不和正在转动的那枚抢主线程和显卡。徽章用 ensureBuilt 组装，画完留着给单枚查看用。
 */
export async function renderThumbnails(ctx, { grid, profile, pause, mountCoin }) {
  const renderer = createBadgeRenderer(ctx.stage);
  // 切换工具和前进后退缓存都会复用整套节点，只有真正离开文档时才释放。
  const masks = [];
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) masks.forEach((url) => URL.revokeObjectURL(url));
  });
  // 先画首屏的三枚大图，陈列墙沿用同一张图，不改变徽章注册和分享海报的顺序。
  const rest = ctx.items.filter((item) => !profile.recent.includes(item));
  async function draw(items, size) {
    for (const item of items) {
      // 先让上一枚上屏，再进行下一次同步读回。
      await afterPaint();
      await pause();
      ctx.ensureBuilt(item);
      const src = renderer.snapshot(item, { size, fill: 0.92 });
      const mask = maskURL(src);
      masks.push(mask);
      grid.setThumbnail(item, src, mask);
      profile.setThumbnail(item.config.id, src, mask);
      item.thumb = src;
      ctx.emit('thumbnail', item);
    }
  }
  await draw(profile.recent, 640);
  mountCoin();
  await draw(rest, THUMB_SIZE);
  await afterPaint();
}

import { createBadgeRenderer } from '../viewer/badge-renderer.js';
import { afterPaint } from '../viewer/frame.js';

const THUMB_SIZE = 480;

/**
 * 逐枚渲染缩略图，每枚之间让出一帧，页面不会卡住。
 * 单枚查看时和展区离开时暂停，关上或回到展区后再接着画，
 * 不和正在转动的那枚抢主线程和显卡。徽章用 ensureBuilt 组装，画完留着给单枚查看用。
 */
export async function renderThumbnails(ctx, { grid, profile, pause, mountCoin }) {
  const renderer = createBadgeRenderer(ctx.stage);
  // 先画首屏的三枚大图，陈列墙沿用同一张图，不改变徽章注册和分享海报的顺序。
  const rest = ctx.items.filter((item) => !profile.recent.includes(item));
  async function draw(items, size) {
    for (const item of items) {
      // 先让上一枚上屏，再进行下一次同步读回。
      await afterPaint();
      await pause();
      ctx.ensureBuilt(item);
      const src = renderer.snapshot(item, { size, fill: 0.92 });
      grid.setThumbnail(item, src);
      profile.setThumbnail(item.config.id, src);
      item.thumb = src;
      ctx.emit('thumbnail', item);
    }
  }
  await draw(profile.recent, 640);
  mountCoin();
  await draw(rest, THUMB_SIZE);
  await afterPaint();
}

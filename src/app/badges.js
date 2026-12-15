import { createStage } from '../viewer/scene.js';
import { mountBadge } from '../viewer/mount-badge.js';
import { createAccumulator } from '../viewer/accumulate.js';
import { Tweens } from '../viewer/anim.js';
import { disposeBadge } from '../engine/badge.js';

/** 所有工具的缩略图、海报和单枚查看共用这一座舞台。 */
export function createStudio({ $ }) {
  const stage = createStage($('#stage'));
  return { stage, accum: createAccumulator(stage, $('#stage-accum')), tweens: new Tweens() };
}

/** 先用进度排好陈列墙，实际需要渲染时再取舞台。 */
export function createItems(ctx, valid, progress) {
  const { brand, lang } = ctx;
  const items = valid.map((config) => ({ config, state: progress[config.id], badge: null, pivot: null, holder: null }));
  Object.assign(ctx, {
    items,
    progress,
    /** 按需组装 3D 徽章；缩略图和单枚查看共用同一份。背面刻字先挂占位贴图，打开时才生成（缩略图只拍正面）。 */
    ensureBuilt(item) {
      if (item.holder) return item;
      return Object.assign(item, mountBadge(item.config, brand, item.state, { stage: ctx.stage, lang, engraving: 0 }));
    },
  });
  return items;
}

// 离开的展区只需保留缩略图。再次打开单枚时由 ensureBuilt 组装，公共模具和贴图继续共用。
export function releaseModels(items) {
  for (const item of items) {
    if (!item?.badge) continue;
    disposeBadge(item.badge);
    item.badge = item.pivot = item.holder = null;
  }
}

// GitHub 主页图的纯逻辑：放哪些工具和徽章、徽章下面的文字怎么写。
// 不依赖 three 和 DOM，Node 里也能测试；版面在 viewer/shelf-layout.js，绘制在 viewer/shelf.js。
import { badgeTitle, tierLabel } from '../brands/shared/text.js';

/**
 * 决定陈列哪些工具、哪些徽章。
 * 有本机数据时只放有本机数据的工具（不能混进示例数据）；都没有时（在线演示）全部用示例数据。
 * 只放已解锁的徽章，按目录顺序；一枚都没解锁的工具不放。
 * @param {{ brand, badges, progress, daily?, local: boolean }[]} entries
 * @returns {{ brand, items: { config, state }[], all: { config, state }[], daily: object }[]}
 *   items：已解锁的（陈列板上放的）；all：这个工具的全部徽章（算铸币和总数）；daily：按天用量（总览板的点阵和累计）
 */
export function pickShelf(entries) {
  const anyLocal = entries.some((e) => e.local);
  return entries
    .filter((e) => !anyLocal || e.local)
    .map((e) => ({
      brand: e.brand,
      items: e.badges.filter((c) => e.progress[c.id]?.unlocked).map((config) => ({ config, state: e.progress[config.id] })),
      all: e.badges.map((config) => ({ config, state: e.progress[config.id] })),
      daily: e.daily ?? {},
    }))
    .filter((g) => g.items.length);
}

/** 徽章下面的两行字：名字，以及分级徽章的等级。不写日期和用量。 */
export function shelfLabel(config, state, lang) {
  const title = badgeTitle(config, lang, state.tier);
  if (!config.tiers || state.tier == null) return { title, meta: '' };
  const tier = config.tiers[state.tier];
  // 英文名字里已经带着数值（100 Sessions），只写等级；中文名字不带数值，补上
  const name = tierLabel(tier, state.variant, lang);
  const meta = lang === 'zh' ? `${name} · ${tier.label}` : name;
  return { title, meta };
}

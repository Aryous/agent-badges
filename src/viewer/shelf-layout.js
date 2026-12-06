// GitHub 主页图的版面：纯计算，不碰 DOM，方便测试。
// 一张图从上到下：总览板（板头、今年的统计行、全年点阵、图例、每个工具的累计用量），
// 再是每个工具一块陈列板（工具名、已解锁 / 总数、进度刻度、已解锁的徽章）。几块板同宽，之间留一道透明的缝。
// 按 README 里的显示尺寸设计（720 宽），输出 2 倍。数字照实验页里用户选定的版式。
import { heatGridHeight } from './poster-layout.js';

export const SHELF = {
  width: 720, // 显示宽度；输出按 scale 放大
  scale: 2,
  margin: 3, // 板离画布边（留给抗锯齿）
  pad: 38, // 板内左右边距
  radius: 20,
  gap: 14, // 板与板之间的透明缝
  cols: 7, // 陈列板每行几枚
  badge: 0.8, // 徽章占一格宽度的比例
  label: 42, // 徽章下面两行字（名字、等级）占的高度
  coin: 66, // 总览板里的铸币
};

/** 板内可用的宽度。 */
export const shelfInner = (L = SHELF) => L.width - L.pad * 2;

/** 总览板：各行的位置（相对这块板的顶边）和整块高度。 */
export function overviewLayout(weeks, L = SHELF) {
  const head = 32;
  const summary = head + 92;
  const heat = summary + 20;
  const legend = heat + heatGridHeight(weeks, shelfInner(L)) + 16;
  const rule = legend + 40;
  const caption = rule + 30;
  const tools = caption + 18;
  return { head, summary, heat, legend, rule, caption, tools, height: tools + L.coin + 32 + L.margin };
}

/**
 * 一个工具的陈列板：每枚徽章的位置（左上角，相对这块板）和整块高度。最后一行不满时居中。
 * footer：最后一块板底下加一行 agent-badges 的落款。
 */
export function plateLayout({ count, footer = false }, L = SHELF) {
  const cell = shelfInner(L) / L.cols;
  const badge = Math.round(cell * L.badge);
  const rowH = badge + L.label;
  const rows = Math.ceil(count / L.cols);
  const head = 30;
  const ticks = head + 36;
  const grid = head + 60;
  const gridBottom = grid + rows * rowH - 8;
  const foot = gridBottom + 34;
  const items = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / L.cols);
    const col = i % L.cols;
    const inRow = row === rows - 1 ? count - row * L.cols : L.cols;
    const off = ((L.cols - inRow) * cell) / 2;
    return { x: L.pad + off + col * cell + (cell - badge) / 2, y: grid + row * rowH };
  });
  return { cell, badge, head, ticks, grid, foot: footer ? foot : null, items, height: (footer ? foot + 26 : gridBottom + 22) + L.margin };
}

/**
 * 整张图：总览板在上，每个工具一块陈列板，落款在最后一块。
 * @param {{ weeks: number, counts: number[] }} o  counts：每个工具已解锁的徽章数（顺序同陈列板）
 */
export function shelfLayout({ weeks, counts }, L = SHELF) {
  const overview = { y: 0, ...overviewLayout(weeks, L) };
  let y = overview.height + L.gap;
  const plates = counts.map((count, i) => {
    const p = { y, ...plateLayout({ count, footer: i === counts.length - 1 }, L) };
    y += p.height + L.gap;
    return p;
  });
  return { width: L.width, height: Math.ceil(y - L.gap), overview, plates };
}

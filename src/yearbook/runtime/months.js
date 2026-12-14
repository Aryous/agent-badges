import { brandById } from '../../brands/index.js';
import { channelIds } from '../../data/annual/calendar.js';
import { STAR } from '../../brands/shared/completionist.js';
import { medalPalette, monthMedalConfig } from '../../viewer/month-medal.js';
import { monthTier } from '../../viewer/proof-set.js';

export const channels = Object.freeze(Object.fromEntries(
  Object.entries(channelIds).map(([ink,id]) => [ink,brandById(id).brand]),
));

// 沿用月章的滚花金属、日珠与月桂背面。日珠对应有记录的日子。
export function monthEntries(book) {
  const source = channels.a;
  const palette = {
    ...source.palette, ...medalPalette([{ color: '#ea5a24' }, { color: '#278ada' }]),
    midnight: '#0e2441', 'medal:label': '#ffe0a6', 'medal:sunk': '#1c2a42',
  };
  const brand = { ...source, name: 'Agent Badges', palette };
  const end = book.cutoff ?? book.last.date;
  const max = Math.max(...book.months.map(m => m.observedDays));
  return book.months.map(({ month, observedDays:activeDays, days }) => {
    const tools = new Set();
    const rows = days.map(({ date, observedA, observedB }) => {
      const parts = [];
      for (const [series, value] of [observedA, observedB].entries()) {
        if (!value) continue;
        tools.add(series);
        parts.push({ series, level: 2 });
      }
      return { date, future: date > end, parts, unlocks: 0 };
    });
    const tier = monthTier(activeDays, max);
    const config = monthMedalConfig({
      year: book.year, month: month - 1, days: rows, tools: [...tools], tokens: 0,
    }, { tier });

    // 年册正面以月份为主标题，下方刻有记录的天数。
    const gold = { material: 'polished-metal', color: 'gold', height: .026 };
    const text = { kind: 'text', material: 'enamel-matte', tracking: .065 };
    config.relief = [
      ...config.relief.filter(item => item.kind !== 'text'),
      { kind: 'path', d: STAR, viewBox: 24, scale: .079, center: [0, .343], ...gold, bevel: .005 },
      ...[-1, 1].map(k => ({ kind: 'capsule', from: [k*.115,.343], to: [k*.259,.343], width: .014, ...gold, bevel: .003 })),
      { ...text, text: config.title, center: [0, .052], size: .263, color: 'ivory', height: .037, bevel: .008 },
      { ...text, text: activeDays + (activeDays === 1 ? ' DAY' : ' DAYS'), center: [0, -.245],
        size: .12, color: 'medal:label', height: .024, bevel: .003 },
    ];
    return { month, activeDays, config, brand, progress: { unlocked: true } };
  });
}

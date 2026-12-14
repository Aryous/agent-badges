// 只读的年度事实。墙、命令行和示例均从同一份精简数据重建；不依赖 DOM 和当前日期。
import { BRANDS } from '../../brands/index.js';
import { normalizeProgress } from '../normalize.js';
import { annualCalendar, channelIds, validDate } from './calendar.js';
import { completeClock, dimensions, isCount, monthlyCoverage } from './coverage.js';

// 只冻结年册自己的数据。徽章引用的全局品牌与设计配置由品牌注册表持有。
function readonly(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) readonly(child);
  }
  return value;
}

function monthlyFacts(payload, months, coverage) {
  return months.map(({ month, days, turns }, i) => {
    const ids = [...new Set(days.flatMap(day => Object.keys(day.byTool)))];
    const quality = Object.fromEntries(dimensions.map(key => [key, monthlyCoverage(coverage, ids, i, key)]));
    const hours = payload.hours?.[i];
    const clock = completeClock(hours, turns) && turns > 0 && quality.hours === 'complete';
    // 未取得完整观测时，保留原始导出中的计数，但不拿它与其他月份比较峰值。
    const count = key => quality[key] === 'complete' && isCount(payload[key]?.[i]) ? payload[key][i] : null;
    return { month, coverage: quality, hours: clock ? [...hours] : null,
      plans: count('plans'), dispatches: count('dispatches') };
  });
}

/**
 * @typedef {Object} AnnualFacts
 * @property {1} schemaVersion
 * @property {number} year
 * @property {string} cutoff 本年最后纳入的自然日（含）
 * @property {Record<string,object>} tools 按工具 ID 存放的当天用量对和徽章状态
 * @property {Record<string,object>} coverage 对每个来源逐月记录各项统计的可用性
 * @property {object} calendar
 * @property {object[]} monthly
 * @property {object[]} achievements
 */

/** @returns {AnnualFacts} */
export function annualFacts(payload, demo = false) {
  const { year, cutoff = year + '-12-31', schemaVersion = 1 } = payload;
  if (schemaVersion !== 1 || !Number.isInteger(year) || !validDate(cutoff) || !cutoff.startsWith(year + '-')) {
    throw new Error('Invalid yearbook');
  }
  const tools = {}, coverage = {}, badges = [];
  const within = date => validDate(date) && date.startsWith(year + '-') && date <= cutoff;
  for (const { brand, badges: configs } of BRANDS) {
    const id = brand.id, source = payload.tools[id];
    if (!source) continue;
    const daily = {};
    for (const [date, pair] of Object.entries(source.daily)) {
      if (!within(date) || !Array.isArray(pair) || pair.length !== 2 || !pair.every(isCount)) continue;
      daily[date] = [...pair];
    }
    if (!Object.keys(daily).length) continue;
    const progress = normalizeProgress(source.progress, configs);
    const earned = {};
    for (const config of configs) {
      const p = progress[config.id];
      if (!p.unlocked || !within(p.earnedAt)) continue;
      earned[config.id] = readonly(p);
      badges.push(Object.freeze({ brand, config, progress: p, date: p.earnedAt }));
    }
    tools[id] = { daily, progress: earned };
    // 兼容早期未带覆盖度的导出。缺失的时段和计数仍会在逐月核对时排除。
    coverage[id] = Object.fromEntries(dimensions.map(key => [key, Array.from({ length: 12 }, (_, i) => {
      const state = payload.coverage?.[id]?.[key]?.[i];
      if (state === 'complete' || state === 'partial') return state;
      return payload.schemaVersion == null ? 'complete' : 'unknown';
    })]));
  }
  badges.sort((a, b) => a.date.localeCompare(b.date));
  const calendar = annualCalendar(year, cutoff, tools);
  const { days, months, totals } = calendar;
  const first = days.find(d => d.observed);
  if (!first) throw new Error('Empty year');
  const monthly = monthlyFacts(payload, months, coverage);
  return readonly({
    schemaVersion, year, cutoff, tools, coverage, calendar, monthly, achievements: badges,
    // 历史版式使用的别名指向同一批事实，避免重新统计或改变既有构图。
    ...calendar, years: [year], demo, badges, first, last: days.findLast(d => d.observed),
    hasA: !!tools[channelIds.a], hasB: !!tools[channelIds.b], usageOnly: !totals.activeDays,
    hours: monthly.map(m => m.hours ?? Array(24).fill(0)),
    dispatches: monthly.map(m => m.dispatches), plans: monthly.map(m => m.plans),
  });
}

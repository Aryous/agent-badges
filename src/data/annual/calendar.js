import claude from '../../brands/claude-code/brand.js';
import codex from '../../brands/codex/brand.js';

// 现有双色图版的颜色与工具绑定。注册表顺序变化、只选第二个工具都不会交换两种油墨。
export const channelIds = Object.freeze({ a: claude.id, b: codex.id });

export function validDate(date) {
  if (typeof date !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().startsWith(date);
}

function summarize(days) {
  const totals = { a: 0, b: 0, tokensA: 0, tokensB: 0, turns: 0, tokens: 0,
    observedDays: 0, usageDays: 0, conversationDays: 0, sharedDays: 0 };
  for (const day of days) {
    for (const key of ['a', 'b', 'tokensA', 'tokensB', 'turns', 'tokens']) totals[key] += day[key];
    if (day.observed) totals.observedDays++;
    if (day.usage) totals.usageDays++;
    if (day.active) totals.conversationDays++;
    if (day.both) totals.sharedDays++;
  }
  // 兼容已出版的双色版画。共同对话日和对话日都按自然日去重。
  return { ...totals, activeDays: totals.conversationDays, both: totals.sharedDays };
}

export function annualCalendar(year, cutoff, tools) {
  const ids = Object.keys(tools);
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const days = Array.from({ length }, (_, j) => {
      const day = j + 1;
      // 账本日期已经是本地日期，按公历展开，不随阅读设备改变时区。
      const stamp = new Date(Date.UTC(year, i, day));
      const date = stamp.toISOString().slice(0, 10);
      const byTool = {};
      let tokens = 0, turns = 0, activeTools = 0;
      for (const id of ids) {
        const pair = tools[id].daily[date];
        if (!pair) continue;
        byTool[id] = pair;
        tokens += pair[0];
        turns += pair[1];
        if (pair[1] > 0) activeTools++;
      }
      const left = byTool[channelIds.a], right = byTool[channelIds.b];
      return {
        date, month, day, weekday: stamp.getUTCDay(), future: date > cutoff, byTool,
        tokens, turns, observed: Object.keys(byTool).length > 0, usage: turns > 0 || tokens > 0,
        active: turns > 0, both: activeTools >= 2,
        a: left?.[1] ?? 0, b: right?.[1] ?? 0, tokensA: left?.[0] ?? 0, tokensB: right?.[0] ?? 0,
        observedA: !!left, observedB: !!right,
      };
    });
    return { month, days, ...summarize(days) };
  });
  const days = months.flatMap(m => m.days);
  const totals = summarize(days);
  // 墨量仅影响画面，不能拿它反推对话次数。
  for (const day of days) {
    day.weight = !totals.activeDays && day.observed ? Math.max(1, day.tokens) : day.turns || Number(day.observed);
  }
  return { days, months, totals };
}

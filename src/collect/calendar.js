// 合并已经按本地日归档的数字时，同一轮对话不能因跨时区再次入账。
// 缓存只保留日期、来源版本与账本行的指纹。旧账本中缺乏证据的日子仍然保留。
import { hash } from './common.js';

export const calendarKey = () => hash(Intl.DateTimeFormat().resolvedOptions().timeZone);

/** 切换时区或升级统计口径时，只重算全部来源仍在且旧账本行没有变化的日期。 */
export function calendarReplay(ledger, cache) {
  const calendar = calendarKey();
  const sources = new Set();
  const byDate = new Map();
  function record(key, dates) {
    sources.add(key);
    for (const date of dates) {
      if (!byDate.has(date)) byDate.set(date, new Set());
      byDate.get(date).add(key);
    }
  }
  function history({ recalculate = false } = {}) {
    if (!ledger || !cache?.calendar || (!recalculate && cache.calendar === calendar)) return ledger;
    const days = { ...ledger.days };
    for (const [date, proof] of Object.entries(cache.verified ?? {})) {
      if (!days[date] || proof?.row !== hash(JSON.stringify(days[date]))) continue;
      if (Array.isArray(proof.sources) && proof.sources.length && proof.sources.every(key => sources.has(key))) delete days[date];
    }
    const firstSeen = ledger.firstSeen in ledger.days && !days[ledger.firstSeen] ? null : ledger.firstSeen;
    return { ...ledger, firstSeen, days };
  }
  function proof(fresh, merged) {
    const verified = {};
    for (const [date, keys] of byDate) {
      const row = JSON.stringify(fresh[date]);
      if (row && row === JSON.stringify(merged.days[date])) verified[date] = { row: hash(row), sources: [...keys] };
    }
    return { calendar, verified };
  }
  return { record, history, proof };
}

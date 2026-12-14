// 覆盖度只描述已经观察到的记录，不能由缺少日志推断某天没有使用。
// 每种工具、每个维度只输出十二个月的状态，不携带来源、文件或额外日期。
export const dimensions = ['tokens', 'turns', 'hours', 'plans', 'dispatches'];

export const isCount = n => Number.isSafeInteger(n) && n >= 0;

export function completeClock(hours, turns) {
  return Array.isArray(hours) && hours.length === 24 && hours.every(isCount) &&
    hours.reduce((sum, n) => sum + n, 0) === turns;
}

// 旧版统计缓存的零轮次、零派单等是占位值。逐日核对钟点，防止两个错账在月末抵消。
export function collectCoverage() {
  const months = Array.from({ length: 12 }, () => []);
  function add(index, row, field) {
    const details = row.source !== 'stats';
    const turns = details && isCount(row[field]);
    const hours = turns && completeClock(row.hours, row[field]);
    months[index].push({
      turns, hours,
      tokens: Number.isFinite(row.tokens) && row.tokens >= 0,
      plans: details && typeof row.plan === 'boolean',
      dispatches: details && isCount(row.dispatches),
    });
    return hours;
  }
  function finish() {
    return Object.fromEntries(dimensions.map(key => [key, months.map(rows => {
      const count = rows.filter(row => row[key]).length;
      return !count ? 'unknown' : count === rows.length ? 'complete' : 'partial';
    })]));
  }
  return { add, finish };
}

// 没有该工具记录的月份不影响另一款工具的完整度。
export function monthlyCoverage(coverage, ids, index, key) {
  const states = ids.map(id => coverage[id]?.[key]?.[index]);
  if (!states.length || states.every(s => !s || s === 'unknown')) return 'unknown';
  return states.every(s => s === 'complete') ? 'complete' : 'partial';
}

// 年册只带走所选年份的事实。原始账本、工具哈希、身份与整段历史都留在采集端。
import { BRANDS } from '../brands/index.js';
import claude from '../brands/claude-code/brand.js';
import codex from '../brands/codex/brand.js';
import { computeProgress as claudeProgress } from './claude-code-metrics.js';
import { computeProgress as codexProgress } from './codex-metrics.js';
import { today } from './calendar.js';
import { tierIndexFor } from './tiers.js';

const rules = {
  [claude.id]: { turns: 'humanTurns', compute: claudeProgress },
  [codex.id]: { turns: 'turns', compute: codexProgress },
};
const count = (n) => Number.isSafeInteger(n) && n > 0 ? n : 0;

function validDate(date) {
  if (typeof date !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().startsWith(date);
}

// 旧版账本可能缺少数组。过滤损坏的计数，避免字符串在徽章规则里被当成真值或参与拼接。
function dayMetrics(row) {
  const clean = {};
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === 'boolean' || (Number.isFinite(value) && value >= 0)) clean[key] = value;
  }
  clean.models = Array.isArray(row.models) ? row.models : [];
  clean.mcp = Array.isArray(row.mcp) ? row.mcp : [];
  clean.hours = Array.isArray(row.hours) && row.hours.length === 24 && row.hours.every((n) => count(n) === n)
    ? row.hours : Array(24).fill(0);
  return clean;
}

// 只认实际可见的活动。历史缓存可能只留了会话或工具调用次数，不能用它们补出对话轮次。
function dayPair(row, turns) {
  const tokens = Number.isFinite(row.tokens) ? count(Math.round(row.tokens)) : 0;
  const n = count(row[turns]);
  if (tokens || n) return [tokens, n];
  if ([row.sessions, row.toolCalls, row.threads, row.patches, row.dispatches, row.compactions].some(count) ||
      row.plan === true || row.hooks === true || row.spawn === true || row.review === true) return [0, 0];
  return null;
}

// 截止年末重跑既有规则，跨年升级不会抹掉旧章。无日期的模型集合无法归年，不用于追认。
// 仅传复现章面所需的档位门槛和日期，避免泄露此前所有年份的累计量。
function annualBadges(history, badges, compute, prefix, end) {
  const raw = compute(history, badges, end);
  const progress = {};
  for (const { id, tiers } of badges) {
    const { earnedAt, value } = raw[id];
    if (!validDate(earnedAt) || !earnedAt.startsWith(prefix) || earnedAt > end) continue;
    if (tiers) {
      const tier = tiers[tierIndexFor(tiers, value)];
      if (tier) progress[id] = { value: tier.threshold, earnedAt };
    } else {
      progress[id] = { unlocked: true, earnedAt };
    }
  }
  return progress;
}

/** 本机按工具存放的账本 → 单年画册。年份省略时选最近有记录的一年，空档返回 null。 */
export function buildYearbook(ledgers, requestedYear, asOf = today()) {
  const series = [];
  let latest = 0;
  const endOfYear = requestedYear == null ? asOf : requestedYear + '-12-31';
  const end = asOf < endOfYear ? asOf : endOfYear;
  for (const { brand, badges } of BRANDS) {
    const source = ledgers?.[brand.id];
    if (!source?.days) continue;
    const { turns, compute } = rules[brand.id];
    const history = { days: {}, firstSeen: validDate(source.firstSeen) && source.firstSeen <= end ? source.firstSeen : null };
    const rows = [];
    for (const date of Object.keys(source.days).sort()) {
      if (!source.days[date] || !validDate(date) || date > end) continue;
      const row = dayMetrics(source.days[date]);
      history.days[date] = row;
      const pair = dayPair(row, turns);
      if (!pair) continue;
      latest = Math.max(latest, Number(date.slice(0, 4)));
      rows.push({ date, row, pair });
    }
    series.push({ id: brand.id, history, badges, compute, rows });
  }

  const year = Number(requestedYear ?? latest);
  const prefix = year + '-';
  const cutoff = end < prefix + '12-31' ? end : prefix + '12-31';
  const tools = {};
  const hours = Array.from({ length: 12 }, () => Array(24).fill(0));
  const dispatches = Array(12).fill(0);
  const plans = Array(12).fill(0);
  const planned = new Set();
  for (const { id, history, badges, compute, rows } of series) {
    const daily = {};
    for (const { date, row, pair } of rows) {
      if (!date.startsWith(prefix)) continue;
      daily[date] = pair;
      const m = Number(date.slice(5, 7)) - 1;
      row.hours.forEach((n, h) => { hours[m][h] += n; });
      dispatches[m] += count(row.dispatches);
      if (row.plan === true && !planned.has(date)) {
        planned.add(date);
        plans[m]++;
      }
    }
    if (!Object.keys(daily).length) continue;
    tools[id] = { daily, progress: annualBadges(history, badges, compute, prefix, cutoff) };
  }
  return Object.keys(tools).length ? { year, tools, hours, dispatches, plans } : null;
}

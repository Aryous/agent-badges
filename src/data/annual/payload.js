// 年册只带走所选年份的事实。原始账本、工具哈希、身份与整段历史都留在采集端。
import { BRANDS } from '../../brands/index.js';
import claude from '../../brands/claude-code/brand.js';
import codex from '../../brands/codex/brand.js';
import { computeProgress as claudeProgress } from '../claude-code-metrics.js';
import { computeProgress as codexProgress } from '../codex-metrics.js';
import { today } from '../calendar.js';
import { validDate } from './calendar.js';
import { annualBadges } from './achievements.js';
import { collectCoverage, completeClock } from './coverage.js';

export const annualRules = {
  [claude.id]: { turns: 'humanTurns', compute: claudeProgress },
  [codex.id]: { turns: 'turns', compute: codexProgress },
};
const count = (n) => Number.isSafeInteger(n) && n > 0 ? n : 0;

// 旧版账本可能缺少数组。过滤损坏的计数，避免字符串在徽章规则里被当成真值或参与拼接。
function dayMetrics(row, turns) {
  const clean = {};
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === 'boolean' || (Number.isFinite(value) && value >= 0)) clean[key] = value;
  }
  clean.models = Array.isArray(row.models) ? row.models : [];
  clean.mcp = Array.isArray(row.mcp) ? row.mcp : [];
  // 徽章与画面共用逐日时段校验，错位的小时记录也不能解锁夜猫子等徽章。
  clean.hours = row.source !== 'stats' && completeClock(row.hours, row[turns]) ? row.hours : Array(24).fill(0);
  return clean;
}

// 只认实际可见的活动。历史缓存可能只留了会话或工具调用次数，不能用它们补出对话轮次。
function dayPair(row, turns) {
  const tokens = Number.isFinite(row.tokens) ? count(Math.round(row.tokens)) : 0;
  const n = count(row[turns]);
  if (tokens || n) return [tokens, n];
  const activity = [row.sessions, row.toolCalls, row.threads, row.patches, row.dispatches, row.compactions,
    row.webCalls, row.editCalls, row.skillCalls, row.bashCalls, row.activeMin, row.longestSessionMin];
  if (activity.some(count) || [row.plan, row.hooks, row.spawn, row.review, row.autopilot].includes(true)) return [0, 0];
  return null;
}

/** 本机按工具存放的账本 → 单年画册。年份省略时选最近有记录的一年，空档返回 null。 */
export function annualPayload(ledgers, requestedYear, asOf = today()) {
  if (!validDate(asOf) || (requestedYear != null && !/^[1-9]\d{3}$/.test(requestedYear))) return null;
  const series = [];
  let latest = 0;
  const endOfYear = requestedYear == null ? asOf : requestedYear + '-12-31';
  const end = asOf < endOfYear ? asOf : endOfYear;
  for (const { brand, badges } of BRANDS) {
    const source = ledgers?.[brand.id];
    if (!source?.days) continue;
    const { turns, compute } = annualRules[brand.id];
    const history = { days: {}, firstSeen: validDate(source.firstSeen) && source.firstSeen <= end ? source.firstSeen : null };
    const rows = [];
    for (const date of Object.keys(source.days).sort()) {
      const raw = source.days[date];
      if (!raw || typeof raw !== 'object' || Array.isArray(raw) || !validDate(date) || date > end) continue;
      const row = dayMetrics(raw, turns);
      history.days[date] = row;
      const pair = dayPair(row, turns);
      if (!pair) continue;
      latest = Math.max(latest, Number(date.slice(0, 4)));
      rows.push({ date, row, raw, pair });
    }
    series.push({ id: brand.id, history, badges, compute, rows });
  }

  const year = Number(requestedYear ?? latest);
  const prefix = year + '-';
  const cutoff = end < prefix + '12-31' ? end : prefix + '12-31';
  const tools = {}, coverage = {};
  const hours = Array.from({ length: 12 }, () => Array(24).fill(0));
  const dispatches = Array(12).fill(0);
  const plans = Array(12).fill(0);
  const planned = new Set();
  for (const { id, history, badges, compute, rows } of series) {
    const daily = {};
    const metrics = collectCoverage();
    for (const { date, row, raw, pair } of rows) {
      if (!date.startsWith(prefix)) continue;
      daily[date] = pair;
      const m = Number(date.slice(5, 7)) - 1;
      if (metrics.add(m, raw, annualRules[id].turns)) row.hours.forEach((n, h) => { hours[m][h] += n; });
      dispatches[m] += count(row.dispatches);
      if (row.plan === true && !planned.has(date)) {
        planned.add(date);
        plans[m]++;
      }
    }
    if (!Object.keys(daily).length) continue;
    coverage[id] = metrics.finish();
    tools[id] = { daily, progress: annualBadges(history, badges, compute, prefix, cutoff) };
  }
  return Object.keys(tools).length ? { schemaVersion: 1, year, cutoff, tools, hours, dispatches, plans, coverage } : null;
}

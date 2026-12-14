// Codex 使用统计：从本地会话记录和会话索引库里提取「可观测的元数据」，算出每枚徽章的进度。
//
// 隐私边界（重要）：
//   - 会话记录（rollout）每行只取：记录类型、时间戳、工具名（只认白名单里的几个，其余记为 other）、
//     Token 计数、模型名（立即哈希）、推理强度和审批策略的取值、上下文压缩事件。
//   - 会话索引库只读这些列：创建时间、来源、会话类型、模型、推理强度、审批策略。
//     来源列里的子代理昵称、父会话 id 只用于分类，当场丢弃。
//   - 对话正文、命令参数、命令输出、标题、首条消息、路径、git 信息、账号 id 一律不读。
//   - 输出（账本 + 进度）只包含数字、日期和哈希。

import brand from '../brands/codex/brand.js';
import {
  applySessionSegments,
  birthdayRule,
  COMMON_RULES,
  createComputeProgress,
  cumulative,
  distinctOver,
  IDLE_GAP_MS,
  localDate,
  once,
  segmentsOf,
  tierOf,
} from './metrics-common.js';

const TOOL_ALLOWLIST = new Set(['apply_patch', 'update_plan', 'spawn_agent']);
const HIGH_EFFORT = new Set(['xhigh', 'ultra']);
const USER_ORIGINS = new Set(['vscode', 'cli', 'exec']);
const num = (v) => (Number.isFinite(v) ? v : 0);

/** 会话来源 → 类别：vscode / cli / exec / subagent / other。原始值（可能含子代理昵称）不保留。 */
export function originKind(source) {
  if (typeof source === 'string') {
    if (USER_ORIGINS.has(source)) return source;
    if (source.startsWith('{')) {
      try {
        return originKind(JSON.parse(source));
      } catch {
        return 'other';
      }
    }
    return 'other';
  }
  if (source && typeof source === 'object' && 'subagent' in source) return 'subagent';
  return 'other';
}

const USAGE_FIELDS = ['input_tokens', 'cached_input_tokens', 'cache_write_input_tokens', 'output_tokens', 'reasoning_output_tokens', 'total_tokens'];
/** 行业通用口径（与 ccusage、CC Switch 一致）：Codex 的 input_tokens 已含缓存命中，推理计在 output_tokens 里。 */
const usageTokens = (u) => num(u.input_tokens) + num(u.output_tokens);

const isReviewModel = (m) => typeof m === 'string' && m.includes('review');

/**
 * 会话记录（rollout-*.jsonl）的一行 → 白名单事实（null 表示对统计没用）。
 * hash：调用方传入的哈希函数（采集时是 src/collect/common.js 的 hash）。
 */
export function extractRolloutFacts(rec, { hash }) {
  if (!rec || typeof rec !== 'object') return null;
  const t = typeof rec.timestamp === 'string' ? Date.parse(rec.timestamp) : NaN;
  const ts = Number.isFinite(t) ? t : null;
  const p = rec.payload ?? {};

  switch (rec.type) {
    case 'session_meta':
      return { ts, kind: 'session', origin: originKind(p.source) };
    case 'turn_context': {
      const review = isReviewModel(p.model);
      return {
        ts,
        kind: 'context',
        review,
        model: !review && typeof p.model === 'string' ? hash(p.model) : null,
        highEffort: HIGH_EFFORT.has(p.effort),
        fullAuto: p.approval_policy === 'never',
      };
    }
    case 'event_msg':
      if (p.type === 'task_started') return { ts, kind: 'task' };
      // 旧版 Codex 没有 token_usage_record，用量只在 token_count 里：取这次的 last。
      // 「本次用量 + 累计值」做指纹：同一次用量的重复播报、分叉 / 子代理会话开头复制的父会话记录，
      // 指纹都和原来那条一样，汇总时跨会话去重
      if (p.type === 'token_count' && p.info && typeof p.info === 'object') {
        const last = p.info.last_token_usage ?? {};
        const total = p.info.total_token_usage ?? {};
        const sig = (u) => USAGE_FIELDS.map((k) => num(u[k])).join('/');
        return { ts, kind: 'usage-stream', tokens: usageTokens(last), total: sig(total), key: hash(`${sig(total)}|${sig(last)}`) };
      }
      return null;
    case 'response_item':
      if (p.type === 'function_call' || p.type === 'custom_tool_call') {
        return { ts, kind: 'tool', name: TOOL_ALLOWLIST.has(p.name) ? p.name : 'other' };
      }
      return null;
    case 'token_usage_record': {
      const u = p.usage ?? {};
      return {
        ts,
        kind: 'usage',
        id: typeof p.response_id === 'string' && p.response_id ? hash('usage:' + p.response_id) : null,
        tokens: usageTokens(u),
      };
    }
    case 'compacted':
      return { ts, kind: 'compact' };
    default:
      return null;
  }
}

/**
 * 会话索引库（state_*.sqlite 的 threads 表，只含白名单列）的一行 → 事实。
 * hash：调用方传入的哈希函数（采集时是 src/collect/common.js 的 hash）。
 */
export function extractThreadFacts(row, { hash }) {
  const ts = num(row.created_at_ms) || null;
  if (!ts) return null;
  const origin = originKind(row.source);
  const review = row.thread_source === 'guardian_review' || isReviewModel(row.model);
  let spawned = false;
  if (origin === 'subagent' && typeof row.source === 'string') spawned = row.source.includes('"thread_spawn"');
  return {
    ts,
    origin,
    review,
    spawned,
    model: !review && typeof row.model === 'string' ? hash(row.model) : null,
    highEffort: HIGH_EFFORT.has(row.reasoning_effort),
    fullAuto: USER_ORIGINS.has(origin) && row.approval_mode === 'never',
  };
}

const emptyDay = () => ({
  threads: 0,
  turns: 0,
  tokens: 0,
  patches: 0,
  compactions: 0,
  longestSessionMin: 0,
  hours: Array(24).fill(0),
  spawn: false,
  plan: false,
  highEffort: false,
  fullAuto: false,
  review: false,
  vscode: false,
  models: [],
  // 0.5 新增
  dispatches: 0,
  activeMin: 0,
  maxParallel: 0,
  midnight: false,
});

/**
 * 按天汇总会话记录和会话索引库的事实。
 * @param {object[][]} sessions  每个会话记录文件的事实数组
 * @param {object[]}   threads   会话索引库的事实数组
 * @param {object} [opts]
 * @param {Array}  [opts.streamsOut]  传入时，有指纹的新旧用量不直接计入，而是以 [指纹, 日期, Token] 放进这里，
 *   由调用方合并所有文件后用 applyStreams 统一去重（采集时按文件缓存，跨文件去重只能放到最后做）
 * @param {Array}  [opts.segsOut]  传入时，自己发起的会话的活动段放进这里，由调用方合并所有文件后用
 *   applySessionSegments 统一计算协作时长、多线并行、跨日夜战（这三项要跨会话一起算）
 */
export function aggregateDays(sessions, threads, { streamsOut = null, segsOut = null } = {}) {
  const days = {};
  const day = (ts) => (days[localDate(ts)] ??= emptyDay());
  const seenUsage = new Set();
  const seenStreams = new Set();
  const allSegs = segsOut ?? [];

  for (const facts of sessions) {
    const sorted = facts.filter((f) => f && f.ts !== null).sort((a, b) => a.ts - b.ts);
    const origin = sorted.find((f) => f.kind === 'session')?.origin ?? 'other';
    const human = USER_ORIGINS.has(origin);
    // 旧会话可以在升级后继续写入。首个新版用量日之前保留旧播报；
    // 切换当天及以后只信响应记录，避免新旧双播，跨午夜的重播也不再计入。
    const firstRecord = sorted.find((f) => f.kind === 'usage');
    const switchDay = firstRecord && localDate(firstRecord.ts);
    let lastTotal = null;
    let last = null;
    let activeMs = 0;
    if (human && sorted.length) allSegs.push(segmentsOf(sorted.map((f) => f.ts)));
    for (const f of sorted) {
      const d = day(f.ts);
      if (human && last !== null) {
        const gap = f.ts - last;
        if (gap > 0 && gap < IDLE_GAP_MS) activeMs += gap;
        const min = Math.round(activeMs / 60000);
        if (min > d.longestSessionMin) d.longestSessionMin = min;
      }
      last = f.ts;

      if (f.kind === 'task' && human) {
        d.turns += 1;
        d.hours[new Date(f.ts).getHours()] += 1;
      }
      if (f.kind === 'usage') {
        if (f.id && seenUsage.has(f.id)) continue;
        if (f.id) seenUsage.add(f.id);
        if (streamsOut && f.id) streamsOut.push([f.id, localDate(f.ts), f.tokens]);
        else d.tokens += f.tokens;
      }
      if (f.kind === 'usage-stream' && (!switchDay || localDate(f.ts) < switchDay) && f.total !== lastTotal) {
        lastTotal = f.total;
        if (streamsOut) streamsOut.push([f.key, localDate(f.ts), f.tokens]);
        else if (!seenStreams.has(f.key)) {
          seenStreams.add(f.key);
          d.tokens += f.tokens;
        }
      }
      if (f.kind === 'tool') {
        if (f.name === 'apply_patch') d.patches += 1;
        if (f.name === 'update_plan') d.plan = true;
        if (f.name === 'spawn_agent') {
          d.spawn = true;
          // 子代理再派出去的不算，只算自己发起的会话派出的
          if (human) d.dispatches += 1;
        }
      }
      if (f.kind === 'compact') d.compactions += 1;
      if (f.kind === 'context') {
        if (f.review) d.review = true;
        if (human && f.highEffort) d.highEffort = true;
        if (human && f.fullAuto) d.fullAuto = true;
        if (f.model && !d.models.includes(f.model)) d.models.push(f.model);
      }
      if (f.kind === 'session' && origin === 'vscode') d.vscode = true;
    }
  }

  for (const t of threads) {
    if (!t) continue;
    const d = day(t.ts);
    if (USER_ORIGINS.has(t.origin)) d.threads += 1;
    if (t.origin === 'vscode') d.vscode = true;
    if (t.review) d.review = true;
    if (t.spawned) d.spawn = true;
    if (t.highEffort && t.origin !== 'subagent') d.highEffort = true;
    if (t.fullAuto) d.fullAuto = true;
    if (t.model && !d.models.includes(t.model)) d.models.push(t.model);
  }
  if (!segsOut && allSegs.length) applySessionSegments(days, allSegs, emptyDay);
  return days;
}

/** 把各文件交出来的活动段统一计入（就地修改 days）。 */
export function applyCodexSegments(days, segs) {
  return applySessionSegments(days, segs, emptyDay);
}

/** 把 aggregateDays 交出来的用量按指纹去重后计入（就地修改 days）。 */
export function applyStreams(days, streams) {
  // 归档目录可能先被遍历。复制到分叉会话的记录仍归最早的那一天。
  const first = new Map();
  for (const item of streams) {
    const [key, date] = item;
    if (!first.has(key) || date < first.get(key)[1]) first.set(key, item);
  }
  for (const [, date, tokens] of first.values()) (days[date] ??= emptyDay()).tokens += tokens;
  return days;
}

/**
 * 合并两份按天汇总（用于把各个会话文件的缓存结果加起来）：
 * 计数相加，标记取或，最长会话取最大，模型取并集。
 */
export function mergeDays(a, b) {
  return addDaysInto(structuredClone(a), b);
}

/** 每个文件累加到本轮私有结果，避免在每次遍历时复制全部历史。 */
export function addDaysInto(out, b) {
  for (const [date, d] of Object.entries(b)) {
    const t = (out[date] ??= emptyDay());
    for (const k of ['threads', 'turns', 'tokens', 'patches', 'compactions', 'dispatches', 'activeMin']) t[k] += d[k] ?? 0;
    for (const k of ['spawn', 'plan', 'highEffort', 'fullAuto', 'review', 'vscode', 'midnight']) t[k] ||= d[k] ?? false;
    t.longestSessionMin = Math.max(t.longestSessionMin, d.longestSessionMin);
    t.maxParallel = Math.max(t.maxParallel, d.maxParallel ?? 0);
    d.hours.forEach((h, i) => (t.hours[i] += h));
    for (const m of d.models) if (!t.models.includes(m)) t.models.push(m);
  }
  return out;
}

/** 索引库与会话记录会分别清理。索引里的线程不能抹掉以前的对话与用量。 */
export function mergeLedger(ledger, freshDays, usageDates = new Set()) {
  const days = { ...(ledger?.days ?? {}) };
  for (const [date, d] of Object.entries(freshDays)) {
    const old = days[date];
    if (!old) {
      days[date] = d;
      continue;
    }
    const merged = { ...d };
    // 按来源成组选择，不跨快照累加。完整重扫的 Token 即使变少也应采用（如修正过重复计数）。
    if (old.turns > d.turns) {
      for (const key of ['turns', 'hours', 'longestSessionMin', 'activeMin', 'maxParallel']) {
        if (old[key] !== undefined) merged[key] = old[key];
      }
      if (d.tokens && old.tokens > d.tokens) merged.tokens = old.tokens;
    }
    // 已经看到用量记录但跨文件去重后为零，旧账本中的重复副本不能再被补回来。
    if (!d.tokens && old.tokens && !usageDates.has(date)) merged.tokens = old.tokens;
    for (const key of ['threads', 'patches', 'compactions', 'dispatches']) {
      if (!d[key] && old[key]) merged[key] = old[key];
    }
    for (const key of ['spawn', 'plan', 'highEffort', 'fullAuto', 'review', 'vscode', 'midnight']) {
      if (old[key] === true) merged[key] = true;
    }
    merged.models = [...new Set([...(old.models ?? []), ...d.models])];
    days[date] = merged;
  }
  const firstSeen = [ledger?.firstSeen, Object.keys(days).sort()[0]].filter(Boolean).sort()[0] ?? null;
  return { version: 1, firstSeen, days };
}

// ---------- 账本 → 徽章进度 ----------

/** 活跃日：有对话线程、轮次或补丁。 */
const isActive = (d) => d.threads > 0 || d.turns > 0 || d.patches > 0;

/**
 * 每枚徽章一条规则，键是徽章 id。门槛一律从徽章配置读（criteria.target / tiers），这里不写数字。
 * 两个品牌相同的规则在 metrics-common.js 的 COMMON_RULES 里（含 tokens、active-hours、dispatches、连续天数、节日等）；
 * 这里只写 Codex 独有的，或口径与 Claude Code 不同的。
 * 新增徽章：在这里（或两边都有就在 COMMON_RULES）加一条；tests/contracts.test.js 会检查规则和徽章一一对应、门槛跟随配置。
 */
export const RULES = {
  ...COMMON_RULES,
  'tool-birthday': birthdayRule(brand.launchDate),

  // 里程碑
  'first-thread': (c) => once(c.first((d) => d.threads > 0) ?? c.dates[0] ?? null),
  threads: tierOf('threads'),
  patches: tierOf('patches'),

  // 连续与习惯
  'productive-day': (c, b) => c.peak('threads', b.criteria.target),

  // 功能探索（这几项也看非活跃日，例如只有子代理或审查记录的日子）
  'multi-agent': (c) => once(c.firstAll((d) => d.spawn)),
  'plan-tracker': (c) => once(c.firstAll((d) => d.plan)),
  'deep-thinker': (c) => once(c.firstAll((d) => d.highEffort)),
  'full-auto': (c) => once(c.firstAll((d) => d.fullAuto)),
  reviewer: (c) => once(c.firstAll((d) => d.review)),
  'ide-buddy': (c) => once(c.firstAll((d) => d.vscode)),

  // 限定与彩蛋
  'model-collector': (c, { criteria: { target: t } }) => {
    const { size, reached } = distinctOver(c.all, c.days, 'models', t);
    return once(reached, Math.min(size, t), t);
  },
  compactor: (c, { criteria: { target: t } }) => {
    const s = cumulative(c.all, c.days, 'compactions');
    return once(s.reachedOn(t), Math.min(s.value, t), t);
  },
};

/**
 * @param {object} ledger   mergeLedger 的结果
 * @param {object[]} badges 徽章配置（规则从这里读门槛）
 * @param {string} today    YYYY-MM-DD
 * @returns {object} 原始进度（交给 normalizeProgress）
 */
export const computeProgress = createComputeProgress(RULES, isActive, 'src/data/codex-metrics.js');

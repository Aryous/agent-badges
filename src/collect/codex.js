// 采集本机 Codex 使用统计。
//
// 只读取两类数据（其余一律不打开）：
//   <CODEX_HOME 或 ~/.codex>/{sessions,archived_sessions}/**/rollout-*.jsonl(.zst)   会话记录（含已归档），每行只取白名单元数据
//   <CODEX_HOME 或 ~/.codex>/state_<N>.sqlite 的 threads 表      只读方式打开，只 SELECT 六个白名单列
// 明确不读：auth.json、config.toml、*.env、history.jsonl、transcription-history.jsonl、
//           thread_history*.sqlite、logs*.sqlite、memories*、shell_snapshots、chatgpt-meetings 等，
//           以及 threads 表的 title / first_user_message / preview / cwd / git_* / 账号 id 等列。
import { createReadStream, existsSync, readdirSync, statSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { createZstdDecompress } from 'node:zlib';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { createHash } from 'node:crypto';
import badges from '../brands/codex/index.js';
import { addDaysInto, aggregateDays, applyCodexSegments, applyStreams, computeProgress, extractRolloutFacts, extractThreadFacts, mergeLedger } from '../data/codex-metrics.js';
import { localDate } from '../data/metrics-common.js';
import { calendarKey, calendarReplay } from './calendar.js';
import { commitBrand, dataHome, hash, progressInput, readCache, readLedger } from './common.js';

export const BRAND_ID = 'codex';
/** 账本里「对话轮数」的字段名。 */
export const TURNS_FIELD = 'turns';
const THREAD_COLUMNS = ['created_at_ms', 'source', 'thread_source', 'model', 'reasoning_effort', 'approval_mode'];

export function sourceDir(env = process.env) {
  return env.CODEX_HOME ?? join(homedir(), '.codex');
}

function rolloutFiles(dir) {
  const out = [];
  const walk = (d) => {
    if (!existsSync(d)) return;
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/^rollout-.*\.jsonl(\.zst)?$/.test(name)) out.push(p);
    }
  };
  walk(join(dir, 'sessions'));
  walk(join(dir, 'archived_sessions'));
  return out;
}

/**
 * 只有这几类记录对统计有用。它们的类型标记都在行首附近，
 * 先用字符串粗筛，正文、命令输出这类大行连 JSON 解析都不做。
 */
const WANTED = ['"session_meta"', '"turn_context"', '"task_started"', '"function_call"', '"custom_tool_call"', '"token_usage_record"', '"token_count"', '"compacted"'];
const wanted = (line) => {
  const head = line.slice(0, 400);
  return WANTED.some((w) => head.includes(w));
};

// 逐块解压，以行尾为界。遇到长命令输出时只读行首就能丢弃其余内容。
async function factsOf(file) {
  const facts = [];
  const fingerprint = createHash('sha256');
  let identified = false;
  const transforms = file.endsWith('.zst') ? [createZstdDecompress()] : [];
  function parse(line) {
    if (!wanted(line)) return;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      // 跳过尚未写完的行。
      return;
    }
    const fact = extractRolloutFacts(record, { hash });
    if (fact) {
      facts.push(fact);
      // 仅用白名单事实建立副本指纹，不哈希整行原文。响应指纹能识别改名后的副本。
      if (fact.kind === 'usage' && fact.id) identified = true;
      fingerprint.update(JSON.stringify(fact));
    }
  }
  await pipeline(createReadStream(file), ...transforms, async (input) => {
    input.setEncoding('utf8');
    let line = '';
    let skip = false;
    for await (const chunk of input) {
      let start = 0;
      for (let i = chunk.indexOf('\n'); i !== -1; i = chunk.indexOf('\n', start)) {
        if (!skip) parse(line + chunk.slice(start, i));
        line = '';
        skip = false;
        start = i + 1;
      }
      if (!skip) {
        line += chunk.slice(start);
        if (line.length >= 400 && !wanted(line)) {
          skip = true;
          line = '';
        }
      }
    }
    if (line) parse(line);
  });
  // 旧会话没有响应编号时还要求原文件名相同，避免误合并同时启动的不同会话。
  if (!identified) fingerprint.update(hash(basename(file, '.zst')));
  return { facts, fingerprint: fingerprint.digest('hex') };
}

/**
 * 会话索引库。Codex 升级后文件名里的版本号会变（state_5 → state_6），取最新的一个；
 * 表或列对不上时不报错，只返回提示，靠会话记录继续统计。
 */
async function threadRows(dir) {
  const dbs = existsSync(dir)
    ? readdirSync(dir)
        .map((n) => /^state_(\d+)\.sqlite$/.exec(n))
        .filter(Boolean)
        .sort((a, b) => Number(b[1]) - Number(a[1]))
    : [];
  if (!dbs.length) return { rows: [], note: null };
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(join(dir, dbs[0][0]), { readOnly: true });
  try {
    const cols = new Set(db.prepare('PRAGMA table_info(threads)').all().map((c) => c.name));
    const missing = THREAD_COLUMNS.filter((c) => !cols.has(c));
    if (missing.length) return { rows: [], note: `${dbs[0][0]} 的结构与预期不同（缺少 ${missing.join(', ')}），已只用会话记录统计` };
    const rows = db.prepare(`SELECT ${THREAD_COLUMNS.join(', ')} FROM threads`).all();
    return { rows: rows.map((r) => extractThreadFacts(r, { hash })), note: null };
  } finally {
    db.close();
  }
}

/**
 * 统计口径变了就加一，旧缓存作废、所有会话记录重新解析。
 * 2：认出旧版 token_count 用量。3：行业通用口径（含缓存命中）；旧版用量跨文件去重。
 * 4：缓存会话活动段（协作时长、多线并行、跨日夜战）和子代理派遣次数。
 * 5：新旧用量统一跨文件去重，按本地时区识别缓存。
 * 6：保留升级前的旧用量日，合并归档副本中的轮次与工具调用。
 */
const CACHE_VERSION = 6;

/**
 * 增量处理会话记录：会话结束后文件不再变化，每个文件只解析一次，
 * 把它按天汇总的数字缓存起来（键是路径的哈希，不存路径本身）。
 * 大小或修改时间变了才重新解析。
 */
async function rolloutDays(files, cache, replay, onProgress) {
  const compatible = cache?.version === CACHE_VERSION && cache.calendar === calendarKey();
  const old = compatible ? cache.files ?? {} : {};
  const next = {};
  const days = {};
  const allSegs = []; // 自己发起的会话的活动段：协作时长等要跨会话一起算
  const allStreams = []; // 分叉和子代理可能复制历史用量，跨文件统一去重
  const seen = new Set();
  let parsed = 0;
  let facts = 0;
  for (const [i, file] of files.entries()) {
    const { size, mtimeMs } = statSync(file);
    const key = hash(file);
    let entry = old[key];
    if (!entry?.days || !entry.fingerprint || !Array.isArray(entry.streams) || !Array.isArray(entry.segs) || entry.size !== size || entry.mtimeMs !== mtimeMs) {
      const { facts: f, fingerprint } = await factsOf(file);
      facts += f.length;
      parsed += 1;
      const streams = [];
      const segs = [];
      entry = { size, mtimeMs, fingerprint, days: aggregateDays([f], [], { streamsOut: streams, segsOut: segs }), streams, segs };
    }
    replay.record(hash(`${key}:${size}:${mtimeMs}`), Object.keys(entry.days));
    next[key] = entry;
    onProgress?.(i + 1, files.length);
    if (seen.has(entry.fingerprint)) continue;
    seen.add(entry.fingerprint);
    addDaysInto(days, entry.days);
    for (const item of entry.streams) allStreams.push(item);
    for (const item of entry.segs) allSegs.push(item);
  }
  applyStreams(days, allStreams);
  applyCodexSegments(days, allSegs);
  const usageDates = new Set(allStreams.map(([, date]) => date));
  return { days, parsed, facts, entries: next, usageDates };
}

export async function scan({ env = process.env, home = dataHome(env), asOf = localDate(Date.now()), onProgress } = {}) {
  const dir = sourceDir(env);
  if (!existsSync(dir)) return null;
  const previous = readLedger(join(home, `${BRAND_ID}.ledger.json`));
  const files = rolloutFiles(dir);
  const path = join(home, 'cache', `${BRAND_ID}-rollouts.json`);
  const prior = readCache(path);
  const replay = calendarReplay(previous, prior);
  const { days, parsed, facts, entries, usageDates } = await rolloutDays(files, prior, replay, onProgress);
  const { rows, note } = await threadRows(dir);
  for (const row of rows) if (row) replay.record(hash(JSON.stringify(row)), [localDate(row.ts)]);
  addDaysInto(days, aggregateDays([], rows));
  const ledger = mergeLedger(replay.history({ recalculate: prior?.version === 5 }), days, usageDates);
  const cache = { path, payload: { version: CACHE_VERSION, ...replay.proof(days, ledger), files: entries } };
  if (!files.length && !rows.length && !Object.keys(ledger.days).length) return null;
  const progress = computeProgress(progressInput(ledger), badges, asOf);
  return { brandId: BRAND_ID, files: files.length, parsed, threads: rows.length, facts, ledger, progress, note, cache };
}

export async function collect({ env = process.env, home = dataHome(env), now = Date.now(), onProgress } = {}) {
  return commitBrand(home, await scan({ env, home, asOf: localDate(now), onProgress }), TURNS_FIELD);
}

// 十五种合成经历走完年度裁剪、离线数据还原、取材与构图。最后五例还经过真实的本地读取。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zstdCompressSync } from 'node:zlib';
import { brandById } from '../src/brands/index.js';
import { readSnapshot } from '../src/collect/snapshot.js';
import { runYearbook } from '../src/cli/commands/year.js';
import { buildYearbook } from '../src/data/yearbook.js';
import { bindYear } from '../src/yearbook/afterglow/data.js';
import { daylight, terrain } from '../src/yearbook/alpine/terrain.js';
import { compose } from '../src/yearbook/stories.js';
import { readingOrder, CAPACITY, trayRange } from '../src/yearbook/traces/leaves.js';

vi.mock('../src/cli/paths.js', async original => ({
  ...await original(),
  get YEAR() { return join(process.env.AGENT_BADGES_HOME, 'template.html'); },
}));

const date = (m, d) => new Date(Date.UTC(2026, m - 1, d)).toISOString().slice(0, 10);
const dayRange = (start, count) => Array.from({ length: count }, (_, i) => date(5, start + i));
const month = days => Object.fromEntries(days.map(day => [day, { turns: 3, humanTurns: 3, tokens: 21 }]));
const chapterIds = story => story.works.map(w => w.kind);

function read(ledgers, year = 2026) {
  const payload = buildYearbook(ledgers, year, '2026-12-31');
  const book = bindYear(JSON.parse(JSON.stringify(payload)));
  const story = compose(book);
  const landscape = terrain(book, daylight(book.hours));
  expect(book.demo).toBe(false);
  expect(chapterIds(compose(book, true))).toEqual(chapterIds(story));
  expect(landscape.stars).toHaveLength(book.badges.length);
  expect(landscape.days.filter(Boolean)).toHaveLength(book.totals.observedDays);
  expect(landscape.peaks.every(n => n >= 0 && n <= 1)).toBe(true);
  for (const phone of [false, true]) {
    const order = readingOrder(phone, book.badges.length);
    expect(order.some(p => p.page === 6)).toBe(book.badges.length > 0);
    expect(order.at(-1).page).toBe(7);
  }
  return { book, story, landscape };
}

// 每月前二十一日，年中从晚上换到早晨。满盒样本额外包含跨月、限定日与工具成就。
function frequent(full = false) {
  const days = {};
  for (let m = 1; m <= 12; m++) {
    const count = full ? new Date(Date.UTC(2026, m, 0)).getUTCDate() : 21;
    for (let d = 1; d <= count; d++) {
      const hours = Array(24).fill(0);
      hours[m <= 6 ? 22 : 8] = 8;
      if (full) hours[3] = hours[5] = 1;
      const turns = full ? 10 : 8;
      days[date(m, d)] = {
        hours, turns, humanTurns: turns, threads: 5, sessions: 5, plan: d < 9, dispatches: d === 2 ? m : 0,
        ...(full && { tokens: 1e9, toolCalls: 3000, patches: 1000, webCalls: 200, editCalls: 200,
          bashCalls: 900, maxParallelAgents: 50, activeMin: 300, longestSessionMin: 300, midnight: true,
          maxParallel: 5, spawn: true, vscode: true, review: true, highEffort: true, fullAuto: true,
          hooks: true, autopilot: true, skillCalls: 300, compactions: 2, mcp: [String(m)], models: [String(m)] }),
      };
    }
  }
  return { 'claude-code': { days }, codex: { days } };
}

describe('年册体验矩阵', () => {
  it('01 双工具全年高频，完整七幅画版与十二个月份一一对应', () => {
    const { book, story, landscape } = read(frequent());
    expect(book.totals).toMatchObject({ conversationDays: 252, sharedDays: 252, turns: 4032 });
    expect(chapterIds(story)).toEqual(['light', 'week', 'bridges', 'rivers', 'blueprint', 'branch', 'constellations']);
    expect(book.plans).toEqual(Array(12).fill(8));
    expect(landscape.peaks.every(n => n > 0)).toBe(true);
  });

  it.each([
    ['02 Claude Code', 'claude-code', true, false],
    ['03 Codex', 'codex', false, true],
  ])('%s 单工具保留自己的颜色与日期', (_, id, hasA, hasB) => {
    const { book, story } = read({ [id]: { days: month(dayRange(1, 15)) } });
    expect(book).toMatchObject({ hasA, hasB, totals: { conversationDays: 15, sharedDays: 0 } });
    expect(chapterIds(story)).toEqual(['tide']);
  });

  it('04 双工具月份相同但日期交错，保留连续对话且不画合流', () => {
    const days = dayRange(1, 28);
    const { book, story } = read({
      codex: { days: month(days.filter((_, i) => i % 2)) },
      'claude-code': { days: month(days.filter((_, i) => !(i % 2))) },
    });
    expect(book.totals).toMatchObject({ conversationDays: 28, sharedDays: 0 });
    expect(chapterIds(story)).toContain('week');
    expect(chapterIds(story)).not.toContain('rivers');
  });

  it('05 一天也有风景，未补出跨日节奏', () => {
    const { book, story, landscape } = read({ codex: { days: month(dayRange(6, 1)) } });
    expect(book.first).toBe(book.last);
    expect(landscape.flow).toBe(0);
    expect(story.works).toHaveLength(0);
  });

  it('06 只有几周时，桥长仅取连续有对话的天数', () => {
    const { story } = read({ codex: { days: month([...dayRange(1, 10), ...dayRange(15, 7)]) } });
    expect(chapterIds(story)).toContain('bridges');
    expect(story.works.find(w => w.kind === 'bridges').runs.map(r => r.length)).toEqual([10, 7]);
  });

  it('07 历史用量无对话，潮汐和风景取真实用量，天色中性', () => {
    const days = Object.fromEntries(dayRange(1, 4).map((day, i) => [day, { tokens: (i + 1) ** 2 * 1e6 }]));
    const { book, story, landscape } = read({ codex: { days } });
    expect(book.totals).toMatchObject({ usageDays: 4, conversationDays: 0 });
    expect(chapterIds(story)).toEqual(['tide']);
    expect(landscape.days.filter(Boolean)).toEqual([0.25, 0.5, 0.75, 1]);
    expect(landscape.dawn).toBe(0.5);
  });

  it('08 旧章已在更早年份获得，当年有对话也不补空盒', () => {
    const { book, story } = read({ codex: { days: { '2024-05-01': { turns: 1 }, '2026-06-17': { turns: 2 } } } });
    expect(book.badges).toHaveLength(0);
    expect(story.memoryDay.date).toBe('2026-06-17');
    expect(story.works).toHaveLength(0);
  });

  it('09 满年多盘徽章在两种开本中既无空盘也无遗漏', () => {
    const { book, story } = read(frequent(true));
    const count = book.badges.length;
    expect(count).toBeGreaterThan(CAPACITY);
    expect(chapterIds(story).at(-1)).toBe('constellations');
    for (const phone of [false, true]) {
      const pieces = readingOrder(phone, count).filter(s => s.lid).flatMap(s => {
        const tray = book.badges.slice(...trayRange(count, s.tray));
        expect(tray.length).toBeGreaterThan(0);
        expect(tray.length).toBeLessThanOrEqual(CAPACITY);
        return tray;
      });
      expect(pieces).toEqual(book.badges);
    }
  });

  it('10 跨年升级在各自年份的星图与收藏盒中使用当时的级别', () => {
    const [first, second] = brandById('codex').badges.find(b => b.id === 'threads').tiers;
    const history = { codex: { days: {
      '2025-12-30': { threads: first.threshold },
      '2026-01-02': { threads: second.threshold - first.threshold },
    } } };
    for (const [year, tier] of [[2025, 0], [2026, 1]]) {
      const { book, story } = read(history, year);
      expect(book.badges.find(b => b.config.id === 'threads').progress.tier).toBe(tier);
      expect(story.memoryDay.date.startsWith(year + '-')).toBe(true);
      expect(story.works).toHaveLength(0);
    }
  });
});

describe('隔离目录里的历史、异常与入口保护', () => {
  let root;
  function fixture() {
    root = mkdtempSync(join(tmpdir(), 'traces-matrix-'));
    const home = join(root, '画册 目录');
    const env = { CLAUDE_CONFIG_DIR: join(root, 'cc'), CODEX_HOME: join(root, 'cx'), AGENT_BADGES_HOME: home };
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    mkdirSync(home);
    writeFileSync(join(home, 'template.html'), '<!doctype html><head></head><body></body>');
    return { home, env };
  }
  afterEach(() => {
    vi.unstubAllEnvs();
    if (root) rmSync(root, { recursive: true, force: true });
  });

  it('11 本地闰日深夜的对话不跨到三月，二月保留完整二十九天', async () => {
    const { env } = fixture();
    const project = join(env.CLAUDE_CONFIG_DIR, 'projects', 'p');
    mkdirSync(project, { recursive: true });
    const timestamp = new Date(2024, 1, 29, 23, 59).toISOString();
    writeFileSync(join(project, 's.jsonl'), JSON.stringify({ type: 'user', sessionId: 's', timestamp, message: { content: 'test' } }));
    const { ledgers } = await readSnapshot({ env, asOf: '2024-12-31' });
    const { book, story, landscape } = read(ledgers, 2024);
    expect(book.months[1].days).toHaveLength(29);
    expect(landscape.days).toHaveLength(366);
    expect(story.memoryDay.date).toBe('2024-02-29');
  });

  it('12 工具与日志均被移除，保留账本仍可恢复个人画册', async () => {
    const { home, env } = fixture();
    const days = month(dayRange(1, 6));
    writeFileSync(join(home, 'codex.ledger.json'), JSON.stringify({ days }));
    const { ledgers } = await readSnapshot({ env });
    const { book, story } = read(ledgers);
    expect(book.totals.conversationDays).toBe(6);
    expect(chapterIds(story)).toEqual(['tide']);
  });

  it('13 压缩分叉日志与主记录的同一响应用量只计一次', async () => {
    const { env } = fixture();
    const path = join(env.CODEX_HOME, 'sessions');
    mkdirSync(path, { recursive: true });
    const timestamp = new Date(2026, 4, 1, 9).toISOString();
    const usage = { type: 'token_usage_record', timestamp, payload: { response_id: 'synthetic', usage: { input_tokens: 75 } } };
    const log = source => Buffer.from([{ type: 'session_meta', timestamp, payload: { source } }, usage]
      .map(row => JSON.stringify(row)).join('\n'));
    writeFileSync(join(path, 'rollout-a.jsonl'), log('cli'));
    writeFileSync(join(path, 'rollout-b.jsonl.zst'), zstdCompressSync(log({ subagent: 'child' })));
    const { ledgers } = await readSnapshot({ env });
    const { book, story } = read(ledgers);
    expect(book.totals).toMatchObject({ usageDays: 1, tokens: 75 });
    expect(story.works).toHaveLength(0);
  });

  it('14 一款工具账本损坏，即使另一个工具可用也不输出残缺画册', async () => {
    const { home } = fixture();
    const file = join(home, 'codex.ledger.json');
    writeFileSync(file, '{bad');
    writeFileSync(join(home, 'claude-code.ledger.json'), JSON.stringify({ days: month(dayRange(1, 5)) }));
    await expect(runYearbook({ year: 2026, fromLedger: true })).rejects.toThrow('codex');
    expect(readFileSync(file, 'utf8')).toBe('{bad');
    expect(existsSync(join(home, 'yearbooks'))).toBe(false);
  });

  it('15 没有历史时不写文件，不跳转到示例', async () => {
    const { home } = fixture();
    await expect(runYearbook({ year: 2026 })).rejects.toThrow('year --sample');
    expect(existsSync(join(home, 'yearbooks'))).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { brandById } from '../src/brands/index.js';
import { COLLECTORS } from '../src/collect/index.js';
import { normalizeProgress } from '../src/data/normalize.js';
import { buildYearbook } from '../src/data/yearbook.js';

const hoursAt = (h, n) => Array.from({ length: 24 }, (_, i) => i === h ? n : 0);
const book = (ledgers, year) => buildYearbook(ledgers, year, '2026-12-31');

describe('年度事实与取材边界', () => {
  it('每个品牌按自己的轮数字段独立成册，缺少的工具不补默认值', () => {
    for (const { BRAND_ID: id, TURNS_FIELD: turns } of COLLECTORS) {
      const b = book({ [id]: { days: { '2026-05-02': { [turns]: 5, tokens: 30.7 } } } });
      expect(Object.keys(b.tools)).toEqual([id]);
      expect(b.tools[id].daily).toEqual({ '2026-05-02': [31, 5] });
    }
  });

  it('只有子代理用量没有用户发言时，仍可成册，不虚构新章', () => {
    const b = book({ codex: { days: { '2026-05-20': { tokens: 20 } } } });
    expect(b.tools.codex).toEqual({ daily: { '2026-05-20': [20, 0] }, progress: {} });
  });

  it('本年只有统计也可成册，无法还原的对话和时段不补造', () => {
    const b = book({
      'claude-code': { days: { '2026-03-05': { source: 'stats', sessions: 3, toolCalls: 7 } } },
      codex: { days: { '2025-04-12': { turns: 2 }, '2026-03-08': { tokens: 0, turns: 0 } } },
    });
    expect(b.year).toBe(2026);
    expect(Object.keys(b.tools)).toEqual(['claude-code']);
    expect(b.tools['claude-code'].daily).toEqual({ '2026-03-05': [0, 0] });
    expect(b.hours.flat().every(n => n === 0)).toBe(true);
  });

  it('保留闰日、排除假日期和空行，选年不越界也不回退到其他年份', () => {
    const ledgers = { codex: { days: {
      '2024-02-29': { turns: 2 },
      '2025-02-29': { turns: 4 },
      '2025-11-31': { turns: 3 },
      '2026-01-02': null,
      '2026-06-11': {},
      '2027-01-01': { turns: 5 },
    } } };
    expect(book(ledgers).year).toBe(2024);
    expect(book(ledgers, '2024').tools.codex.daily).toEqual({ '2024-02-29': [0, 2] });
    expect(book(ledgers, 2025)).toBeNull();
    expect(book(ledgers, 2026)).toBeNull();
    expect(book(ledgers, 2027)).toBeNull();
    expect(book({})).toBeNull();
  });

  it('按本地月份汇总时段和派单，两个工具同日出现的计划只算一天', () => {
    const b = book({
      'claude-code': { days: {
        '2025-12-31': { humanTurns: 8, plan: true, dispatches: 10, hours: hoursAt(22, 8) },
        '2026-01-01': { humanTurns: 2, plan: true, dispatches: 1, hours: hoursAt(22, 2) },
      } },
      codex: { days: {
        '2026-01-01': { turns: 3, plan: true, dispatches: 4, hours: hoursAt(22, 3) },
        '2026-01-02': { turns: 1, plan: true, hours: hoursAt(1, 1) },
        '2026-12-31': { turns: 1, hours: hoursAt(7, 1) },
      } },
    });
    expect(b.hours).toHaveLength(12);
    expect(b.hours[0][22]).toBe(5);
    expect(b.hours[0][1]).toBe(1);
    expect(b.hours[11]).toEqual(hoursAt(7, 1));
    expect(b.plans).toEqual([2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(b.dispatches).toEqual([5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('只传署有当年日期的章面所需字段，不把后续升级倒灌到旧画册', () => {
    const { badges } = brandById('codex');
    const [first, second, third] = badges.find(b => b.id === 'threads').tiers;
    const days = { '2024-12-31': { threads: first.threshold + 1 } };
    const ledgers = { codex: { days } };
    const initial = book(ledgers, 2024);
    days['2025-01-10'] = { threads: second.threshold - first.threshold - 1 };
    days['2025-01-20'] = { threads: third.threshold - second.threshold };
    days['2026-02-05'] = { threads: 1 };
    expect(book(ledgers, 2024)).toEqual(initial);
    expect(initial.tools.codex.progress.threads).toEqual({ value: first.threshold, earnedAt: '2024-12-31' });
    const progress = book(ledgers, 2025).tools.codex.progress;
    expect(progress.threads).toEqual({ value: third.threshold, earnedAt: '2025-01-20' });
    expect(normalizeProgress(progress, badges).threads).toMatchObject({ tier: 2, unlocked: true });
    expect(progress['first-thread']).toBeUndefined();
    expect(book(ledgers).tools.codex.progress.threads).toBeUndefined();
  });

  it('周年以出册日为上限，不提前铸章', () => {
    const ledgers = { codex: { days: { '2025-12-20': { turns: 1 }, '2026-01-20': { turns: 2 } } } };
    expect(buildYearbook(ledgers, 2026, '2026-06-01').tools.codex.progress.anniversary).toBeUndefined();
    expect(book(ledgers).tools.codex.progress.anniversary).toEqual({ unlocked: true, earnedAt: '2026-12-20' });
  });

  it('按白名单重建输出，不透传账本、哈希、未知工具、未定年模型、非数字或原话', () => {
    const secret = '</script>secret';
    const ledgers = {
      unknown: { days: { '2026-11-04': { turns: 30 } } },
      'claude-code': {
        identity: secret,
        firstSeen: '2025-12-31',
        undatedModels: [secret, 'x', 'y', 'z'],
        days: {
          '2025-12-31': { sessions: 1 },
          '2026-04-03': {
            humanTurns: 2, tokens: secret, hours: Array(24).fill(secret), dispatches: secret, plan: secret,
            mcp: [secret], models: [secret], path: secret, title: secret, prompt: secret,
          },
          [secret]: { humanTurns: 1 },
        },
      },
    };
    const b = book(ledgers);
    expect(Object.keys(b)).toEqual(['schemaVersion', 'year', 'cutoff', 'tools', 'hours', 'dispatches', 'plans', 'coverage']);
    expect(Object.keys(b.tools)).toEqual(['claude-code']);
    expect(b.tools['claude-code'].progress['model-collector']).toBeUndefined();
    expect(b.tools['claude-code'].progress['plan-mode']).toBeUndefined();
    expect(JSON.stringify(b)).not.toContain(secret);
    expect(JSON.stringify(b)).not.toContain('2025-12-31');
  });
});

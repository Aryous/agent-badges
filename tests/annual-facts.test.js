import { describe, expect, it } from 'vitest';
import { BRANDS } from '../src/brands/index.js';
import { COLLECTORS } from '../src/collect/index.js';
import { buildYearbook } from '../src/data/yearbook.js';
import { annualRules } from '../src/data/annual/payload.js';
import { annualFacts } from '../src/data/annual/facts.js';
import { bindYear, sampleYear } from '../src/yearbook/afterglow/data.js';

const clock = n => Array.from({ length: 24 }, (_, i) => i === 22 ? n : 0);
const payload = days => buildYearbook({ codex: { days } }, 2026, '2026-06-01');

describe('年度事实 v1', () => {
  it('每个年度适配器均跟随对应采集器的轮数字段', () => {
    expect(Object.keys(annualRules).sort()).toEqual(COLLECTORS.map(c => c.BRAND_ID).sort());
    for (const c of COLLECTORS) expect(annualRules[c.BRAND_ID].turns).toBe(c.TURNS_FIELD);
  });

  it('三种日数分开统计，工具有用量但无对话时不算共同对话日', () => {
    const model = annualFacts(buildYearbook({
      codex: { days: {
        '2026-03-01': { threads: 1 },
        '2026-03-02': { tokens: 7 },
        '2026-03-03': { turns: 1 },
      } },
      'claude-code': { days: { '2026-03-03': { tokens: 20 } } },
    }, 2026, '2026-03-31'));
    expect(model.calendar.totals).toMatchObject({
      observedDays: 3, usageDays: 2, conversationDays: 1, sharedDays: 0,
    });
    expect(model.last.byTool).toEqual({ codex: [0, 1], 'claude-code': [20, 0] });
    expect(model.last).toMatchObject({ observedA: true, observedB: true, a: 0, b: 1 });
  });

  it('模板按年度日期复现快照，只读取截止日前的月度和徽章记录', () => {
    const raw = payload({
      '2026-06-01': { turns: 7, plan: true, dispatches: 1, hours: clock(7) },
      '2026-06-02': { threads: 100, plan: true, dispatches: 2, hours: clock(10) },
    });
    expect(raw).toMatchObject({ schemaVersion: 1, year: 2026, cutoff: '2026-06-01' });
    const facts = bindYear(JSON.parse(JSON.stringify(raw)));
    expect(facts.monthly[5]).toMatchObject({ hours: clock(7), plans: 1, dispatches: 1 });
    expect(facts.last.date).toEqual(raw.cutoff);
    expect(facts.months[5].days[1].future).toBe(true);
    expect(facts.badges.some(b => b.date > facts.cutoff)).toBe(false);
    expect(facts.calendar.days).toBe(facts.days);
    expect(facts.badges).toBe(facts.achievements);
    expect(facts.hasA).toBe(false);
    expect(facts.hasB).toBe(true);
  });

  it('零和未知分开，逐日校验时段，小时多计和漏计不能在月底互抵', () => {
    const facts = bindYear(payload({
      '2026-01-01': { turns: 2, hours: clock(3), dispatches: 0, plan: false },
      '2026-01-02': { turns: 2, hours: clock(1), dispatches: 0, plan: false },
      '2026-02-01': { turns: 2, hours: clock(2), dispatches: 1, plan: true },
      '2026-02-02': { turns: 2 },
      '2026-03-01': { turns: 1, hours: clock(1) },
    }));
    expect(facts.coverage.codex.hours.slice(0, 4)).toEqual(['unknown', 'partial', 'complete', 'unknown']);
    expect(facts.monthly[0]).toMatchObject({ hours: null, plans: 0, dispatches: 0 });
    expect(facts.monthly[1]).toMatchObject({ hours: null, plans: null, dispatches: null });
    expect(facts.monthly[2]).toMatchObject({ hours: clock(1), plans: null, dispatches: null });
    expect(facts.monthly[3]).toMatchObject({ hours: null, plans: null, dispatches: null });
  });

  it('保留旧账本里的工具活动，不用不一致的时段明细铸造夜猫子徽章', () => {
    const hours = Array(24).fill(0);
    hours[1] = 2;
    const data = payload({
      '2026-01-01': { activeMin: 30 },
      '2026-01-02': { turns: 1, hours },
    });
    expect(data.tools.codex.progress['night-owl']).toBeUndefined();
    expect(bindYear(data).totals).toMatchObject({ observedDays: 2, usageDays: 1, conversationDays: 1 });
  });

  it('汇总账本里的占位零不能作为整月无对话、无派单的证据', () => {
    const facts = annualFacts(buildYearbook({ 'claude-code': { days: {
      '2026-01-01': { source: 'stats', sessions: 1, humanTurns: 0, hours: clock(0), plan: false, dispatches: 0 },
    } } }, 2026, '2026-12-31'));
    expect(facts.monthly[0].coverage).toMatchObject({
      turns: 'unknown', hours: 'unknown', plans: 'unknown', dispatches: 'unknown',
    });
  });

  it('年度事实只读，不冻结原始数据与品牌注册表，也不接收后来的更改', async () => {
    const source = await sampleYear();
    const globalConfig = BRANDS[0].badges[0];
    const frozen = Object.isFrozen(globalConfig);
    const facts = bindYear(source, true);
    expect(facts).toMatchObject({ schemaVersion: 1, demo: true, year: 2026 });
    expect(Object.isFrozen(globalConfig)).toBe(frozen);
    expect(Object.isFrozen(BRANDS[0].brand)).toBe(false);
    expect(() => { facts.cutoff = ''; }).toThrow();
    expect(() => { facts.first.turns = 99; }).toThrow();
    expect(() => { facts.achievements[0].progress.tier = 2; }).toThrow();
    const value = facts.hours[5][0];
    source.hours[5][0] += 12;
    expect(facts.hours[5][0]).toBe(value);
    expect(() => bindYear({ ...source, schemaVersion: 2 })).toThrow();
  });
});

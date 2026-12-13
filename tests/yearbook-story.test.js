import { describe, expect, it } from 'vitest';
import { buildYearbook } from '../src/data/yearbook.js';
import { bindYear, sampleYear } from '../src/yearbook/afterglow/data.js';
import { compose } from '../src/yearbook/stories.js';

// 从合成账本走真实的封装和装订过程。钟点分布只通过按月汇总送到故事层。
const bind = ledgers => bindYear(buildYearbook(ledgers, 2026, '2026-12-31'));
const work = (story, kind) => story.works.find(w => w.kind === kind);
const caption = (story, kind) => work(story, kind)?.caption.join('');
const dateBeats = story => story.moments.filter(m => /^\d\d\.\d\d$/.test(m.value));

function clock(peaks, daysPerMonth = 4) {
  const days = {};
  peaks.forEach((peak, m) => {
    const month = String(m + 1).padStart(2, '0');
    for (let d = 1; d <= daysPerMonth; d++) {
      const hours = Array.isArray(peak) ? peak : Array.from({ length: 24 }, (_, h) => h === peak ? 24 : 0);
      days['2026-' + month + '-0' + d] = { turns: hours.reduce((a, b) => a + b, 0), hours };
    }
  });
  return bind({ codex: { days } });
}

describe('年度画册的取材', () => {
  it('示例从时段、星期与连续段，走到双工具、计划、分工和星图', async () => {
    const book = bindYear(await sampleYear(), true);
    for (const en of [false, true]) {
      const story = compose(book, en);
      expect(story.moments).toHaveLength(4);
      expect(dateBeats(story)).toHaveLength(1);
      expect(dateBeats(story)[0].entry.date).toBe(story.memoryDay.date);
      expect(story.moments.at(-1)).toMatchObject({ value: String(book.badges.length), unit: en ? 'badges' : '枚徽章' });
      expect(story.works.map(w => w.kind)).toEqual([
        'light', 'week', 'bridges', 'rivers', 'blueprint', 'branch', 'constellations',
      ]);
    }
  });

  it('同量异时得到不同的晨昏，早晚单峰没有一小时偏移', () => {
    const a = clock([22, 22, 8, 8]), b = clock([8, 8, 22, 22]);
    expect(a.totals).toEqual(b.totals);
    expect(caption(compose(a), 'light')).toMatch(/22:00.*08:00/);
    expect(caption(compose(b), 'light')).toMatch(/08:00.*22:00/);
    expect(caption(compose(clock([23, 0, 6, 7]), true), 'light')).toMatch(/23:00.*07:00/);
    expect(caption(compose(clock([0, 0])), 'light')).toContain('00:00');
  });

  it('平坦、并列、零星的时段不产生偏好或习惯判断', () => {
    const flat = Array(24).fill(1);
    const tied = flat.map((n, i) => i === 8 || i === 22 ? 14 : n);
    const near = flat.map((n, i) => i === 8 ? 10 : i === 22 ? 11 : n);
    for (const distribution of [flat, tied, near]) {
      expect(work(compose(clock(Array(4).fill(distribution))), 'light')).toBeUndefined();
    }
    expect(work(compose(clock([22, 22, 8, 8], 1)), 'light')).toBeUndefined();
    expect(work(compose(clock([22, 13, 8, 17])), 'light')).toBeUndefined();
  });

  it('部分对话缺少时刻时，不把剩下的一小段记录当作整月高峰', () => {
    const days = {};
    for (const month of ['01', '02']) {
      const hours = Array(24).fill(0);
      hours[22] = 24;
      days['2026-' + month + '-01'] = {turns: 24, hours};
      for (const day of ['02', '03', '04']) days['2026-' + month + '-' + day] = {turns: 48};
    }
    expect(work(compose(bind({codex: {days}})), 'light')).toBeUndefined();
  });

  it('合流按同日记录选出峰月，平局时不指定最密的月份', () => {
    const days = { '2026-05-24': { turns: 1, humanTurns: 3 }, '2026-09-11': {turns: 1, humanTurns: 1} };
    const read = () => compose(bind({codex: {days}, 'claude-code': {days}}));
    expect(caption(read(), 'rivers')).not.toContain('最多');
    days['2026-09-12'] = { turns: 1, humanTurns: 2 };
    expect(caption(read(), 'rivers')).toContain('9 月最多');
  });

  it('时刻分散时只写连续三个月都有明确高峰的时段，不把缺档说成持续', () => {
    const afternoon = Array.from({ length: 24 }, (_, i) => i >= 12 && i < 18 ? 4 : 1);
    expect(caption(compose(clock([afternoon, afternoon, afternoon])), 'light')).toContain('午后');
    const interrupted = [afternoon, afternoon, Array(24).fill(0), afternoon];
    expect(work(compose(clock(interrupted)), 'light')).toBeUndefined();
  });

  it('一日仅有用量时保留一个日期，不补出徽章、对话、节律或另一个工具', () => {
    const book = bind({ codex: { days: { '2026-09-12': { tokens: 400 } } } });
    const story = compose(book);
    expect(story.moments).toHaveLength(1);
    expect(story.moments[0].value).toBe('09.12');
    expect(story.memoryCaption).not.toMatch(/对话|徽章|首次使用/);
    expect(story.works).toEqual([]);
  });

  it('旧缓存不能补出连续对话或双工具交汇', () => {
    const days = {}, calls = {};
    for (let i = 1; i <= 5; i++) {
      const date = '2026-06-0' + i;
      days[date] = { sessions: 1, source: 'stats' };
      if (i !== 3) calls[date] = { turns: 1 };
    }
    const story = compose(bind({ 'claude-code': { days }, codex: { days: calls } }));
    expect(story.moments[0]).toMatchObject({ value: '5', text: '留下了足迹' });
    expect(story.moments.some(m => m.text === '每天都有对话')).toBe(false);
    expect(story.works.map(w => w.kind)).toEqual(['tide']);
  });

  it('只有一枚周年章，日期不虚构用量，英文用单数', () => {
    const story = compose(bind({ codex: { days: {
      '2025-07-01': { turns: 5 }, '2026-04-26': { tokens: 1 },
    } } }), true);
    expect(story.memoryDay.date).toBe('2026-04-26');
    expect(story.moments.at(-1)).toMatchObject({ value: '1', unit: 'badge' });
  });

  it('同日跨工具的计划按天去重；派单并列时不强选最忙月', () => {
    const days = { '2026-01-01': { plan: true }, '2026-02-01': { plan: true } };
    const plans = compose(bind({ codex: { days }, 'claude-code': { days } }), true);
    expect(caption(plans, 'branch')).toMatch(/1 day$/);
    const calls = compose(bind({ codex: { days: {
      '2026-01-01': { dispatches: 4 }, '2026-02-01': { dispatches: 4 },
    } } }));
    expect(caption(calls, 'branch')).toContain('2 个月');
    expect(caption(calls, 'branch')).not.toContain('最');
  });
});

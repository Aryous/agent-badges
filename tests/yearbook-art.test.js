import { describe, it, expect } from 'vitest';
import { terrain, daylight } from '../src/yearbook/alpine/terrain.js';
import { profile } from '../src/yearbook/alpine/profile.js';
import { bindYear, sampleYear } from '../src/yearbook/afterglow/data.js';
import { monthSlot, inkForBook, ringPoint } from '../src/yearbook/traces/heat.js';
import { CAPACITY, readingOrder, locate, trayRange } from '../src/yearbook/traces/leaves.js';
import { arc } from '../src/yearbook/voyage/flight.js';
import { currents, ridges, branches } from '../src/yearbook/mirror/scales.js';
import { BRANDS } from '../src/brands/index.js';

describe('镜映画面的数据刻度', () => {
  function year(left, right) {
    const [a, b] = BRANDS.map(({brand}) => brand.id);
    return bindYear({ year: 2024, tools: { [a]: { daily: left, progress: {} }, [b]: { daily: right, progress: {} } } });
  }

  it('合流在同一时间轴上按日对齐，单边记录和只有用量的日期不连金线，等量等高', () => {
    const book = year({
      '2024-01-01': [1, 0], '2024-02-29': [1, 4], '2024-12-31': [1, 16],
    }, {
      '2024-01-01': [1, 16], '2024-02-29': [1, 4], '2024-12-31': [1, 1],
    });
    const { months, marks, first } = currents(book, true);
    expect(marks).toHaveLength(366);
    expect(months.map(m => m.month)).toHaveLength(12);
    expect(months[2].edge).toBeCloseTo(60/366);
    expect(first).toBe(marks[59]);
    expect(marks.filter(m => m.both).map(m => m.date)).toEqual(['2024-02-29', '2024-12-31']);
    expect(marks[0].x).toBeGreaterThan(0);
    expect(marks[0].values).toEqual([1, 0]);
    expect(first.values).toEqual([.5, .5]);
    expect(marks[61].values).toEqual([0, 0]);
    expect(marks.at(-1).x).toBeLessThan(1);
    expect(marks.at(-1).values).toEqual([.25, 1]);
  });

  it('潮汐仅有缓存时画用量，混合账本里只给无轮次的记录留点', () => {
    const cache = { '2024-02-12': [36, 0], '2024-02-13': [0, 0] };
    const tide = currents(year(cache, {}), false);
    expect(tide.marks).toHaveLength(29);
    expect(tide.marks[11].values).toEqual([1]);
    expect(tide.marks[12].trace).toBe(true);
    expect(tide.marks[13].trace).toBe(false);
    const mixed = currents(year(cache, { '2024-02-14': [4, 2] }), false);
    expect(mixed.marks[11]).toMatchObject({ values: [0], trace: true });
  });

  it('晨昏按各月对话份额共用高度，保留零点、午后和缺月的原位', () => {
    const a = Array(24).fill(0), b = Array(24).fill(0);
    a[0] = 20;
    b[12] = b[23] = 20;
    const hours = [null, a, null, b];
    const rows = ridges({hours, time: {from: {month: 2, hour: 0}, to: {month: 4, hour: 23}}});
    expect(rows[0].values[0]).toBe(1);
    expect(rows[0].band).toEqual([0, 1]);
    expect(rows[1]).toEqual({month: 3});
    expect(rows[2].values[12]).toBe(.5);
    expect(rows[2].band).toEqual([23, 24]);
    expect(ridges({hours, time: {hour: 0}})[2].band).toEqual([0, 1]);
    const afternoon = ridges({hours, time: {start: 4, end: 4, band: 2}});
    expect(afternoon[0].band).toBeNull();
    expect(afternoon[2].band).toEqual([12, 18]);
  });

  it('分枝保留每月的位置，相同数量长成等长的枝，并列最盛的月份全部着金', () => {
    const row = branches([9, 0, 1, 0, 0, 0, 4, 0, 0, 0, 0, 9]);
    expect(row.filter(m => m.gold).map(m => m.month)).toEqual([1, 12]);
    expect(row[0].power).toBe(row.at(-1).power);
    expect(row[1].power).toBe(0);
    expect(row[2].power).toBeLessThan(row[6].power);
  });
});

describe('镜映的构图和装订', () => {
  it('同一份年度记录可复刻，切换时段只改变天光；额外的章节不改变地形', async () => {
    const book = bindYear(await sampleYear());
    const clock = h => [Array.from({ length: 24 }, (_, i) => h === i ? 40 : 0)];
    const morning = terrain(book, daylight(clock(7)));
    const night = terrain(book, daylight(clock(23)));
    expect(terrain({ ...book, days: [...book.days].reverse(), title: 'Traces' }, morning.dawn)).toEqual(morning);
    expect({ ...night, dawn: morning.dawn }).toEqual(morning);
    expect(profile(morning).sy).toBeLessThan(profile(night).sy);
    expect(morning.stars).toHaveLength(book.badges.length);
    expect(new Set(profile(morning).peaks.map(p => p.month)).size).toBe(12);
  });

  it('相同总量的连日与分散记录会生成不同林密、河流和峰值；闰日有独立刻度', () => {
    function shape(last) {
      return terrain({ year: 2024, days: ['2024-02-29', last].map(date => ({ date, weight: 8 })) });
    }
    const a = shape('2024-03-01'), b = shape('2024-04-01');
    expect(a.days).toHaveLength(366);
    expect(a.days[59]).toBe(1);
    expect(a.woods[1]).toBeGreaterThan(b.woods[1]);
    expect(a.peaks[2]).toBeGreaterThan(b.peaks[2]);
    expect(profile(a).river(.63).x).not.toBe(profile(b).river(.63).x);
    expect(monthSlot({ day: 29, weekday: 4 })).toEqual({ row: 4, col: 3 });
    expect(ringPoint({ day: 29, month: 2 })).toEqual(ringPoint({ day: 29, month: 8 }));
  });

  it('同一个年历的墨色连续递增，缺失记录、只有统计、对话分开着色', () => {
    const days = [0, 0, 1, 4, 30, 70000].map((turns, i) => ({ turns, observed: i > 0 }));
    const ink = inkForBook({ days });
    const levels = days.map(day => ink(day));
    expect(levels[0]).toBe(0);
    expect(levels.at(-1)).toBeCloseTo(1);
    expect(levels.slice(1).every((n, i) => n > levels[i])).toBe(true);
    const prior = days.map((day, i) => ({ ...day, turns: 0, tokens: i * 100 }));
    const old = inkForBook({ usageOnly: true, days: prior });
    expect(old(prior[2])).toBeLessThan(old(prior[3]));
  });

  it.each([0, 1, 49, 50, 114])('%i 枚徽章连续分盘，无空盒，旋转屏幕后仍在相应章节', count => {
    const wide = readingOrder(false, count), narrow = readingOrder(true, count);
    const trays = wide.filter(s => s.lid);
    expect(trays).toHaveLength(Math.ceil(count / CAPACITY));
    expect(wide.some(s => s.page === 6)).toBe(count > 0);
    let cursor = 0;
    for (const { tray } of trays) {
      const [from, to] = trayRange(count, tray);
      expect(from).toBe(cursor);
      expect(to - from).toBeLessThanOrEqual(CAPACITY);
      cursor = to;
    }
    expect(cursor).toBe(count);
    for (const s of narrow) expect(wide[locate(wide, s)]?.page).toBe(s.page);
    expect(narrow.filter(s => s.page === 3)).toHaveLength(1);
    expect(narrow.at(-1).page).toBe(7);
  });

  it('星环取章能沿弧线原路收回，旋转多圈后选择较短方向', () => {
    const home = { x: 140, y: 100, size: 72, z: 0, roll: 0, ax: 0, ay: 0 };
    const hand = { ...home, x: 630, y: 410, size: 520, ay: Math.PI * 6 + .1 };
    expect(arc(home, hand, 0)).toMatchObject(home);
    expect(arc(home, hand, .5).y).toBeLessThan(255);
    expect(arc(home, hand, 1).ay).toBeCloseTo(.1);
  });
});

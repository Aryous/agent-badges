import { describe, expect, it } from 'vitest';
import { constellationWork, starPositions } from '../src/yearbook/mirror/constellations.js';

const book = (...dates) => ({ badges: dates.map(date => ({ date: '2024-' + date })) });
const times = (n, date) => Array(n).fill(date);

describe('徽章星图', () => {
  it('没有足够的日期或只有一个月时，跳过星图', () => {
    expect(constellationWork(book('01-01', '02-02', '03-03'))).toBeNull();
    expect(constellationWork(book(...times(5, '01-01'), '12-01'))).toBeNull();
    expect(constellationWork(book(...times(4, '01-01'), '01-15', '01-22'))).toBeNull();
  });

  it('按实际月份展开，保留空月和闰日，峰值文字只取获章日期', () => {
    const source = book('04-01', '02-29', '01-01', '02-29', '02-27', '01-01');
    const work = constellationWork(source);
    expect(work.days).toBe(121);
    expect(work.months.map(m => m.start)).toEqual([0, 31, 60, 91]);
    expect(work.months.map(m => m.dates.length)).toEqual([2, 3, 0, 1]);
    expect(work.caption.join('')).toMatch(/2 月.*3 颗/);
    expect(constellationWork(source, true).caption.join('')).toMatch(/FEB.*3/);
    expect(constellationWork({ badges: [...source.badges].reverse() })).toEqual(work);
  });

  it('相同收获并列着金，中英文都不宣称只有一个月最多', () => {
    for (const en of [false, true]) {
      const work = constellationWork(book(...times(3, '04-01'), '06-01', '06-05', '06-07'), en);
      const groups = starPositions({ w: 390, top: 210, bottom: 757, font: 12 }, work);
      expect(groups.map(g => g.hot)).toEqual([true, false, true]);
      expect(work.caption.join('')).toMatch(en ? /2 months/ : /2 个月/);
    }
  });

  it.each([
    [1378, 225, 696, 16], [812, 148, 332, 10], [390, 240, 760, 12], [320, 230, 480, 12],
  ])('屏宽 %i 时同日多枚分开，缩放后每个星核仍在自己的月份', (w, top, bottom, font) => {
    for (const count of [6, 17, 49, 114]) {
      const work = constellationWork(book('01-31', ...times(count, '02-01'), '02-29', '03-01', '12-31'));
      const groups = starPositions({ w, top, bottom, font }, work);
      const stars = groups.flatMap(m => m.stars);
      expect(stars.map(s => s.date)).toEqual(work.months.flatMap(m => m.dates));
      const pos = bottom - top > w * .83 ? 'y' : 'x';
      const occupied = groups.filter(g => g.stars.length);
      for (const [i, g] of occupied.entries()) {
        if (!i) continue;
        expect(Math.min(...g.stars.map(p => p[pos]))).toBeGreaterThan(Math.max(...occupied[i-1].stars.map(p => p[pos])));
      }
      expect(stars.every(s => s.x > s.r && s.x < w - s.r && s.y > top && s.y < bottom)).toBe(true);
      expect(stars.every((s, i) => stars.slice(0, i).every(
        other => Math.hypot(s.x - other.x, s.y - other.y) > 2 * (s.r + other.r),
      ))).toBe(true);
    }
  });
});

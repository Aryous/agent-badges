import { describe, expect, it } from 'vitest';
import { bindYear } from '../src/yearbook/afterglow/data.js';
import { weekWork } from '../src/yearbook/mirror/week.js';
import { BRANDS } from '../src/brands/index.js';

// 2024 年元旦是星期一。第二款工具同时留下使用量与对话，验证按自然日合并。
function record(counts, extra = {}) {
  const [a, b] = BRANDS.map(({ brand }) => brand.id);
  const daily = {};
  counts.forEach((count, i) => {
    for (let j = 0; j < count; j++) {
      const date = new Date(Date.UTC(2024, 0, 1 + j * 7 + i)).toISOString().slice(0, 10);
      daily[date] = [100, 2];
    }
  });
  return bindYear({ year: 2024, tools: {
    [a]: { daily, progress: {} }, [b]: { daily: extra, progress: {} },
  } });
}

describe('七日星图', () => {
  it('只数有对话的日期，跨工具去重，闰日落在周四，周日排最后', () => {
    const week = weekWork(record([4, 2, 1, 4, 0, 2, 3], {
      '2024-01-01': [1, 82], '2024-01-05': [10, 0], '2024-02-29': [3, 1],
    }));
    expect(week.columns.map(d => d.dates.length)).toEqual([4, 2, 1, 5, 0, 2, 3]);
    expect(week.columns[3].dates.at(-1)).toBe('2024-02-29');
    expect(week.columns.at(-1).name).toBe('周日');
    expect(week.peak).toBe(5);
    expect(week.caption.join('')).toContain('5 个周四');
    expect(week.description).toContain('周五 0 天');
  });

  it('并列峰值保留同等高度，英文不改变日期分组', () => {
    const book = record([9, 2, 1, 2, 0, 5, 9]);
    const zh = weekWork(book), en = weekWork(book, true);
    expect(zh.caption.join('')).toContain('周一和周日');
    expect(en.caption.join('')).toMatch(/9 Mondays.*Sundays/);
    expect(en.columns.map(d => d.dates)).toEqual(zh.columns.map(d => d.dates));
    expect(zh.columns.filter(d => d.dates.length === zh.peak)).toHaveLength(2);
  });

  it('多个并列峰值时只陈述实际的周末天数', () => {
    expect(weekWork(record(Array(7).fill(4))).caption.join('')).toContain('8 天落在周末');
    expect(weekWork(record([5, 5, 5, 4, 2, 1, 0]), true).caption.join('')).toMatch(/^1 day of/);
    expect(weekWork(record([5, 5, 5, 4, 2, 0, 0])).caption.join('')).toContain('周一到周五');
  });

  it('不足四周或不足十四个对话日时跳过，缓存不补足空白', () => {
    expect(weekWork(record(Array(7).fill(3)))).toBeNull();
    expect(weekWork(record([13, 0, 0, 0, 0, 0, 0], { '2024-12-31': [1, 0] }))).toBeNull();
    expect(weekWork(record([2, 2, 2, 2, 1, 1, 4]))).toMatchObject({ kind: 'week' });
  });
});

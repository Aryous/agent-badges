import { describe, expect, it } from 'vitest';
import { bindYear, sampleYear } from '../src/yearbook/afterglow/data.js';
import { analyze, compose } from '../src/yearbook/stories.js';
import { registry, artwork } from '../src/yearbook/story/registry.js';

describe('镜映画廊的作品契约', () => {
  it('每幅作品有独立编号、取材、描述与画法，添加或省略其他章节不影响其版纹', async () => {
    expect(new Set(registry.map(w => w.plate)).size).toBe(registry.length);
    expect(new Set(registry.map(w => w.id)).size).toBe(registry.length);
    for (const work of registry) {
      expect(artwork(work.id)).toBe(work);
      for (const key of ['select','describe','paint']) expect(work[key]).toBeTypeOf('function');
    }
    const facts = bindYear(await sampleYear(), true);
    const insights = analyze(facts);
    const zh = compose(facts,false,insights);
    const en = compose(facts,true,insights);
    expect(zh.works.map(w => w.kind)).toEqual(en.works.map(w => w.kind));
    expect(zh.works.map(w => artwork(w.kind).plate)).toEqual([0,1,2,3,4,5,6]);
    expect(zh.memoryDay.date).toBe(en.memoryDay.date);
    for(const { description } of [...zh.works,...en.works]) {
      expect(description).toBeTruthy();
      expect(description).not.toMatch(/null|undefined|NaN/);
    }
  });

  it('四天足迹与六枚章仍以星图收束，未记录的月份不加入派单描述', async () => {
    const sample = bindYear(await sampleYear(), true);
    const dates = ['2026-05-01', '2026-05-02', '2026-06-05', '2026-06-06'];
    const daily = Object.fromEntries(dates.map(d => [d,[1,0]]));
    const sparse = bindYear({year:2026,tools:{codex:{daily,progress:{}}}});
    const badges = sample.badges.slice(0,6).map((b,i) => ({...b,date:dates[i%dates.length]}));
    expect(compose({...sparse,badges}).works.map(w=>w.kind)).toEqual(['tide','constellations']);
    const story = compose({...sparse,dispatches:[5,null,6,...Array(9).fill(null)]});
    expect(story.works[0].description).not.toMatch(/2 月|null/);
  });
});

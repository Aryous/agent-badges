import { describe, expect, it } from 'vitest';
import { BRANDS } from '../src/brands/index.js';
import { bindYear, sampleYear } from '../src/yearbook/afterglow/data.js';
import { waterways } from '../src/yearbook/mirror/confluence.js';
import { bridgeWork, spans } from '../src/yearbook/mirror/bridges.js';
import { blueprintWork } from '../src/yearbook/mirror/blueprint.js';
import { compose } from '../src/yearbook/stories.js';

const [a,b]=BRANDS.map(({brand})=>brand.id);
const period=(start,counts)=>Object.fromEntries(counts.map((n,i)=>[
  new Date(Date.parse(start+'T00:00:00Z')+i*86400000).toISOString().slice(0,10),[50,n],
]));
const bind=(left,right={})=>bindYear({year:2024,tools:{
  [a]:{daily:left,progress:{}},[b]:{daily:right,progress:{}},
},hours:Array.from({length:12},()=>Array(24).fill(0)),plans:Array(12).fill(0),dispatches:Array(12).fill(0)});

describe('合流的河宽与逐日刻线',()=>{
  it('七日内的对话强度跨月累加，两个工具共用同一把尺，空周不补活动',()=>{
    const book=bind(period('2024-02-27',[3,0,3,0,0,0,0,6]),period('2024-02-27',[3,0,6,6,3,3,3]));
    const {marks,channels,joined,knots}=waterways(book);
    expect(marks[28].date).toBe('2024-02-29');
    expect(marks[28].counts).toEqual([6,3]);
    expect(marks[28].values[1]).toBeCloseTo(Math.sqrt(.5));
    expect(joined).toEqual([26,28]);
    expect(knots).toEqual([26]);
    expect(channels[0].width[29]).toBe(1);
    expect(channels[1].width[29]).toBeCloseTo(.5);
    expect(channels[0].width[45]).toBe(0);
    expect(channels[1].width[45]).toBe(0);
    expect(marks[27].values).toEqual([0,0]);
  });

  it('所有河道交点都有同日记录，金线逐日可复算，顺序稳定',async()=>{
    const book=bindYear(await sampleYear());
    const {marks,channels,joined,knots}=waterways(book);
    expect(knots.length).toBeGreaterThan(1);
    expect(knots[0]).toBe(joined[0]);
    expect(knots.every(i=>joined.includes(i))).toBe(true);
    expect(joined.map(i=>marks[i].date)).toEqual(book.days.filter(d=>d.a&&d.b).map(d=>d.date));
    expect(channels.every(ch=>ch.width.every(x=>x>=0&&x<=1))).toBe(true);
    expect(waterways(book).knots).toEqual(knots);
  });

  it('只有一个同日或两款工具的日期错开时不画编织河流',()=>{
    for(const turns of [[0,0,0],[0,1,0]]){
      const book=bind(period('2024-02-01',[1,1,1]),period('2024-02-01',turns));
      expect(compose(book).works.some(w=>w.kind==='rivers')).toBe(false);
    }
  });
});

describe('长桥与蓝图的取材',()=>{
  it('连续段可跨工具、跨闰日，不跨只有缓存的一天，等长两段都入画',()=>{
    const book=bind(period('2024-02-25',[1,1,1,1,1,0,0,0,1,1,1,1,1,1,1]),period('2024-03-01',[1,1,0]));
    const work=bridgeWork(book);
    expect(work.peak).toBe(7);
    expect(work.runs.map(r=>[r.first.date,r.last.date,r.length])).toEqual([
      ['2024-02-25','2024-03-02',7],['2024-03-04','2024-03-10',7],
    ]);
    expect(work.caption.join('')).toMatch(/两段.*7 天/);
    expect(work.description).toContain('02.25 – 03.02，03.04 – 03.10');
    expect(bridgeWork(book,true).runs).toEqual(work.runs);
    expect(spans(book.days).reduce((n,r)=>n+r.length,0)).toBe(book.totals.activeDays);
  });

  it('连续记录过短或只有一段时跳过长桥',()=>{
    expect(bridgeWork(bind(period('2024-01-01',[1,1,0,1,1,1])))).toBeNull();
    expect(bridgeWork(bind(period('2024-01-01',Array(45).fill(1))))).toBeNull();
  });

  it('扇面只保留月度天数，不与分枝的调用次数混算',()=>{
    const book={...bind(period('2024-01-01',[1]))};
    book.plans=[5,0,5,1,0,0,0,0,0,0,0,0];
    const fan=blueprintWork(book.plans);
    expect(fan.months.filter(m=>m.high).map(m=>m.month)).toEqual([1,3]);
    expect(fan.months.map(m=>m.days)).toEqual(book.plans);
    expect(compose(book).works.map(w=>w.kind)).toEqual(['blueprint']);
    book.dispatches=[0,31,0,0,0,0,0,0,0,0,0,21];
    const {works}=compose(book);
    expect(works.map(w=>w.kind)).toEqual(['blueprint','branch']);
    expect(works[1].metric).toBe('dispatches');
    expect(works[1].series).toEqual(book.dispatches);
    expect(blueprintWork(Array(12).fill(0))).toBeNull();
  });
});

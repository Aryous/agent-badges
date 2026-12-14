// 模板和示例只使用固定种子的样本。私人版本读取经过年度裁剪的字段，不访问任何外部资源。
import { BRANDS } from '../../brands/index.js';
import { mockDaily } from '../../data/daily.js';
import { DATA_SOURCES } from '../../data/progress.js';

import { dimensions } from '../../data/annual/coverage.js';
import { annualFacts as bindYear } from '../../data/annual/facts.js';

export { bindYear };

export async function sampleYear() {
  const cutoff='2026-12-12';
  const tools = {};
  const hours = Array.from({length:12}, () => Array(24).fill(0));
  for(const {brand:{id}} of BRANDS) {
    const {mock,mockDaily:spec} = DATA_SOURCES[id];
    const daily=mockDaily({...spec,from:spec.from<'2026'?'2026-01-01':spec.from,to:cutoff});
    const progress=await mock();
    for(const {earnedAt} of Object.values(progress)) {
      if (earnedAt?.startsWith('2026-')) daily[earnedAt]??=[Math.round(spec.base*.8),24];
    }
    for(const [date,[,n]] of Object.entries(daily)){
      const m=Number(date.slice(5,7))-1,d=Number(date.slice(-2));
      const peak=m<6?22:8;
      for(let j=0;j<n;j++){
        const hour=j%4===0?(d+j*7)%24:j%4===1?peak:(peak+23+(j+d)%3)%24;
        hours[m][hour]++;
      }
    }
    tools[id]={daily,progress};
  }
  const coverage = {};
  for (const [id, tool] of Object.entries(tools)) {
    const active = new Set(Object.keys(tool.daily).map(date => Number(date.slice(5, 7))));
    coverage[id] = Object.fromEntries(dimensions.map(key => [key,
      Array.from({ length: 12 }, (_, i) => active.has(i + 1) ? 'complete' : 'unknown'),
    ]));
  }
  return {schemaVersion:1,year:2026,cutoff,coverage,tools,hours,dispatches:[0,0,1,3,1,4,8,29,55,86,134,63],plans:[1,2,4,4,5,8,4,2,5,7,8,2]};
}

export async function loadYear(){
  const data=window.__TRACES__;
  return data&&!data.sample?bindYear(data.book):bindYear(await sampleYear(),true);
}

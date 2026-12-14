// 模板和示例只使用固定种子的样本。私人版本读取经过年度裁剪的字段，不访问任何外部资源。
import { BRANDS } from '../../brands/index.js';
import { mockDaily } from '../../data/daily.js';
import { DATA_SOURCES, normalizeProgress } from '../../data/progress.js';

export async function sampleYear() {
  const tools = {};
  const hours = Array.from({length:12}, () => Array(24).fill(0));
  for(const {brand:{id}} of BRANDS) {
    const {mock,mockDaily:spec} = DATA_SOURCES[id];
    const daily=mockDaily({...spec,from:spec.from<'2026'?'2026-01-01':spec.from,to:'2026-12-12'});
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
  return {year:2026,tools,hours,dispatches:[0,0,1,3,1,4,8,29,55,86,134,63],plans:[1,2,4,4,5,8,4,2,5,7,8,2]};
}

function summarize(days) {
  const totals={a:0,b:0,tokensA:0,tokensB:0,activeDays:0,observedDays:0,both:0};
  for(const day of days) {
    for(const key of ['a','b','tokensA','tokensB']) totals[key]+=day[key];
    if(day.active)totals.activeDays++;
    if(day.observed)totals.observedDays++;
    if(day.both)totals.both++;
  }
  return {...totals, turns:totals.a+totals.b, tokens:totals.tokensA+totals.tokensB};
}

export function bindYear({year,tools,hours,dispatches,plans},demo=false){
  const [aTool,bTool]=BRANDS.map(({brand})=>tools[brand.id]);
  const badges=[];
  for(const {brand,badges:configs} of BRANDS) {
    const tool=tools[brand.id];
    if(!tool) continue;
    const progress=normalizeProgress(tool.progress,configs);
    for(const config of configs){
      const p=progress[config.id];
      if(p.unlocked&&p.earnedAt?.startsWith(year+'-'))badges.push({brand,config,progress:p,date:p.earnedAt});
    }
  }
  badges.sort((a,b)=>a.date.localeCompare(b.date));
  const months=Array.from({length:12},(_,i)=>{
    const month=i+1,length=new Date(Date.UTC(year,month,0)).getUTCDate();
    const days=Array.from({length},(_,j)=>{
      const day=j+1,stamp=new Date(Date.UTC(year,i,day));
      const date=stamp.toISOString().slice(0,10);
      const left=aTool?.daily[date],right=bTool?.daily[date];
      const [tokensA,a]=left??[0,0],[tokensB,b]=right??[0,0];
      return {date,month,day,weekday:stamp.getUTCDay(),a,b,turns:a+b,tokensA,tokensB,tokens:tokensA+tokensB,
        observedA:!!left,observedB:!!right,observed:!!(left||right),active:a+b>0,both:a>0&&b>0};
    });
    return {month,days,...summarize(days)};
  });
  const days=months.flatMap(m=>m.days),totals=summarize(days);
  // 只有历史用量时用它独立调墨。混合记录中仅有用量的一天只刻一个浅痕，绝不填补轮数。
  const usageOnly=!totals.activeDays;
  for(const d of days)d.weight=usageOnly&&d.observed?Math.max(1,d.tokens):d.turns||Number(d.observed);
  const first=days.find(d=>d.observed),last=days.findLast(d=>d.observed);
  if(!first)throw new Error('Empty year');
  return {year,years:[year],demo,hours,dispatches,plans,hasA:!!aTool,hasB:!!bTool,
    days,months,badges,totals,first,last,usageOnly};
}

export async function loadYear(){
  const data=window.__TRACES__;
  return data&&!data.sample?bindYear(data.book):bindYear(await sampleYear(),true);
}

import { spans } from '../mirror/bridges.js';

const sum = values => values.reduce((a,b)=>a+b,0);
const maxIndex = values => values.indexOf(Math.max(...values));

// 候选只陈述能在记录中重新找到的事实。没有明细的日期不参与连续对话和工具交汇的判断。
function longest(days) {
  const best=spans(days).reduce((a,b)=>a.length>=b.length?a:b,{length:0});
  return {length:best.length,end:best.last};
}

// 直接取实际小时。峰值至少占八分之一，并比次高时段多两成，避免把平峰写成午夜。
function clearPeak(row) {
  const h=maxIndex(row),top=row[h];
  const next=Math.max(...row.filter((_,i)=>i!==h));
  return top>0&&top*8>=sum(row)&&top>=next*1.2?h:null;
}

const distance=(a,b)=>Math.min(Math.abs(a-b),24-Math.abs(a-b));

function rhythm(hours) {
  const valid=hours.map((row,i)=>row&&{month:i+1,hour:clearPeak(row)}).filter(Boolean);
  if(valid.length<2)return null;
  const start=valid.slice(0,2),end=valid.slice(-2);
  const stable=pair=>pair.every(m=>m.hour!==null)&&distance(pair[0].hour,pair[1].hour)<=2;
  // 两端各要有两个月相互印证。仅陈述首尾两个月的峰时，不推断改变发生的时间。
  if(valid.length>=4&&stable(start)&&stable(end)&&start.every(a=>end.every(b=>distance(a.hour,b.hour)>=5))){
    return {from:start[0],to:end[1]};
  }
  const total=Array.from({length:24},(_,i)=>sum(valid.map(m=>hours[m.month-1][i])));
  const hour=clearPeak(total);
  if(hour!==null&&valid.filter(m=>m.hour!==null&&distance(m.hour,hour)<=2).length>=2)return {hour};
  // 没有单一高峰时，寻找连续几个月都很清晰的六小时时段。缺一个月就从头算。
  let best,run;
  for(const m of valid){
    const row=hours[m.month-1];
    const bands=[0,6,12,18].map(h=>sum(row.slice(h,h+6)));
    const band=maxIndex(bands),top=bands[band];
    if(top<sum(row)*.4||top<1.2*Math.max(...bands.filter((_,i)=>i!==band)))continue;
    if(!run||run.band!==band||run.end!==m.month-1)run={band,start:m.month};
    run.end=m.month;
    const length=run.end-run.start+1;
    if(length>=3&&(!best||best.length<length))best={...run,length};
  }
  return best??null;
}

/** 年度事实 → 不随语言与视口变化的年度特征。 */
export function analyze(book) {
  const {days,months,badges,first,hours}=book;
  const medalDates=new Map();
  for(const entry of badges){
    const list=medalDates.get(entry.date)??[];
    list.push(entry);
    medalDates.set(entry.date,list);
  }
  const notable=days.filter(d=>d.observed&&medalDates.has(d.date))
    .sort((a,b)=>medalDates.get(b.date).length-medalDates.get(a.date).length||b.turns-a.turns)[0];
  const meeting=days.find(d=>d.both);
  const run=longest(days);
  const memoryDay=notable??meeting??(run.length>=3?run.end:first);
  const earned=medalDates.get(memoryDay.date)??[];
  // 两边都用同一批有完整钟点的月份，避免把部分缓存的高峰写成整月的作息。
  const clock=hours.map((row,i)=>{
    const m=months[i];
    return m.activeDays>=4&&m.turns>=24&&sum(row)===m.turns?row:null;
  });
  const time=rhythm(clock);
  const peak=Math.max(...months.map(m=>m.both));
  const high=months.filter(m=>m.both===peak);
  const busy=meeting&&high.length===1&&high[0].month!==meeting.month?high[0].month:null;
  return {memoryDay,earned,meeting,run,clock,time,busy};
}

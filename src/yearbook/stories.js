import { pad, monthTag } from './voyage/calendar.js';
import { badgeTitle } from '../brands/shared/text.js';

const sum = values => values.reduce((a,b)=>a+b,0);
const maxIndex = values => values.indexOf(Math.max(...values));
const mmdd = day => pad(day.month)+'.'+pad(day.day);

// 候选只陈述能在记录中重新找到的事实。没有明细的日期不参与连续对话和工具交汇的判断。
function longest(days) {
  let length=0,best=0,end;
  for(const day of days){
    length=day.active?length+1:0;
    if(length>best){best=length;end=day}
  }
  return {length:best,end};
}

// 直接取实际小时。峰值至少占八分之一，并比次高时段多两成，避免把平峰写成午夜。
function clearPeak(row) {
  const h=maxIndex(row),top=row[h];
  const next=Math.max(...row.filter((_,i)=>i!==h));
  return top>0&&top*8>=sum(row)&&top>=next*1.2?h:null;
}

const distance=(a,b)=>Math.min(Math.abs(a-b),24-Math.abs(a-b));

function rhythm(hours,months) {
  // 时段由本地小时汇总，旧缓存里的用量无法补出钟点。一次很长的对话也不能代表整月。
  const valid=hours.map((row,i)=>({month:i+1,hour:clearPeak(row),enough:months[i].activeDays>=4&&sum(row)>=24}))
    .filter(m=>m.enough);
  if(valid.length<2)return null;
  const start=valid.slice(0,2),end=valid.slice(-2);
  const stable=pair=>pair.every(m=>m.hour!==null)&&distance(pair[0].hour,pair[1].hour)<=2;
  // 两端各要有两个月相互印证。仅陈述首尾两个月的峰时，不推断改变发生的时间。
  if(valid.length>=4&&stable(start)&&stable(end)&&start.every(a=>end.every(b=>distance(a.hour,b.hour)>=5))){
    return {from:start[0],to:end[1]};
  }
  const total=hours[0].map((_,i)=>sum(hours.map(row=>row[i])));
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

export function compose(book,en=false) {
  const t=(zh,english)=>en?english:zh;
  const month=m=>t(m+' 月',monthTag(m));
  const {days,months,badges,totals,first,hours,dispatches,plans}=book;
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
  const count=earned.length;
  const title=count?badgeTitle(earned[0].config,en?'en':'zh',earned[0].progress.tier):'';
  const memoryCaption=count>1?t('这一天，收下了 '+count+' 枚徽章。',count+' badges on a single day.'):
    count?t('收下了「'+title+'」。','“'+title+'”'):
    meeting?t('同一天，两种笔迹。','Two inks on the same day.'):
    run.length>=3?t('连续对话的第 '+run.length+' 天。','Day '+run.length+' in a row.'):
    t('这一年的第一笔记录。','The first entry on record this year.');

  // 一次全景、一个日子、一段节奏、最后是整套收藏。日期只占一个位置，明信片与星环呼应。
  const moments=[];
  if(totals.observedDays>1){
    const total=totals.activeDays===totals.observedDays;
    moments.push({value:String(totals.observedDays),unit:t('天','days'),
      text:total?t('留下了对话','in conversation'):t('留下了足迹','on record')});
  }
  if(count){
    // 特写取一枚章的名字，数量留到最后。章名加引号，避免把“初次启动”读成人生第一次。
    moments.push({value:mmdd(memoryDay),focus:memoryDay.month,entry:earned[0],
      text:t('收下了「'+title+'」','“'+title+'”')});
  }else{
    const day=meeting&&totals.both===1?meeting:first;
    moments.push({value:mmdd(day),focus:day.month,text:day===meeting?
      t('两种笔迹在这里交汇','Two inks on the same day'):t('这一年的第一笔记录','First entry on record')});
  }
  if(run.length>=4&&run.length<totals.observedDays){
    moments.push({value:String(run.length),unit:t('天','days'),focus:run.end.month,
      text:t('每天都有对话','of daily conversation')});
  }else{
    const active=months.filter(m=>m.activeDays);
    if(active.length>=3){
      const peak=active[maxIndex(active.map(m=>m.activeDays))];
      if(active.filter(m=>m.activeDays===peak.activeDays).length===1){
        moments.push({value:t(String(peak.month),month(peak.month)),unit:t('月',''),focus:peak.month,
          parts:t(['有 '+peak.activeDays+' 天','留下了对话'],[peak.activeDays+' days',' in conversation'])});
      }else if(active.length<totals.activeDays){
        moments.push({value:String(active.length),unit:t('个月','months'),text:t('都有对话','in conversation')});
      }
    }
  }
  if(badges.length)moments.push({value:String(badges.length),unit:t('枚徽章',badges.length===1?'badge':'badges'),
    text:t('收进这本手记','in your collection')});

  const works=[];
  const time=rhythm(hours,months);
  if(time){
    const hour=h=>pad(h)+':00';
    const part=t(['凌晨','上午','午后','晚上'],['midnight to six','morning','afternoon','evening'])[time.band];
    const caption=part?
      t([month(time.start)+'到 '+month(time.end)+'，',part+'的对话最密。'],
        [month(time.start)+' — '+month(time.end)+' · ',part+' conversations led the way.']):
      time.hour==null?
      t([month(time.from.month)+'，'+hour(time.from.hour)+' 最热闹。',month(time.to.month)+'，换成了 '+hour(time.to.hour)+'。'],
        [month(time.from.month)+' peaked at '+hour(time.from.hour)+'. ',month(time.to.month)+' at '+hour(time.to.hour)+'.']):
      t([hour(time.hour)+' 这一小时，','对话最密。'],['Conversations peaked at '+hour(time.hour)+'.']);
    works.push({kind:'light',title:t('晨昏','Daybreak'),caption,hours});
  }
  if(totals.both>=2) {
    works.push({kind:'rivers',title:t('合流','Confluence'),
      caption:t([meeting.month+' 月 '+meeting.day+' 日，','两种笔迹开始交叠。'],
        ['Two inks met on '+month(meeting.month)+' '+meeting.day+'.'])});
  }
  const fork=dispatches.filter(Boolean).length>=2;
  const series=fork?dispatches:plans;
  if(series.filter(Boolean).length>=2){
    const peak=maxIndex(series),when=month(peak+1),n=series[peak];
    const tied=series.filter(v=>v===n).length>1;
    const span=series.filter(Boolean).length;
    const calls=tied?t([span+' 个月里，','都有子代理的身影。'],['Subagents appeared in '+span+' months.']):
      t([when+'，','子代理调用最频繁。'],['Subagent calls peaked in '+when+'.']);
    works.push({kind:'branch',series,title:fork?t('分枝','Branching'):t('草图','First lines'),
      caption:fork?calls:t([when+'，','有 '+n+' 天用到了计划功能。'],
        ['Planning in '+when+' · '+n+(n===1?' day':' days')])});
  }
  if(works.length<2&&totals.observedDays>=4){
    const m=months.filter(x=>x.observedDays);
    const range=m.length===1?month(first.month):month(first.month)+t(' 至 ',' — ')+month(book.last.month);
    works.push({kind:'tide',title:t('潮汐','Tides'),caption:[range]});
  }
  // 只有一段记录时保留小开本身的节奏，不强行补足篇数。
  return {memoryDay,memoryCaption,moments,works};
}

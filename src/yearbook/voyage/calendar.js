// 日期装订线：对话与徽章是两份独立记录，只有章的那一天也留在表盘上。
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export function phase(x,l,r){const t=clamp((x-l)/(r-l));return t*t*(3-2*t)}
export const tau=Math.PI*2;
export const pad=i=>String(i).padStart(2,'0');
export const monthTag=m=>'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[m-1];
export function calendar(book,months){
  const byDate=new Map(book.days.map((d,i)=>[d.date,{...d,i,earned:[]}]));
  for(const entry of book.badges)byDate.get(entry.date)?.earned.push(entry);
  const days=Array.from(byDate.values());
  const slots=book.months.map(m=>{
    const list=m.days.map(d=>byDate.get(d.date));
    const earned=list.flatMap(d=>d.earned);
    const medal=months[m.month-1];
    // 同一天的多枚徽章都留在日历中。轨道每月显示一枚，优先用轮廓各异的代表。
    const representative=earned.find(e=>e.date===book.memoryDay?.date)||earned.find(e=>['first-session','perfect-month','multi-agent','web-research','skill-master','night-owl','first-thread'].includes(e.config.id))||earned[0];
    return {month:m.month,earned,medal,entry:representative||medal,days:list,
      start:list[0].i/days.length,end:(list.at(-1).i+1)/days.length,active:m.observedDays};
  });
  const first=book.badges[0];
  const busy=slots.reduce((top,m)=>m.active>top.active?m:top);
  return {book,byDate,days,slots,first,busy,peak:Math.max(1,...days.map(d=>d.weight))};
}

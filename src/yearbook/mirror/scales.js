// 数据决定轮廓，随机种子只决定纸纹。所有坐标在 [0,1] 内，最后一步才落在屏幕上。
const sum=row=>row.reduce((a,b)=>a+b,0);

// 只裁去首尾整段空月。一天一格，月份宽度由公历决定，闰日不挤占邻日。
export function currents(book,dual){
  const has=m=>dual?m.activeDays:m.observedDays;
  const span=book.months.slice(book.months.findIndex(has),book.months.findLastIndex(has)+1);
  const days=span.flatMap(m=>m.days);
  const n=days.length;
  let start=0;
  const months=span.map(m=>{
    const edge=start/n;
    start+=m.days.length;
    return {month:m.month,edge,center:(edge+start/n)/2};
  });
  const keys=dual?['b','a']:[book.usageOnly?'tokens':'turns'];
  const max=Math.max(1,...days.flatMap(d=>keys.map(k=>d[k])));
  const marks=days.map((d,i)=>({
    x:(i+.5)/n,date:d.date,both:dual&&d.both,
    // 只有活动记录的日子单独刻一点，不给它虚构一轮对话。
    trace:!dual&&d.observed&&!d[keys[0]],
    counts:keys.map(k=>d[k]),
    values:keys.map(k=>Math.sqrt(d[k]/max)),
  }));
  return {marks,months,first:marks.find(d=>d.both)};
}

// 所有山脊共用小时份额的尺度，时间落在每小时的中央。缺月仍占原位。
export function ridges({hours,time}){
  const start=hours.findIndex(Boolean);
  const rows=hours.slice(start,hours.findLastIndex(Boolean)+1).map((row,i)=>{
    const month=start+i+1;
    if(!row)return {month};
    const total=sum(row);
    let band=null;
    if(time.band!=null){
      if(month>=time.start&&month<=time.end)band=[time.band*6,time.band*6+6];
    }else{
      const hour=time.hour??[time.from,time.to].find(m=>m.month===month)?.hour;
      if(hour!=null)band=[hour,hour+1];
    }
    return {month,band,values:row.map(n=>n/total)};
  });
  const peak=Math.max(...rows.flatMap(r=>r.values??[]));
  return rows.map(row=>row.values?{...row,values:row.values.map(v=>v/peak)}:row);
}

// 每个月固定在同一方位。枝长与月度次数同增，同量同长，并列峰值一起着金。
export function branches(series){
  const peak=Math.max(...series);
  return series.map((n,i)=>({month:i+1,value:n,power:peak?Math.sqrt(n/peak):0,gold:!!n&&n===peak}));
}

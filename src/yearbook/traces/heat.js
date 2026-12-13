// 同一年只调一次墨。以上四分位日为弯折点，压低极少数高峰对其余日子的影响。
// 曲线连续递增，保留峰日之间的浓淡差异。装订、分月和分工具都不重新定标。
export function inkScale(days){
  const values=days.map(d=>d.turns).filter(n=>n>0).sort((a,b)=>a-b);
  const peak=values.at(-1)??1;
  const knee=values[Math.ceil(values.length*.75)-1]??1;
  const gain=(peak+knee)/peak;
  return turns=>turns>0 ? Math.min(1,.24+.76*gain*(turns/(turns+knee))) : 0;
}

// 每行从周一开始，两个工具在同一公历的位置落墨。闰日和第六行都取自实际月份。
export function monthSlot(day){
  const col=(day.weekday+6)%7;
  return {col,row:Math.floor((day.day+5-col)/7)};
}

// 印版和读者手下的光斑共用同一个落点。两页同日相距恰好一页。
export function almanacPoint(day){
  const {col,row}=monthSlot(day),i=day.month-1;
  return {x:53+(i%3)*144+17*col,y:208+Math.floor(i/3)*116+13.5*row};
}
export function ringPoint(day){
  const r=182-((day.month-1)%6)*22,space=28/r;
  const a=-Math.PI/2+space+(Math.PI*2-2*space)*(day.day-.5)/31;
  return {x:750+r*Math.cos(a),y:363+r*Math.sin(a)};
}

// 只有历史汇总时以用量确定墨色。确认有记录却没有对应计数的日子仅落一层薄墨。
export function inkForBook(book){
  const {days,usageOnly}=book;
  const scale=inkScale(usageOnly?days.map(d=>({turns:d.tokens})):days);
  return (day,tool)=>{
    const value=usageOnly?(tool?day[tool==='a'?'tokensA':'tokensB']:day.tokens):(tool?day[tool]:day.turns);
    const recorded=tool?day[tool==='a'?'observedA':'observedB']:day.observed;
    return scale(value)||(recorded?.19:0);
  };
}

// 单工具把纪念日所在的一整月放大为左页日历。
export function monthPoint(day){
  const {col,row}=monthSlot(day);
  return {x:76+58*col,y:288+58*row};
}

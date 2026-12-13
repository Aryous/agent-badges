import { clamp, mix } from '../voyage/calendar.js';

// 峰顶间距保留长短变化，最高的月份居主峰。由此循日历回绕，冬夏交接处也连续。
export function profile(data) {
  const best=data.peaks.indexOf(Math.max(...data.peaks));
  const anchor=best>=0?best:0;
  const index=i=>(i+anchor-7+12)%12;
  const positions=[32,172,346,489,617,739,853,1008,1134,1277,1385,1559];
  const profile=[470,508,525,452,406,413,352,268,408,386,324,420];
  const peaks=positions.map((x,i)=>{
    const month=index(i), n=data.peaks[month];
    return {month,x,y:profile[i]-n*(i===7?86:108),n};
  });
  const sx=peaks[7].x+123+data.dawn*101;
  const sy=peaks[7].y+94-116*data.dawn;
  const r=130+14*data.dawn;
  // 主峰的宽度来自全年活跃面的大小。峰前与峰后的月份分别牵动两侧的坡度。
  const coverage=data.peaks.reduce((a,b)=>a+b,0)/12;
  const breadth=.69+coverage*.47;
  const lean=(peaks[8].n-peaks[6].n)*.25;
  const offset=[0];
  for(const n of data.lengths)offset.push(offset.at(-1)+n);
  peaks.forEach(peak=>{
    const {month}=peak;
    peak.days=data.days.slice(offset[month],offset[month+1]);
  });
  // 河流的折返幅度与首末日跨度相关，局部河宽和岸边细节取该段的每日记录。
  function river(t) {
    const q=clamp(t,0,1.08),v=clamp(q)*(data.days.length-1),i=Math.floor(v);
    const d=mix(data.days[i],data.days[Math.min(i+1,data.days.length-1)],v-i);
    const bend=Math.sin(1.78+q*(9.56+data.flow*6.6)-3*q*q)*(.32+.68*q);
    const x=1008+(69+data.flow*95)*bend-59*q+30*Math.sin(6*q);
    const half=20+q**1.8*218+q*(16+8*data.flow)*Math.sin(4+q*12)+3*d;
    return {x,half,d};
  }
  return {peaks,sx,sy,r,river,breadth,lean};
}

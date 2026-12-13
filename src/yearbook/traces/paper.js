import { dot, line, random, rect, sparkle, tau, tint, valley } from './print.js';

export const month=i=>'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')[i];
export const weekday=i=>'SUNDAY MONDAY TUESDAY WEDNESDAY THURSDAY FRIDAY SATURDAY'.split(' ')[i];

// 月章随实有记录居中排版。印在纸上的底槽、响应点击的位置和反光遮罩共享坐标。
export function monthSlots(book){
  const months=book.months.filter(m=>m.observedDays||m.activeDays);
  const count=months.length;
  const columns=count<=1?1:count<=4?2:count<=9?3:4;
  const rows=Math.ceil(count/columns);
  const diameter=Math.min(244,402/columns,357/rows)-5;
  const stride=diameter*(columns===4?1.1:1.125);
  return months.map((m,i)=>{
    const row=Math.floor(i/columns);
    const inRow=Math.min(columns,count-row*columns);
    return {
      month:m.month,x:750+(i%columns-(inRow-1)/2)*stride,
      y:383+(row-(rows-1)/2)*stride,w:diameter,
    };
  });
}

// 取出年景的同一块底片。山峰偏右，手机比例下也保留峰顶和倒影。
export function mountainPrint(c,b,x,y,w,h,night=false){
  const image=b.landscape;
  if(!image?.width){valley(c,x,y,w,h,night);return}
  const scale=Math.max(w/image.width,h/image.height);
  const sw=w/scale,sh=h/scale;
  c.save();
  c.beginPath();c.rect(x,y,w,h);c.clip();
  c.drawImage(image,(image.width-sw)*.76,(image.height-sh)*.4,sw,sh,x,y,w,h);
  if(night){
    // 用午夜蓝套印保留雪线，星点只在上方夜空出现。
    c.globalCompositeOperation='multiply';
    rect(c,x,y,w,h,tint(c,x,y,x,y+h,'#132d66','#718ed6','#4b76bb','#1c4473'));
    c.globalCompositeOperation='screen';
    rect(c,x,y,w,h,tint(c,x,y,x,y+h,'#02102e','#091f32','#0b1c2a'));
    const rng=random(b.year*31+b.memoryDay.day);
    for(let i=0;i<95;i++){
      const u=x+rng()*w,v=y+rng()*h*.21;
      if(i%14===0)sparkle(c,u,v,rng()*3.2+1,'#ffdfac');
      else dot(c,u,v,.25+rng()*.63,'#e9f7ffbc');
    }
  }
  c.restore();
}

// 私人明信片采用当天所属月份作底纹。落笔位置来自每一日，金星落在选中的那一天。
export function monthRibbon(c,b,x,y,w,h,level){
  const {day,month}=b.memoryDay;
  const days=b.months[month-1].days;
  const unit=w/(days.length-1);
  const salt=month*.91+b.year*.13;
  const weight=d=>level(d);
  c.save();c.translate(x,y);
  for(let i=0;i<=50;i++){
    const t=i/50,k=1-t;
    c.beginPath();
    for(let j=0;j<=w;j+=2){
      const p=j/w;
      const index=p*(days.length-1),a=Math.floor(index),u=index-a;
      const f=weight(days[a])*(1-u)+weight(days[Math.min(a+1,days.length-1)])*u;
      const wave=.5+.2*Math.sin(tau*(p*1.5+t*.31)+salt)+.07*Math.cos(p*tau*3-salt);
      const v=(.56+(.34-wave-.16*f)*k+.32*t)*h;
      c.lineTo(j,v);
    }
    c.strokeStyle=i%6?'#91c8d65f':'#ffcf88b3';
    c.lineWidth=i%6?.45:.9;c.stroke();
  }
  for(const d of days){
    const u=unit*(d.day-1),v=h*(1.015-.21*weight(d));
    line(c,u,h*.98,u,v,'#eac7859e',.8);
    if(d.day===day)sparkle(c,u,v,7.2,'#ffe69f');
    else if(d.observed)dot(c,u,v,1.65,'#efd696');
  }
  c.restore();
}

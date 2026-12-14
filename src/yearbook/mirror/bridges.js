import { clamp, monthTag, pad } from '../voyage/calendar.js';
import { bitmap, disc, fbm, glow, line, pine, stops } from '../voyage/dawn.js';

const stamp=d=>pad(d.month)+'.'+pad(d.day);

// 一次遍历保留全部连续段。只看对话，空档、缓存、无对话的活动都会断开。
export function spans(days){
  const runs=[];
  for(const [i,day] of days.entries()){
    if(!day.active)continue;
    if(!days[i-1]?.active)runs.push({start:i,length:0,first:day});
    const run=runs.at(-1);
    run.length++;
    run.last=day;
  }
  return runs;
}

function select(book){
  const months=book.months.slice(book.months.findIndex(m=>m.activeDays),book.months.findLastIndex(m=>m.activeDays)+1);
  const days=months.flatMap(m=>m.days);
  const runs=spans(days);
  const peak=Math.max(0,...runs.map(r=>r.length));
  if(peak<7||runs.length<2||days.length<28)return null;
  return {runs,peak,months,days:days.length};
}

function describe({runs,peak},locale){
  const en=locale==='en';
  const leaders=runs.filter(r=>r.length===peak);
  const n=leaders.length;
  const distance=peak+(en?' days':' 天');
  const caption=en?
    n>1?[n+' stretches of daily conversation, ',distance+' each.']:
      ['Your longest run of conversation ', 'lasted '+distance+'.']:
    n===2?['有两段日子，','你恰好都连着聊了 '+distance+'。']:
    n>2?['有 '+n+' 段日子，','你都连续聊了 '+distance+'。']:
      ['最长的一段，','你连续聊了 '+distance+'。'];
  const description=(en?'Each bridge spans consecutive days in conversation. ':'一座桥连接一段连续对话的日子。')+
    leaders.map(r=>stamp(r.first)+' – '+stamp(r.last)).join(en?', ':'，')+' · '+distance;
  return {title:en?'Bridges':'长桥',caption,description};
}

export const bridges = {id:'bridges',select,describe,paint:paintBridges};

export function bridgeWork(book,en=false){
  const model=select(book);
  return model && {kind:bridges.id,...model,...describe(model,en?'en':'zh')};
}

function dusk({c,w,h,rng,top},sea,xSun){
  const sky=sea-top;
  const r=Math.min(sky*.216,w*.128),ySun=sea-.44*sky;
  const light=stops(c.createLinearGradient(0,top-sky*.25,0,sea),'#0c153400','#36284668','#ba4a4185','#ff914cce');
  c.fillStyle=light;
  c.fillRect(0,0,w,sea);
  glow(c,xSun,ySun,r*5.7,r*3.7,'#ffde9b','#f57d437e','#fc713200');
  for(let j=0;j<3;j++)disc(c,xSun,ySun,r*(1.1+j*.22),'#ffda9140',.67);
  disc(c,xSun,ySun,r,stops(c.createLinearGradient(0,ySun-r,0,ySun+r),'#fff8c9','#ffcf73','#ff8847'));
  for(let i=1;i<=16;i++){
    const u=i/16,half=r*Math.sqrt(1-u*u);
    line(c,xSun-half,ySun+r*u,xSun+half,ySun+r*u,'#ff9563bf',u*r*.036);
  }
  for(let i=0;i<95;i++){
    const x=w*rng(),y=sea-sky*(.14+.6*rng());
    line(c,x,y,x+w*rng()*.11,y,'#ffbf7934',.4+rng()*1.3);
  }
  // 傍晚的林线退到桥后，最远的山嵌进日轮。
  for(const [i,ink] of ['#8b4351a8','#543550e5','#252543','#111931','#081729'].entries()){
    const path=new Path2D();
    for(let x=0;x<=w+2;x+=2){
      const u=x/w;
      const depth=.34-.067*i+.25*Math.pow(Math.abs(u*2-1),4);
      const y=sea-sky*Math.max(.015,depth+(.37-.055*i)*fbm(u*5,8*i,6));
      path.lineTo(x,y);
      if(i>=3)pine(c,rng,x,y+1,sky*(.011+.052*rng()**2),ink);
    }
    path.lineTo(w+2,sea);path.lineTo(0,sea);c.fillStyle=ink;c.fill(path);
    if(i===2)glow(c,xSun,sea-sky*.13,w*.5,sky*.16,'#ffbe855e','#e6744400');
  }
  for(const [u,v,k] of [[-.63,-.63,.11],[-1.07,-.71,.084],[-1.33,-.46,.06]]){
    const x=xSun+r*u,y=ySun+r*v,s=k*r;
    c.beginPath();c.moveTo(x-s,y-s*.48);c.quadraticCurveTo(x-s*.2,y-s*.35,x,y);
    c.quadraticCurveTo(x+s*.3,y-s*.62,x+s,y-s*.58);
    c.quadraticCurveTo(x+s*.2,y-s*.17,x,y+s*.22);
    c.quadraticCurveTo(x-s*.5,y-s*.34,x-s,y-s*.48);
    c.fillStyle='#332439';c.fill();
  }
  c.fillStyle=stops(c.createLinearGradient(0,sea,0,h),'#442f47','#141a32','#061326');
  c.fillRect(0,sea,w,h-sea);
}

function lake({c,w,h,rng},sea,xSun,rise){
  // 取景经过像素比变换，源矩形在设备像素里，倒影的明暗与水波在纸面坐标里。
  const dpr=c.getTransform().a;
  const far=h-sea;
  const source=Math.floor(sea*dpr);
  const tile=bitmap(c.canvas.width,source);
  tile.getContext('2d').drawImage(c.canvas,0,0);
  for(let j=0;j<far;j+=1.25){
    const t=j/far;
    const offset=(rng()-.5)*(.9+35*t);
    const y=source-Math.ceil((j*1.42+3)*dpr);
    if(y<0)break;
    c.globalAlpha=.54*(1-t);
    c.drawImage(tile,0,y,tile.width,Math.ceil(2*dpr),offset,sea+j,w,1.3);
  }
  c.globalAlpha=1;
  line(c,0,sea,w,sea,'#ffcc9570');
  glow(c,xSun,sea,w*.19,rise*.8,'#ff985648','#ff853700');
  for(let j=0;j<1350;j++){
    const u=rng(),y=sea+far*u**1.65;
    const x=w*rng(),dx=(.002+.036*rng()*u)*w;
    line(c,x-dx,y,x+dx,y,rng()<.78?'#02102161':'#ceafbe23',.5+rng());
  }
  for(let j=0;j<150;j++){
    const u=rng(),y=sea+u*far*.76;
    const x=xSun+w*(rng()-.5)*(.05+u*.11),dx=w*(.004+.026*rng()**3);
    c.globalAlpha=.65*(1-u);
    line(c,x-dx,y,x+dx,y,'#ffc480',.45+rng());
  }
  c.globalAlpha=1;
}

// 桥脚落在日界线上，桥灯位于日期的中央。小屏以单线保留窄拱，孤立一天为一盏河灯。
function arch(view,run,left,unit,sea,up,hot){
  const {c,nodes}=view;
  const length=unit*run.length;
  const x=t=>left+t*length,y=t=>sea-up*4*t*(1-t);
  const ink=hot?'#ffdc83':'#a4dced';
  const edge=hot?'#fff7c5':'#d2faff';
  if(run.length===1){
    glow(c,x(.5),sea-1,7,7,'#ffd9879e','#f5771300');
    nodes.push({x:x(.5),y:sea-1,r:1.8,c:'#ffeabc'});
    return;
  }
  const arc=(height,offset,stroke,width)=>{
    c.beginPath();
    c.moveTo(left,sea+offset);c.quadraticCurveTo(x(.5),sea-2*height+offset,x(1),sea+offset);
    c.strokeStyle=stroke;c.lineWidth=width;c.stroke();
  };
  const detail=length>34&&up>13;
  const rail=clamp(up*.076,1.5,8);
  if(detail){
    for(let j=0;j<=8;j++){
      arc(up*(.66+.036*j),0,ink+(j?'62':'c5'),j?.45:1);
    }
    for(let i=0;i<run.length;i++){
      const t=(i+.5)/run.length;
      line(c,x(t),y(t),x(t),sea-(sea-y(t))*.66,ink+'7c',.6);
    }
    arc(up,-rail,ink,.9);
    arc(up,-rail*.56,ink+'95',.48);
  }
  arc(up,0,ink+'35',5);
  arc(up,0,ink,hot?1.8:1.1);
  for(let j=0;j<run.length;j++){
    const t=(j+.5)/run.length,xx=x(t),yy=y(t)-(detail?rail:0);
    if(detail)line(c,xx,yy,xx,y(t),ink+'b0',.76);
    const beacon=hot&&(j%7===0||j===run.length-1);
    if(beacon){
      glow(c,xx,yy,9,11,'#ffb335c4','#fb9d0000');
      line(c,xx,yy,xx,yy-rail,ink,.88);
    }
    const cy=beacon?yy-rail:yy;
    disc(c,xx,cy,beacon?1.78:1,edge);
    nodes.push({x:xx,y:cy,r:clamp(unit*.36,.7,beacon?2.7:1.44),c:edge});
  }
}

export function paintBridges(view,work){
  const {c,w,top,bottom,label,font,en}=view;
  const span=bottom-top,left=.061*w,width=w-2*left,unit=width/work.days;
  const sea=top+span*.69;
  const rise=Math.min(.34*span,width*.34,Math.max(span*.133,unit*work.peak*1.56));
  // 太阳落在画幅中部较长的空档，给最长的桥留下暗色轮廓。
  let open=.42,best=-Infinity;
  for(const [i,run] of work.runs.entries()){
    const prev=work.runs[i-1];
    if(!prev)continue;
    const a=prev.start+prev.length,b=run.start,mid=(a+b)/2/work.days;
    const score=(b-a)/work.days-.52*Math.abs(mid-.4);
    if(mid>.22&&mid<.76&&score>best){best=score;open=mid}
  }
  const sx=left+open*width;
  dusk(view,sea,sx);
  let cursor=0;
  for(const m of work.months){
    const center=left+unit*(cursor+m.days.length/2);
    label(width/work.months.length<font*2.45?String(m.month):en?monthTag(m.month):m.month+'月',
      center,bottom+font*.94,font,'#ffebc6');
    cursor+=m.days.length;
  }
  let lastLabel=-Infinity;
  for(const run of work.runs){
    const hot=run.length===work.peak;
    const xx=left+run.start*unit;
    const up=rise*(run.length/work.peak)**.81;
    arch(view,run,xx,unit,sea,up,hot);
    if(!hot)continue;
    const center=xx+unit*run.length*.5;
    const inset=font*3.6;
    const lx=clamp(center,left+inset,left+width-inset);
    if(lx-lastLabel>=font*7.1){
      const normal=sea-up-Math.min(17,up*.16)-font*1.74;
      const r=Math.min(.216*(sea-top),w*.128),sun=sea-.44*(sea-top);
      const nearSun=Math.abs(lx-sx)<r+inset&&Math.abs(normal-sun)<r+font;
      const ly=nearSun?sun-r-font*1.24:normal;
      line(c,lx,ly+font*.72,center,sea-up-up*.16-2,'#ffe69ea0');
      label(stamp(run.first)+' – '+stamp(run.last),lx,ly,font,'#ffefbb');
      lastLabel=lx;
    }
  }
  lake(view,sea,sx,rise);
  let d=0;
  for(const m of [...work.months,null]){
    const x=left+unit*d;
    line(c,x,sea+2,x,bottom-font*.29,'#ffdba83c',.65);
    line(c,x,bottom-font*.3,x,bottom+2,'#ffe1b4a0');
    d+=m?.days.length??0;
  }
  line(c,left,bottom,left+width,bottom,'#ffdfb259');
}

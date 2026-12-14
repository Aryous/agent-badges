// 镜映各章共用夜空、金箔和纸纹。画版缓存不随时间变形，动效只点亮对应的墨迹。
import { bitmap, seeded, glow, disc, gleam, stops } from '../voyage/dawn.js';
import { clamp } from '../voyage/calendar.js';
import { artwork } from '../story/registry.js';

const {sin,cos}=Math;
const gradient=(c,x,y,u,v,...colors)=>stops(c.createLinearGradient(x,y,u,v),...colors);

function lettering(c,text,x,y,size,color,align='center',serif=false){
  c.save();
  c.font=serif?'italic '+size+'px Baskerville, Georgia, serif':
    '500 '+size+'px "Avenir Next","PingFang SC",sans-serif';
  c.textAlign=align;c.textBaseline='middle';
  c.shadowColor='#031325';c.shadowBlur=6;
  c.fillStyle=color;c.fillText(text,x,y);
  c.restore();
}

function heavens(c,w,h,rng,warm){
  c.fillStyle=gradient(c,0,0,0,h,'#020919','#081a34',warm?'#4b455e':'#083247','#041426','#020c1e');
  c.fillRect(0,0,w,h);
  for(let i=0;i<240;i++){
    const u=rng(),y=h*(.46+.096*cos(u*6.7)+.11*sin(u*4.2)+(rng()-.5)*.23);
    glow(c,w*u,y,w*(.05+.1*rng()),h*.12,warm?'#eb8c4a0e':'#359eac14','#0b204100');
  }
  for(let i=0;i<2600;i++){
    const x=w*rng(),y=h*rng(),r=rng()**12*1.07+.17;
    c.globalAlpha=rng()*.82;
    if(i%130===0)gleam(c,x,y,1.7+r*3,'#ffdf93');
    disc(c,x,y,r,i%4?'#cff1f8':'#f4c986');
  }
  c.globalAlpha=1;
}

export function etch(work,seed,w,h,dpr,en,top){
  const plate=bitmap(w*dpr,h*dpr),c=plate.getContext('2d');
  const rng=seeded(seed),nodes=[];
  c.scale(dpr,dpr);
  heavens(c,w,h,rng,work.kind==='light');
  const font=clamp(Math.min(h*.021,w*.031),h<470?10:12,21);
  // 图形可叠化，刻字随标题单独淡入，切换章节时不会同时看见两套日期。
  const labels=[];
  const view={c,w,h,rng,nodes,top,bottom:h-Math.max(h*.103,font*3.35),font,en,label:(...args)=>labels.push(args)};
  const layer=artwork(work.kind).paint(view,work);
  const animate=typeof layer==='function'?layer:layer?.animate;
  for(let i=0;i<18000;i++){
    const x=rng()*w,y=rng()*h;
    c.fillStyle=i%4?'#cbecff13':'#000a2440';c.fillRect(x,y,.42+rng(),.64);
  }
  for(const p of nodes){
    if(p.r>1.4)glow(c,p.x,p.y,p.r*5,p.r*5,p.c+'70','#ffbe7600');
    disc(c,p.x,p.y,p.r*.7,p.c);
  }
  return {plate,nodes,top,animate,dispose:layer?.dispose,inscribe(ctx){for(const args of labels)lettering(ctx,...args)}};
}

import { etch } from './etchings.js';
import { clamp, phase } from '../voyage/calendar.js';
import { gleam, glow } from '../voyage/dawn.js';

export function gallery(book,works,seed) {
  const el=document.querySelector('#mirror'),canvas=el.querySelector('canvas'),c=canvas.getContext('2d');
  const title=el.querySelector('h2'),caption=el.querySelector('p'),text=el.querySelector('section');
  let w,h,dpr,sheet,index=-1,tapped=-10,point;
  // 最多缓存当前木刻与交接的另一幅。倒着滚动时仍使用同一对版面。
  const plates=new Map();
  function load(i){
    if(!plates.has(i))plates.set(i,etch(works[i],book,seed+i,w,h,dpr));
    return plates.get(i);
  }
  function resize(){
    if(innerWidth===w&&innerHeight===h)return;
    w=innerWidth;h=innerHeight;
    dpr=Math.min(2,devicePixelRatio,Math.sqrt(3000000/(w*h)));
    canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    sheet=null;plates.clear();
  }
  function touch(e,time) {
    point=[e.clientX,e.clientY];
    if(e.type==='click')tapped=time;
  }
  function draw(u,time,still){
    const k=Math.floor(u);
    if(k<0||k>=works.length){
      el.hidden=true;point=null;
      return;
    }
    const work=works[k],progress=u-k;
    el.hidden=false;
    resize();
    if(k!==index||!sheet){
      index=k;
      sheet=load(k);
      el.dataset.kind=work.kind;
      title.textContent=work.title;
      caption.replaceChildren(...work.caption.map(s=>{
        const span=document.createElement('span');
        span.textContent=s;return span;
      }));
    }
    const amount=phase(progress,0,.21)*(1-phase(progress,.8,1));
    // 交界处版画交叠，文字先退后进，避免停在一张全黑的空页上。
    const neighbor=progress<.5?k-1:k+1;
    for(const i of plates.keys())if(i!==k&&i!==neighbor)plates.delete(i);
    el.style.opacity=Math.min(1,u*5,(works.length-u)*5);

    text.style.opacity=phase(amount,.45,.98);
    const zoom=still?1:1+.064*(1-amount);
    canvas.style.transform='scale('+zoom+')';
    c.drawImage(sheet.plate,0,0,w,h);
    if(amount<1&&works[neighbor]){
      c.globalAlpha=(1-amount)*.5;
      c.drawImage(load(neighbor).plate,0,0,w,h);
      c.globalAlpha=1;
    }
    const age=time-tapped;
    if(still||amount===0)return;
    c.save();
    c.globalCompositeOperation='lighter';
    const scan=(time*.075)%1.3-.15;
    for(const [i,node] of sheet.nodes.entries()){
      const {x,y,r}=node;
      const dist=point?Math.hypot(point[0]-x,point[1]-y):Infinity;
      const ambient=.26*clamp(Math.sin(i*5.64+time*1.17))**4;
      const echo=age<1.8?Math.max(0,1-Math.abs(dist-age*280)/48)*(1-age/1.8):0;
      const pulse=ambient+Math.max(echo,1-phase(dist,0,135),.62*(1-phase(Math.abs(scan-x/w),0,.1)));
      if(pulse<.15)continue;
      c.globalAlpha=amount*Math.min(1,pulse);
      const b=(.54+pulse)*r;
      if(b>.9)glow(c,x,y,b*7,b*7,'#ffcf8760','#febc6700');
      gleam(c,x,y,b*2.2,node.c||'#ffedba');
    }
    c.restore();
  }
  return {draw,touch};
}

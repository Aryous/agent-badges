import { etch } from './etchings.js';
import { clamp, phase, mix, tau } from '../voyage/calendar.js';
import { gleam, glow } from '../voyage/dawn.js';
import { en } from '../language.js';
import { artwork } from '../story/registry.js';
import { coinRadius } from '../runtime/geometry.js';

// 星图的末尾，一枚章的一点光归到纪念币的外缘。只取滚动位置，回看时沿相同轨迹返回。
function gatherStars(c,nodes,w,h,p){
  const radius=coinRadius(w,h);
  c.save();
  c.globalCompositeOperation='lighter';
  for(const [i,node] of nodes.entries()){
    const q=i/nodes.length,a=tau*q;
    const t=phase(p,.67+.064*q,.91+.069*q);
    if(!t)continue;
    const pos=u=>{
      const r=radius*(1+.18*Math.sin(u*Math.PI));
      const b=a-(1-u)*1.4;
      return [mix(node.x,w/2+r*Math.sin(b),u),mix(node.y,h/2-r*Math.cos(b),u)];
    };
    const [x,y]=pos(t);
    const size=mix(node.r*2.3,3,t);
    c.globalAlpha=Math.min(1,t*6);
    c.beginPath();
    for(let j=0;j<=12;j++)c.lineTo(...pos(t-.6*t*(1-t)*(1-j/12)));
    c.strokeStyle='#ffdf8c88';c.lineWidth=.85;c.stroke();
    glow(c,x,y,size*5,size*5,'#ffdb8d97','#ffdb8d00');
    gleam(c,x,y,size,'#ffffdd');
  }
  c.restore();
}

export function gallery(book,works,seed) {
  const el=document.querySelector('#mirror'),canvas=el.querySelector('canvas'),c=canvas.getContext('2d');
  const title=el.querySelector('h2'),caption=el.querySelector('p'),text=el.querySelector('section');
  let w,h,dpr,sheet,index=-1,tapped=-10,point;
  // 最多缓存当前木刻与交接的另一幅。倒着滚动时仍使用同一对版面。
  const plates=new Map();
  function release(i){
    const cached=plates.get(i);
    if(!cached)return;
    cached.dispose?.();
    cached.plate.width=cached.plate.height=0;
    plates.delete(i);
  }
  function dispose(){
    sheet=null;
    for(const i of plates.keys())release(i);
  }
  function load(i,top){
    if(!plates.has(i)||top!=null&&plates.get(i).top!==top){
      release(i);
      plates.set(i,etch(works[i],seed+artwork(works[i].kind).plate,w,h,dpr,en,top??sheet.top));
    }
    return plates.get(i);
  }
  function resize(){
    if(innerWidth===w&&innerHeight===h)return;
    w=innerWidth;h=innerHeight;
    dpr=Math.min(2,devicePixelRatio,Math.sqrt(3000000/(w*h)));
    canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
    c.setTransform(dpr,0,0,dpr,0,0);
    dispose();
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
      index=k;point=null;tapped=-10;
      el.dataset.kind=work.kind;
      title.textContent=work.title;
      canvas.setAttribute('aria-label',work.description);
      caption.replaceChildren(...work.caption.map(s=>{
        const span=document.createElement('span');
        span.textContent=s;return span;
      }));
      sheet=load(k,Math.ceil(caption.getBoundingClientRect().bottom+h*.026));
    }
    const closing=!still&&work.kind==='constellations'&&k===works.length-1&&progress>.67;
    const amount=phase(progress,0,.21)*(1-phase(progress,closing?.67:.8,closing?.96:1));
    // 交界处版画交叠，文字先退后进，避免停在一张全黑的空页上。
    const neighbor=progress<.5?k-1:k+1;
    for(const i of plates.keys())if(i!==k&&i!==neighbor)release(i);
    el.style.opacity=closing?1-phase(progress,.94,1):Math.min(1,u*5,(works.length-u)*5);

    const opacity=phase(amount,.45,.98);
    text.style.opacity=opacity;
    const zoom=still||closing?1:1+.064*(1-amount);
    canvas.style.transform='scale('+zoom+')';
    if(closing){
      c.clearRect(0,0,w,h);
      c.globalAlpha=amount;
    }
    c.drawImage(sheet.plate,0,0,w,h);
    c.globalAlpha=1;
    if(amount<1&&works[neighbor]){
      c.globalAlpha=(1-amount)*.5;
      c.drawImage(load(neighbor).plate,0,0,w,h);
      c.globalAlpha=1;
    }
    if(opacity>0){
      c.globalAlpha=opacity;
      sheet.inscribe(c);
      c.globalAlpha=1;
    }
    if(closing){gatherStars(c,sheet.nodes,w,h,progress);return}
    const age=time-tapped;
    if(still||amount===0)return;
    if(amount===1)sheet.animate?.(c,time,point);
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
      if(b>.9)glow(c,x,y,b*7,b*7,node.c+'60','#febc6700');
      gleam(c,x,y,b*2.2,node.c);
    }
    c.restore();
  }
  return {draw,touch,dispose};
}

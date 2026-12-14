import { etch } from './etchings.js';
import { clamp, phase, monthTag, mix, tau } from '../voyage/calendar.js';
import { gleam, glow } from '../voyage/dawn.js';
import { en } from '../language.js';
import { BRANDS } from '../../brands/index.js';

// 读屏时保留图中直接刻在版上的时间、工具和度量口径。
function describe(work,book){
  if(work.description)return work.description;
  if(work.kind==='rivers'){
    const [{brand:a},{brand:b}]=BRANDS;
    const first=book.days.find(d=>d.both).date;
    return en?`Blue for ${b.name}, amber for ${a.name}. River width follows seven days of conversations. The lower scale marks each day. Gold joins shared days from ${first}.`:
      `蓝色是 ${b.name}，琥珀色是 ${a.name}。河宽取当天和前后三日的对话总量，下方逐日刻度同量等长，金线连接同日对话，首次在 ${first}。`;
  }
  if(work.kind==='light')return en?'Local hours from midnight to midnight. Each row shows how that month’s conversations were distributed over the day.':
    '每行一个月，从零点到二十四点，山峰表示各小时的对话占比。';
  if(work.kind==='branch'){
    const calls=work.metric==='dispatches';
    const subject=en?(calls?'Monthly subagent calls':'Monthly days with plans'):(calls?'每月子代理调用次数':'每月使用计划的天数');
    return subject+' · '+work.series.map((v,i)=>en?monthTag(i+1)+' '+v:(i+1)+' 月 '+v+(calls?' 次':' 天')).join(en?', ':'，');
  }
  return work.caption.join('')+' · '+book.first.date+' — '+book.last.date;
}

// 星图的末尾，一枚章的一点光归到纪念币的外缘。只取滚动位置，回看时沿相同轨迹返回。
function gatherStars(c,nodes,w,h,p){
  const radius=.2925*Math.min(w,h);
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
  function load(i,top){
    if(!plates.has(i)||top!=null&&plates.get(i).top!==top){
      plates.set(i,etch(works[i],book,seed+i,w,h,dpr,en,top??sheet.top));
    }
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
      index=k;point=null;tapped=-10;
      el.dataset.kind=work.kind;
      title.textContent=work.title;
      canvas.setAttribute('aria-label',describe(work,book));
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
    for(const i of plates.keys())if(i!==k&&i!==neighbor)plates.delete(i);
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
  return {draw,touch};
}

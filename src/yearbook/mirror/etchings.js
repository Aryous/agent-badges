// 三版星图共用夜空、金箔和纸纹。画版缓存不随时间变形，动效只点亮对应的墨迹。
import { bitmap, seeded, glow, disc, line, gleam, stops } from '../voyage/dawn.js';
import { clamp, mix, tau, monthTag } from '../voyage/calendar.js';
import { BRANDS } from '../../brands/index.js';
import { currents, ridges, branches } from './scales.js';

const {sin,cos,sqrt}=Math;
const gradient=(c,x,y,u,v,...colors)=>stops(c.createLinearGradient(x,y,u,v),...colors);
const gold='#ffdf98',ivory='#fff3cd';
const month=(m,en,short=false)=>short?String(m):en?monthTag(m):m+'月';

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

// 相邻采样点之间的曲线单调，不产生高于实际峰顶的过冲。空段没有墨迹。
function outline(values,x,base,dy,scale=1){
  const path=new Path2D();
  path.moveTo(x(-.5),base);
  for(let j=0;j<=values.length;j++){
    const a=x(j?j-1:-.5),b=x(j===values.length?j-.5:j);
    const y=base+dy*scale*(values[j-1]||0),v=base+dy*scale*(values[j]||0);
    if(y===base&&v===base){path.moveTo(b,base);continue}
    path.bezierCurveTo(mix(a,b,.43),y,mix(a,b,.57),v,b,v);
  }
  return path;
}

function sunshine(c,x,y,r,rng){
  glow(c,x,y,r*3.3,r*3,'#fff4b5','#ffad5977','#ff915800');
  for(let j=0;j<144;j++){
    const a=tau*j/144,k=1.15+rng()*1.21;
    const g=stops(c.createRadialGradient(x,y,r,x,y,r*k),'#ffdf9094','#e9bb6b00');
    line(c,x+r*cos(a),y+r*sin(a),x+r*k*cos(a),y+r*k*sin(a),g,j%6?.54:1.2);
  }
  for(const f of [1.08,1.14,1.57])disc(c,x,y,r*f,'#ffe1a960',.82);
  disc(c,x,y,r,gradient(c,0,y-r,0,y+r,'#fffbe0','#ffe195','#ffae54','#eb6050'));
  for(let j=0;j<25;j++){
    const v=(j-5)/20,d=r*sqrt(1-v*v);
    line(c,x-d,y+r*v,x+d,y+r*v,'#ffe8bbbf',.64+1.1*v);
  }
}

function dawn({c,w,h,rng,nodes,top,bottom,font,en,label},work){
  const rows=ridges(work);
  const left=Math.max(font*4.4,w*.102),right=w-Math.max(w*.069,font*2);
  const at=hour=>mix(left,right,hour/24);
  const step=(bottom-top)/(rows.length+1.86);
  const rise=step*.94;
  const Y=i=>bottom-(rows.length-1-i)*step;
  const hour=work.time.band!=null?work.time.band*6+3:(work.time.hour??work.time.to.hour)+.5;
  const radius=Math.min(.093*h,.12*w,(bottom-top)*.18);
  const sun=at(hour);
  // 日轮的明亮部分在地平线上方，晨昏交替的位置直接对准钟点。
  const horizon=Y(0)-rise;
  c.save();c.beginPath();c.rect(0,0,w,horizon);c.clip();
  sunshine(c,sun,horizon+radius*.14,radius,rng);
  c.restore();
  glow(c,sun,horizon,radius*3.05,radius*.37,'#ffdc8d8c','#ff9c4500');
  line(c,0,horizon,w,horizon,gradient(c,0,0,w,0,'#ffe2a000','#ffda9888','#ffe2a000'));
  for(let i=0;i<=24;i++){
    const x=at(i);
    if(!(i%6)){
      line(c,x,horizon,x,bottom+6,'#fff0ca40');
      label(String(i).padStart(2,'0')+':00',x,bottom+font*1.72,font,ivory);
    }else line(c,x,bottom,x,bottom+3,'#ffe1ad7a');
  }
  for(const [i,{month:m,values,band}] of rows.entries()){
    const y=Y(i);
    label(month(m,en),left-font*.98,y-font*.28,font,band?gold:values?'#c7d7e2':'#74889d','right');
    line(c,left,y,right,y,'#b9d5ef60');
    if(!values)continue;
    const x=j=>at(j+.5);
    if(band){
      const x0=at(band[0]),x1=at(band[1]);
      c.fillStyle='#ffbb5313';c.fillRect(x0,y-step,x1-x0,step);
      line(c,x0,y,x1,y,'#ffc5698a',1);
    }
    const ridge=outline(values,x,y,-rise);
    c.fillStyle=gradient(c,0,y-rise,0,y,'#86b6d7','#244268','#061428');
    c.fill(ridge);
    for(let j=1;j<=12;j++){
      c.strokeStyle=j===12?'#dceee8':j%4?'#b0e8ed30':'#fbe7b956';
      c.lineWidth=j===12?1.35:.55;
      c.stroke(outline(values,x,y,-rise,j/12));
    }
    if(band){
      c.save();c.beginPath();c.rect(at(band[0]),y-step,at(band[1])-at(band[0]),step);c.clip();
      c.fillStyle=gradient(c,0,y-step,0,y,'#ffbe50','#b0552299');c.fill(ridge);
      for(let j=1;j<19;j++){
        c.strokeStyle=j%5?'#ffcd664d':'#ffcd668a';c.lineWidth=.6;
        c.stroke(outline(values,x,y,-rise,j/19));
      }
      c.lineWidth=2;c.strokeStyle='#fff2a9';c.stroke(ridge);
      c.restore();
    }
    const peak=Math.max(...values),mean=values.reduce((a,b)=>a+b,0)/24;
    for(const [j,v] of values.entries()){
      if(!v)continue;
      const lit=band&&j>=band[0]&&j<band[1];
      const high=v===peak&&peak>mean;
      const color=lit?'#fff5b7':'#b2e4ff';
      const point={x:x(j),y:y-rise*v,r:high?2.6:lit?1.45:.65,c:color};
      nodes.push(point);
      if(high)gleam(c,point.x,point.y,4,color);
    }
  }
}

const blue=['#69f1f4','#159ed3','#bffbff'],amber=['#ffad64','#ea5032','#ffe1a2'];
// 书脊保留每一天的原始刻线，丝线只在同一段连续对话内向相邻日晕开，不跨过空日。
function silk(values){
  let curve=values;
  const layers=[curve];
  for(let k=0;k<14;k++){
    curve=curve.map((v,i)=>v ? (2*v+(curve[i-1]||v)+(curve[i+1]||v))/4 : 0);
    if([1,4,8,13].includes(k))layers.push(curve);
  }
  return layers;
}
// 以中间的日期轴为对折线。上下两岸用相同尺度，只有双方当天都有对话才在中央相连。
function river({c,w,h,nodes,top,bottom,font,en,label},book,dual){
  const {marks,months,first}=currents(book,dual);
  const narrow=w<645,span=bottom-top;
  const left=narrow?w*.061:dual?Math.max(font*8.8,w*.125):w*.066;
  const right=w*.95,width=right-left;
  const at=u=>left+width*u,x=j=>at((j+.5)/marks.length);
  const middle=top+span*.53;
  const gap=dual?span*.063:0;
  const dy=span*(dual?(narrow?.28:.379):.79);
  const dayStep=width/marks.length;
  const dateX=first?at(first.x):null;
  const y0=dual?middle:bottom-.045*span;
  const major=width/months.length<font*2.68;
  for(const {month:m,edge,center} of months){
    const xx=at(edge);
    line(c,xx,top+.14*span,xx,bottom,'#bbe2ec20',.65);
    line(c,xx,bottom-3,xx,bottom+5,'#ffeec494',.85);
    label(month(m,en,major),at(center),bottom+font*1.45,font,'#e0e9e5');
  }
  line(c,right,bottom-3,right,bottom+5,'#ffeec494',.85);
  line(c,left,bottom,right,bottom,'#ffeec447');
  if(dual){
    const r=Math.min(span*.406,width*.33),cx=at(first.x);
    glow(c,cx,y0,r*1.48,r*1.33,'#d0974340','#243e4900');
    for(const f of [.7,.97,1,1.04])disc(c,cx,y0,r*f,'#efd79933',f===1?1.05:.56);
    for(let i=0;i<120;i++){
      const a=i*tau/120,l=r+(i%10===0?6:1.6);
      line(c,cx+r*cos(a),y0+r*sin(a),cx+l*cos(a),y0+l*sin(a),'#efd79967',.67);
    }
  }
  for(const [side,inks] of (dual?[blue,amber]:[blue]).entries()){
    const sign=side?1:-1,base=y0+sign*gap;
    const values=marks.map(d=>d.values[side]);
    const [hue,shadow,light]=inks;
    const peak=base+sign*dy;
    if(dual){
      const name=BRANDS[side?0:1].brand.name;
      const yy=narrow?base+sign*(dy+font*1.4):base+sign*dy*.42;
      const xx=narrow?left:left-font*1.18;
      label(name,xx,yy,font*1.35,hue,narrow?'left':'right',true);
    }
    line(c,left,base,right,base,light+'75');
    for(const [i,v] of values.entries()){
      if(!v)continue;
      glow(c,x(i),base+sign*v*dy*.45,Math.max(dayStep*3,18),dy*(.12+v*.75),hue+'28',shadow+'00');
    }
    const layers=silk(values);
    const field=outline(layers.at(-1),x,base,sign*dy);
    c.fillStyle=gradient(c,0,base,0,peak,shadow+'38',shadow+'a8',hue+'a8');
    c.fill(field);
    c.save();c.globalCompositeOperation='lighter';
    c.globalAlpha=clamp(dayStep/4,.55,1);
    for(let j=1;j<=40;j++){
      const f=j/40,p=(1-f)*(layers.length-1),i=Math.floor(p);
      const trail=layers[i].map((v,k)=>mix(v,layers[i+1][k],p-i));
      c.strokeStyle=j===40?light+'72':j%8===0?hue+'b2':hue+'3c';
      c.lineWidth=j%8===0?1:.55;
      c.stroke(outline(trail,x,base,sign*dy,f));
    }
    c.strokeStyle=light+'85';c.lineWidth=1;c.stroke(field);
    c.restore();
    for(const [i,v] of values.entries()){
      if(!v){
        if(marks[i].trace)disc(c,x(i),base,1.32,'#b3c7ce90');
        continue;
      }
      const xx=x(i),yy=base+sign*dy*v;
      line(c,xx,base,xx,yy,light+'92',Math.min(dayStep*.42,.85));
      disc(c,xx,base,clamp(dayStep*.25,.54,1.6),hue);
      nodes.push({x:xx,y:yy,r:clamp(dayStep/3,.5,1.25)*(.76+v),c:light});
    }
  }
  if(!dual)return;
  if(!narrow)label(en?'Same day':'同日对话',left-font*1.18,y0,font*.98,gold,'right');
  for(const d of marks){
    if(!d.both)continue;
    const xx=at(d.x);
    line(c,xx,y0-gap,xx,y0+gap,gradient(c,0,y0-gap,0,y0+gap,blue[0],ivory,amber[0]),clamp(dayStep*.33,.6,1.5));
    const r=clamp(dayStep*.3,.66,2.26);
    disc(c,xx,y0,r,ivory);
    nodes.push({x:xx,y:y0,r:r*1.2,c:ivory});
  }
  const stamp=first.date.slice(5).replace('-','.');
  const dateY=top+font*.44;
  const inset=font*(en?7:4.75);
  const labelX=clamp(dateX,left+inset,right-inset);
  const size=Math.min(gap*.51,12);
  line(c,labelX,dateY+font*.84,dateX,dateY+font*1.24,'#ffda8599',.9);
  line(c,dateX,dateY+font*1.24,dateX,y0-size,gradient(c,0,dateY,0,y0,'#ffda8599','#ffdf8755','#ffe6a6'),1);
  glow(c,dateX,y0,size*4,size*4,'#ffce6099','#ffaf1600');
  disc(c,dateX,y0,size,'#ffde99',.9);
  gleam(c,dateX,y0,size*.84,ivory);
  label((en?'First shared day   ':narrow?'首次同日对话   ':'首次交汇   ')+stamp,labelX,dateY,font*1.06,gold);
}

// 细枝与母枝同色，留在所属月份的扇区内。
function sprig(c,pos,side,size,stem,tip){
  c.save();c.translate(0,-pos);c.scale(side*size,size);
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.22,.01,.46,-.31);
  c.lineWidth=.044;c.strokeStyle=stem;c.stroke();
  c.translate(.46,-.31);c.rotate(.8);
  c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.07,-.32,.46,-.74);
  c.quadraticCurveTo(.19,-.95,0,-.8);c.quadraticCurveTo(-.21,-.96,-.46,-.74);
  c.quadraticCurveTo(-.07,-.32,0,0);
  c.fillStyle=gradient(c,0,0,0,-.9,'#083637',stem);c.fill();
  c.strokeStyle=tip;c.lineWidth=.028;c.stroke();c.clip();
  for(let j=-7;j<=7;j++)line(c,0,0,j*.074,-.9,tip+'c8',.014);
  c.restore();
}

// 一月在正上方。十二枝各守一格，金叶仅长在峰值月份；叶脉有变化，外缘由实数限定。
function tree({c,w,h,nodes,top,font,en,label},work){
  const span=h*.959-top;
  const r=Math.max(1,Math.min((span-font*4.4)/2.12,(w*.5-font*3.6)/1.06));
  const x=w*.5,y=top+span*.5;
  const ticks=branches(work.series);
  glow(c,x,y,r*1.75,r*1.58,'#27816c98','#12302500');
  for(const radius of [.185,.21,.46,.73,1,1.045])disc(c,x,y,radius*r,'#efcd885a',radius===1?1:.58);
  for(let j=0;j<180;j++){
    const a=j*tau/180,l=j%15===0?1.063:j%3?1.012:1.021;
    line(c,x+r*sin(a),y-r*cos(a),x+r*l*sin(a),y-r*l*cos(a),'#ffe2a79e',.65);
  }
  for(const {month:m,value,power,gold:hot} of ticks){
    const a=(m-1)*tau/12;
    const u=sin(a),v=-cos(a),outer=r*1.06+font*1.24;
    const labelInk=hot?gold:value?'#d2f1df':'#7e9aa6';
    label(month(m,en),x+u*outer,y+v*outer,font*(hot?1.1:1),labelInk);
    if(!value){
      disc(c,x+u*r*.21,y+v*r*.21,1.5,'#ac9d7f');continue;
    }
    const length=r*(.21+.79*power),start=r*.19;
    const tip=hot?'#fff0b7':'#a5fbe2',stem=hot?'#fcba64':'#60ccac';
    const size=length-start,width=Math.min(.207*length,size*.51);
    const px=x+u*length,py=y+v*length;
    glow(c,px,py,width*2,width*2,hot?'#ffab474f':'#33e5b433','#418c8a00');
    c.save();c.translate(x,y);c.rotate(a);
    c.beginPath();c.moveTo(0,-start);
    c.quadraticCurveTo(-size*.024,-start-size*.25,0,-start-size*.56);
    c.lineWidth=1.55;c.strokeStyle=stem;c.stroke();
    if(power>.24)sprig(c,start+size*.31,1,size*.124,stem,tip);
    if(power>.48)sprig(c,start+size*.42,-1,size*.142,stem,tip);
    if(power>.71)sprig(c,start+size*.21,-1,size*.087,stem,tip);
    c.translate(0,-start-size*.47);
    const L=size*.53;
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(width*.14,-L*.4,width*.88,-L*.55,width,-L*.89);
    for(let j=0;j<=72;j++){
      const f=1-j/36;
      const shape=1-.115*f*f-.093*Math.exp(-f*f*400)-.028*(1+cos(31*f));
      c.lineTo(width*f,-L*shape);
    }
    c.bezierCurveTo(-width*.88,-L*.55,-width*.14,-L*.4,0,0);
    c.fillStyle=gradient(c,0,0,0,-L,'#0c2833',hot?'#a65423':'#146754',stem);
    c.fill();c.lineWidth=1;c.strokeStyle=tip;c.stroke();c.clip();
    for(let j=-26;j<=26;j++){
      const f=j/26;
      c.beginPath();c.moveTo(0,0);
      c.quadraticCurveTo(width*f*.27,-L*.55,width*f,-L);
      c.strokeStyle=tip+(j%4?'73':'db');c.lineWidth=j%4?.48:.95;c.stroke();
    }
    c.restore();
    disc(c,px,py,hot?2.5:1.48,tip);
    nodes.push({x:px,y:py,r:hot?3.2:1.3,c:tip});
    if(hot)gleam(c,px,py,6.1,ivory);
  }
  disc(c,x,y,r*.175,'#052135');
  disc(c,x,y,r*.17,'#f0be68',1);
  gleam(c,x,y,r*.097,gold);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    disc(c,x+r*.145*sin(a),y-r*.145*cos(a),r*.0055,gold);
  }
}

export function etch(work,book,seed,w,h,dpr,en,top){
  const plate=bitmap(w*dpr,h*dpr),c=plate.getContext('2d');
  const rng=seeded(seed),nodes=[];
  c.scale(dpr,dpr);
  heavens(c,w,h,rng,work.kind==='light');
  const font=clamp(Math.min(h*.021,w*.031),h<470?10:12,21);
  // 图形可叠化，刻字随标题单独淡入，切换章节时不会同时看见两套日期。
  const labels=[];
  const view={c,w,h,rng,nodes,top,bottom:h-Math.max(h*.103,font*3.35),font,en,label:(...args)=>labels.push(args)};
  if(work.kind==='light')dawn(view,work);
  else if(work.kind==='branch')tree(view,work);
  else river(view,book,work.kind==='rivers');
  for(let i=0;i<18000;i++){
    const x=rng()*w,y=rng()*h;
    c.fillStyle=i%4?'#cbecff13':'#000a2440';c.fillRect(x,y,.42+rng(),.64);
  }
  for(const p of nodes){
    if(p.r>1.4)glow(c,p.x,p.y,p.r*5,p.r*5,p.c+'70','#ffbe7600');
    disc(c,p.x,p.y,p.r*.7,p.c);
  }
  return {plate,nodes,top,inscribe(ctx){for(const args of labels)lettering(ctx,...args)}};
}

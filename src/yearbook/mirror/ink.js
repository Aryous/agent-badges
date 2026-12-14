import { disc, gleam, glow, line, stops } from '../voyage/dawn.js';
import { clamp, mix, tau, monthTag, pad } from '../voyage/calendar.js';
import { currents, ridges, branches } from './scales.js';

const {sin,cos,sqrt}=Math;
const gradient=(c,x,y,u,v,...colors)=>stops(c.createLinearGradient(x,y,u,v),...colors);
const gold='#ffdf98',ivory='#fff3cd';
const month=(m,en,short=false)=>short?String(m):en?monthTag(m):m+'月';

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

const blue=['#69f1f4','#159ed3','#bffbff'];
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
// 单条河流的日尺保留每一次孤立的用量或对话。
function tide({c,w,nodes,top,bottom,font,en,label},{marks,months}){
  const span=bottom-top,left=w*.066,right=w*.95,width=right-left;
  const at=u=>left+width*u,x=j=>at((j+.5)/marks.length);
  const dy=span*.79,dayStep=width/marks.length;
  const major=width/months.length<font*2.68;
  for(const {month:m,edge,center} of months){
    const xx=at(edge);
    line(c,xx,top+.14*span,xx,bottom,'#bbe2ec20',.65);
    line(c,xx,bottom-3,xx,bottom+5,'#ffeec494',.85);
    label(month(m,en,major),at(center),bottom+font*1.45,font,'#e0e9e5');
  }
  line(c,right,bottom-3,right,bottom+5,'#ffeec494',.85);
  line(c,left,bottom,right,bottom,'#ffeec447');
  const sign=-1,base=bottom-.045*span,peak=base-dy;
  const values=marks.map(d=>d.values[0]);
  const [hue,shadow,light]=blue;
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


// 画版的几何与文字共享一份取材结果。缺少钟点的月份只保留位置。
export const light = {
  id:'light',
  select: (_, {clock,time}) => time ? {hours:clock,time} : null,
  describe({time},locale){
    const en=locale==='en',t=(zh,english)=>en?english:zh;
    const month=m=>en?monthTag(m):m+' 月';
    const hour=h=>pad(h)+':00';
    const part=t(['凌晨','上午','午后','晚上'],['midnight to six','morning','afternoon','evening'])[time.band];
    const caption=part?
      t([month(time.start)+'到 '+month(time.end)+'，',part+'的对话最密。'],
        [month(time.start)+' — '+month(time.end)+' · ',part+' conversations led the way.']):
      time.hour==null?
      t([month(time.from.month)+'，'+hour(time.from.hour)+' 最热闹。',month(time.to.month)+'，换成了 '+hour(time.to.hour)+'。'],
        [month(time.from.month)+' peaked at '+hour(time.from.hour)+'. ',month(time.to.month)+' at '+hour(time.to.hour)+'.']):
      t([hour(time.hour)+' 这一小时，','对话最密。'],['Conversations peaked at '+hour(time.hour)+'.']);
    const description=t('每行一个月，从零点到二十四点，山峰表示各小时的对话占比。',
      'Local hours from midnight to midnight. Each row shows how that month’s conversations were distributed over the day.');
    return {title:t('晨昏','Daybreak'),caption,description};
  },
  paint:dawn,
};

export const branch = {
  id:'branch',
  select({dispatches,plans},insights){
    if(dispatches.filter(Boolean).length>=2)return {series:dispatches,metric:'dispatches'};
    if(!insights.hasBlueprint&&plans.filter(Boolean).length>=2)return {series:plans,metric:'plans'};
    return null;
  },
  describe({series,metric},locale){
    const en=locale==='en',t=(zh,english)=>en?english:zh;
    const month=m=>en?monthTag(m):m+' 月';
    const fork=metric==='dispatches';
    const peak=series.indexOf(Math.max(...series)),when=month(peak+1),n=series[peak];
    const tied=series.filter(v=>v===n).length>1;
    const span=series.filter(Boolean).length;
    const calls=tied?t([span+' 个月里，','都有子代理的身影。'],['Subagents appeared in '+span+' months.']):
      t([when+'，','你调用了 '+n+' 次子代理。'],['Subagent calls peaked in '+when,' at '+n+'.']);
    const subject=fork?t('每月子代理调用次数','Monthly subagent calls'):t('每月使用计划的天数','Monthly days with plans');
    const description=subject+' · '+series.flatMap((v,i)=>v==null?[]:[month(i+1)+' '+v+(en?'':fork?' 次':' 天')]).join(en?', ':'，');
    return {title:fork?t('分枝','Branching'):t('草图','First lines'),description,
      caption:fork?calls:t([when+'，','有 '+n+' 天用到了计划功能。'],
        ['Planning in '+when+' · '+n+(n===1?' day':' days')])};
  },
  paint:tree,
};

export const tideWork = {
  id:'tide',
  select(book){
    if(book.totals.observedDays<4)return null;
    const {first,last,totals,usageOnly}=book;
    return {...currents(book,false),first,last,totals,usageOnly};
  },
  describe({first,last,totals,usageOnly},locale){
    const en=locale==='en',t=(zh,english)=>en?english:zh;
    const month=m=>en?monthTag(m):m+' 月';
    const range=first.month===last.month?month(first.month):month(first.month)+t(' 至 ',' — ')+month(last.month);
    const subject=usageOnly&&totals.tokens?t('每日用量','Daily tokens'):
      totals.activeDays?t('每日对话','Daily conversations'):t('留下记录的日子','Days on record');
    const caption=[range+' · '+subject];
    return {title:t('潮汐','Tides'),caption,description:caption[0]+' · '+first.date+' — '+last.date};
  },
  paint:tide,
};

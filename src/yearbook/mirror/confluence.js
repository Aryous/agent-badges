import { clamp, mix, monthTag, phase, tau } from '../voyage/calendar.js';
import { disc, gleam, glow, line, stops } from '../voyage/dawn.js';
import { brandById } from '../../brands/index.js';
import { channelIds } from '../../data/annual/calendar.js';
import { currents } from './scales.js';

const blue=['#43ecee','#008cbf','#c5ffff'],amber=['#ffae52','#e55027','#ffefbc'];
const gold='#ffdb8b',white='#fff5ca';
const {sin,cos,PI,sqrt}=Math;

// 一条河的宽度取当天及前后三日的对话总量。日尺始终保留原值，周内空档不画成对话日。
export function waterways(book){
  const {marks,months,first}=currents(book,true);
  const n=marks.length;
  const joined=marks.flatMap((d,i)=>d.both?[i]:[]);
  const weeks=marks.map((_,i)=>{
    const slice=marks.slice(Math.max(0,i-3),i+4);
    return {paired:slice.filter(d=>d.both).length,
      turns:[0,1].map(s=>slice.reduce((sum,d)=>sum+d.counts[s],0))};
  });
  const peak=Math.max(1,...weeks.flatMap(d=>d.turns));
  const channels=[0,1].map(s=>({
    start:marks.findIndex(d=>d.values[s]>0),end:marks.findLastIndex(d=>d.values[s]>0),
    width:weeks.map(d=>sqrt(d.turns[s]/peak)),
  }));
  // 让水流在首次同日和交集最密的几段穿插。为留出回弯，太近的交汇保留金线，不再打结。
  const knots=joined.slice(0,1);
  const space=Math.max(8,n*.135);
  for(const i of [...joined].sort((a,b)=>weeks[b].paired-weeks[a].paired||
    Math.min(...weeks[b].turns)-Math.min(...weeks[a].turns)||a-b)){
    if(knots.every(k=>Math.abs(i-k)>=space))knots.push(i);
  }
  knots.sort((a,b)=>a-b);
  return {marks,months,first,channels,knots,joined};
}

// 弯道只承载水流。两个中心线在共有日期上交换前后；河宽、日尺、金线各自编码一个量。
function bends(i,knots,n){
  const k=knots.findLastIndex(d=>d<=i);
  const t=(i-knots[0])/n;
  const wave=k===-1?-Math.tanh(-t*13):
    (k%2?-1:1)*(k+1===knots.length?Math.tanh((i-knots[k])/n*13):
      sin(PI*(i-knots[k])/(knots[k+1]-knots[k])));
  const drift=.087*sin(t*tau*2.47)-.061*sin(t*tau*3.6);
  return [.49+drift,wave*(.178-.026*cos(t*tau*2.5))];
}

function stroke(c,path,ink,width){
  c.strokeStyle=ink;c.lineWidth=width;c.stroke(path);
}

function interpolate(row,x){
  const i=Math.floor(x);
  return mix(row[i],row[Math.min(i+1,row.length-1)],phase(x-i,0,1));
}

// 四层不同笔触的细丝，最外一层钉在一周流量上，内部用较宽的笔端消去锯齿。
function silkLayers(width){
  const layers=[width];
  let row=width;
  for(let j=0;j<48;j++){
    row=row.map((v,i)=>(row[i-1]??v)*.25+v*.5+(row[i+1]??v)*.25);
    if([3,15,47].includes(j))layers.push(row);
  }
  return layers;
}

function compass(c,x,y,r){
  glow(c,x,y,r*1.5,r*1.45,'#ffcc7b38','#805d3700');
  for(const f of [.37,.63,.93,.966,1])disc(c,x,y,r*f,'#d9ba7e44',f===1?1:.55);
  for(let j=0;j<180;j++){
    const a=tau*j/180,dx=cos(a),dy=sin(a),len=j%15===0?9:j%5===0?4:1.5;
    line(c,x+r*dx,y+r*dy,x+(r+len)*dx,y+(r+len)*dy,'#fcce8268',.73);
  }
}

function paintRivers(view,model){
  const {c,w,nodes,top,bottom,font,en,label,rng}=view;
  const {marks,months,first,channels,knots,joined}=model;
  const n=marks.length,small=w<660,span=bottom-top;
  const left=w*(small?.064:.074),right=w-left,ww=right-left,step=ww/n;
  const x=i=>left+step*(i+.5);

  const mid=bottom-span*.089;
  const firstX=x(knots[0]);

  const tagY=top+font*.46;
  const endY=bottom+font*1.48;
  const clearance=font*(en?6.7:4.7);
  const tight=ww<font*(en?35:30);
  const tagX=clamp(firstX,left+clearance+(tight?0:font*8),right-clearance-(tight?0:font*11));
  const fontScale=tight?.94:1.06;
  const tag=(en?'First shared day  ':small?'首次同日  ':'首次交汇  ')+first.date.slice(5).replace('-','.');
  const labelY=tight?tagY+font*2.03:tagY;
  const y0=labelY+font*.98,height=mid-span*.078-y0;
  const starY=y0+bends(knots[0],knots,n)[0]*height;
  const bendsAt=i=>bends(i,knots,n);

  for(const m of months){
    const xx=left+ww*m.edge;
    line(c,xx,y0+height*.1,xx,bottom,stops(c.createLinearGradient(0,y0,0,bottom),'#aecde100','#aecde11a','#aecde13d'),.67);
    line(c,xx,bottom-2,xx,bottom+5,'#fbdaa083',.8);
    label(ww/months.length<font*2.4?String(m.month):en?monthTag(m.month):m.month+'月',
      left+ww*m.center,endY,font,'#e6e9e6');
  }
  line(c,right,bottom-2,right,bottom+5,'#fbdaa083',.8);
  // 两岸署名用同一笔墨，在窄屏上为首次日期单独留一行。
  for(const [s,[hue,,pale]] of [blue,amber].entries()){
    const sign=s?-1:1,xx=s?right:left;
    const swatch=font*2.15;
    for(let j=-2;j<=2;j++){
      const path=new Path2D();
      path.moveTo(xx,tagY+font*.22);
      path.bezierCurveTo(xx+sign*swatch*.27,tagY-font*(.48+j*.19),
        xx+sign*swatch*.63,tagY+font*(.42+j*.18),xx+sign*swatch,tagY-font*.22);
      stroke(c,path,j?hue+'bb':pale,j?.73:1.23);
    }
    label(brandById(s?channelIds.a:channelIds.b).brand.name,xx+sign*(swatch+font*.49),tagY,font*(small?1.17:1.29),hue,s?'right':'left',true);
  }
  const radius=Math.min(height*.47,ww*.267);
  compass(c,firstX,starY,radius);
  line(c,tagX,labelY+font*.82,firstX,labelY+font*1.39,'#ffde95a0');
  line(c,firstX,labelY+font*1.39,firstX,mid,stops(c.createLinearGradient(0,labelY,0,mid),'#ffda8f99','#ffdf7944','#fff3c2ae'),.8);
  label(tag,tagX,labelY,fontScale*font,gold);

  const paths=[];
  for(const [side,inks] of [blue,amber].entries()){
    const [hue,shadow,pale]=inks;
    const {width,start,end}=channels[side];
    const layers=silkLayers(width);
    const samples=[];
    // 河道从首笔记录到末笔记录，局部流量为零的河段只留空白。
    const count=Math.ceil((end-start)*Math.max(3,step/1.6));
    for(let j=0;j<=count;j++){
      const i=mix(start,end,j/count);
      const [bed,offset]=bendsAt(i);
      const level=interpolate(width,i);
      const scale=height*.174;
      const wet=phase(level,0,.018);
      const core=interpolate(layers[3],i);
      const y=y0+height*(bed+(side?-1:1)*offset);
      samples.push({x:x(i),y,wet,level,core,scale,profile:layers.map(row=>interpolate(row,i))});
    }
    // 每个水段最外沿在首尾半日内收至河心，避免留下垂直断面。
    const taper=Math.min(step*.47,4);
    for(const [p,sign] of [[samples[0],-1],[samples.at(-1),1]]){
      const edge={...p,x:p.x+taper*sign,wet:0};
      if(sign<0)samples.unshift(edge);else samples.push(edge);
    }
    paths.push(samples);
    c.save();c.globalCompositeOperation='screen';
    for(let i=0;i<samples.length;i+=Math.max(1,Math.round(samples.length*13/ww))){
      const {x:xx,y,level,core,scale}=samples[i];
      if(!level)continue;
      glow(c,xx,y,Math.max(40,ww*.058),scale*(.58+core*1.6),hue+'1b',shadow+'06',shadow+'00');
    }

    // 两岸的微光在浅水处一起退去，避免丝线聚在一处过曝。
    const thread=(ink,k)=>{
      const gradient=c.createLinearGradient(x(start),0,x(end),0);
      for(let i=start;i<=end;i++){
        const gain=clamp(.15+width[i]*1.7,0,1);
        gradient.addColorStop((i-start)/(end-start),ink+Math.round(255*k*gain).toString(16).padStart(2,'0'));
      }
      return gradient;
    };
    const threads=[thread(shadow,.24),thread(hue,.145),thread(hue,.64),thread(pale,.54)];
    // 在水面上以长短笔交织出丝带，浪尖再落一层锋利的白金线。
    const trace=(q,j,layer)=>{
      const path=new Path2D();
      let down=false;
      for(const {x:xx,y,profile,scale,wet,level} of samples){
        if(!level){down=false;continue}
        const v=xx/ww;
        const twist=.16*(1-q*q)*(sin(v*24+side*4+j*.21)+.72*cos(v*13+j*.28));
        const yy=y+scale*(q+twist)*profile[layer]*wet;
        if(!down)path.moveTo(xx,yy);
        else path.lineTo(xx,yy);
        down=true;
      }
      return path;
    };
    c.lineCap='round';c.lineJoin='round';
    // 极细的引线连缀短缺口，不在无记录处续画有宽度的水流。
    for(let i=start+1;i<end;i++){
      if(width[i]||!width[i-1])continue;
      let j=i;
      while(j<end&&!width[j])j++;
      if(j-i>12)continue;
      const thread=new Path2D();
      for(let k=i-1;k<=j;k+=.25){
        const [a,b]=bendsAt(k);
        thread.lineTo(x(k),y0+height*(a+(side?-b:b)));
      }
      stroke(c,thread,hue+'7f',.85);
    }
    const beam=trace(0,0,3);
    for(const [k,ink] of [[.6,shadow+'0d'],[.27,hue+'0b'],[.11,hue+'1a']])stroke(c,beam,ink,k*height*.21);
    for(let j=-33;j<=33;j++){
      const q=j/33;
      const layer=Math.abs(q)>.93?0:Math.abs(q)>.72?1:Math.abs(q)>.5?2:3;
      const path=trace(q,j,layer);
      const strong=j%11===0;
      stroke(c,path,threads[strong?2:j%3?1:0],strong?1.42:.58);
      if(strong)stroke(c,path,threads[3],.66);
    }
    for(let j=0;j<5;j++){
      const f=(j-2)/4.6;
      const streak=trace(f,17+j,3);
      stroke(c,streak,hue+'18',3.2);
      stroke(c,streak,j%3?threads[2]:threads[3],j%3?.8:1.33);
    }
    for(let i=0;i<samples.length;i+=2){
      const {x:xx,y,core,level,scale}=samples[i];
      if(!level||rng()>.46)continue;
      const yy=y+(rng()-.5)*scale*core*2.38;
      disc(c,xx,yy,.35+rng()**3*1.18,pale+'94');
    }
    c.restore();
  }

  // 所有同日都在两条水脉间留下金丝，日尺上的金点一一对应，独用日不连线。
  for(const i of joined){
    const [axis,offset]=bendsAt(i);
    const yy=y0+height*axis,v=height*offset,xx=x(i);
    const r=clamp(step*.27,.88,2);
    if(knots.includes(i))continue;
    const ink=stops(c.createLinearGradient(0,yy+v,0,yy-v),blue[0]+'55','#ffecb9bc',amber[0]+'55');
    line(c,xx,yy+v,xx,yy-v,ink,Math.min(step*.41,.8));
    glow(c,xx,yy,10*r,8*r,'#ffd97067','#df802000');
    nodes.push({x:xx,y:yy,r:r*1.21,c:white});
  }
  for(const i of knots){
    const yy=y0+height*bendsAt(i)[0],xx=x(i);
    const size=clamp(height*.027,4,11)*(i===knots[0]?1:.72);
    glow(c,xx,yy,size*4.5,size*3.7,'#fffae1','#ffbc5045','#ff950000');
    if(i===knots[0])disc(c,xx,yy,size*1.35,'#ffeaaf',1.03);
    disc(c,xx,yy,size*.85,'#5e411b96');
    gleam(c,xx,yy,size,white);
    nodes.push({x:xx,y:yy,r:size*.41,c:white});
  }

  // 放回准确的逐日刻线。两款工具同量等长，与河道共用横坐标。
  const gap=clamp(span*.009,2,6),size=span*.079;
  line(c,left,mid,right,mid,'#fad49341',.65);
  for(const [i,{values,both}] of marks.entries()){
    const xx=x(i);
    for(const [s,v] of values.entries()){
      if(!v)continue;
      const sign=s?1:-1;
      const y=mid+sign*gap;
      line(c,xx,y,xx,y+sign*size*v,[blue,amber][s][0]+'db',clamp(step*.56,.84,2.5));
    }
    if(both)disc(c,xx,mid,clamp(step*.31,.64,1.58),gold);
  }
  // 光沿各自的水流移动；暂停时整幅画仍然包含所有信息。
  return (ctx,time,point)=>{
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(const [s,samples] of paths.entries()){
      const hue=[blue,amber][s][0];
      for(let k=0;k<19;k++){
        const t=(time*(.026+.0013*(k%7))+.618*k+s*.36)%1;
        const i=Math.floor((samples.length-1)*t);
        const {x:xx,y,wet,core,scale}=samples[i];
        if(!wet)continue;
        const strength=wet*sin(PI*t);
        const spread=sin(k*34.2)*.66;
        const r=1+strength;
        const pos=p=>p.y+p.scale*p.core*spread;
        ctx.globalAlpha=strength*.86;
        const tail=new Path2D();
        for(let a=Math.max(i-9,0);a<=i;a++){
          const p=samples[a];
          if(!p.wet||!samples[a-1]?.wet)tail.moveTo(p.x,pos(p));else tail.lineTo(p.x,pos(p));
        }
        stroke(ctx,tail,hue+'6a',.9);
        const yy=y+scale*core*spread;
        glow(ctx,xx,yy,6*r,4*r,hue+'80',hue+'00');
        disc(ctx,xx,yy,r*.84,white);
      }
    }
    if(point&&point[0]>left&&point[0]<right&&point[1]>top&&point[1]<bottom){
      const i=Math.min(n-1,Math.floor((point[0]-left)/step)),xx=x(i);
      ctx.globalAlpha=1;
      for(const s of channels.keys()){
        if(!marks[i].values[s])continue;
        const [axis,v]=bendsAt(i),yy=y0+height*(axis+(s?-v:v));
        line(ctx,xx,mid,xx,yy,'#fff3ce61',.83);
        gleam(ctx,xx,yy,4.6,white);
      }
    }
    ctx.restore();
  };
}

export const rivers = {
  id:'rivers',
  select(book,{meeting,busy}){
    if(book.totals.both<2)return null;
    return {...waterways(book),meeting,busy};
  },
  describe({meeting,busy},locale){
    const en=locale==='en';
    const date=meeting.month+' 月 '+meeting.day+' 日';
    const caption=en
      ? busy?['You used both tools on more days in '+monthTag(busy),' than in any other month.']:
        ['First shared day · '+monthTag(meeting.month)+' '+meeting.day]
      : busy?['两边都有对话的日子，',busy+' 月最多。']:[date+'，','第一次在同一天用到两款工具。'];
    const a=brandById(channelIds.a).brand.name,b=brandById(channelIds.b).brand.name;
    const description=en
      ? `Blue for ${b}, amber for ${a}. River width follows seven days of conversations. The lower scale marks each day. Gold joins shared days from ${meeting.date}.`
      : `蓝色是 ${b}，琥珀色是 ${a}。河宽取当天和前后三日的对话总量，下方逐日刻度同量等长，金线连接同日对话，首次在 ${meeting.date}。`;
    return {title:en?'Confluence':'合流',caption,description};
  },
  paint:paintRivers,
};

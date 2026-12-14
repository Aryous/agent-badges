import { monthTag, tau } from '../voyage/calendar.js';
import { disc, fbm, gleam, glow, line, stops } from '../voyage/dawn.js';

// 只有按月汇总的去重计划天数。每道金箔占一格，不为它指定某一天。
function select({plans}){
  const peak=Math.max(...plans);
  if(peak<5||plans.filter(Boolean).length<3)return null;
  const months=plans.map((days,i)=>({month:i+1,days,high:days===peak}));
  return {months,peak};
}

function describe({months,peak},locale){
  const en=locale==='en';
  const leaders=months.filter(m=>m.high);
  const name=m=>en?monthTag(m):m+' 月';
  const caption=leaders.length===1?
    (en?['You used planning on '+peak+' days ', 'in '+name(leaders[0].month)+'.']:
      [name(leaders[0].month)+'，','有 '+peak+' 天用到了计划功能。']):
    (leaders.length===2?
      (en?['You used planning on '+peak+' days ', 'in both '+name(leaders[0].month)+' and '+name(leaders[1].month)+'.']:
        [name(leaders[0].month)+'和 '+name(leaders[1].month)+'，','各有 '+peak+' 天用到了计划功能。']):
      (en?['Planning peaked at '+peak+' days ', 'in '+leaders.length+' months.']:
        ['有 '+leaders.length+' 个月，','各有 '+peak+' 天用到了计划功能。']));
  const description=(en?'Days using planning by month. ':'每月使用计划功能的天数。')+
    months.filter(m=>m.days!=null).map(m=>name(m.month)+' '+m.days+(en?'':' 天')).join(en?', ':'，');
  return {title:en?'Blueprint':'蓝图',caption,description};
}

export const blueprint={id:'blueprint',select,describe,paint:paintBlueprint};

export function blueprintWork(plans,en=false){
  const model=select({plans});
  return model && {kind:blueprint.id,...model,...describe(model,en?'en':'zh')};
}

// 以扇钉为圆心的十二面折扇。窄幅将整把扇子侧转，月份保持正立。
export function paintBlueprint({c,w,h,top,bottom,nodes,font,label,rng,en},work){
  const {sin,cos,PI}=Math;
  const span=bottom-top;
  const vertical=w<span*1.23;
  const radius=Math.min(vertical?w*.76:span*.826,vertical?span*.457:w*.441);
  const cx=vertical?w*.5+radius*.46:w*.5;
  const cy=vertical?top+span*.53:top+span*.5+radius*.535;
  const angle=PI*.91,inc=angle/12,start=-angle/2-(vertical?PI/2:0);
  const point=(a,r)=>[cx+sin(a)*r*radius,cy-cos(a)*r*radius];
  const path=(a,b,r,q)=>{
    const p=new Path2D();
    p.arc(cx,cy,r*radius,a-PI/2,b-PI/2);
    p.arc(cx,cy,q*radius,b-PI/2,a-PI/2,true);p.closePath();
    return p;
  };
  const contour=(a,b,r,ink,width=.7)=>{
    c.beginPath();c.arc(cx,cy,r*radius,a-PI/2,b-PI/2);
    c.strokeStyle=ink;c.lineWidth=width;c.stroke();
  };
  const patina=(a,b,r,...inks)=>stops(c.createLinearGradient(...point(a,r),...point(b,r)),...inks);
  glow(c,cx,cy,w*.73,h*.77,'#07161c','#043335aa','#16385900');
  // 极细的等高线从纸面延伸至扇外，承接开场的山脉。
  for(let j=0;j<37;j++){
    const p=new Path2D();
    for(let i=-1;i<=301;i++){
      const f=i/300;
      const y=top+span*(.37+j*.014+fbm(3.8*f,j*.015,6)*.56+.13*cos(f*9));
      p.lineTo(f*w,y);
    }
    c.strokeStyle=j%6?'#65bdae21':'#d7d09240';c.lineWidth=j%6?.56:.9;c.stroke(p);
  }
  const gold='#ffda8b',edge='#fedfa4';
  c.save();c.shadowBlur=radius*.103;c.shadowColor='#01091dd6';c.shadowOffsetY=radius*.057;
  c.fillStyle='#061622';c.fill(path(start,start+angle,1,.236));c.restore();
  const floor=.323,room=.566;
  const step=room/work.peak;
  const foil=new Path2D();
  for(const [i,{month,days,high}] of work.months.entries()){
    const a=start+i*inc,b=a+inc,axis=(a+b)/2;
    const tone=patina(a,b,.77,'#123a51','#1b6572','#185364','#093048','#0b2032');
    c.fillStyle=tone;c.fill(path(a,b,1,.23));
    // 每月的内缘相同，外缘按计划天数线性展开；无计划的纸面只留折痕。
    if(days){
      c.fillStyle=high?patina(a,b,.67,'#97411e','#ee962e','#ffe7a0','#ca6a20','#713115'):
        patina(a,b,.67,'#846239','#d99154','#f8cd83','#bb763c','#775032');
      const patch=path(a,b,floor+step*days,floor);
      foil.addPath(patch);
      c.fill(patch);
      for(let j=1;j<=days;j++){
        const f=floor+step*j;
        contour(a,b,f,'#50260ba1',.95);
        contour(a,b,f-.0042,j%5?'#fff3c380':'#fffcdb',j%5?.51:1.21);
      }
      const r=floor+step*days;
      contour(a,b,r,edge,1.25);
      const [x,y]=point(axis,r);
      nodes.push({x,y,r:high?3.6:1.62,c:'#fff9d5'});
      if(high)gleam(c,x,y,8,'#fffce2');
    }
    for(let j=1;j<work.peak;j++){
      if(j>days&&j%5===0)contour(a,b,floor+j*step,'#dee3c04f');
    }
    const fold=(from,to,inks)=>{
      c.fillStyle=patina(from,to,.76,...inks);
      c.fill(path(from,to,1,.23));
    };
    fold(a,axis,['#00203559','#feeba22f']);
    fold(axis,b,['#1a060281','#01041210']);
    for(const t of [a,axis]){
      line(c,...point(t,.24),...point(t,1),t===axis?'#fff0b770':'#020e21d1',t===axis?.72:1.14);
      line(c,...point(t,.017),...point(t,.278),'#45220c',radius*.012);
      line(c,...point(t,.017),...point(t,.278),t===axis?'#b07240':'#f4cd90',radius*.0063);
    }
    const [xx,yy]=point(axis,1+font*1.42/radius);
    const compact=radius*inc<font*2.89;
    label(compact?String(month):en?monthTag(month):month+'月',xx,yy,font,high?gold:days?'#e5eee0':'#96afae');
    // 蚀金扇边一月一瓣，最外层只烫细边，不占用读数。
    for(let j=1;j<12;j++){
      const t=a+j*inc/12;
      line(c,...point(t,.966),...point(t,j%3?.979:.99),'#ffdf9566',.52);
    }
    gleam(c,...point(axis,.932),radius*.013,high?gold:'#f7d399b0');
  }
  for(const r of [.23,.244,.31,floor,.905,.96,.99,1])
    contour(start,start+angle,r,'#f4da94bf',r===1||r===.23?1.46:.72);
  for(const a of [start,start+angle]){
    line(c,...point(a,-.044),...point(a,1.017),'#5c341d',radius*.022);
    line(c,...point(a,-.044),...point(a,1.017),'#ffc688',radius*.009);
  }
  // 藏青纸纤维只留在扇面。
  c.save();c.clip(path(start,start+angle,1,.23));
  for(let i=0;i<10500;i++){
    const [x,y]=point(start+angle*rng(),Math.sqrt(rng()));
    c.fillStyle=i%4?'#fff2ba24':'#0b152e80';
    c.fillRect(x,y,rng()*1.25+.4,rng()+.24);
  }
  c.restore();
  disc(c,cx,cy,radius*.063,'#4e2614');
  disc(c,cx,cy,radius*.056,stops(c.createLinearGradient(cx,cy-radius*.06,cx,cy+radius*.06),'#ffeec2','#ca7a35','#75401d','#ffc876'));
  disc(c,cx,cy,radius*.042,'#0d3647');
  for(let j=0;j<12;j++)disc(c,...point(j*tau/12,.034),radius*.0027,edge);
  gleam(c,cx,cy,.023*radius,gold);
  // 金箔的反光随视线扫过，只落在有记录的部分。
  return (ctx,time,point)=>{
    ctx.save();
    ctx.clip(foil);
    const pos=point?(vertical?point[1]-cy:point[0]-cx):radius*1.44*sin(time*.49);
    const band=radius*.21;
    ctx.translate(cx,cy);
    if(vertical)ctx.rotate(Math.PI/2);
    ctx.fillStyle=stops(ctx.createLinearGradient(pos-band,0,pos+band,0),
      '#fffab600','#fff5cd6a','#fffab600');
    ctx.fillRect(pos-band,-radius*1.1,2*band,2.2*radius);
    ctx.restore();
  };
}

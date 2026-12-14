import { singlePage } from './leaves.js';
import { socket } from './vesper.js';
import { createCabinet } from './cabinet.js';
import { monthSlots } from './paper.js';
import { createPostage } from './postage.js';
import { rect, frame, shadow, tint, type, sheet, mix, dot, line, mono } from './print.js';
import { slips, makePlates } from './plates.js';

const H=680,W=500,PI=Math.PI;
function board(c,x,w){
  for(const [blur,dx,dy,col] of [[60,23,31,'#1909039c'],[18,8,15,'#130607bc'],[7,4,8,'#190503ab']]){
    c.save();shadow(c,blur,dx,dy,col);rect(c,x,-5,w,696,'#071629',17);c.restore();
  }
  rect(c,x,-5,w,696,'#0b1a2a',16);
  frame(c,x+1,-5,w-2,693,'#305273',2,16);
  for(let i=7;i>0;i--)rect(c,x+6+i*.36,3+i,w-12,680,i%2?'#988266':'#dbcaa6',15);
}
function extras(c,[post,ticket,month],a,look){
  const pull=id=>look.hover===id?look.amount:0;
  const card=pull('bookmark'),stub=pull('ticket'),tab=pull('postmark'),ribbon=pull('ribbon');
  c.save();c.translate(681-66*a,45-27*card);c.rotate(-.114+.058*card);
  shadow(c,9,2,6);c.drawImage(post,-142,-94,267,196);c.restore();
  c.save();c.translate(938+29*stub,518);c.rotate(.14-.079*stub);
  shadow(c,9,4,7);c.drawImage(ticket,-131,-59,260,118);c.restore();
  c.save();c.translate(929+18*tab,221);c.rotate(-.106+.068*tab);
  shadow(c,8,2,4);rect(c,0,-39,105,74,'#f3dbac',7);
  shadow(c,0,0,0,'transparent');rect(c,3,-36,99,68,'#ae381f',5);
  c.translate(82,-2);c.rotate(PI/2);type(c,month,0,5,'bold 17px '+mono,'#ffebca','center',1);
  c.restore();
  c.save();c.translate(807,657);c.rotate(.14+.12*ribbon);c.scale(1,1+.27*ribbon);shadow(c,7+3*ribbon,3,4);
  c.beginPath();c.moveTo(0,0);c.lineTo(0,86);c.lineTo(15,74);c.lineTo(30,86);c.lineTo(30,0);
  c.fillStyle=tint(c,0,0,30,0,'#531816','#c73c27','#8e2319','#b43a22','#591115');c.fill();
  c.restore();
}
function spine(c){
  rect(c,455,0,99,H,tint(c,455,0,554,0,'#391b0500','#381b0512','#2c0e0540','#23120376','#47291134','#49291210','#552a0800'));
  line(c,W,0,W,H,'#27130077',1.5);
  for(let i=0;i<7;i++){
    const y=81+81*i;
    line(c,499,y,499,y+28,'#402b19bc',3);
    line(c,500,y,500,y+28,'#f5daa4e6',1.65);
    for(const k of [y,y+28])dot(c,500,k,1.8,'#301b10a6');
  }
}

// 按弧长积分纸面切向量。投影到书桌后，沿纸面法线换用背面的印刷内容。
// 封面是硬板，内页随抬起高度变弯，纸端投影始终围绕同一条书缝。
function curl(c,front,back,t,rigid=false){
  const n=144, step=W/n, base=t*PI,lift=Math.sin(base);
  const bend=rigid?0:lift*1.36;
  let x=0,z=0,last=0,mag=1;
  const strips=[];
  for(let i=0;i<n;i++){
    const f=(i+.5)/n, theta=base+(f-.45)*bend;
    x+=Math.cos(theta)*step;
    z+=Math.sin(theta)*step;
    const zoom=1/(1-z/2800),right=x*zoom;
    strips.push({i,f,dx:right-last,left:last,m:(zoom+mag)*.5,theta});
    last=right;mag=zoom;
  }
  c.save();c.translate(500,340);
  const from=last*.68,width=150*lift;
  c.save();c.globalAlpha=.32*lift;
  rect(c,from-width,-340,width*2,680,tint(c,from-width,0,from+width+.001,0,'#190b0200','#190b02','#190b0200'));c.restore();
  for(const {i,f,dx,left,m,theta} of strips){
    const a=dx>0?front:back;
    const u=dx>0?i:n-i-1,y=-340*m;
    const w=Math.abs(dx)+.72,xx=Math.min(left,left+dx);
    c.drawImage(a,u*a.width/n,0,a.width/n,a.height,xx,y,w,-2*y);
    const l=Math.cos(theta)*Math.cos(theta)*.32;
    c.fillStyle='rgba(42,18,6,'+lift*(.36-l)+')';c.fillRect(xx,y,w,-2*y);
  }
  c.restore();
}
function medal(c,image,x,y,w){
  if(!image?.naturalWidth)return;
  c.save();shadow(c,5,1.4,3);c.drawImage(image,x-w/2,y-w/2,w,w);c.restore();
}
function hinged(c,img,x,y,width,height,f){
  const zoom=1+.16*Math.sin(PI*f),w=width*Math.abs(Math.cos(PI*f))*zoom,h=height*zoom;
  if(w<1)return;
  c.save();c.translate(x,y);c.rotate(-.08+.135*f);shadow(c,20,7,10);
  c.drawImage(img,-w/2,-h/2,w,h);c.restore();
}
export function createBinding(canvas,b,t,en,collection,refresh){
  const plates=makePlates(b,t,en),scraps=slips(b);
  const months=monthSlots(b).map(({month,...slot})=>({...slot,entry:collection.months[month-1]}));
  const c=canvas.getContext('2d'),thumbs=new Map();
  let w,h,dpr,phone;
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;phone=singlePage(w,h);
    memo=baseImage=null;
    dpr=Math.min(2.4,Math.max(1.35,devicePixelRatio),Math.sqrt(5600000/(w*h)));
    canvas.width=w*dpr;canvas.height=h*dpr;
    return phone;
  }
  function thumb(item){
    if(!thumbs.has(item)){
      const image=new Image();image.onload=refresh;
      thumbs.set(item,image);collection.preview(item,image);
    }
    return thumbs.get(item);
  }
  const cabinet=createCabinet(b,thumb,t),postage=createPostage(b);
  let look={};
  const layout=(s)=>{
    const fold=s.fold??0,shut=s.page===0;
    const span=shut?661:phone?(fold?408:556):1160+410*fold;
    const wideH=Math.min(h*.84,h-102)/810;
    const scale=Math.min(w/span,h<510?h/885:wideH);
    // 折页打开时，竖屏只留出一截红色页边，避免露出半行统计。
    const wingCenter=Math.max(1173,Math.min(1220,938+w/(2*scale)));
    const center=shut?758:phone?(fold?wingCenter:s.side?750:250):515+164*fold;
    const angle=shut?-.053:-.006;
    return {center,scale,angle};
  };
  function cells(s){
    if(s.page===1)return months;
    if(s.page===6&&s.lid)return cabinet.cells(s.tray,phone);
    return [];
  }
  function spread(s){
    const page=s.page,ctx=sheet(1000,H);
    ctx.drawImage(plates.get(page,phone),page?0:500,0,page?1000:500,H);
    if(page===1){
      for(const {x,y,w,entry} of cells(s)){
        const lift=look.hover===entry?look.amount:0;
        if(look.lifted!==entry)medal(ctx,thumb(entry),x,y-5*lift,w*(1+lift*.08));
      }
    }
    if(page===2&&!s.fold){
      ctx.save();shadow(ctx,8,-3,4);rect(ctx,955,222,47,209,'#fff0cb',6);
      shadow(ctx,0,0,0,'transparent');
      for(let i=0;i<3;i++)rect(ctx,965+i*5,293,1.5,64,'#bc9470',1);
      ctx.strokeStyle='#a13321';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(984,316);ctx.lineTo(992,325);ctx.lineTo(984,334);ctx.stroke();ctx.restore();
    }
    if(page===5){
      ctx.save();ctx.translate(740,330);ctx.rotate(.048);shadow(ctx,14,2,6);
      rect(ctx,-185,-135,380,281,'#cbb085',3);ctx.restore();
      hinged(ctx,plates.card[+(s.card>=.5)],746,323,398,289,s.card);
      postage.draw(ctx,{hover:look.hover,lift:look.amount,lifted:look.lifted});
    }
    if(page===7&&look.lifted!=='coin'){
      const {x,y,r}=socket;
      ctx.save();shadow(ctx,14,4,7,'#020b16');ctx.drawImage(plates.coin,x-r,y-r,2*r,2*r);ctx.restore();
    }
    return ctx.canvas;
  }
  // 换页前把本次展示的物件固定在纸面上，翻动过程中只重投影，不重排。
  let memo,baseImage;
  function wing(f){
    // 右页内侧缝了一张四折经折装年历。连续改变四个折面的倾角与投影。
    const dx=363/4,w=dx*Math.sin(PI*f/2),lift=19*Math.cos(PI*f/2);
    if(w<.1)return;
    c.save();shadow(c,15,3,7);rect(c,994,0,4*w,H,'#c6ad89',3);c.restore();
    for(let i=0;i<4;i++){
      const x=994+i*w,k=i%2?-1:1;
      const steps=f===1?1:24;
      for(let j=0;j<steps;j++){
        const u=j/steps;
        const h=lift*(k>0?u:1-u);
        c.drawImage(plates.fold,2*dx*(i+u),0,2*dx/steps,H*2,x+w*u,-h,w/steps+.6,H+2*h);
      }
      c.save();c.globalAlpha=.11+.55*(1-f);
      rect(c,x,0,w,H,tint(c,x,0,x+w,0,k>0?'#5c2f0f':'#fff9e6','#502c1700',k<0?'#593011':'#fff9e6'));
      c.restore();
    }
  }
  function compose(s){
    const print=spread(s),left=sheet(500,H),right=sheet(500,H);
    left.drawImage(print,0,0,1000,1360,0,0,500,H);
    right.drawImage(print,1000,0,1000,1360,0,0,500,H);
    return {left:left.canvas,right:right.canvas};
  }
  // 翻过展开的折页时先把纸收回，倒着读时让它在新页落稳后展开。
  const smooth=(p,l,r)=>{
    const t=Math.max(0,Math.min(1,(p-l)/(r-l)));
    return t*t*(3-2*t);
  };
  // 盒子摆上桌时手记仍停在明信片。回到终章，先合盖，推走木盒，再翻过最后一张纸。
  function onDesk(s,fx){
    const from=s.page===6,to=fx?.to??s,stay=from&&to.page===6;
    const item=from?s:to,other=from?to:s;
    const v=stay?1:from?1-fx.p:fx.p;
    const dock=item.lid?smooth(v,0,.59):v;
    const opened=stay?mix(s.lid,to.lid,fx?.p??0):item.lid*smooth(v,.55,1);
    const box=cabinet.pose(w,h,phone,dock,opened);
    const parked={page:5,side:+phone,card:1,fold:0};
    let page=parked,turn=null;
    if(!stay){
      if(other.page===5)page={...other,card:mix(other.card,1,dock)};
      else if(dock<1){
        page=other;
        turn={key:'page',to:parked,p:smooth(dock,0,.86)};
      }
    }
    project(page,turn,{dock,box,opened});
    c.setTransform(dpr,0,0,dpr,0,0);
    const slide=fx?.key==='tray'?{dest:to.tray,p:fx.p}:null;
    cabinet.draw(c,box,phone,opened,item.tray,look,slide);
    return {...box,w,h,caseWidth:box.w,caseHeight:box.h};
  }
  function draw(s,fx,objects={}){
    look=objects;
    const layout=s.page===6||fx?.to.page===6?onDesk(s,fx):paper(s,fx);
    // 点击区与实物使用同一份投影，包括偏离书页中线的收藏盒。
    const {a,b,c:cc,d,e,f}=c.getTransform();
    layout.transform='matrix('+[a,b,cc,d,e,f].map(n=>n/dpr).join(',')+')';
    return layout;
  }
  function paper(s,fx){
    if(fx?.key==='page'&&(s.fold||fx.to.fold)){
      const flat={...(s.fold?s:fx.to),fold:0};
      const u=s.fold?fx.p:1-fx.p;
      if(u<.35)return s.fold
        ?project(s,{key:'fold',to:flat,p:u/.35})
        :project(flat,{key:'fold',to:fx.to,p:1-u/.35});
      return s.fold
        ?project(flat,{...fx,p:(u-.35)/.65})
        :project(s,{...fx,to:flat,p:(1-u)/.65});
    }
    return project(s,fx);
  }
  function project(s,fx,desk){
    const base=layout(s),to=fx?layout(fx.to):base,p=fx?.p??0,dock=desk?.dock??0;
    const angle=mix(mix(base.angle,to.angle,p),-.091,dock);
    const scale=mix(base.scale,to.scale,p)*(1-.26*dock);
    const center=mix(base.center,to.center,p);
    let x=w/2,y=h*.49;
    if(desk){
      if(phone){
        x=mix(x,w*.29,dock);
        y=mix(y,desk.box.y-desk.box.h*desk.box.scale/2-h*.114-340*scale,dock);
      }else{
        const limit=desk.box.x-desk.box.scale*desk.box.w/2;
        x=mix(x,limit-(1090-center)*scale-Math.min(w*.05,80),dock);
        y=mix(y,h*.53,dock);
      }
    }
    c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height);
    c.scale(dpr,dpr);c.translate(x,y);
    c.rotate(angle);c.scale(scale,scale);c.translate(-center,-340);
    const sheetTurn=fx?.key==='page';
    const open=mix(+!!s.page,+!!fx?.to.page,p);
    if(open>0){
      const coverWidth=sheetTurn&&(!s.page||!fx.to.page)?Math.max(0,-Math.cos(open*PI)):1;
      const x=500-507*coverWidth;
      board(c,x,507*coverWidth+507);
    }else board(c,500,507);
    extras(c,scraps,open,look);
    if(sheetTurn){
      baseImage=null;
      const next=s.page<fx.to.page;
      const a=next?s:fx.to, b=next?fx.to:s,progress=next?p:1-p;
      if(!memo)memo=[compose(a),compose(b)];
      const [old,fresh]=memo;
      if(a.page)c.drawImage(old.left,0,0,500,H);
      else if(open>.5)rect(c,500+500*Math.cos(PI*open),0,-500*Math.cos(PI*open),H,'#162e4b',13);
      c.drawImage(fresh.right,500,0,500,H);
      if(a.page)spine(c);
      curl(c,old.right,fresh.left,progress,!a.page);
    }else{
      memo=null;
      const val=key=>fx?.key===key?mix(s[key],fx.to[key],p):s[key];
      const f=val('fold');
      // 开合收藏盒与举起徽章时，桌边的书页保持不动，复用已合成的纸面。
      const parked=desk&&s.page===5&&s.card===1;
      const reuse=parked ? baseImage?.parked : fx&&fx.key!=='card'&&baseImage?.animation===fx;
      if(!reuse){
        // 折页单独投影，底纸在整个手势中只画一次。
        const still={...s,card:val('card'),fold:fx?.key==='fold' ? 1 : f};
        baseImage={image:spread(still),animation:fx,parked};
      }
      const img=baseImage.image;
      c.drawImage(img,0,0,1000,H);
      if(s.page)spine(c);
      if(s.page===2&&f>0)wing(f);
    }
    return {scale,angle,center,w,h};
  }
  function dispose(){
    for(const image of thumbs.values())image.onload=null;
    thumbs.clear();
    memo=baseImage=null;
    canvas.width=canvas.height=0;
  }
  return {draw,resize,cells,thumb,postage,dispose,prepare:()=>cabinet.prepare(phone)};
}

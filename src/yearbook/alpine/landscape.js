import { seeded, rough, fbm, summit, pine, birds, ripple, stops, glow, gleam, disc, line, bitmap, lowerTint } from '../voyage/dawn.js';
import { clamp, mix, phase, tau } from '../voyage/calendar.js';
import { profile } from './profile.js';

const {sin,cos,exp,abs,min,max,sqrt}=Math;
const W=1620,H=1000,bank=597;
const blend=(a,b,t)=>'rgb('+a.map((v,i)=>Math.round(mix(v,b[i],t))).join(',')+')';
const ink=(c,p,color)=>{c.fillStyle=color;c.fill(p)};

function atmosphere(c,{sx,sy,r},{seed, dawn}) {
  const rnd=seeded(seed^513);
  const top=blend([4,14,39],[11,53,69],dawn),mid=blend([32,55,83],[64,126,133],dawn);
  const lit=blend([233,124,86],[254,202,113],dawn);
  const tint=stops(c.createLinearGradient(0,-220,0,600),'#030b20',top,mid,lit,'#f4d397');
  c.fillStyle=tint;c.fillRect(-400,-1000,2500,1740);
  glow(c,sx,sy,775,532,'#ffe597',dawn>.46?'#fbb46bba':'#f18a5db8','#e17a4900');
  const m=bitmap(1060,380),g=m.getContext('2d'),fog=g.createImageData(m.width,m.height);
  for(let y=0,k=0;y<m.height;y++)for(let x=0;x<m.width;x++,k+=4){
    const X=2*x-250, Y=2*y-145;
    const a=fbm(X/353,Y/209,5),b=fbm(X/210+a,Y/74+a,4);
    const f=fbm(X/250,Y/20+b*1.9,4)+a*.9+.7*b;
    fog.data[k]=248;fog.data[k+1]=174+63*dawn;fog.data[k+2]=114+40*dawn;
    fog.data[k+3]=clamp((f-.05)*1.2)*117*phase(Y,sy-217,sy+94);
  }
  g.putImageData(fog,0,0);c.drawImage(m,-250,-145,2120,760);
  const shade=stops(c.createLinearGradient(-50,0,830,0),'#091d36d9','#061e34af','#081b3100');
  c.fillStyle=shade;c.fillRect(-400,-460,1300,1050);
  for(let i=0;i<5900;i++){
    const x=-180+rnd()*2040,y=-682+rnd()*1030,a=rnd()**9;
    c.globalAlpha=(.26+rnd()*.74)*(1-phase(y,42,325));
    if(a>.86)glow(c,x,y,7,7,'#fff4ca42','#fff5d100');
    disc(c,x,y,.22+a*1.18,i%3?'#ffe0a1':'#badff8');
  }
  c.globalAlpha=1;
  glow(c,sx,sy,2.1*r,2.1*r,'#fff4cbdb','#ffbc647a','#ffa45600');
  const rays=stops(c.createRadialGradient(sx,sy,r,sx,sy,3*r),'#ffe292d9','#ffd68751','#ffd88400');
  for(let j=0;j<180;j++){
    const a=tau*j/180,b=r*(1.32+1.71*rnd());
    line(c,sx+r*cos(a),sy+r*sin(a),sx+b*cos(a),sy+b*sin(a),rays,j%3?.7:1.7);
  }
  for(const i of [1.055,1.16,1.67,2.28])disc(c,sx,sy,i*r,i<1.3?'#ffe9be97':'#ffda9d3f',.9);
  disc(c,sx,sy,r,stops(c.createLinearGradient(0,sy-r,0,sy+r),'#fffee0','#fff3b4','#ffde7d','#fea34b','#f7693e'));
  disc(c,sx,sy,r,'#fff6ca',2.2);
  for(let k=0;k<19;k++){
    const y=(k/19+.01)*r,s=sqrt(r*r-y*y);
    line(c,sx-s,sy+y,sx+s,sy+y,'#ffe9a9a6',.8+.14*k);
  }
  for(let i=0;i<110;i++){
    const x=sx+(rnd()-.5)*1250,y=sy+31+sin(x/112)*41+rnd()*185;
    line(c,x,y,x+55*rnd()+2,y-.35,'#ffe3a968',.5+rnd()*1.6);
  }
  for(const [x,y,k] of [[710,111,6],[651,134,3],[840,156,3],[1335,81,6],[1459,200,4],[382,92,3],[1005,-45,6]]){
    glow(c,x,y,22,22,'#ffc26e66','#ffd06b00');gleam(c,x,y,k,'#fff4c7');
  }
}

// 每月一座有受光面与背阴面的峰，坡脊刻入当月每日的变化。
function flank(c,peak,data,rnd,i){
  const {x,y,n}=peak;
  const span=153+66*rnd()+n*42, h=bank-y+30;
  c.save();c.translate(x,y);c.scale(i%3===1?-1:1,1);
  const days=peak.days;
  const p=[-1.56*span,h+15];
  for(let j=-16;j<=16;j++){
    const a=j/16,s=abs(a),v=days[Math.round((a+1)*.5*(days.length-1))];
    const edge=s*(.85+.13*sin(13*a+i))-.042*v+.1*(rnd()-.5);
    p.push(a*span,j===0?0:max(8,h*edge));
  }
  p.push(1.5*span,h+12);
  const outline=rough(p,rnd,.103);
  const shade=stops(c.createLinearGradient(0,0,0,h),i%2?'#16445b':'#275969','#397f87','#efa966');
  ink(c,outline,shade);c.clip(outline);
  const plane=(points,col)=>ink(c,rough(points,rnd,.127),col);
  plane([0,0,span,-15,span,h,36,h*.76,48,h*.67,5,h*.38,11,h*.26],'#769a90');
  plane([0,0,-24,h*.35,-18,h*.34,-58,h*.88,-94,h,-span,h,-span,-3],'#245771');
  plane([0,0,-32,h*.46,2,h*.29,-18,h*.54,19,h*.22,10,h*.37,27,h*.34,23,h*.48,82,h*.56,50,h*.38,span,h*.65,span,0,0,-31,-span,0,-span,h*.55,-64,h*.53,-31,h*.28,-37,h*.37],'#afccc2');
  plane([0,-15,99,0,104,h*.51,30,h*.21,44,h*.41,5,h*.17,-8,h*.28,0,0],'#ffdda0');
  for(let j=0;j<31;j++){
    const s=rnd(),u=rnd()>.4?1:-1;
    const X=u*span*s*.44,Y=h*s*.44;
    c.beginPath();c.moveTo(X,Y);
    c.bezierCurveTo(X+u*16,Y+29,X+u*(14+20*rnd()),Y+h*.24,X+u*86,Y+h*.4);
    c.strokeStyle=j%2?'#ffcb775c':'#c2e9da4c';c.lineWidth=.89;c.stroke();
  }
  c.restore();
}

function range(c,m,data) {
  const {peaks,sx,sy,r}=m,rnd=seeded(data.seed^221);
  for(let i=0;i<3;i++){
    const dots=[];
    for(let x=-400;x<2020;x+=rnd()*45+31){
      const f=.24+.76*phase(x,380,860);
      const y=552-f*(213-45*i+fbm(x/151,29+i,4)*120+75*rnd());
      dots.push(x,max(y,sy+100-.0027*(x-sx)**2));
    }
    const p=rough(dots,rnd,.16);p.lineTo(2130,650);p.lineTo(-400,650);
    ink(c,p,['#da9f7e99','#bb9076','#67929a'][i]);
  }
  for(const i of [0,2,4,6,8,10,1,3,5,9,11])flank(c,peaks[i],data,rnd,i);
  const peak=peaks[7],bulk=(bank+24-peak.y)/536;
  c.save();
  c.translate(peak.x,peak.y);c.transform(1,0,m.lean,1,0,0);
  summit(c,0,0,bulk,m.breadth,data.seed^849);
  // 每天在主峰阴面錾一道明暗不同的岩纹，横向位置遵循当月日期。
  for(const [j,v] of peak.days.entries()){
    const x=-72+j*3.4,y=147+abs(x)*1.36;
    const l=15+v*119;
    c.beginPath();c.moveTo(x,y);
    c.bezierCurveTo(x-5,y+.5*l,x-l*.45,y+l*.65,x-l*.91,y+l);
    c.strokeStyle=v>.48?'#7ac3c590':'#6699b16b';c.lineWidth=.42+v;c.stroke();
  }
  c.restore();
  glow(c,sx,sy,1.44*r,1.44*r,'#ffdd7d59','#ffd98200');
  c.save();c.translate(-400,0);lowerTint(c,2420,bank-170,bank+17,'#53adac00','#9aaf977a','#ffe2a8');c.restore();
  for(let i=0;i<96;i++){
    const x=rnd()*1960-130,y=bank-31-rnd()*89+16*cos(x/109);
    glow(c,x,y,28+rnd()*232,1+rnd()*15,'#fff5cb46','#ffdcaa00');
  }
  c.globalCompositeOperation='source-atop';
  c.fillStyle=stops(c.createLinearGradient(0,0,766,0),'#051a31db','#062539b3','#0b294100');
  c.fillRect(-400,0,1180,670);
  c.globalCompositeOperation='source-over';
}

function glen(c,m,data) {
  const rnd=seeded(data.seed^624);
  const woods=data.woods;
  // 由远及近刻出十二道杉林；两岸各自向谷口消失。
  for(let z=0;z<6;z++)for(let side=0;side<2;side++){
    const sign=side===0?1:-1, density=woods[2*z+side];
    const y=bank-39+z*10;
    const end=1020+sign*(100-z*54)+38*cos(z*3.2);
    const path=new Path2D();
    const fill=['#69908c','#4a898b','#336f78','#195768','#103f55','#0e3544'][z];
    for(let x=side?2020:-400;(end-x)*sign>0;x+=sign*(.97+rnd()*1.68)){
      const f=clamp(abs(x-end)/780);
      const Y=y-f**.66*(95-27*(1-phase(x,280,570))+37*fbm(x/148,3*z,3)+19*cos(x/91+z));
      path.lineTo(x,Y);
      if(rnd()<.19+.81*density)pine(c,rnd,x,Y+2,(4+z*2.5)*(.52+rnd()*.79)*(.4+f),fill,0);
    }
    path.lineTo(end,y);path.lineTo(end,671);path.lineTo(side?2020:-400,671);
    ink(c,path,fill);
    glow(c,end,y-3,540,15,'#fadaa036','#fbd98f00');
  }
  glow(c,1018,bank-23,490,88,'#fff0ba8b','#ffc28600');
}

// 从河口上溯，岸线、水、涟漪都使用同一个截面。岸边的金线随着每日的密度断续。
function stream(c,m,data) {
  const rnd=seeded(data.seed^4031),depth=H-bank;
  const section=y=>m.river(y/depth);
  c.fillStyle=stops(c.createLinearGradient(0,bank,0,H),'#478889','#226872','#104554','#082434','#051827');
  c.fillRect(-400,bank,2420,560);
  for(let y=0;y<depth+96;y++){
    const {x,half,d}=section(y);
    const t=y/depth;
    for(const side of [-1,1]){
      const X=x+side*(half+3);
      for(let k=0;k<4;k++){
        const u=rnd()**1.9*800,length=rnd()*42;
        const v=X+side*(2+u);
        line(c,v,y+bank,v+length*side,y+bank+.4,rnd()>.36?'#07273742':'#74b3a434',rnd()+.36);
      }
    }
    const g=stops(c.createLinearGradient(x-half,0,x+half,0),
      '#296f77','#52a697','#87c0aa','#52a397','#b9d6ac','#589887','#196474');
    line(c,x-half,y+bank,x+half,y+bank,g,2.5);
    line(c,x-half,y+bank,x+half,y+bank,'rgba(3,49,72,'+clamp(t*.8-.09)+')',2.5);
    const core=x+half*.21+sin(t*12)*half*.24;
    line(c,core-half*.14,y+bank,core+half*.14,y+bank,'#f8db8319',2);
    for(let j=0;j<18;j++){
      const p=rnd(),u=x+(p-.5)*half*2;
      const f=exp(-26*((u-core)/half)**2);
      const size=min((1-p)*half,2+rnd()*(5+t*27));
      c.globalAlpha=(.31+.68*rnd())*(.4+.65*f);
      line(c,u,bank+y,u+size,bank+y,(rnd()<f*.85?'#ffedac':rnd()<.46?'#9fe0c9':'#17425b'),.5+rnd());
    }
    c.globalAlpha=1;
    const v=half*(.05+.13*rnd());
    if(rnd()<.82)line(c,core-v,bank+y,core+v*.9,bank+y,rnd()<.54?'#fff7c8':'#ffcf72',.55+rnd()*1.3);
    if(y<depth&&rnd()<.35+d*.6)for(const side of [-1,1]){
      const u=x+side*half;
      line(c,u-side*2,bank+y,u+side*(1.4+rnd()*7),bank+y,'#ffe199',.9+rnd());
    }
  }
  for(const sign of [-1,1]) {
    const p=new Path2D();
    for(let k=0;k<=depth+90;k++){
      const {x,half}=section(k);
      p.lineTo(x+sign*half,bank+k);
    }
    c.strokeStyle='#ffda87dc';c.lineWidth=1.12;c.stroke(p);
  }
  glow(c,1010,bank,246,64,'#fff8cf9e','#e7ccb300');
}

// 山脚伸出的林地绕开河道，前景与湖岸分版，在横向视差中有各自的速度。
function banks(c,m,data) {
  const rnd=seeded(data.seed^197);
  for(const side of [-1,1]){
    for(let j=0;j<6;j++){
      const t=.036+j*.171, s=m.river(t), end=s.x+side*(s.half+27+42*t);
      const z=side===1?1:0,v=data.woods[j*2+z];
      const y=bank+t*403,clr=['#2b6569','#164e5e','#103d4a','#0b3040','#082637','#071c2d'][j];
      const p=new Path2D();
      let i=0;
      while(i<1450){
        const x=end+side*i,f=clamp(i/560);
        const h=y-(80+46*j)*f**.74*(.90+fbm(x/210,39+j*5+side,4)*.38+.09*sin(x/125));
        p.lineTo(x,h);
        const a=(.3+f*.67)*(6+j*11)*(.45+rnd());
        if(rnd()<.33+.66*v)pine(c,rnd,x,h+1,a,clr,0);
        i+=.78+rnd()*(1+a*.13);
      }
      p.lineTo(end+side*1500,y+6);p.lineTo(end,y+1);p.closePath();
      ink(c,p,clr);
      c.save();c.clip(p);
      for(let u=0;u<19;u++){
        c.beginPath();
        for(let q=0;q<1380;q+=6){
          const x=end+side*q;
          const k=clamp(q/760);
          c.lineTo(x,y-u*.057*k**.72*(120+53*j)*(1+.12*sin(x/134+u*.12)+.24*fbm(x/346,u/24+j*4)));
        }
        c.strokeStyle=u%3?'#a0decd23':'#efcd7a30';c.lineWidth=.67;c.stroke();
      }
      c.restore();
      line(c,end,y,end+side*220,y+.2,'#fbd080a6',1);
      for(let u=0;u<70;u++){
        const X=end+side*rnd()*270,Y=y+rnd()*(6+4*j);
        line(c,X,Y,X+side*(3+50*rnd()),Y,u%4?'#082739c2':'#efb7646d',.47+rnd());
      }
    }
  }
}

function trees(c,m,data) {
  const rnd=seeded(data.seed^312);
  for(const side of [-1,1]) {
    const color='#041828';
    for(let j=0;j<54;j++){
      const x=side<0?rnd()*645:W-rnd()*341;
      const h=(side<0?330:392)*(1-.67*clamp((side<0?x:W-x)/490))*(.6+rnd()*.48);
      pine(c,rnd,x,1050,h,color,0);
    }
    const row=side<0?[[4,377],[94,470],[217,359],[304,264],[402,370],[511,289],[623,168],[728,131]]:
      [[-19,601],[64,421],[143,361],[214,298],[285,184],[307,224],[390,99]];
    for(const [u,h] of row){
      const x=side<0?u:W-u;
      pine(c,rnd,x,1030,h*(.95+.18*rnd()),'#021321',-side);
    }
  }
  c.fillStyle=stops(c.createLinearGradient(0,850,0,1025),'#05122000','#010a1b38','#01091cae');
  c.fillRect(-400,850,2420,310);
}

// 官网预览只在一块静态画布上套印，避免与页面里的三维徽章争用显存。
export function proof(canvas,data){
  const m=profile(data);
  canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d');
  for(const draw of [atmosphere,range,glen,stream,banks,trees]){
    c.save(); draw(c,m,data); c.restore();
  }
}

// 同一套版的三个取景框。山脊在屏幕重排、环形珐琅和内页之间不重新抽样。
export function landscape(canvas,data){
  const m=profile(data), c=canvas.getContext('2d',{alpha:false});
  const density=innerWidth<680?1:min(1.47,max(1.16,devicePixelRatio*.80));
  function layer(lo,hi,paint,d=density) {
    const plate=bitmap(2420*d,(hi-lo)*d),ctx=plate.getContext('2d');
    ctx.scale(d,d);ctx.translate(400,-lo);
    paint(ctx,m,data);
    const draw=(g,x,y)=>g.drawImage(plate,-400+x,lo+y,2420,hi-lo);
    draw.plate=plate;
    return draw;
  }
  const air=layer(-1000,610,atmosphere,min(density,1.12));
  const peaks=layer(128,665,range);
  const woods=layer(325,672,glen);
  const water=layer(bank,1095,stream);
  const coast=layer(220,1070,banks);
  const firs=layer(300,1140,trees);
  const tile=bitmap(351,331),p=tile.getContext('2d'),dust=p.createImageData(tile.width,tile.height);
  const rnd=seeded(data.seed);
  for(let i=0;i<dust.data.length;i+=4){
    const n=rnd()+rnd()-1;
    dust.data[i]=dust.data[i+1]=dust.data[i+2]=n>0?255:0;
    dust.data[i+3]=n>0?n*20:-n*43;
  }
  p.putImageData(dust,0,0);
  const waves=[];
  let camera,clock=0,lift=-Infinity;
  function touch(px,py,kind){
    if(!camera)return false;
    const {ox,oy,s,focus,dx,dy}=camera;
    const x=(px-ox)/s+focus-dx*9,y=(py-oy)/s-dy*6;
    const tap=kind==='tap';
    if(y<bank){
      if(tap&&clock-lift>2)lift=clock;
      return false;
    }
    const cross=m.river((y-bank)/403);
    if(Math.abs(x-cross.x)>cross.half)return false;
    const last=waves.at(-1);
    if(!tap&&last&&(clock-last.start<.12||Math.hypot(last.x-x,last.y-y)<21))return false;
    if(waves.length>=7)waves.shift();
    waves.push({x,y,tap,start:clock,seed:x*.16+y*.31+clock});
    return true;
  }
  function paint(g,time=0,dx=0,dy=0,rise=0,live=false) {
    air(g,1.3*dx,1.4*dy+rise*.63);
    g.save();g.translate(2*dx,2*dy+rise*.71);birds(g,{...m,tall:false},time,live?time-lift:Infinity);g.restore();
    peaks(g,5*dx,3*dy+rise*.89);
    woods(g,9*dx,6*dy+rise);
    water(g,9*dx,6*dy+rise);
    g.save();g.translate(9*dx,6*dy+rise);
    for(let j=0;j<110;j++){
      const t=(j/110)**1.19, {x,half}=m.river(t);
      const f=time*(.9+(j%13)*.131)+1.66*j;
      const cx=x+half*(.22+.24*sin(t*12)+.155*cos(7*j)+.025*sin(f));
      const y=bank+t*403+sin(f)*.7;
      g.globalAlpha=(.53+.44*sin(f))**2;
      line(g,cx,y,cx+t*19+2,y,'#fffcc7',1.22);
      if(j%19===0)gleam(g,cx,y,1+t*4,'#fffee2');
    }
    if(live&&waves.length) {
      g.save();
      // 倒影严格裁在随个人节律弯折的河道中。
      g.beginPath();
      for(const side of [-1,1])for(let j=0;j<=112;j++){
        const y=side<0?j*4:448-j*4,s=m.river(y/403);
        g.lineTo(s.x+side*s.half,bank+y);
      }
      g.clip();
      for(let i=waves.length-1;i>=0;i--){
        g.save();
        if(!ripple(g,{...m,hy:bank},{waterPlate:water.plate,dpr:density},waves[i],time))waves.splice(i,1);
        g.restore();
      }
      g.restore();
    }
    g.restore();
    coast(g,13*dx,8*dy+rise);
    firs(g,26*dx,15*dy+rise*1.28);
  }
  function patina(ctx) {
    ctx.fillStyle=ctx.createPattern(tile,'repeat');
    ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
  }
  let w,h,poster;
  function resize(width=innerWidth,height=innerHeight){
    if(width===w&&height===h)return;
    w=width;h=height;
    const d=min(2,max(1.3,devicePixelRatio),sqrt(3500000/(w*h)));
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  }
  function draw(rise,dx,dy,time,still=false) {
    clock=time;
    if(still||rise>.25){waves.length=0;lift=-Infinity}
    const ratio=w/h,narrow=ratio<=1.2;
    const scale=narrow?h*(.66+.082*phase(ratio,.74,1.2))/1000:max(w/2160,h/1000);
    const zoom=1+.054*rise;
    const focus=narrow?1016-150*phase(ratio,.78,1.2):810;
    c.save();c.scale(canvas.width/w,canvas.height/h);
    c.fillStyle='#051329';c.fillRect(0,0,w,h);
    c.translate(w/2,max(h-scale*1023,-scale*23));c.scale(scale*zoom,scale*zoom);
    c.translate(-focus,0);
    camera={ox:w/2,oy:max(h-scale*1023,-scale*23)+rise*896*scale*zoom,s:scale*zoom,focus,dx,dy};
    paint(c,time,dx,dy,rise*896,true);
    c.restore();
    patina(c);
  }
  function print(){
    if(!poster){
      poster=bitmap(W*1.3,H*1.3);
      const ctx=poster.getContext('2d');ctx.save();ctx.scale(1.3,1.3);
      paint(ctx);ctx.restore();patina(ctx);
    }
    return poster;
  }
  function enamel(ctx) {
    const artwork=print();
    ctx.drawImage(artwork,698,78,1222,1222,63,63,874,874);
  }
  return {resize,draw,print,enamel,touch};
}

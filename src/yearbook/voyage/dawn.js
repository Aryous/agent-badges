// 《留痕》扉页。山体、岸线与树冠都是依种子落刀的套色木刻。
// 坐标为千分之一屏高，天幕向画面上方多铺一幅。光、山、湖、近岸的底版只在尺寸改变时重刻。
const PI = Math.PI, TAU = 2 * PI;
const { sin, cos, exp, pow, min, max, floor, abs, sqrt } = Math;
const mix = (a,b,t) => a + (b-a)*t;
const clamp = v => min(1,max(0,v));
const smooth = v => v*v*(3-2*v);
const seeded = s => () => ((s = (Math.imul(1664525,s) + 1013904223) >>> 0) / 4294967296);
const values = Float32Array.from({length: 32768},seeded(732));
function noise(x,y) {
  const a=floor(x),b=floor(y), f=smooth(x-a),g=smooth(y-b), k=a+313*b;
  return mix(mix(values[k&32767],values[(k+1)&32767],f),
    mix(values[(k+313)&32767],values[(k+314)&32767],f),g)-.5;
}
function fbm(x,y,n=5) {
  let v=0, gain=1;
  for(let i=0;i<n;i++) {
    v+=noise(x,y)*gain;
    const t=x;
    x=x*1.91-y*.79; y=t*.79+y*1.91; gain*=.53;
  }
  return v;
}
function stops(brush,...colors) {
  colors.forEach((ink,i)=>brush.addColorStop(i/(colors.length-1),ink));
  return brush;
}
function disc(c,x,y,r,ink,weight=0) {
  c.beginPath(); c.arc(x,y,r,0,TAU);
  if(weight){ c.lineWidth=weight;c.strokeStyle=ink;c.stroke(); }
  else { c.fillStyle=ink;c.fill(); }
}
function line(c,x,y,X,Y,ink,w=.8) {
  c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}
function gleam(c,x,y,r,ink) {
  c.save();c.translate(x,y);c.scale(r/10,r/10);
  c.fillStyle=ink;
  c.fill(new Path2D('M0 -15 Q.8 -1 10 0 Q.8 1 0 15 Q-.8 1 -10 0 Q-.8 -1 0 -15Z'));
  c.restore();
}
function bitmap(width,height) {
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(width);canvas.height=Math.ceil(height);
  return canvas;
}
function glow(c,x,y,w,h,...colors) {
  c.save(); c.translate(x,y); c.scale(w,h);
  disc(c,0,0,1,stops(c.createRadialGradient(0,0,0,0,0,1),...colors)); c.restore();
}
function lowerTint(c,w,top,bottom,...inks) {
  c.fillStyle=stops(c.createLinearGradient(0,top,0,bottom),...inks);
  c.fillRect(-70,top,w+140,bottom-top);
}
function rough(points,rng,k=.09) {
  const out = new Path2D();
  function cut(x,y,u,v) {
    const dx=u-x,dy=v-y, len=Math.hypot(dx,dy);
    if(len<4) { out.lineTo(u,v);return; }
    const f=.41+.18*rng(), offset=k*(rng()*2-1)*min(1,72/len);
    const X=x+dx*f+dy*offset,Y=y+dy*f-dx*offset;
    cut(x,y,X,Y);cut(X,Y,u,v);
  }
  out.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2) cut(points[i-2],points[i-1],points[i],points[i+1]);
  return out;
}

function summit(c,x,y,scale,squeeze,seed,veil) {
  const rng=seeded(seed);
  c.save(); c.translate(x,y);c.scale(scale*squeeze,scale); c.lineJoin='round';
  function stone(points,ink,grit=.123) {
    const p=rough(points,rng,grit);
    c.fillStyle=ink;c.fill(p);return p;
  }
  const mountain=stone([-990,611,-728,478,-616,352,-593,349,-526,288,-451,200,-410,220,-369,274,-340,263,-279,203,
    -224,184,-181,159,-149,128,-136,126,-107,87,-83,82,-54,37,-36,29,0,0,19,14,38,43,46,41,68,95,92,110,124,171,162,196,
    243,275,275,283,327,221,355,209,371,189,422,228,452,266,463,264,491,311,606,390,711,465,1030,643,-970,690],
    stops(c.createLinearGradient(0,0,0,513),'#071e38','#0b3754','#114966','#236779','#679596'),.077);
  c.clip(mountain);
  const shale='#1f7084', blue='#4f999c', cobalt='#082c47';
  const glacier=stops(c.createLinearGradient(-100,0,-200,332),'#bce3d8','#73b5ba','#1e6b81');
  const champagne=stops(c.createLinearGradient(20,53,302,264),'#fff9d4','#ffe39b','#ffb45c');
  // 朝日面和背阴面的岩壁。
  stone([-463,620,-348,324,-174,189,0,-49,-60,109,-129,182,-136,241,-186,269,-177,228,-230,286,-264,378],shale);
  stone([-720,456,-468,188,-402,195,-441,264,-426,268,-482,370,-529,391,-521,337,-553,376],shale);
  stone([-473,380,-422,312,-429,350,-380,299,-449,226,-333,261,-414,423],cobalt);
  stone([-258,319,-209,273,-121,145,-42,74,-80,162,-113,229,-128,225,-177,300,-128,268,-281,407,-306,431],cobalt);
  stone([-337,515,-86,281,-113,317,-65,285,-100,364,-132,357,-158,400],shale);
  stone([0,0,-5,123,-61,238,-88,272,-10,222,-1,206,-6,226,27,156,16,83],shale);
  stone([19,28,53,114,47,120,61,181,73,230,127,296,99,301,81,278,93,327,163,391,198,455,340,444,250,251,110,119],cobalt);
  stone([23,4,84,80,290,212,321,306,216,255,264,321,129,253,125,213,100,214,41,77],blue);
  stone([126,178,181,225,235,305,244,339,334,388,362,456,282,409,219,357,207,305],shale);
  stone([192,379,285,292,326,206,367,147,422,228,393,260,371,223,342,313,329,295,275,344,277,360,242,358],shale);
  stone([242,471,406,294,376,341,440,288,564,411,423,384,393,405,317,407],cobalt);
  // 受光的雪线。阴面残雪呈蓝，右侧显露金色断面。
  stone([-597,352,-459,172,-392,201,-326,284,-396,246,-412,232,-402,264,-420,253,-461,319,-458,280,-492,310,-451,231,-515,301,-491,260,-551,338],glacier);
  stone([-457,206,-409,187,-323,269,-323,322,-363,276,-391,272,-433,221,-415,247],champagne);
  stone([-307,257,-302,149,-36,-61,12,-28,1,16,-18,68,-73,127,-66,108,-86,127,-129,184,-133,165,-158,207,-207,243,-198,209,-236,241,-256,241,-277,282,-289,270,-342,303],glacier);
  stone([0,0,-34,59,-59,86,-35,42,-83,90,-120,119,-129,107,-185,157,-135,107,-55,15], '#f1e7c8');
  stone([0,-12,57,-13,183,114,305,275,243,282,216,251,202,245,179,229,169,207,133,197,104,148,107,184,85,148,64,100,73,145,50,108,36,76,16,60,-18,148,-36,165,-34,134,-82,195,-56,135,-40,123,-27,81],champagne,.08);
  stone([0,0,37,44,60,92,85,120,68,119,51,95,27,50,16,45,8,23,2,43,-7,47], '#317a8a',.065);
  stone([99,142,145,205,143,217,188,267,173,274,140,229,138,259,121,193], '#fac785');
  stone([260,288,380,151,481,261,562,382,524,355,486,292,435,284,410,239,390,231,420,296,367,236,333,279,354,230,307,259,320,237],glacier);
  stone([372,193,384,156,461,227,484,282,432,259,393,227,411,266],champagne);
  stone([-311,340,-236,254,-210,208,-273,229,-221,182,-193,179,-213,205,-198,195,-175,207,-246,277,-232,280], '#a3d6cc');
  stone([-197,213,-164,176,-95,111,-85,115,-74,101,-93,149,-107,142,-125,167,-128,153,-183,204,-147,154], '#d3e5cd');
  stone([-71,157,-58,156,-28,127,-52,181,-88,205,-82,222,-117,277,-97,213,-116,232], '#326f7f');
  stone([-39,209,9,101,-7,165,-25,198,-21,206,-84,285], '#5b949b');
  stone([46,120,67,157,89,202,76,197,109,254,75,214,75,224,67,200], '#658f8c');
  stone([163,245,246,295,237,306,279,359,228,327], '#ffb973');
  stone([83,255,86,265,145,347,120,333,156,365,249,444,171,360,244,412], '#0c3a57');
  stone([-31,270,14,180,0,305,-25,329,-40,368,-140,421,-65,349,-90,354,-48,314,-47,288,-19,274], '#14546b');
  // 平行细刻让坡面有明确的地质走向。
  for(const [a,b,l,h,n,f,ink] of [
    [-185,132,60,33,14,-.89,'#ddede0'],[-101,107,56,42,11,-.7,'#ddede0'],[-82,107,83,34,17,-1.08,'#b6e6dc'],
    [-220,253,136,61,12,-1.03,'#f4d992'],[-132,209,121,34,14,-.76,'#255570'],[84,165,123,55,24,.82,'#fbdda1'],
    [19,290,98,93,16,-.82,'#77c1c5'],[67,252,70,37,10,.79,'#d6ac7b'],
    [-402,278,67,43,22,.72,'#87d5dd'],[-184,216,91,65,16,-.7,'#a0e4dd'],[-230,316,47,72,22,-1.04,'#82c8bc'],
    [-93,197,153,76,35,-1.25,'#6cbcc8'],[-20,145,70,30,19,-.54,'#abefe4'],[-39,293,110,33,24,-.89,'#74b1bd'],
    [14,56,65,34,12,-.41,'#d4eee8'],[24,112,122,65,21,.57,'#589ea7'],[89,187,58,45,15,.72,'#ffdb93'],
    [51,233,98,75,20,.52,'#86b4af'],[125,241,118,130,30,1.01,'#cba772'],[332,268,62,43,17,-1.02,'#9ad9c5'],[413,230,112,58,20,.86,'#ffe299']
  ]) {
    c.strokeStyle=ink;
    for(let i=0;i<n;i++) {
      const v=i/n, start=rng()*l*.25, t=l*(.4+rng()*.63), k=f*(1+.1*v);
      const X=a+start*k-h*v*Math.sign(f)*.41,Y=b+h*v+start;
      c.globalAlpha=.18+rng()*.43;c.lineWidth=rng()*1.2+.44;
      c.stroke(rough([X,Y,X+k*t,Y+t],rng,.027));
    }
  }
  for (const [u,v,a,b,d,e,ink] of [
    [-8,41,-53,179,-147,283,'#9dd6c9'],[-52,74,-178,210,-309,321,'#fff1b3'],
    [24,72,61,229,186,354,'#eab875'],[98,186,133,311,349,418,'#ffcd82'],
    [-173,218,-226,311,-454,432,'#77b9ae'],[0,172,-45,305,-164,385,'#b9cdb5'],
    [361,201,346,280,244,337,'#ffd082'],[-472,249,-493,277,-541,396,'#ffde88']
  ]) {
    for(let i=0;i<5;i++){
      c.beginPath(); c.strokeStyle=ink;c.lineWidth=i===1?1.25:.74;
      for(let j=0;j<=70;j++){
        const t=j/70, f=1-t;
        const x=u*f*f+2*f*t*a+t*t*d+i*(3+3*t)*Math.sign(d-u)+fbm(t*7,seed+e,3)*12;
        c.lineTo(x,v*f*f+2*f*t*b+t*t*e+i*t*4);
      }
      c.globalAlpha=i===1?.71:.37; c.stroke();
    }
  }
  c.globalAlpha=1;
  c.strokeStyle='#ffe39ac2';c.lineWidth=2.1;c.stroke(mountain);
  if (veil) { c.fillStyle=veil;c.fillRect(-1000,0,2080,700); }
  c.restore();
}
function pine(c,rng,x,y,h,color,lit) {
  const q=.112+.098*rng(), slant=(rng()-.5)*.084;
  const tiers=h>112?35:h>24?14:6;
  c.fillStyle=color;
  c.beginPath(); c.moveTo(x+h*slant,y-h);
  c.lineTo(x-h*.01,y+h*.04);c.lineTo(x+h*.01,y+h*.04);c.fill();
  for(const side of [-1,1]) {
    const branches=[];
    c.beginPath();c.moveTo(x+h*slant,y-h);
    for(let i=0;i<tiers;i++) {
      const u=(i+.25+rng()*.5)/tiers;
      const reach=side*q*h*pow(u,.84)*(.55+rng()*.6);
      const X=x+h*slant*(1-u), Y=y-h*(1-u);
      const k=(.25+rng()*.82)*abs(reach)*.55;
      c.lineTo(X+reach*.19,Y-h/tiers*.54);
      c.lineTo(X+reach*.6,Y+k*.56-h/tiers*.14);
      c.lineTo(X+reach*.52,Y+k*.25);
      c.lineTo(X+reach,Y+k-h*.02);
      c.lineTo(X+reach*.68,Y+k);
      c.lineTo(X+reach*.82,Y+k+h*.012);
      c.lineTo(X+reach*.47,Y+k*.77);
      c.lineTo(X+reach*.29,Y+k);
      if(lit&&side===lit) branches.push([X,Y,reach,k]);
    }
    c.lineTo(x,y+h*.04);c.lineTo(x+h*slant,y-h); c.fill();
    for(const [X,Y,m,k] of branches){
      if(rng()>.24) {
        const glint=stops(c.createLinearGradient(X,Y,X+m,Y),'#2a696100','#69a098aa','#f0ce89bb');
        line(c,X+m*.13,Y-h*.008,X+m*.995,Y+k-h*.02,glint,1);
        line(c,X+m*.64,Y+k*.64,X+m*.76,Y+k-h*.028,'#d3b47591',.73);
        for(let i=1;i<=8;i++) {
          const u=i/8, q=X+m*u;
          line(c,q,Y+k*u-h*.014,q+m*.08,Y+k*u-h*(.018+.005*sin(u*153+X)),glint,.7);
        }
      }
    }
  }
}
function birds(c,m,t,flight=Infinity) {
  const {sx,sy,r,tall}=m;
  const drift=sin(t*.091)*.35;
  for(const [u,v,size] of [[-2.30,-.143,13],[-2.55,-.25,8],[-2.67,-.07,6],[-2,-.32,7]]) {
    // 领鸟先爬升，跟随的几只抄近路，折返时短暂收翼。
    const f=clamp((flight-(13-size)*.068)/(6.9-size*.09));
    const bank=sin(PI*f)**2, ascent=sin(PI*pow(f,.66))**2;
    const beat=f<1/3?2*TAU*smooth(f*3):0;
    const wing=sin(t*(2.91+size*.17)+u*7+beat)*(.38+.23*ascent);
    const x=sx+r*(u*(tall?.82:1)+drift*(tall?.53:1)+bank*(tall?1.27:1.83));
    const y=sy+r*(v-ascent*(.5+.031*size))+6*cos(t*.45+u*2)-(tall?17:0);
    const span=size*(tall?.66:1);
    c.save();c.translate(x,y);c.rotate(.31*sin(TAU*f)*ascent);c.scale(span*(1-.34*bank**6),span);
    c.fillStyle='#111f31';
    c.beginPath();c.moveTo(-1,wing-.44);c.quadraticCurveTo(-.24,wing-.4,0,-.15);
    c.quadraticCurveTo(.28,wing-.5,1,wing-.54);c.quadraticCurveTo(.28,wing-.3,0,.13);
    c.quadraticCurveTo(-.35,wing-.29,-1,wing-.44);c.fill();c.restore();
  }
}

// 波峰两侧朝向相反。只从湖的原版取两条窄弧内的倒影，向远岸和近岸错开。
function refract(c,{waterPlate,dpr},hy,x,y,rx,ry,strength) {
  const thickness=min(ry*.8,2+strength*1.25);
  for(const side of [-1,1]) {
    const top=side<0?y-ry:y;
    c.save();
    c.beginPath();
    c.ellipse(x,y,rx,ry,0,0,PI,side<0);
    c.ellipse(x,y,rx*(1-thickness/ry),ry-thickness,0,PI,0,side>0);
    c.closePath();c.clip();
    c.drawImage(waterPlate,(x-rx+400)*dpr,(top-hy+side*strength)*dpr,
      rx*2*dpr,ry*dpr,x-rx,top,rx*2,ry);
    c.restore();
  }
}

function ripple(c,m,layers,wave,t) {
  const {x,y,start,tap,seed}=wave, age=t-start;
  const {hy,sx,r,tall}=m;
  const depth=clamp((y-hy)/(1000-hy));
  const scale=(.56+.62*depth)*(tall?.76:1);
  const duration=tap?2.54:1.36;
  if(age>=duration)return false;
  const u=age/duration, fade=(1-smooth(u))*(tap?1:.6);
  const reach=(tap?183:99)*scale, tilt=.135+depth*.18;
  // 金色朝阳的倒影更亮。迎光面有一条窄亮边，背面只留水色。
  const lit=exp(-1.5*((x-sx)/r)**2);
  for(let i=0;i<(tap?3:2);i++) {
    const v=u-i*(tap?.091:.113);
    if(v<0)break;
    const rx=3+reach*v*(1.72-.72*v),ry=rx*tilt;
    const alpha=fade*(1-i*.29);
    if(i===0&&ry>1) {
      c.globalAlpha=fade;
      refract(c,layers,hy,x,y,rx,ry,scale*(tap?7:4)*(1-u));
    }
    for(let j=0;j<8;j++) {
      // 一对弧线共用两个刀尖，长短随波而变，水纹两头自然隐去。
      const theta=(j+.5)*PI/4+.092*sin(seed+j*13+i+v*4);
      const extent=.237+.119*cos(seed+i*3+j*5),near=j<4;
      const weight=scale*(near?1.67:1.2)*(.88+.29*cos(j*12+seed+3*v));
      const x0=x+rx*cos(theta-extent),y0=y+ry*sin(theta-extent);
      const x1=x+rx*cos(theta+extent),y1=y+ry*sin(theta+extent);
      const k=2-cos(extent),cx=x+rx*k*cos(theta),cy=y+ry*k*sin(theta);
      c.globalAlpha=alpha*.54;
      c.fillStyle='#06253c';
      c.beginPath();c.moveTo(x0,y0);
      c.quadraticCurveTo(cx,cy-weight,x1,y1);
      c.quadraticCurveTo(cx,cy+weight*3.5,x0,y0);c.fill();
      c.globalAlpha=alpha*(.62+.27*lit+.1*cos(v*7+j));
      c.fillStyle=near||lit>.45?'#ffedb2':'#90dcd9';
      c.beginPath();c.moveTo(x0,y0);
      c.quadraticCurveTo(cx,cy-weight*1.65,x1,y1);
      c.quadraticCurveTo(cx,cy+weight*.87,x0,y0);c.fill();
    }
    if(i===0) {
      for(let j=0;j<(tap?5:1);j++) {
        const pulse=sin(PI*clamp((v-.126*j-.1)*5))**2;
        if(pulse<.02)continue;
        const theta=seed+j*2.4,X=x+rx*cos(theta),Y=y+ry*sin(theta);
        c.globalAlpha=pulse*fade;
        line(c,X-6*scale,Y,X+6*scale,Y,'#fff5be',1.15);
        gleam(c,X,Y,4*scale*pulse,'#fff9df');
      }
    }
  }
  // 指尖点出几颗水珠，按抛物线落向首圈波纹。
  if(tap&&age<.48)for(let i=0;i<7;i++) {
    const theta=seed+i*2.4, q=age/(.31+.15*sin(theta)**2);
    if(q>=1)continue;
    const X=x+q*scale*44*cos(theta), base=y+q*scale*44*tilt*sin(theta);
    const h=scale*(52+60*sin(theta)**2)*q*(1-q);
    c.globalAlpha=1-q*q;
    line(c,X,base-h,X+.8*cos(theta),base-h+(2*q-1)*4*scale,'#fff5bd',1.3);
    disc(c,X,base-h,scale*(i%3?.98:1.72),'#fff9dd');
    c.globalAlpha*=.29;
    line(c,X-2,base+h*.73,X+2,base+h*.73,'#ffe8a2',1);
  }
  return true;
}

export { seeded, rough, fbm, summit, pine, birds, ripple, stops, glow, gleam, disc, line, bitmap, lowerTint };

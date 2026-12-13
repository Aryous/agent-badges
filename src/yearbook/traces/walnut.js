import { arc, dot, frame, line, mix, pen, random, roman, sheet, sparkle, tau, tint, type } from './print.js';

// 以木板为坐标系，沿导管的采样间距比横向大，转弯时细孔、油色和年轮一起弯。
const grain=Float32Array.from({length:16384},random(1917)).map(v=>v-.5);
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),k=i+j*179,a=x-i,b=y-j;
  const u=a*a*(3-2*a),v=b*b*(3-2*b);
  return mix(mix(grain[k&16383],grain[(k+1)&16383],u),
    mix(grain[(k+179)&16383],grain[(k+180)&16383],u),v);
}

function canvas(w,h){
  return sheet(Math.max(1,Math.round(w)),Math.max(1,Math.round(h)),1);
}

export function wood(w,h,seed=1){
  const c=canvas(w,h),rand=random(381+seed*109);
  w=c.canvas.width;h=c.canvas.height;
  const img=c.createImageData(w,h),pixels=img.data;
  const off=rand()*490,kx=w*(.12+.13*rand()),ky=h*(.25+.52*rand());
  const scale=Math.sqrt(620000/(w*h)),phase=rand()*18;
  for(let j=0,p=0;j<h;j++){
    const y=j*scale,fy=j/h-.38;
    for(let i=0;i<w;i++,p+=4){
      const x=i*scale,fx=i/w-.26;
      // 花纹在树结处挤压，远离结心后缓慢顺回长纹。局部切线带入偏斜的明暗。
      const dx=(i-kx)*scale,dy=(j-ky)*scale+.052*dx;
      const knot=1/(1+(dx*.008)**2+(dy*.036)**2);
      const v=y+.044*x+24*noise(x*.002+off,y*.005)+3.7*noise(x*.011,y*.018+off)
        -1.43*knot*dy+noise(x*.048+off,y*.072);
      const u=x*.003+off;
      const cut=7*noise(u,v*.008)+v*.155+phase;
      const band=cut-Math.floor(cut);
      const pore=Math.max(0,noise(x*.087,v*1.14)-.17);
      const stain=35*noise(u,v*.021)+24*noise(x*.009,v*.103)+18*noise(x*.034,v*.38);
      const ring=Math.max(0,1-Math.abs(band-.73)*5.3)*(13+15*noise(u,Math.floor(cut)));
      const gleam=(1-j/h)*9+23/(1+13*fx*fx+11*fy*fy)+5*noise(u*4,v*.04);
      const tone=stain-ring-141*pore-34*knot**4+13*(rand()+rand()-1);
      pixels[p]=91+tone+gleam;
      pixels[p+1]=44+tone*.67+gleam*.78;
      pixels[p+2]=25+tone*.45+gleam*.61;
      pixels[p+3]=255;
    }
  }
  c.putImageData(img,0,0);
  return c.canvas;
}

export function velvet(w,h){
  const c=canvas(w,h),rand=random(7291);
  w=c.canvas.width;h=c.canvas.height;
  const img=c.createImageData(w,h),pixels=img.data;
  const threads=new Float32Array(w+1);
  for(let j=0,p=0;j<h;j++)for(let i=0;i<w;i++,p+=4){
    const x=i/w,y=j/h;
    // 短绒向右上方倒伏，斜照的毛尖比绒根亮。纤维仅延续两三行，避免织物方格。
    const glint=rand()-.5;
    const nap=glint*28+threads[i]*.29+threads[i+1]*.18;
    threads[i]=nap;
    const patina=10*noise(x*5,y*5)+6*noise(x*24,y*16)+6*noise(i*.12,j*.095);
    const light=16/(1+10*(x-.16)**2+8*(y-.12)**2);
    const value=nap+patina+light+Math.max(0,glint-.414)*244;
    pixels[p]=5+value*.48;
    pixels[p+1]=44+value;
    pixels[p+2]=39+value*.84;
    pixels[p+3]=255;
  }
  c.putImageData(img,0,0);
  return c.canvas;
}

const foil='#fff';
// 角花沿对角线折叠，四边的细回纹与星环正交，不随盒子长宽比拉伸。
function corner(c){
  c.save();
  for(let i=0;i<2;i++){
    c.beginPath();
    c.moveTo(4,89);c.lineTo(4,67);c.bezierCurveTo(44,67,33,28,61,20);
    c.quadraticCurveTo(77,16,67,7);c.lineTo(119,7);
    c.moveTo(7,7);c.lineTo(7,55);c.quadraticCurveTo(27,49,38,7);
    c.moveTo(21,22);c.quadraticCurveTo(51,31,61,7);
    c.strokeStyle=foil;c.lineWidth=.95;c.stroke();
    for(let j=0;j<5;j++)pen(c,7,7,.22+j*.28,11,26-j,foil,.7);
    for(let j=0;j<7;j++)dot(c,75+j*5,11,1.1-j*.1,foil);
    arc(c,61,13,3.2,foil,1);
    c.transform(0,1,1,0,0,0);
  }
  c.restore();
  sparkle(c,40,40,9,foil);sparkle(c,33,33,3,foil);
}

// 雪峰的亮面使用整片金箔，背光面只刻细线，木纹自然透出来。
function peaks(c){
  const ridge='M-138 21 -109 -4 -92 4 -66 -23 -52 -13 -27 -49 -19 -54 -7 -74 9 -55 17 -34 25 -29 36 -14 60 -38 70 -27 82 -3 97 -11 127 10 141 24';
  c.save();
  const sky=new Path2D(ridge+'L155 -144H-150Z');
  c.clip(sky);
  for(let i=0;i<108;i++){
    const a=tau*i/108;
    pen(c,32,-37,a,41,i%3===0?94:81,foil,i%3===0?1:.55);
  }
  arc(c,32,-37,37.5,foil,1.4);
  for(let i=-16;i<=16;i++){
    const x=Math.sqrt(34*34-(i*2)**2);
    line(c,32-x,-37+i*2,32+x,-37+i*2,foil,1.65-i*.037);
  }
  c.restore();
  c.lineJoin='round';c.lineWidth=2;c.stroke(new Path2D(ridge));
  c.fill(new Path2D('M-57 -8 -27 -49 -19 -54 -7 -74 9 -55 17 -34 5 -46 4 -40 -6 -63 -16 -37 -20 -42 -30 -26 -28 -36 -49 -11Z M-97 10 -66 -23 -52 -13 -64 -17 -69 -10 -72 -12Z M29 -7 60 -38 70 -27 82 -3 61 -30 60 -19 54 -23Z'));
  for(const d of [
    'M-91 18 Q-53 -2 -31 -40 M-67 12 -42 -8 -14 -39 -20 -19 -35 -4',
    'M-51 22 Q-6 -10 -6 -58 Q-2 -1 -25 14 M5 -38 18 -7 60 19',
    'M7 -28 10 -7 25 10 M18 -31 33 -10 81 14 M42 -1 59 -19 64 -9',
    'M-133 -47h54m-34 4h22m-4 -9h25M74 -53h41m-51 5h32',
  ]){c.lineWidth=1;c.stroke(new Path2D(d))}
  // 林线和水纹用短刻痕收束到同一条水平线。
  const rand=random(286);
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    for(let i=0;i<57;i++){
      const x=26+2*i,y=26-.0022*(x-26)**2;
      line(c,x,27,x,y-(1+rand())*i*.21,foil,1.1);
    }
    c.restore();
  }
  line(c,-123,28,123,28,foil,1.55);
  for(let i=0;i<34;i++){
    const x=(rand()-.5)*175,y=31+rand()*14;
    line(c,x,y,x+rand()*27,y,foil,.7+rand()*.8);
  }
  for(const [x,y,r] of [[-66,-68,7],[-47,-83,3],[-82,-38,4],[-30,-98,3],[84,-34,4]])sparkle(c,x,y,r,foil);
}

function issue(c,year){
  c.lineCap='round';c.strokeStyle=c.fillStyle=foil;
  for(const r of [127,131,160,163])arc(c,0,0,r,foil,r===131?1.65:.85);
  for(let i=0;i<144;i++){
    const a=i*tau/144;
    pen(c,0,0,a,135,i%12===0?157:141+7*Math.cos(a*6)**2,foil,i%12===0?2:.83);
    if(i%12===6)dot(c,151*Math.cos(a),151*Math.sin(a),2.2,foil);
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12,r=i%3===0?12:5;
    sparkle(c,(169+r)*Math.cos(a),(169+r)*Math.sin(a),r,foil);
  }
  c.save();c.beginPath();c.arc(0,0,123,0,tau);c.clip();peaks(c);c.restore();
  type(c,year,0,94,'52px '+roman,foil,'center',3,147);
  sparkle(c,0,109,4.5,foil);
}

export function lidArt(c,w,h,year){
  const k=Math.min(w,h)/680;
  const a=sheet(w,h,Math.min(2,1800/Math.max(w,h)));
  a.lineJoin='round';
  for(const pad of [44,50])frame(a,pad,pad,w-pad*2,h-pad*2,foil,pad===44?1.4:.55,5);
  for(const sx of [-1,1])for(const sy of [-1,1]){
    a.save();a.translate(sx>0?44:w-44,sy>0?44:h-44);a.scale(sx*k,sy*k);
    corner(a);a.restore();
  }
  a.save();a.translate(w/2,h/2);a.scale(k,k);issue(a,year);a.restore();
  // 用同一块印模压出半个点的暗边，再盖多段反光的金箔。
  a.globalCompositeOperation='source-in';
  a.fillStyle='#210d07';a.fillRect(0,0,w,h);
  c.drawImage(a.canvas,.4,.95,w,h);
  a.fillStyle=tint(a,w*.27,h*.25,w*.82,h*.72,'#e0a456','#fff2ac','#d69a4d','#ffe79b','#edc778','#ffc974','#ffefae','#c08243');
  a.fillRect(0,0,w,h);
  c.drawImage(a.canvas,0,0,w,h);
}

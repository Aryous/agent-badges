import { random, tau, line, arc, pen, dot, mix } from '../afterglow/art.js';

export { random, tau, line, arc, pen, dot, mix };
export const song='"Songti SC",STSong,"Noto Serif CJK SC",SimSun,serif', roman='Baskerville,"Times New Roman",serif';
export const sans='"Avenir Next",Helvetica,"PingFang SC",sans-serif', mono='"Courier New",monospace';
export const print='Traces,"Arial Black",sans-serif', ink='#172e42', rust='#aa3925', gold='#ebc780';
export const pad=i=>String(i).padStart(2,'0');
export function sheet(w,h,d=2){
  const canvas=document.createElement('canvas');
  canvas.width=w*d;canvas.height=h*d;
  const c=canvas.getContext('2d'); c.scale(d,d); return c;
}
export function rect(c,x,y,w,h,color,r=0){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
export function frame(c,x,y,w,h,color,width=1,r=0){
  c.beginPath();c.roundRect(x,y,w,h,r);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
export function type(c,value,x,y,font,color=ink,align='center',track=0,mw=1300){
  c.font=font;c.fillStyle=color;c.textAlign=align;c.textBaseline='alphabetic';
  c.letterSpacing=track+'px';c.fillText(String(value),x+(align==='center'?track*.5:0),y,mw);
  c.letterSpacing='0px';
}
export function tint(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
}
export function shadow(c,b,x,y,col='#1a0c04a6'){
  c.shadowColor=col;c.shadowBlur=b;c.shadowOffsetX=x;c.shadowOffsetY=y;
}
export function stamp(c,x,y,text,color=rust,r=53){
  c.save(); c.translate(x,y);c.rotate(-.24);c.scale(r/53,r/53);c.globalAlpha*=.85;
  for(const a of [49,51.5,39])arc(c,0,0,a,color,a===49?1.7:.75);
  line(c,-41,-14,41,-14,color,1.2);line(c,-41,14,41,14,color,1.2);
  type(c,text,0,6,'bold 18px '+mono,color,'center',.3,82);
  type(c,'AGENT',0,-22,'bold 10px '+sans,color,'center',1);
  type(c,'BADGES',0,30,'bold 9px '+sans,color,'center',.9);
  c.restore();
}
export function sparkle(c,x,y,r,col){
  c.fillStyle=col;c.beginPath();
  for(let i=0;i<8;i++){const a=i*tau/8,s=i%2?r*.235:r;c.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s)}
  c.closePath();c.fill();
}
export function wreath(c,x,y,r0,color){
  for(const dir of [1,-1]){
    c.save();c.translate(x,y);c.scale(dir,1);
    for(let i=0;i<16;i++){
      const a=i*.077+.17;
      c.save();c.translate(r0*Math.sin(a),r0*Math.cos(a));c.rotate(-a);
      line(c,-5,0,8,0,color,1);
      for(const k of [1,-1]){
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(6,0,12,k*9);c.quadraticCurveTo(3,k*8,0,0);c.fillStyle=color;c.fill();
      }
      c.restore();
    }
    c.restore();
  }
}

// 亚麻布用交错的细纱、随机粗结和较长的明暗经纬。纹理始终随书板转动。
export function fibre(cloth=false){
  const size=512,c=sheet(size,size,1),data=c.createImageData(size,size),rng=random(cloth?11:127);
  const thread=()=>Float32Array.from({length:size},()=>rng()-.5);
  const a=thread(),b=thread(),s=thread(),t=thread();
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    const lift=(x>>2)^(y>>2),h=(lift&1)?x:y;
    const v=cloth? (rng()-.5)*52+(a[x]+b[y])*34+(s[x>>2]+t[y>>2])*24+[8,18,1,-26][h%4]
      :(rng()+rng()+rng()-1.5)*59;
    data.data[i]=data.data[i+1]=data.data[i+2]=127+v;
    data.data[i+3]=255;
  }
  c.putImageData(data,0,0);
  for(let i=0;i<(cloth?300:2600);i++){
    const x=rng()*size,y=rng()*size,j=rng(),a=cloth?(j>.5?tau/4:0):tau*j,l=cloth?rng()*46:rng()*9;
    line(c,x,y,x+l*Math.cos(a),y+l*Math.sin(a),i%2?'#fff3':'#0003',rng()*1.2);
  }
  return c.canvas;
}
let cloth, grain;
export function texture(c,x,y,w,h,linen=false,strength=.18){
  c.save(); c.globalCompositeOperation='overlay';c.globalAlpha=strength;
  const pat=c.createPattern(linen?(cloth??=fibre(true)):(grain??=fibre()),'repeat');
  pat.setTransform(new DOMMatrix().scale(linen?.53:.7));
  rect(c,x,y,w,h,pat);c.restore();
}

// 限色套印的山谷明信片。远山、逆光水面、岩层、松林和星光分色印刷。
export function valley(c,x,y,w,h,night=false){
  c.save();c.translate(x,y);c.scale(w/400,h/300);
  c.beginPath();c.rect(0,0,400,300);c.clip();
  const rng=random(693), sky=night?['#071a34','#103252','#586080']:['#539bab','#f2d689','#f28d57'];
  rect(c,0,0,400,250,tint(c,0,0,0,210,...sky));
  for(let i=0;i<130;i++){
    const x=rng()*400,y=rng()*147;
    if(night){if(i%13===0)sparkle(c,x,y,2+rng()*4,'#ffe7aa');else dot(c,x,y,rng()*.9,'#ffffffad');rng()}
    else line(c,x,y,x+rng()*40,y,'#fff2d22e',1+rng());
  }
  if(night){
    const p=new Path2D();
    p.arc(261,99,40,0,tau);
    c.save();c.clip(p);
    dot(c,261,99,40,'#ffe9ac');
    dot(c,277,87,39,'#183658');
    c.restore();
  }else dot(c,261,99,46,'#ffe6a6');
  const hills=night?['#4f5877','#354866','#203f60','#0d2a43','#071a32']:['#c67453','#984844','#2c696d','#104753','#112e34'];
  for(let j=0;j<5;j++){
    const ridge=[],off=j*1.32;
    let shift=0;
    for(let i=0;i<=400;i++){
      shift=shift*.86+(rng()-.5)*3;
      const steep=14*Math.sin(i*.031+off)+7*Math.sin(i*.067+off*3)+4*Math.sin(i*.142+off);
      const u=128+j*23+steep-Math.abs(i-230)*(.15+j*.06)+shift;
      ridge.push(u);
    }
    c.beginPath();c.moveTo(0,300);ridge.forEach((h,x)=>c.lineTo(x,h));c.lineTo(400,300);c.fillStyle=hills[j];c.fill();
    if(j<3)for(let k=0;k<400;k++){
      const delta=(ridge[k]-ridge[Math.max(0,k-9)]);
      if(delta>0)line(c,k,ridge[k],k+14,ridge[k]+delta*2.5*rng(),night?'#adbbed5c':'#ffdb9c7a',.65);
    }
  }
  rect(c,0,200,400,106,tint(c,0,201,0,298,night?'#416180':'#efb86e',night?'#123858':'#32838b'));
  for(let i=0;i<420;i++){
    const x=rng()*400,y=rng()*100;
    line(c,x,y+200,x+2+rng()*33,y+200,rng()>.5?'#ffecb433':'#14354e44',.7);
    if(i%3===0){let u=260+(rng()-.5)*(28+y*.75);line(c,u,y+200,u+rng()*13,y+200,'#ffde99ab',1)}
  }
  for(const k of [0,1]){
    c.save();if(k){c.translate(400,0);c.scale(-1,1)}
    const count=k?181:246;
    for(let i=0;i<count;i++){
      const u=230+k*39+Math.sin(.09*i)*3+i*.26,L=(k?37:98)*(1-i/count)*rng()+6;
      rect(c,i,u,1.5,310-u,hills[4]);
      if(i%4===0){
        line(c,i,u+1,i,u-L,hills[4],1.3);
        for(let j=0;j<L;j+=1.25){
          const side=(rng()-.5)*j*.46;
          line(c,i,u-L+j,i+side,u-L+j+Math.abs(side)*.65,hills[4],1.6);
        }
      }
    }
    c.restore();
  }
  texture(c,0,0,400,300,false,.45);c.restore();
}

// 三版星图共用夜空、金箔和纸纹。把重的印刷步骤留在换版时，平时只点亮近处的金粉。
import { bitmap, seeded, glow, disc, line, gleam, stops, fbm } from '../voyage/dawn.js';
import { clamp, mix, tau } from '../voyage/calendar.js';

const {sin,cos,exp,sqrt,abs,PI}=Math;
const gradient=(c,x,y,u,v,...colors)=>stops(c.createLinearGradient(x,y,u,v),...colors);
const sum=a=>a.reduce((s,n)=>s+n,0);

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

// 每层都是一个月的 24 个小时。周期高斯核让跨午夜的两端保持连续。
function ridges({c,w,h,rng,nodes},{hours}){
  const rows=hours.filter(a=>sum(a));
  const x=w*.5, y=h*.53, r=Math.min(h*.121,w*.15);
  glow(c,x,y,r*3.3,r*3.0,'#fff4b5','#ffad5977','#ff915800');
  for(let j=0;j<144;j++){
    const a=tau*j/144,k=1.15+rng()*1.5;
    const g=stops(c.createRadialGradient(x,y,r,x,y,r*k),'#ffdf9094','#e9bb6b00');
    line(c,x+r*cos(a),y+r*sin(a),x+r*k*cos(a),y+r*k*sin(a),g,j%6?.64:1.5);
  }
  for(const f of [1.08,1.14,1.57,1.85])disc(c,x,y,r*f,'#ffe1a970',.82);
  disc(c,x,y,r,gradient(c,0,y-r,0,y+r,'#fffbe0','#ffe195','#ffae54','#eb6050'));
  for(let j=0;j<25;j++){
    const v=(j-5)/20,d=r*sqrt(1-v*v);
    line(c,x-d,y+r*v,x+d,y+r*v,'#ffe8bbbf',.64+1.1*v);
  }
  rows.forEach((row,i)=>{
    const depth=i/Math.max(1,rows.length-1),base=h*(.62+depth*.33);
    const peak=Math.max(...row);
    const points=[];
    for(let j=-1;j<=475;j++){
      const u=j/474,hr=(24*u+1)%24;
      let magnitude=0;
      for(let k=0;k<24;k++){
        const d=Math.min(abs(hr-k),24-abs(hr-k));
        magnitude+=exp(-.58*d*d)*row[k]/peak;
      }
      const relief=(.28+.72*abs(cos(u*PI))) * (.34+.78*sqrt(magnitude/2.4));
      const Y=base-h*(relief*.235+.051*fbm(u*8,i*4,5)+.022*sin(u*21+i));
      points.push([u*w,Y]);
    }
    const p=new Path2D();
    for(const [u,v] of points)p.lineTo(u,v);
    p.lineTo(w+14,h+50);p.lineTo(-14,h+50);p.closePath();
    const t=depth;
    c.fillStyle=gradient(c,0,base-.19*h,0,base+.03*h,
      'rgb('+[186-180*t,107-73*t,86-24*t].join(',')+')',
      'rgb('+[103-99*t,82-55*t,89-46*t].join(',')+')','#061327');
    c.fill(p);
    c.save();c.clip(p);
    for(let k=0;k<25;k++){
      c.beginPath();
      for(const [X,Y] of points)c.lineTo(X,Y+k*2.8+sin(X/56+k*.16+i)*k*.22);
      c.strokeStyle=k===0?'#ffdfa0':k%6?'#ffd69322':'#ffdb914d';
      c.lineWidth=k===0?2:.6;c.stroke();
    }
    c.restore();
    for(let a=0;a<16;a++){
      const [u,v]=points[Math.floor(rng()*points.length)];
      nodes.push({x:u,y:v,r:.7+1.6*rng()});
    }
  });
}

// 铜线与青线各循一条轨迹，丝束的宽度由相邻几天的记录决定。双墨相遇的日子缀一颗星。
function currents({c,w,h,rng,nodes},book,dual){
  const {days}=book,n=days.length;
  const tones=[['#ffaa60','#ffdf96','#d56043','#ffc677'],['#5bdfc5','#cdfff3','#1487b6','#45d9ec']];
  const knots=dual?days.filter(d=>d.both):days.filter(d=>d.observed);
  const phase=knots[0].month/12*tau;
  const branches=dual?2:1;
  const traces=[];
  for(let side=0;side<branches;side++){
    const values=days.map(d=>dual?(side?d.b:d.a):d.weight);
    const max=Math.max(...values,1);
    traces.push(values.map((v,i)=>{
      let a=0;
      for(let j=-8;j<=8;j++)a+=Math.sqrt((values[i+j]??0)/max)*exp(-j*j/22);
      const u=i/(n-1),s=side?-1:1;
      const x=w*(u*1.02-.01);
      const y=h*(.609+s*.112*sin(u*9.4+phase)+.04*sin(6.28*u+1.8)+s*.023*cos(18*u));
      return {x,y,width:h*(.014+.026*a+.014*sqrt(v/max)),v};
    }));
  }
  const cx=w*.5,cy=h*.64,r=Math.min(w*.347,h*.245);
  for(let k=0;k<6;k++)disc(c,cx,cy,r*[.76,.776,.91,1,1.23,1.24][k],'#eed9a941',k===4?1.2:.53);
  for(let j=0;j<n;j++){
    const a=tau*(j/n-.25),l=r*1.23,len=days[j].day===1?14:days[j].observed?6:2;
    line(c,cx+l*cos(a),cy+l*sin(a),cx+(l+len)*cos(a),cy+(l+len)*sin(a),'#ffce80a1',.8);
  }
  traces.forEach((track,side)=>{
    const [base,lit,cold,pale]=tones[dual?side:1];
    for(let i=0;i<n;i+=5){
      const {x,y,width}=track[i];
      glow(c,x,y,Math.max(38,w*.079),width*2,base+'1d',cold+'00');
    }
    c.save();c.globalCompositeOperation='lighter';
    for(let j=0;j<115;j++){
      const f=(j-57)/57;
      const ink=gradient(c,0,0,w,0,cold,lit,base,cold,pale,base,cold);
      const twist=.3*sin(41*f);
      c.beginPath();
      for(const [i,{x,y,width}] of track.entries()){
        const u=i/n;
        const v=sin(u*10+side+twist*.15);
        const Y=y+width*f*v+f*f*12*cos(u*21+.89*f)+8*sin(f*5+u*8);
        c.lineTo(x,Y);
        if(rng()<.012)discPoint(x,Y,rng(),f);
      }
      c.globalAlpha=j%11===0?.49:.08+.14*rng();
      c.strokeStyle=ink;c.lineWidth=j%11===0?1:.56;c.stroke();
    }
    function discPoint(x,y,l,f) {
      // 金粉留给上层绘制，不能打断这一根线。
      nodes.push({x,y:y+l*f*28,r:.29+l*.83,c:lit});
    }
    c.restore();
  });
  for(let i=0;i<n;i++){
    if(!(dual?days[i].both:days[i].observed))continue;
    const {x,y}=traces[0][i],Y=dual?mix(y,traces[1][i].y,.5):y;
    if(dual)line(c,x,y,x,traces[1][i].y,'#f5df9a42',.62);
    nodes.push({x,y:Y,r:days[i].day%4?1.65:3.8});
  }
}

// 月份沿主枝向上生长。每月的扇叶数随该月记录增加，叶脉用同一组曲线在扇骨间分叉。
function bough({c,w,h,rng,nodes},series){
  const count=series.filter(Boolean).length,peak=Math.max(...series);
  const unit=Math.min(w/715,h/990),cx=w*.50,cy=h*.646;
  glow(c,cx,cy,440*unit,401*unit,'#26735d83','#14302500');
  for(const radius of [113,181,185,245,262])disc(c,cx,cy,radius*unit,'#efcd884c',.74);
  const X=t=>cx+unit*(32*sin(t*7)-20);
  const Y=t=>cy+unit*(303-t*512);
  function fan(x,y,angle,len,gold){
    const theta=.73+rng()*.27;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(len,len);
    c.beginPath();c.moveTo(0,0);
    c.quadraticCurveTo(-.23,-.61,-sin(theta),-cos(theta));
    for(let j=0;j<=66;j++){
      const a=theta*(j/33-1),r=1-.12*exp(-a*a*350)-.025*rng()-.026*cos(19*a);
      c.lineTo(r*sin(a),-r*cos(a));
    }
    c.quadraticCurveTo(.24,-.65,0,0);
    const rim=gold?'#ffde90':'#a4efc8';
    c.fillStyle=gradient(c,0,0,.1,-1,'#08192c',gold?'#946332':'#136954',gold?'#ffcc74':'#61c9a6');
    c.fill();c.lineWidth=.016;c.strokeStyle=rim;c.stroke();c.clip();
    for(let i=-20;i<=20;i++){
      const a=theta*i/20;
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(sin(a)*.24,-.52,1.04*sin(a),-1.04*cos(a));
      c.lineWidth=i%5?.005:.012;c.strokeStyle=rim+'a8';c.stroke();
    }
    c.restore();
  }
  const gold=gradient(c,0,Y(0),0,Y(1),'#ae6830','#ffe5a0','#c79541','#ffe18e');
  for(let j=0;j<100;j++)line(c,X(j/100),Y(j/100),X((j+1)/100),Y((j+1)/100),gold,unit*(5-.044*j));
  let k=0;
  for(const [m,v] of series.entries()){
    const u=(m+.5)/12*tau;
    const px=cx+sin(u)*246*unit,py=cy-cos(u)*246*unit;
    disc(c,px,py,(v?4:1.6)*unit,v?'#f3ce72':'#917943');
    if(!v)continue;
    const t=.19+.71*(k/(count-1)),side=k%2?1:-1;
    const power=sqrt(v/peak),reach=unit*side*(73+154*power)*(1-.26*t);
    const x=X(t),y=Y(t);
    const point=a=>[x+reach*(1.3*a-.3*a*a),y-unit*(18*a+61*a*a)];
    c.beginPath();c.moveTo(x,y);
    for(let i=1;i<=50;i++)c.lineTo(...point(i/50));
    c.lineWidth=unit*1.54;c.strokeStyle=gold;c.stroke();
    const leaves=Math.round(3+power*6);
    for(let j=1;j<=leaves;j++){
      const a=j/leaves,[bx,by]=point(a),up=j%2;
      const l=unit*(22+33*power)*(1+.25*sin(j*4.8));
      const angle=side*(up?.1+rng()*.53:1.57+rng()*.74);
      const xx=bx+sin(angle)*l*.46,yy=by-cos(angle)*l*.46;
      line(c,bx,by,xx,yy,'#d6b878',unit);
      fan(xx,yy,angle,l*.87,v===peak||rng()>.59);
      nodes.push({x:bx,y:by,r:1.3*unit});
    }
    k++;
  }
  for(let i=0;i<64;i++){
    const a=i*tau/64;
    nodes.push({x:cx+sin(a)*262*unit,y:cy-cos(a)*262*unit,r:i%8?.68:2.1});
  }
}

export function etch(work,book,seed,w,h,dpr){
  const plate=bitmap(w*dpr,h*dpr),c=plate.getContext('2d');
  const rng=seeded(seed),nodes=[];
  c.scale(dpr,dpr);
  heavens(c,w,h,rng,work.kind==='light');
  const view={c,w,h,rng,nodes};
  if(work.kind==='light')ridges(view,work);
  else if(work.kind==='branch')bough(view,work.series);
  else currents(view,book,work.kind==='rivers');
  // 纸纤维的散点在画版上固定，不随时间闪烁。
  for(let i=0;i<18000;i++){
    const x=rng()*w,y=rng()*h;
    c.fillStyle=i%4?'#cbecff13':'#000a2440';c.fillRect(x,y,.42+rng(),.64);
  }
  for(const p of nodes){
    if(p.r>1.4)glow(c,p.x,p.y,p.r*5,p.r*5,'#ffb75f70','#ffbe7600');
    disc(c,p.x,p.y,p.r*.65,p.c||'#ffe3a1');
  }
  return {plate,nodes};
}

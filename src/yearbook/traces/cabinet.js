import { rect, frame, line, dot, sheet, tint, mix, shadow, sparkle, type, song } from './print.js';
import { wood, velvet, lidArt } from './walnut.js';
import { trayRange, CAPACITY } from './leaves.js';

const {sin,cos,PI,min,max}=Math;
const phase=(p,l=0,r=1)=>{
  const u=min(1,max(0,(p-l)/(r-l)));
  return u*u*(3-2*u);
};
const brass=['#693412','#b16b24','#f4c574','#ffeda8','#d89842','#87511e','#ffda80','#7c4212'];
const alloy=(c,x,y,w)=>tint(c,x,y,x+w,y,...brass);

function screw(c,x,y,a){
  c.save();c.translate(x,y);c.rotate(a);
  dot(c,0,.7,3.75,'#381803');
  dot(c,0,0,3,tint(c,-2,-2,2,2,'#fff3b7','#bc7b35','#633412'));
  line(c,-2.3,.45,2.3,.45,'#e8b966',1);
  line(c,-2.25,0,2.25,0,'#55310b',1.15);c.restore();
}
function hinge(c,x){
  c.save();c.translate(x,0);
  shadow(c,3,1,2);rect(c,-44,-10,88,27,'#462209',3);shadow(c,0,0,0,'transparent');
  rect(c,-43,-10,86,25,alloy(c,-43,0,86),2);
  for(let j=-2;j<=2;j++){
    rect(c,j*17-8.25,-6,16.6,11,tint(c,0,-6,0,5,...brass),1);
    line(c,j*17+8.25,-6,j*17+8.25,5,'#3b1d0b',1);
  }
  for(const i of [-1,1])screw(c,i*33,10,i*.6);
  c.restore();
}
// 搭扣上下两半分别固定在底座和盖板。钩舌先从横轴上脱开，再随盖板抬升。
function catchPlate(c,w,h,k){
  c.save();c.translate(w/2,h);
  shadow(c,5,1,2);
  rect(c,-32,-4,64,28,'#46220d',4);shadow(c,0,0,0,'transparent');
  rect(c,-31,-4,62,26,alloy(c,-31,0,62),4);
  frame(c,-28,-2,56,22,'#6e3918',.9,2);
  for(const dir of [-1,1])screw(c,22*dir,9,dir*.7);
  rect(c,-13,2,26,13,'#472206',3);
  rect(c,-16,3,32,7,tint(c,0,3,0,10,...brass),2);
  if(k<1){
    c.translate(0,-10);
    c.scale(1,1-.75*k);
    shadow(c,5,2,3);
    rect(c,-15,-12,30,38,alloy(c,-15,0,30),5);
    shadow(c,0,0,0,'transparent');
    frame(c,-12,-10,24,33,'#773912',1,3);
    rect(c,-22,-11,44,9,tint(c,0,-11,0,-2,...brass),2);
    rect(c,-10,12,20,6,'#462307',2);rect(c,-9,14,18,3,'#da9748',1);
  }
  c.restore();
}

function carcass(w,h,grain){
  const c=sheet(w,h+24);
  rect(c,0,4,w,h+17,'#210d06',16);
  rect(c,1,h-20,w-2,39,tint(c,0,h-1,0,h+20,'#361106','#7d4221','#4e2210','#2e1207','#b37847','#361708'),11);
  c.save();c.beginPath();c.roundRect(1,0,w-2,h,15);c.clip();
  c.drawImage(grain,0,0,w,h);c.restore();
  frame(c,3,2,w-6,h-5,tint(c,0,0,w,h,'#f3c889','#7d4926','#351609'),4,13);
  frame(c,9,9,w-18,h-18,'#351806',2,9);
  frame(c,11,11,w-22,h-22,'#dfa858',1,7);
  frame(c,21,21,w-42,h-42,'#260f08',5,5);
  frame(c,25,25,w-50,h-50,tint(c,0,0,0,h,...brass),2,4);
  rect(c,26,26,w-52,h-52,'#081911',4);
  // 黄铜包角与四枚一字螺丝。
  for(const i of [0,1])for(const j of [0,1]){
    c.save();c.translate(w*i,h*j);c.scale(1-i*2,1-j*2);
    c.beginPath();c.moveTo(5,51);c.lineTo(5,16);c.quadraticCurveTo(5,5,16,5);c.lineTo(51,5);
    c.lineTo(40,15);c.lineTo(18,15);c.lineTo(15,18);c.lineTo(15,40);c.closePath();
    c.fillStyle=tint(c,0,0,33,23,...brass);c.fill();screw(c,10.5,11.5,-.88);c.restore();
  }
  return c.canvas;
}
function cover(w,h,grain,year){
  const c=sheet(w,h);
  c.beginPath();c.roundRect(0,0,w,h,16);c.clip();
  c.drawImage(grain,0,0,w,h);
  rect(c,0,0,w,h,tint(c,0,0,w,h,'#ffd99c21','#f2ba7812','#1405001f','#10020155'));
  frame(c,3,3,w-6,h-6,tint(c,0,0,0,h,'#fbd59aaf','#8c4e26','#341608'),6,14);
  frame(c,11,11,w-22,h-22,'#220c06',2.6,10);
  frame(c,13,13,w-26,h-26,'#ffa85f66',1.2,9);
  lidArt(c,w,h,year);
  for(const x of [w*.224,w*.776]){
    rect(c,x-38,0,76,9,alloy(c,x-38,0,76),2);
    screw(c,x-25,4,.35);screw(c,x+25,4,-.7);
  }
  rect(c,w/2-33,h-27,66,29,alloy(c,w/2-33,h,66),5);
  for(const dir of [-1,1])screw(c,w/2+dir*24,h-15,dir*.93);
  return c.canvas;
}
// 开盖绕后侧铰链旋转，逐条投影，前缘向镜头靠近时变宽。超过垂直位置才露出内衬。
function openCover(c,image,w,h,f){
  if(!f){c.drawImage(image,0,0,w,h);return}
  const a=f*1.715,s=sin(a),k=cos(a),d=1/(1-s*.171),end=h*k*d;
  if(k>0){
    c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
    shadow(c,50*s,50*s,28*s,'#190a04c2');
    rect(c,0,-1,w,end+1,'#1e0a03c5');c.restore();
  }else{
    c.save();shadow(c,26,7,-5,'#1a0804cb');
    rect(c,(1-d)*w/2,end,w*d,-end+1,'#230d04',11);c.restore();
  }
  const n=110;
  for(let i=0;i<n;i++){
    const p=i/n,q=(i+1)/n;
    const y=h*k*p/(1-s*.171*p),yy=h*k*q/(1-s*.171*q);
    const wide=w/(1-s*.171*(p+q)*.5),x=(w-wide)/2;
    if(k>0)c.drawImage(image,0,image.height*p,image.width,image.height/n,x,y,wide,yy-y+.85);
    else rect(c,x,yy,wide,y-yy+.65,p<.04||p>.94?'#4e2413':'#11342c');
  }
  if(k<0){
    const left=(1-d)*w/2;
    for(const side of [0,1]){
      const xx=w*side,xx2=left+w*d*side;
      line(c,xx,0,xx2,end,'#58331c',20);
      line(c,xx,0,xx2,end,'#d68f46',1.8);
    }
    rect(c,left,end,w*d,-end,tint(c,0,end,0,0,'#100805bd','#123a30aa','#050908bf'),8);
    c.save();c.translate(w*.5,end*.52);c.scale(1,-end/125);
    for(const dir of [-1,1]){
      line(c,dir*36,0,dir*(w*.45),0,'#be91559e',1.3);
      sparkle(c,dir*25,0,4,'#d7b568');
    }
    sparkle(c,0,0,15,'#e4bd78');c.restore();
  }
  rect(c,(1-d)*w/2,end-1,w*d,2+s*15,tint(c,0,end-1,0,end+2+s*15,'#ca8858','#6b3c20','#371508','#b27943','#351708'),4);
  rect(c,w/2-29*d,end-4,58*d,7+s*7,alloy(c,w/2-29*d,0,58*d),3);
}

// 从每枚实物缩略图的透明轮廓压出阴模，拿走徽章后仍能分辨盾形、花边和多边形。
function impression(img){
  const mask=sheet(256,256,1);
  mask.drawImage(img,15,15,226,226);
  mask.globalCompositeOperation='source-in';
  mask.fillStyle='#061813';mask.fillRect(0,0,256,256);
  const base=sheet(256,256,1),metal=sheet(256,256,1);
  shadow(base,6,1,4,'#a6d7a587');
  base.drawImage(mask.canvas,-15,-15,286,286);
  shadow(base,2,-1,-5,'#000c');
  base.drawImage(mask.canvas,-12,-12,280,280);
  shadow(base,0,0,0,'transparent');base.globalCompositeOperation='source-atop';
  rect(base,0,0,256,256,tint(base,0,17,0,235,'#000c','#0005','#163a2c52','#40705361'));
  shadow(metal,8,4,7,'#010800dd');
  metal.drawImage(mask.canvas,0,0);
  shadow(metal,0,0,0,'transparent');
  for(let i=5;i>0;i--)metal.drawImage(img,15+i*.3,15+i,226,226);
  metal.drawImage(img,15,15,226,226);
  metal.globalCompositeOperation='source-atop';
  rect(metal,0,0,256,256,tint(metal,26,6,190,244,'#fff9c332','#fffcd300','#100d1300','#0e0a0c26'));
  return {mould:base.canvas,medal:metal.canvas};
}
function trayCells(items,w,h){
  const n=items.length;
  if(!n)return [];
  const cols=Math.min(n,Math.ceil(Math.sqrt(n*(w>h?1:.91))));
  const rows=Math.ceil(n/cols);
  const dx=min((w-90)/cols,208),dy=min((h-92)/rows,206);
  const size=min(dx,dy)*.991;
  return items.map((entry,i)=>{
    const row=Math.floor(i/cols),len=min(cols,n-row*cols);
    return {entry,x:w/2+(i%cols-(len-1)/2)*dx,y:h/2+(row-(rows-1)/2)*dy-1,
      w:size,angle:.033*sin(28.33*i+2)};
  });
}
function lining(w,h){
  const c=sheet(w,h,1.5);
  const pad=28;
  c.save();c.beginPath();c.roundRect(pad,pad,w-pad*2,h-pad*2,6);c.clip();
  c.drawImage(velvet(w,h),0,0,w,h);
  const g=c.createRadialGradient(w*.45,h*.44,0,w*.5,h*.48,w*.69);
  g.addColorStop(0,'#c9ffdf12');g.addColorStop(.73,'#081b1a14');g.addColorStop(1,'#00060ac0');
  rect(c,0,0,w,h,g);
  shadow(c,27,3,8,'#000e');frame(c,pad-7,pad-7,w-2*pad+14,h-2*pad+14,'#021510',16,8);
  c.restore();
  frame(c,40,40,w-80,h-80,'#a6d3983a',1,9);
  return c.canvas;
}
function plaque(c,w,h,text){
  c.save();c.translate(w/2,h-13);
  shadow(c,3,0,2);
  rect(c,-109,-11,218,22,'#220e04',4);shadow(c,0,0,0,'transparent');
  rect(c,-108,-10,216,19,tint(c,-108,0,108,20,'#995425','#f0cc83','#c58b47','#ffdb8a','#a3632b'),3);
  frame(c,-105,-8,210,15,'#845022',.8,2);
  for(const dir of [-1,1])screw(c,dir*98,-1,.8);
  type(c,text,0,3.6,'bold 12px '+song,'#472310','center',1.4,173);
  c.restore();
}

export function createCabinet(book,thumb,t){
  let materials;
  const dies=new WeakMap(),count=book.badges.length;
  const dimensions=phone=>phone?{w:642,h:810}:{w:864,h:756};
  function prepare(phone){
    if(materials?.phone===phone)return materials;
    const {w,h}=dimensions(phone),grain=wood(w,h,412);
    materials={phone,base:carcass(w,h,grain),cover:cover(w,h,grain,book.year),lining:lining(w,h)};
    return materials;
  }
  function cells(tray,phone){
    const {w,h}=dimensions(phone);
    return trayCells(book.badges.slice(...trayRange(count,tray)),w,h);
  }
  function drawMedals(c,tray,phone,look){
    for(const {entry,x,y,w,angle} of cells(tray,phone)){
      const img=thumb(entry);
      if(!img.naturalWidth)continue;
      if(!dies.has(entry))dies.set(entry,impression(img));
      const die=dies.get(entry),lift=look.hover===entry?look.amount:0;
      c.save();c.translate(x,y);c.rotate(angle);
      c.drawImage(die.mould,-w/2,-w/2,w,w);
      if(entry!==look.lifted){
        if(lift){
          c.translate(0,-w*.045*lift);
          c.scale(1+lift*.066,1+lift*.066);
          shadow(c,12*lift,3*lift,7*lift,'#0009');
        }
        c.drawImage(die.medal,-w/2,-w/2,w,w);
      }
      c.restore();
    }
  }
  function pose(width,height,phone,dock,opening){
    const {w,h}=dimensions(phone);
    const space=height*(height<510 ? .91 : .86);
    const scale=min(width*(phone ? .92 : mix(.61,.808,opening))/w,space/(h+mix(118,158,opening)));
    const x=mix(width+w*scale*.62,width*(phone ? .5 : mix(.628,.547,opening)),dock);
    const y=height*.492+scale*mix(-11,50,opening);
    return {w,h,x,y,scale,angle:mix(.105,phone ? -.009 : mix(.036,-.016,opening),dock)};
  }
  function draw(c,layout,phone,opening,tray,look,slide){
    const {w,h,x,y,scale,angle}=layout;
    const mat=prepare(phone);
    c.translate(x,y);c.rotate(angle);c.scale(scale,scale);c.translate(-w/2,-h/2);
    c.save();
    for(const [blur,u,v] of [[55,15,23],[18,5,10],[6,2,4]]){
      shadow(c,blur,u,v,'#160604c9');rect(c,1,1,w-2,h+17,'#150702',16);
    }
    c.restore();
    c.drawImage(mat.base,0,0,w,h+24);
    const f=phase(opening,.085,.99);
    if(opening){
      c.save();c.beginPath();c.roundRect(26,26,w-52,h-52,6);c.clip();
      const insert=(i,dx)=>{
        c.save();c.translate(dx,0);
        c.drawImage(mat.lining,0,0,w,h);
        drawMedals(c,i,phone,look);
        c.restore();
      };
      if(slide){
        const shift=(w-50)*Math.sign(slide.dest-tray);
        insert(tray,-shift*slide.p);insert(slide.dest,shift*(1-slide.p));
      }else insert(tray,0);
      c.restore();
      const plates=Math.ceil(count/CAPACITY);
      const legend=plates>1?(tray+1)+' / '+plates:count+t(' 枚徽章',count===1?' badge':' badges');
      plaque(c,w,h,book.year+'   ·   '+legend);
    }
    openCover(c,mat.cover,w,h,f);
    if(f>0)for(const k of [.224,.776])hinge(c,k*w);
    catchPlate(c,w,h,phase(opening,0,.11));
  }
  return {cells,prepare,pose,draw};
}

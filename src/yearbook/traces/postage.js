import { CLAWD } from '../../brands/claude-code/mascot.js';
import { month } from './paper.js';
import { arc, dot, frame, line, mono, pad, random, rect, roman, shadow, sheet,
  sparkle, tau, texture, tint, type } from './print.js';

// 纪念日两张套票共用销戳。只有当天有记录的工具才印上去，另一枚保留日月。
const W=168,H=120,ivory='#fff3d1';
const pair=[
  {id:'first',x:654,y:560,w:W,h:H,angle:-.063},
  {id:'now',x:838,y:558,w:W,h:H,angle:.055},
];

function perforation(c){
  c.beginPath();c.moveTo(0,0);
  for(const [x,y,dx,dy,n,a] of [[0,0,1,0,21,0],[W,0,0,1,15,1],[W,H,-1,0,21,2],[0,H,0,-1,15,3]]){
    for(let i=4;i<8*n;i+=8)c.arc(x+dx*i,y+dy*i,2.43,Math.PI+a*tau/4,a*tau/4,true);
    c.lineTo(x+dx*8*n,y+dy*8*n);
  }
  c.closePath();
}

// 细线版的地平线在两张邮票上相接，星空留给两枚图案。
function landscape(c,first,deep,light){
  const rng=random(first?1841:1863);
  c.save();c.beginPath();c.rect(11,11,146,85);c.clip();
  const cx=first?78:90, cy=54;
  c.save();c.translate(cx,cy);
  for(let i=0;i<112;i++){
    c.rotate(tau/112);
    line(c,7,0,94,0,i%4?'#ffebb053':'#ffebb08b',i%4?.28:.5);
  }
  for(const r of [33,35,45])arc(c,0,0,r,'#ffe4a977',r===35?.6:.32);
  for(let i=0;i<54;i++)dot(c,rng()*144-72,rng()*69-38,.18+.58*rng(),ivory);
  c.restore();
  for(const [x,y,r] of [[22,43,3.4],[36,56,1.7],[50,33,1.7],[128,41,3.1],[142,54,1.3]]){
    sparkle(c,first?x:W-x,y,r,ivory);
  }
  if(!first){
    c.save();c.translate(32,31);c.rotate(-.45);
    c.fillStyle=ivory;c.beginPath();c.arc(0,0,6.7,-1.1,1.1,true);c.arc(6,0,6.7,2.04,-2.04);
    c.fill();c.restore();
  }
  for(const k of [0,1,2]){
    const y=85+5*k;
    const peaks=[[9,y-8],[25,y-19],[35,y-12],[50,y-21],[62,y-10],[76,y-5],
      [106,y+2],[124,y-5],[138,y-16],[147,y-12],[160,y-18]];
    c.beginPath();c.moveTo(9,99);
    for(const [u,v] of peaks)c.lineTo(u,v+(rng()-.45)*10);
    c.lineTo(161,99);c.closePath();
    c.fillStyle=[light,first?'#c24827':'#2b6190',deep][k];c.fill();
    c.strokeStyle='#ffe6ad';c.lineWidth=.53;c.stroke();
    c.save();c.clip();
    for(let j=0;j<90;j++)line(c,2*j,62,2*j-25,99,'#fbe5a852',.32);
    c.restore();
  }
  c.restore();
}

function emblem(c,first,symbol){
  c.save();
  c.translate(first?78:89,54);
  const path=new Path2D();
  if(symbol==='prompt'){
    // 终端提示符复用徽章的折角与下划线。
    path.moveTo(-29,-15);path.lineTo(-21,-22);path.lineTo(5,0);path.lineTo(-21,22);
    path.lineTo(-29,15);path.lineTo(-11,0);path.closePath();
    path.rect(5,11,28,10);
  }else if(symbol==='mascot'){
    const size=4.55;
    CLAWD.forEach((row,j)=>[...row].forEach((v,i)=>{
      if(v==='#')path.rect((i-8)*size,(j-5)*size,size,size);
    }));
  }else if(symbol==='sun'){
    path.arc(0,0,18,0,tau);
    for(let i=0;i<16;i++){
      const a=i*tau/16,x=Math.cos(a),y=Math.sin(a);
      path.moveTo(23*x-1.5*y,23*y+1.5*x);
      path.lineTo(23*x+1.5*y,23*y-1.5*x);
      path.lineTo(29*x,29*y);
      path.closePath();
    }
  }else{
    path.arc(0,0,24,-1.35,.65,true);
    path.bezierCurveTo(-6,16,-17,-8,24*Math.cos(-1.35),24*Math.sin(-1.35));
    path.closePath();
    path.moveTo(15,-19);path.lineTo(17,-12);path.lineTo(24,-10);
    path.lineTo(17,-8);path.lineTo(15,-1);path.lineTo(13,-8);
    path.lineTo(6,-10);path.lineTo(13,-12);path.closePath();
  }
  const shade=first?'#81311d':'#0c2143';
  c.save();c.translate(.9,2.4);c.strokeStyle=shade;c.lineWidth=3.6;c.stroke(path);c.fillStyle=shade;c.fill(path);c.restore();
  c.strokeStyle=shade;c.lineWidth=3.2;c.stroke(path);
  c.strokeStyle='#ffedac';c.lineWidth=1.65;c.stroke(path);
  c.fillStyle=symbol!=='mascot'?tint(c,0,-25,0,24,'#fffdf2','#fff0be','#fff8da'):
    tint(c,0,-25,0,24,'#ffb577','#fb8545','#e96835');
  c.fill(path);
  c.clip(path);
  for(let y=-21;y<=22;y+=1.45)line(c,-40,y,40,y,'#952e141d',.36);
  c.restore();
}

// 销戳先在整张书页上定位，再分别落进两张票的纸面坐标。揭下一张时，半枚戳跟着它走。
function cancellation(c,book){
  c.save();c.translate(746,568);c.rotate(-.041);
  const black='#101c2b';
  c.globalAlpha*=.72;
  for(const r of [31,38.5,41.5])arc(c,0,0,r,black,r===38.5?1.7:.8);
  for(const y of [-9,9])line(c,-38,y,38,y,black,1.25);
  type(c,pad(book.memoryDay.day)+' '+month(book.memoryDay.month-1),-23,3.2,'bold 7.7px '+mono,black,'center',.12);
  type(c,book.year,23,3.2,'bold 9.6px '+mono,black,'center',.48);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      c.beginPath();
      for(let j=46;j<160;j++){
        const y=4.2*i+Math.sin((j-39)*.102)*2.8+Math.min(1,(j-46)/39)*(side>0?23:11);
        c.lineTo(j*side,y);
      }
      c.strokeStyle=black;c.lineWidth=1.1;c.stroke();
    }
    for(let j=0;j<23;j++){
      const a=tau*(j+3)/57+(side===1?0:.5*tau);
      dot(c,34.8*Math.cos(a),34.8*Math.sin(a),.7,black);
    }
  }
  c.restore();
}

function printStamp(cell,book){
  const {x,y,id,angle}=cell;
  const first=id==='first',deep=first?'#8e301c':'#092c58',light=first?'#ffb660':'#5a99bb';
  const c=sheet(W,H,7);
  perforation(c);c.clip();
  rect(c,0,0,W,H,tint(c,0,0,W,H,'#fffadf','#efe0bb','#fff5d8','#e2ce9e'));
  rect(c,7,7,154,106,deep);
  frame(c,8.6,8.6,150.8,102.8,ivory,.72);
  rect(c,11,11,146,85,first?
    tint(c,0,11,0,96,'#b23c22','#ee632f','#ffab59'):
    tint(c,0,11,0,96,'#062750','#1655a4','#54a4c0'));
  landscape(c,first,deep,light);
  emblem(c,first,cell.symbol);
  for(const y of [11,96])line(c,11,y,157,y,ivory,.5);
  type(c,'AGENT BADGES',84,22,'bold 7px '+roman,ivory,'center',1.58);
  for(const x of [43,125])sparkle(c,x,19.3,2.1,ivory);
  type(c,first?month(book.memoryDay.month-1):pad(book.memoryDay.day),84,107,'bold 10px '+mono,ivory,'center',1.1);
  for(const x of [19,105]){
    line(c,x,103,x+44,103,ivory,.65);
    for(const dx of [-4,48])sparkle(c,x+dx,103,2.2,ivory);
  }
  c.save();c.translate(W/2,H/2);c.rotate(-angle);c.translate(-x,-y);
  cancellation(c,book);c.restore();
  texture(c,0,0,W,H,false,.67);
  perforation(c);c.strokeStyle='#ae8856a6';c.lineWidth=.85;c.stroke();
  return c.canvas;
}

function place(c,cell,img,lift){
  const {x,y,angle,id}=cell,first=id==='first',corner=lift*30;
  c.save();c.translate(x,y-3*lift);c.rotate(angle+(first?-.034:.034)*lift);
  c.scale(1+.02*lift,1+.02*lift);
  c.save();
  if(lift){
    // 斜线截去外角，露出下方的夜色。
    c.scale(first?1:-1,-1);c.translate(-W/2,-H/2);
    c.beginPath();c.moveTo(corner,0);c.lineTo(W+36,-24);c.lineTo(W+36,H+24);
    c.lineTo(-24,H+24);c.lineTo(0,corner);c.closePath();c.clip();
    c.translate(W/2,H/2);c.scale(first?1:-1,-1);
  }
  shadow(c,6+9*lift,2+2*lift,4+6*lift,'#020716e3');
  c.drawImage(img,-W/2,-H/2,W,H);
  c.restore();
  if(lift){
    c.scale(first?1:-1,-1);c.translate(-W/2,-H/2);
    c.translate(corner,corner);c.transform(0,-1,-1,0,0,0);
    c.beginPath();c.moveTo(0,0);c.lineTo(corner,0);c.lineTo(0,corner);c.closePath();c.clip();
    perforation(c);
    c.fillStyle=tint(c,0,0,corner*.5,corner*.5,'#ccb185','#f3e6c6','#fffbed','#d6be8b');
    c.fill();
  }
  c.restore();
}

export function createPostage(book){
  const d=book.memoryDay;
  const symbols=[d.observedA?'mascot':'sun',d.observedB?'prompt':'moon'];
  const cells=pair.map((cell,i)=>({...cell,symbol:symbols[i]}));
  const prints=new Map();
  function image(id){
    if(!prints.has(id))prints.set(id,printStamp(cells.find(item=>item.id===id),book));
    return prints.get(id);
  }
  function draw(c,{hover,lifted,lift=1}={}){
    for(const cell of cells)if(cell.id!==lifted)place(c,cell,image(cell.id),hover===cell.id?lift:0);
    if(!lifted){
      c.save();
      for(const {x,y,angle} of cells){
        c.translate(x,y);c.rotate(angle);c.translate(-W/2,-H/2);
        perforation(c);c.rect(-1100,-1100,2200,2200);c.clip('evenodd');
        c.translate(W/2,H/2);c.rotate(-angle);c.translate(-x,-y);
      }
      c.globalAlpha*=.75;cancellation(c,book);c.restore();
    }
  }
  return {draw,cells,image};
}

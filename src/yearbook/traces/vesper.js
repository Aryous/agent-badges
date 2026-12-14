// 末页和扉页用同一枚山峰木版。深色印版上的圆形镂孔让年币成为湖上的月亮。
import { summit, pine, glow, rough, fbm } from '../voyage/dawn.js';
import { random, line, arc, dot, pen, sparkle, type, texture, rect, tint, shadow, song, roman, tau, sheet } from './print.js';
const {sin,cos,PI,exp}=Math;
const X=750,Y=257,R=142,water=506;
export const socket={x:X,y:Y,r:R};

function firBank(c,rand,right,far){
  const edge=far?(right?203:548):(right?123:397);
  c.save();
  if(right){c.translate(1000,0);c.scale(-1,1)}
  const ink=far?'#12354b':'#051527';
  const bed=far?water+35:695;
  c.beginPath();c.moveTo(-5,bed);
  for(let x=-5;x<=edge;x+=3){
    const k=1-x/edge,y=bed-((far?63:114)+12*sin(k*8))*k+fbm(x/85,12)*16;
    c.lineTo(x,y);
  }
  c.lineTo(edge,bed);c.closePath();c.fillStyle=ink;c.fill();
  for(let x=0;x<edge;x+=far?1.45:3.5){
    const k=1-x/edge,y=bed-((far?63:114)+12*sin(k*8))*k+fbm(x/85,12)*16;
    const h=(far?28:89)*k*(.2+rand()*1.35)+2;
    pine(c,rand,x,y+4,h,ink,false);
  }
  if(far){
    for(let i=0;i<40;i++){
      const x=rand()*edge;
      line(c,x,bed+rand()*4,Math.min(edge+14,x+rand()*78),bed+rand()*4,'#c6e5d56e',.65);
    }
  }else for(const [x,h] of [[1,232],[50,177],[105,119],[79,153],[156,102]]){
    if(x<edge*.89)pine(c,rand,x,bed+6,h*(right?.83:1),'#020f20',true);
  }
  c.restore();
}

// 章背的星盘按日期分度。同日的多枚徽章沿着这一天的半径排列。
function recess(c,b){
  c.save();c.translate(X,Y);
  const bronze=tint(c,-130,15,148,97,'#674222','#ffedb4','#ffbf68','#9b6732','#ffe7ad');
  for(let j=0;j<180;j++){
    const angle=tau*j/180,d=j%15===0?19:j%3===0?8:4;
    pen(c,0,0,angle,152,152+d,bronze,j%15?.65:1.15);
    if(j%15===0)sparkle(c,cos(angle)*174,sin(angle)*174,4.5,bronze);
  }
  for(const r of [145,149,165])arc(c,0,0,r,bronze,r===145?1.75:.72);
  dot(c,0,0,R,tint(c,0,-140,0,140,'#010916','#0c2844','#11375b'));
  for(const r of [42,74,106,128])arc(c,0,0,r,'#f2ca8655',.6);
  for(let j=0;j<12;j++)pen(c,0,0,j*tau/12,18,127,'#a6ccf13d',.65);
  const dates=new Map(b.days.map((d,i)=>[d.date,i]));
  const knots=new Map();
  b.badges.forEach(({date})=>{
    const i=dates.get(date);
    if(i===undefined)return;
    const count=knots.get(date)||0;
    knots.set(date,count+1);
    const a=(i/b.days.length-.25)*tau;
    const radius=35+((i*47+count*21)%88);
    const x=cos(a)*radius,y=sin(a)*radius;
    glow(c,x,y,10,10,'#ffe59488','#ffcd7500');
    sparkle(c,x,y,3.1,'#ffedbf');
  });
  sparkle(c,0,0,18,'#fff4c7');arc(c,0,0,9,'#ffdca6',.7);c.restore();
}

export function dusk(c,b,t){
  const rand=random(4117);
  rect(c,0,0,1000,680,tint(c,0,0,0,water,'#040f22','#0b1c3a','#0f2c50','#206073','#f6bf85'));
  glow(c,784,426,461,244,'#ffda9a88','#df93381e','#fcd9b200');
  // 星云沿书脊斜掠，在铸币边缘散开。
  for(let i=0;i<6950;i++){
    const x=rand()*1010,drift=rand()+rand()+rand()-1.5;
    const y=544-x*.55+drift*(130+sin(x*.04)*28)+28*fbm(x/54,154);
    if(i%29===0)glow(c,x,y,100,46,'#71b3ff12','#69dbfd00');
    dot(c,x,y,.13+.69*rand()**3,i%4?'#d1ebff75':'#ffdbac8a');
  }
  for(let i=0;i<1550;i++)dot(c,rand()*1000,rand()*430,.2+rand()**3*.85,'#ffeec1a3');
  glow(c,202,233,278,158,'#081733ef','#081733a0','#08173300');
  for(const [x,y,r] of [[73,134,6],[365,135,4],[455,205,9],[325,295,5],[535,155,5],[951,325,6],[38,268,4],[552,294,6],[154,296,4]]){
    glow(c,x,y,r*3,r*3,'#f3c28070','#e6b67800');sparkle(c,x,y,r,'#ffde98');
  }
  const sky=sheet(1000,water,1.5);
  for(let k=0;k<3;k++){
    const vertices=[];
    for(let x=-70;x<1120;x+=42+37*rand()){
      const h=445-39*Math.abs(sin(x/232))-rand()*37+k*23;
      vertices.push(x,h);
    }
    const p=rough(vertices,rand,.1);
    p.lineTo(1100,560);p.lineTo(-70,560);sky.fillStyle=['#507282','#265170','#183854'][k];sky.fill(p);
    sky.strokeStyle='#e3dcab87';sky.lineWidth=.9;sky.stroke(p);
  }
  // 山顶与开场保持同一侧受光。镜面的倒影仅采样岸线以上的岩壁。
  summit(sky,39,369,.3,-1.22,371,'#17486bad');
  summit(sky,973,364,.32,-1.23,271,'#1a466bae');
  summit(sky,550,390,.236,1.29,921,'#1b4072aa');
  summit(sky,304,332,.37,1.1,921,'#071a4597');
  rect(sky,0,432,1000,74,tint(sky,0,432,0,506,'#62b2c800','#70adbf55','#7fa8ba'));
  for(let i=0;i<40;i++)glow(sky,rand()*1000,481+rand()*20,20+rand()*217,2+rand()*8,'#fff3d64f','#e7ebbb00');
  c.drawImage(sky.canvas,0,0,1000,water);
  rect(c,0,water,1000,680-water,tint(c,0,water,0,674,'#64929f','#174960','#0b2c45','#05172b'));
  c.save();c.globalAlpha=.38;
  for(let j=0;j<174;j++){
    const shift=(rand()-.5)*(3+j*.25);
    c.drawImage(sky.canvas,0,sky.canvas.height-1.5*(j+1),sky.canvas.width,1.5,shift,water+j,1000,1);
  }
  c.restore();
  glow(c,X,515,170,106,'#ffd78d88','#ffc64300');
  for(let i=0;i<1500;i++){
    const x=rand()*1000,y=water+rand()*174;
    line(c,x,y,x+1+rand()*42,y,i%2?'#aae6ee32':'#0212274a',rand()+.25);
  }
  for(let i=0;i<440;i++){
    const f=rand()**1.8,x=X+(rand()+rand()-1)*(35+f*109),y=water+f*174;
    c.globalAlpha=(1-f*.66)*(.28+.68*rand())*exp(-Math.abs(x-X)/65);
    line(c,x,y,x+rand()*24+2,y,i%3?'#ffeba6':'#fff8df',.45+1.62*rand());
  }
  c.globalAlpha=1;
  for(const far of [true,false])for(const reverse of [false,true])firBank(c,rand,reverse,far);
  // 窗灯及水中的断续灯影。
  for(const [x,y] of [[109,485],[158,498],[353,506],[375,509],[411,517],[896,494],[865,509]]) {
    glow(c,x,y,15,9,'#ffc074ac','#ef873300');
    for(let j=0;j<5;j++)rect(c,x+rand()*15-7,y+rand()*3-1,1+rand(),1.4,'#fff1aa');
  }
  texture(c,0,0,1000,680,false,.37);
  c.save();shadow(c,10,1,5,'#0008');
  type(c,t('年度铸币','The year medal'),249,221,'bold '+t('53px ','45px ')+song,'#ffe7b4','center',2,390);
  type(c,'Fin.',249,279,'italic 36px '+roman,'#f9d89b');
  for(const d of [-1,1]){
    line(c,249+52*d,267,249+109*d,267,'#d9b068',.85);
    sparkle(c,249+115*d,267,4.8,'#ffdda5');
  }
  c.restore();
  glow(c,X,Y,248,240,'#ffcf77d9','#ffc97f60','#ffc97f00');
  recess(c,b);
}

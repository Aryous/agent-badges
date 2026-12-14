import { channels } from '../runtime/months.js';
import { inlay } from '../runtime/resources.js';
import { dusk } from './vesper.js';
import { dayUnit } from './measures.js';
import { folioNumber } from './leaves.js';
import { month, weekday, monthSlots, mountainPrint, monthRibbon } from './paper.js';
import { inkForBook, almanacPoint, monthPoint, ringPoint } from './heat.js';
import { drawFace } from './mint.js';
import { sheet, rect, frame, stamp, texture, sparkle, type, tint, shadow, gold, ink, rust,
  random, tau, line, arc, pen, dot, pad, song, roman, sans, print, mono } from './print.js';

const cream='#f6edd7', red='#f4523e', tar='#241b16', denim='#153069';
const folio='bold 13px '+mono, caps='bold 13px '+sans;
const firstDay=b=>b.first?.date.replaceAll('-','.')??'—';

function cover(c,book,coin,en){
  const g=tint(c,40,50,455,592,'#c08c49','#fff1b1','#dfaa57','#ffdfa0','#c39147','#fff0b0');
  rect(c,0,0,500,680,tint(c,0,0,455,680,'#193e61','#193657','#0d2845','#071e38'));
  rect(c,0,0,52,680,tint(c,0,0,52,0,'#061321','#ffffff24','#fff2df10','#031126b0','#576f8c30','#0000'));
  rect(c,0,0,500,680,tint(c,0,0,0,680,'#b2dcff0a','#00000000','#0003'));
  texture(c,0,0,500,680,true,.8);
  frame(c,52,22,425,636,g,1.7,9);frame(c,57,27,415,626,g,.6,6);
  for(const x of [57,472])for(const y of [27,653]){
    const dx=x===57?1:-1,dy=y===27?1:-1;
    c.save();c.translate(x,y);c.scale(dx,dy);
    for(const r of [24,29]){
      arc(c,0,0,r,g,.9,0,tau/4);arc(c,r,r,4,g,.8);
    }
    sparkle(c,11,11,6,g);line(c,0,52,52,0,g,.6);c.restore();
  }
  const x=inlay.x-500,y=inlay.y,r=inlay.r;
  for(let i=0;i<180;i++){
    const l=i%15===0?35:i%5===0?24:7+9*Math.cos(i*tau/15)**2;
    pen(c,x,y,i*tau/180,131,131+l,g,i%5===0?1:.6);
  }
  for(const r of [125,128,160])arc(c,x,y,r,g,r===128?1.4:.55);
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    sparkle(c,x+Math.sin(a)*174,y+Math.cos(a)*174,i%3?4.5:9,g);
  }
  c.save();shadow(c,23,6,12,'#010915d1');dot(c,x,y+2,119,'#090f21');c.restore();
  dot(c,x,y+3,119,tint(c,150,300,370,331,'#87531b','#f7c45d','#66401d','#d6a353'));
  c.drawImage(coin,x-r,y-r,2*r,2*r);
  c.save();shadow(c,1,0,1.5,'#090c17c9');
  type(c,en?'Traces':'留痕',x,117,en?'italic 76px '+roman:'bold 62px '+song,g,'center',en?1:15);
  type(c,'A YEAR IN THE MAKING',x,146,caps,g,'center',3.1);
  type(c,book.year,x,561,'54px '+roman,g,'center',5);
  const range=[...new Set([book.first,book.last].map(d=>pad(d.month)+' . '+pad(d.day)))].join('   —   ');
  type(c,range,x,608,'21px '+roman,g,'center',.9,260);
  c.restore();
  for(const k of [-1,1]){
    line(c,x+k*100,544,x+k*146,544,g,.8);
    sparkle(c,x+k*149,544,5,g);
  }
  texture(c,0,0,500,680,true,.22);
  frame(c,1.5,1,497,678,'#d9ecff37',2,13);
}
function head(c,left,right,col=ink){
  type(c,'AGENT BADGES    /    '+left,46,50,folio,col,'left',1);
  type(c,right,954,50,folio,col,'right',1);
  line(c,46,67,454,67,col,.7);line(c,546,67,954,67,col,.7);
}

function plateOne(c,b,t){
  rect(c,0,0,1000,680,cream);head(c,'EX LIBRIS',b.year+'     /     01');
  rect(c,47,94,406,379,ink);rect(c,51,98,398,371,cream);
  mountainPrint(c,b,56,103,388,360);
  type(c,t('与 AI 的一年','A year with AI'),250,559,'bold 48px '+song,ink,'center',0,396);
  line(c,49,593,450,593,ink,.8);
  type(c,b.year,49,630,'bold 22px '+roman,ink,'left',1);
  type(c,b.demo?t('样书','SPECIMEN'):t('私 人 藏 书','PERSONAL COPY'),451,628,'bold 15px '+song,ink,'right',2);
  stamp(c,396,452,String(b.year),'#a73321',53);
  const slots=monthSlots(b);
  type(c,slots.length===12?t('十二个月','Twelve months'):t('月章',slots.length===1?'Month medal':'Month medals'),750,164,'bold 47px '+song,ink,'center',2,406);
  for(const {x,y,w,month:i} of slots){
    const r=w*.47;
    dot(c,x,y,r,'#d7c9ae');arc(c,x,y+1,r+1,'#fffbea',1.7);arc(c,x,y-1,r,'#b8a88f',1.8);
    type(c,month(i-1),x,y+5,folio,'#716650');
  }
  line(c,547,607,714,607,'#a2957c',.9);line(c,786,607,953,607,'#a2957c',.9);
  sparkle(c,750,607,11,rust);
}

// 按实际墨迹宽度留出量词的位置，两者共享基线，窄屏只压缩整组的占幅。
function dayFigure(c,n,t,x,cy,width,height,color){
  const font='900 500px '+print;
  const unit=dayUnit(n,t);
  c.save();
  c.textAlign='left';c.textBaseline='alphabetic';c.font=font;
  const m=c.measureText(String(n)),w=m.actualBoundingBoxRight+m.actualBoundingBoxLeft;
  const h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
  const unitSize=Math.round(height*t(.18,.123));
  const face='bold '+unitSize+'px '+t(song,roman);
  c.font=face;
  const gap=width*.018,space=c.measureText(unit).width+gap;
  const sx=Math.min((width-space)/w,height/h);
  const sy=Math.min(height/h,sx*1.39);
  const left=x+(width-w*sx-space)/2,base=cy+sy*(h/2-m.actualBoundingBoxDescent);
  c.save();c.translate(left,base);c.scale(sx,sy);
  type(c,n,m.actualBoundingBoxLeft,0,font,color,'left');
  c.restore();
  // 斜收笔下的留白会把量词推向右栏，按末位字宽做光学校正。
  const inset=/[79]$/.test(String(n))?Math.min(.14*h*sy,.29*w*sx/String(n).length):0;
  type(c,unit,left+w*sx+gap-inset,base-unitSize*t(.08,0),face,color,'left');
  c.restore();
}

// 封面金环的朱版印记。窄屏上用整页，跨页时缩成落款旁的一枚小印。
function seal(c,b,x,y,r){
  c.save();c.translate(x,y);c.scale(r/200,r/200);c.rotate(-.145);
  for(const radius of [198,191,134,128])arc(c,0,0,radius,tar,radius===191?3:1.6);
  b.days.forEach((d,i)=>{
    const a=(i/b.days.length-.25)*tau;
    if(d.observed)pen(c,0,0,a,139,185,tar,1.8);
    else pen(c,0,0,a,139,145,tar,1.1);
  });
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    sparkle(c,Math.cos(a)*109,Math.sin(a)*109,i%3?3:8,tar);
  }
  type(c,b.year,0,23,'bold 72px '+roman,tar,'center',1,184);
  line(c,-54,-44,54,-44,tar,1.5);line(c,-54,44,54,44,tar,1.5);
  c.restore();
}

function plateTwo(c,b,t,phone){
  const count=b.totals.observedDays,partial=count!==b.totals.activeDays;
  rect(c,0,0,1000,680,red);head(c,partial?'DAYS ON RECORD':'DAYS IN CONVERSATION',b.year+'     /     02',tar);
  dayFigure(c,count,t,44,phone?308:315,phone?412:880,phone?280:412,tar);
  type(c,partial?t('留下记录','on record'):t('有过对话','in conversation'),phone?250:52,phone?534:609,'bold 48px '+song,tar,phone?'center':'left',1,398);
  seal(c,b,phone?735:877,phone?312:590,phone?181:52);
  if(b.first&&b.last){
    const dates=b.first.date===b.last.date?[b.first]:[b.first,b.last];
    const range=dates.map(d=>pad(d.month)+'.'+pad(d.day)).join('   —   ');
    type(c,range,phone?735:798,phone?576:600,(phone?'36px ':'28px ')+roman,tar,phone?'center':'right',1.5);
  }
}

const vermilion='#c73a20',ultramarine='#194395';

// 两版共用六条同心轨道，日号确定角度。缺少的月末日不占墨，空白天只留浅点。
// 上半年印左半圆，下半年印右半圆。相同日号的两次落墨合成一枚小圆印。
function half(c,b,early,level){
  const col=early?vermilion:ultramarine;
  const months=b.months.slice(early?0:6,early?6:12);
  c.save();c.translate(250,363);
  if(!early){
    arc(c,0,0,197,col,1.3);arc(c,0,0,193,col,.55);
    for(let j=0;j<120;j++)pen(c,0,0,j*tau/120,197,j%10?200:205,col,j%10?.65:1.3);
  }
  for(let i=0;i<6;i++){
    const r=182-i*22,space=28/r;
    const m=months[i],date=pad(m.month);
    if(!early)arc(c,0,0,r,col+'42',.65,-tau/4+space,tau*.75-space);
    type(c,date,early?-13:13,5-r,'bold 15px '+mono,col);
    for(const d of m.days){
      const point=ringPoint(d),x=point.x-750,y=point.y-363;
      if(!d.observed)dot(c,x,y,1.35,col+'5c');
      else{
        const start=(early?.25:-.25)*tau;
        c.globalAlpha=level(d);
        arc(c,x,y,4.65,col,3.45,start,start+tau*.5);
        c.globalAlpha=1;
      }
    }
  }
  const angle=early?tau*.25:-tau*.25;
  arc(c,0,0,52,col,1.3,angle,angle+tau*.5);
  for(let j=0;j<36;j++){
    const a=angle+(j+.5)*tau/72;
    pen(c,0,0,a,31,43+4*Math.cos(a*8),col,1.4);
  }
  c.beginPath();c.arc(0,0,24,angle,angle+tau*.5);c.closePath();c.fillStyle=col;c.fill();c.clip();
  sparkle(c,0,0,21,cream);
  c.restore();
}

function plateThree(c,b,t,level){
  rect(c,0,0,1000,680,'#f4edd8');
  type(c,b.year+'     /     03',954,50,folio,ink,'right',1);
  line(c,546,67,954,67,ink,.7);
  rect(c,0,0,500,680,denim);
  type(c,'AGENT BADGES    /    OVERPRINT',46,50,folio,cream,'left',1);
  line(c,46,67,454,67,cream,.7);
  // 靛蓝底纸上的金线与右侧的圆形合印呼应。
  c.save();c.translate(250,350);
  for(let j=0;j<102;j++){
    const a=tau*j/102;
    c.beginPath();c.ellipse(0,0,196,96,a,0,tau);
    c.strokeStyle=j%3?'#e4c18d70':'#ebc780ae';c.lineWidth=.65;c.stroke();
  }
  arc(c,0,0,87,gold,.85);arc(c,0,0,201,gold,.85);
  type(c,b.year,0,17,'49px '+roman,cream,'center',3);
  sparkle(c,0,-42,8,gold);sparkle(c,0,42,8,gold);
  c.restore();
  c.save();c.translate(500,0);
  type(c,t('岁月叠印','The year in two inks'),250,134,'bold 39px '+song,denim,'center',1,408);
  half(c,b,false,level);
  half(c,b,true,level);
  type(c,'JAN    —    JUN',231,620,folio,vermilion,'right',1.5);
  sparkle(c,250,615,6,denim);
  type(c,'JUL    —    DEC',269,620,folio,ultramarine,'left',1.5);
  c.restore();
}

// 按季度排成四行月历，每月七列。两页套用同一套字模、日位和墨阶。
function almanac(c,b,field,name,col,level){
  c.save();
  type(c,name,250,140,'bold 48px '+roman,col,'center',.4);
  const span=c.measureText(name).width/2+23;
  for(const dir of [-1,1]){
    line(c,250+dir*span,125,250+dir*186,125,col,.8);
    sparkle(c,250+dir*198,125,6,col);
  }
  b.months.forEach((m,i)=>{
    const x=46+(i%3)*144,y=193+Math.floor(i/3)*116;
    type(c,month(i),x,y,'bold 15px '+mono,col,'left',1.2);
    line(c,x+38,y-5,x+116,y-5,col+'82',.8);
    for(const d of m.days){
      const {x:u,y:v}=almanacPoint(d);
      if(level(d,field)){
        c.globalAlpha=level(d,field);
        dot(c,u,v,5.6,col);
        c.globalAlpha=1;
      }else dot(c,u,v,1.65,'#63524352');
    }
  });
  c.restore();
}

// 单工具的左页是放大的当月，细圈与下一张明信片的邮戳同日。
function calendarLeaf(c,b,col,level){
  const focus=b.memoryDay;
  const days=b.months[focus.month-1].days;
  type(c,month(focus.month-1),48,192,'bold 120px '+roman,col,'left',-4,270);
  type(c,b.year,451,189,'46px '+roman,col,'right',1);
  line(c,47,211,453,211,col,1);
  for(const [i,k] of [...'MTWTFSS'].entries())type(c,k,76+i*58,239,folio,col,'center',1);
  for(const d of days){
    const {x,y}=monthPoint(d);
    if(d.observed){
      c.save();c.globalAlpha=level(d);
      dot(c,x,y,23,col);c.restore();
    }
    type(c,d.day,x,y+7,'bold 22px '+roman,d.observed&&level(d)>.57?cream:ink);
    if(d.day===focus.day){
      c.save();c.translate(x,y);c.rotate(-.29);
      for(const [r,w] of [[27,1.7],[29,.7]]){
        c.beginPath();c.ellipse(0,0,r,r-2.5,0,0,tau);c.strokeStyle=col;c.lineWidth=w;c.stroke();
      }
      c.restore();
    }
  }
  line(c,47,618,453,618,col,.8);
}
function plateFour(c,b,level){
  rect(c,0,0,1000,680,cream);
  head(c,'ALMANAC',b.year+'     /     04');
  if(b.hasA&&b.hasB)almanac(c,b,'a',channels.a.name,'#bf481f',level);
  else calendarLeaf(c,b,b.hasA?vermilion:ultramarine,level);
  c.save();c.translate(500,0);
  if(b.hasB)almanac(c,b,'b',channels.b.name,ultramarine,level);
  else almanac(c,b,'a',channels.a.name,'#bf481f',level);
  c.restore();
}

// 翘起的外角露出背面，在纸面留下从角尖到折线的窄阴影。
function turnCorner(c,x,y,size,direction,color){
  c.save();c.translate(x,y);c.scale(direction,1);
  c.beginPath();c.moveTo(0,-size);c.quadraticCurveTo(5,-11,size,0);
  c.quadraticCurveTo(size*.62,-size*.37,size*.8,-size*.8);
  c.quadraticCurveTo(size*.35,-size*.60,0,-size);c.closePath();
  shadow(c,13,direction*3,-4,'#2c190759');
  c.fillStyle=tint(c,size*.25,-size*.25,size*.85,-size*.85,'#9c8562',color,'#fff9e9');c.fill();
  c.restore();
}
export function calendar(b,t,level=inkForBook(b)){
  const c=sheet(363,680);
  rect(c,0,0,363,680,cream);
  type(c,b.year,27,51,'bold 21px '+roman,ink,'left',1);
  line(c,26,67,337,67,ink,.7);
  b.months.forEach((m,i)=>{
    const y=93+i*43;type(c,month(i),27,y+18,folio,ink,'left');
    m.days.forEach((d,k)=>{
      if(d.observed){
        c.globalAlpha=level(d);
        rect(c,67+k*8.75,y,6.2,26,ink,2);
        c.globalAlpha=1;
      }else dot(c,70+k*8.75,y+13,1.2,'#172e4230');
    });
  });
  line(c,26,616,337,616,ink,.7);
  for(const dx of [310,319])for(const dy of [-6,6])line(c,dx+6,645+dy,dx,645,rust,2);
  texture(c,0,0,363,680);
  return c.canvas;
}

// 明信片上的句子按词或意群折行。数字和量词、拉丁字母中的空格都保留下来。
function dedication(c,text,t){
  const font=t('bold 24px '+song,'italic 26px '+roman);
  c.font=font;
  const words=text.match(/\d+(?:[.,]\d+)*(?:\s*(?:天|枚|次|月|日|年|个|days?|badges?))?|Claude Code|[A-Za-z’'-]+|./gu)??[];
  const rows=[];
  let row='';
  for(const word of words){
    if(row&&c.measureText(row+word).width>325&&!/[。，,、！.]/.test(word)){
      rows.push(row.trim());row='';
    }
    row+=word;
  }
  if(row.trim())rows.push(row.trim());
  rows.forEach((value,i)=>type(c,value,27,156+(i-(rows.length-1)/2)*36,font,ink,'left',0,340));
}
export function postcard(b,t,back){
  const c=sheet(398,289),d=b.memoryDay;
  const date=pad(d.day)+' '+month(d.month-1);
  rect(c,0,0,398,289,cream,3);
  if(!back){
    mountainPrint(c,b,10,10,378,269);
    rect(c,10,10,378,269,tint(c,10,10,10,279,'#0313264d','#133e4200','#0000','#06203dcc'));
    type(c,'Traces',27,61,'italic 46px '+roman,'#fff0bf','left');
    type(c,'AGENT BADGES     ·     '+date+' '+b.year,28,261,'bold 12px '+mono,cream,'left',1);
  }else{
    type(c,'CARTE POSTALE',28,41,'bold 16px '+roman,ink,'left',2);
    line(c,27,57,366,57,ink,.7);
    stamp(c,327,56,date,rust,41);
    dedication(c,b.memoryCaption,t);
    line(c,27,232,366,232,ink,.7);
    type(c,'Traces',28,263,'italic 25px '+roman,rust,'left');
    type(c,b.year+' . '+pad(d.month)+' . '+pad(d.day),366,262,folio,ink,'right',1.2);
  }
  texture(c,0,0,398,289,false,.25);
  if(!back)turnCorner(c,398,289,53,-1,cream);
  return c.canvas;
}

function plateFive(c,b,t,level){
  const d=b.memoryDay;
  rect(c,0,0,1000,680,tint(c,65,20,737,555,'#06162e','#103350','#0a2441'));
  const rng=random(b.year*366+d.month*31+d.day);
  for(let i=0;i<550;i++)dot(c,rng()*1000,78+rng()*536,rng()*.9,'#fff0c77a');
  for(let i=0;i<29;i++)sparkle(c,rng()*986,84+rng()*503,rng()*5+2,gold);
  head(c,'A DAY TO KEEP',b.year+'     /     05',gold);
  type(c,pad(d.month)+'.'+pad(d.day),246,248,'italic 152px '+roman,cream,'center',-2,395);
  type(c,weekday(d.weekday)+'    /    '+b.year,249,290,folio,gold,'center',2);
  type(c,t('那一天','On that day'),250,390,t('bold 54px '+song,'italic 52px '+roman),cream,'center',1,397);
  monthRibbon(c,b,49,425,399,164,level);
}

function plateSeven(c,b,t){
  dusk(c,b,t);
  head(c,'ANNUAL ISSUE',b.year+'     /     '+folioNumber(7,b.badges.length),gold);
}

export function makePlates(book,t,en){
  const coin=sheet(1,1,1050);
  drawFace(coin,book,false);
  const pages=new Map(),level=inkForBook(book);
  // 第六章是独立的收藏盒，没有书页印版。
  const plates={
    0:c=>cover(c,book,coin.canvas,en),
    1:c=>plateOne(c,book,t),
    2:(c,phone)=>plateTwo(c,book,t,phone),
    3:c=>plateThree(c,book,t,level),
    4:c=>plateFour(c,book,level),
    5:c=>plateFive(c,book,t,level),
    7:c=>plateSeven(c,book,t),
  };
  function get(i,phone=false){
    const key=phone&&i===2?'single-days':i;
    if(pages.has(key))return pages.get(key);
    const c=sheet(i===0?500:1000,680);
    c.beginPath();c.roundRect(0,0,i===0?500:1000,680,i===0?[8,19,19,8]:[15]);c.clip();
    plates[i](c,phone);
    if(i!==0)texture(c,0,0,1000,680,false,.26);
    if(pages.size>3)pages.delete(pages.keys().next().value);
    pages.set(key,c.canvas);return c.canvas;
  }
  let fold,card;
  return {
    get,coin:coin.canvas,
    get fold(){return fold??=calendar(book,t,level)},
    get card(){return card??=[postcard(book,t,false),postcard(book,t,true)]},
  };
}

// 书芯夹带的票据在合上书后仍露出边角。
export function slips(b){
  const c=sheet(300,216);
  rect(c,0,0,300,216,'#fff7dd',4);mountainPrint(c,b,8,8,284,200);
  rect(c,8,8,284,40,tint(c,8,8,8,48,'#06162e90','#06162e00'));
  type(c,'Greetings from '+b.year,18,35,'italic 23px '+roman,'#fff0bd','left');
  const s=sheet(260,118);
  rect(s,0,0,260,118,'#fff1cd',7);rect(s,7,7,246,104,'#ecaf40',4);
  frame(s,13,13,234,92,'#63391a',1.2,4);line(s,173,12,173,106,tar);
  type(s,'FIRST ENTRY',24,37,folio,tar,'left',.9);
  type(s,firstDay(b),24,73,'bold 23px '+mono,tar,'left');
  const rng=random(b.year*366+b.first.month*31+b.first.day);
  for(let i=0;i<23;i++)rect(s,180+i*2.58,21,rng()*2.4+.3,62,tar);
  type(s,b.year,209,97,folio,tar);
  return [c.canvas,s.canvas,month(b.memoryDay.month-1)];
}

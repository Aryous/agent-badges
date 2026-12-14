import { inlay } from '../runtime/resources.js';
import { rect, line, arc, dot, sparkle, tint, sheet, stamp, shadow, tau } from './print.js';
import { mountainPrint } from './paper.js';
import { almanacPoint,monthPoint,ringPoint } from './heat.js';
import { socket } from './vesper.js';
import { glow } from '../voyage/dawn.js';
const {min,max,abs,cos,sin,exp,hypot}=Math;
const clamp=x=>max(0,min(x,1));
const approach=(v,next,k)=>abs(v-next)<.002?next:v+(next-v)*k;

// 同一张木版的两次套色。沿观看方向移动窄光带，镜面之后显出夜色。
function nightPlate(book){
  const plate=sheet(388,360,2),mask=sheet(388,360,1.5);
  mountainPrint(plate,book,0,0,388,360,true);
  stamp(plate,340,349,String(book.year),'#a73321',53);
  return function print(c,u){
    if(!u)return;
    if(u===1){c.drawImage(plate.canvas,56,103,388,360);return}
    const x=-116+566*u;
    mask.clearRect(0,0,388,360);
    mask.drawImage(plate.canvas,0,0,388,360);
    mask.globalCompositeOperation='destination-in';
    rect(mask,0,0,388,360,tint(mask,x-32,0,x+42,-18,'#fff','#0000'));
    mask.globalCompositeOperation='source-over';
    rect(mask,0,0,388,360,tint(mask,x-62,0,x+49,-27,'#dffaff00','#ffe7a617','#fffec47d','#fff6da0f','#fff8e900'));
    c.drawImage(mask.canvas,56,103,388,360);
  };
}

// 纸角向内卷时，暗部落在上页，反面纸白沿折线渐亮。
function corner(c,x,dir,depth,dark){
  if(depth<.01)return;
  c.save();c.translate(x,680);c.scale(dir*depth,depth);
  c.beginPath();c.moveTo(0,-78);c.quadraticCurveTo(2,-5,80,0);
  c.quadraticCurveTo(22,-15,0,-78);
  c.fillStyle=dark?'#514636':'#958065';c.fill();
  c.beginPath();c.moveTo(0,-78);
  c.bezierCurveTo(7,-22,36,-7,80,0);
  c.quadraticCurveTo(48,-10,56,-49);c.quadraticCurveTo(20,-39,0,-78);
  shadow(c,10*depth,3*dir,-5,'#12040069');
  c.fillStyle=tint(c,3,-3,54,-55,'#7f745e','#d4c7a8','#fff7e3','#b5a386');c.fill();
  c.restore();
}

// 从印版的亮金部位提取箔层。纸纤维与木纹留在原位，只有金属反光随视角移动。
function gilding(source,transform,w,h,x,y){
  const d=source.width/source.clientWidth;
  const mat=sheet(w,h,1);
  const m=transform.inverse();
  mat.setTransform(m.a/d,m.b/d,m.c/d,m.d/d,m.e-x,m.f-y);
  mat.drawImage(source,0,0);
  mat.resetTransform();
  const im=mat.getImageData(0,0,w,h),v=im.data;
  for(let i=0;i<v.length;i+=4){
    const a=clamp((v[i]-120)/94)*clamp((v[i+1]-88)/85)*clamp((v[i]-v[i+2]+10)/45);
    v[i+3]*=a;v[i]=255;v[i+1]=253;v[i+2]=207;
  }
  mat.putImageData(im,0,0);
  return (c,u,strength)=>{
    const k=(w+h*.38)*u-h*.38;
    c.save();c.translate(x,y);
    c.drawImage(mat.canvas,0,0);
    c.globalCompositeOperation='destination-in';
    rect(c,0,0,w,h,tint(c,k-105,0,k+104,-79,'#fff0','#fff5','#fffe','#fff7','#fff0'));
    c.globalAlpha=.13*strength;
    c.globalCompositeOperation='source-over';
    rect(c,10,10,w-20,h-20,tint(c,k-175,0,k+172,-132,'#fff0','#ffe7a586','#fff7cdde','#fff4ce45','#fff0'),14);
    c.restore();
  };
}
function silver(c,x,y,r,a,alpha){
  if(alpha<.005)return;
  c.save();c.globalAlpha*=alpha;
  const u=x+r*cos(a),v=y+r*sin(a);
  glow(c,u,v,r*.38,r*.38,'#fff7c9cd','#fec55800');
  arc(c,x,y,r,'#fff9d5',max(.8,r*.014),a-.17,a+.17);
  sparkle(c,u,v,Math.min(10,r*.066+2),'#fffde5');
  c.restore();
}
function comet(c,x,y,u,size){
  if(u<=0||u>=1)return;
  const d=size*(1.52*u-.52*u*u),end=size*.68*sin(u*Math.PI*.68);
  c.save();c.translate(x-d,y+d*.42);c.rotate(-.397);
  c.globalAlpha=sin(u*Math.PI)**.75;
  line(c,0,0,end,0,tint(c,0,0,end,0,'#fffdeb','#98d2ff8c','#599dff00'),1.35);
  glow(c,0,0,14,10,'#fff1aaaf','#acd4ff00');sparkle(c,0,0,4.4,'#ffefc3');c.restore();
}

// 与行星轨道相呼应的小流星。每次将币放回湖面，月影与星群依次点亮。
function afterglow(c,t,burst){
  const {x,y,r}=socket;
  const pulse=burst?exp(-t*.84)*sin(min(1,t*2)*1.57):0;
  c.save();
  c.globalCompositeOperation='lighter';
  for(let j=0;j<70;j++){
    const f=(j/70)**1.5;
    const u=x+sin(j*31)*cos(j*1.73)*(21+f*60)+sin(2*t+j)*3;
    const v=507+167*f+sin(3*t+j)*f;
    c.globalAlpha=(.24+.69*pulse)*(.5+.5*sin(t*2.6+j*23))**2;
    line(c,u,v,u+4+f*14,v,'#ffe3a6',1.4);
    if(j%8===0)sparkle(c,u,v,2+3*f,'#ffdd95');
  }
  for(const [k,[u,v]] of [[73,134],[365,135],[455,205],[325,295],[535,155],[951,325],[38,268],[552,294],[154,296]].entries()){
    c.globalAlpha=(.25+.44*pulse)*(.5+.5*cos(t*1.92+k*3.63));
    glow(c,u,v,17,17,'#ffc75c','#ffc75c00');sparkle(c,u,v,7,'#fff2c2');
  }
  c.globalAlpha=1;
  if(pulse>0){
    for(const radius of [r+2+43*pulse,r+4+85*pulse]){
      c.globalAlpha=pulse*.64;arc(c,x,y,radius,'#ffe6a0',1.4);
    }
    c.globalAlpha=pulse;
    glow(c,x,526,150,52,'#ffc765b3','#fbad4b00');
  }
  c.restore();
  comet(c,519,91,(t-.42)/1.32,170);
  if(burst){
    comet(c,230,95,(t-.75)/1.05,102);
    comet(c,547,136,(t-.97)/1.12,134);
    comet(c,916,76,(t-1.53)/.84,84);
  }
}

function dates(book){
  const pair=book.hasA&&book.hasB;
  const positions=book.days.filter(day=>day.observed).map(day=>{
    const right=almanacPoint(day);
    const left=pair?day.observedA&&right:day.month===book.memoryDay.month&&monthPoint(day);
    const ink=pair?day.observedB:true;
    return {ring:ringPoint(day),left,right:ink&&{x:right.x+500,y:right.y}};
  });
  return (c,page,x,y,alpha)=>{
    const target=page===3?'ring':x<500?'left':'right';
    let best,distance=target==='ring'||(!pair&&target==='left')?22:13;
    for(const entry of positions){
      const p=entry[target];
      if(!p)continue;
      const d=hypot(p.x-x,p.y-y);
      if(d<distance){distance=d;best=entry}
    }
    if(!best)return;
    c.save();c.globalAlpha=alpha;
    if(page===3){
      const {x,y}=best.ring;
      arc(c,x,y,11,'#a57331',1.15);
      arc(c,750,363,hypot(x-750,y-363),'#bf84435c',1.1,-1.44,4.57);
    }else{
      for(const key of ['left','right']){
        const p=best[key];
        if(!p)continue;
        const large=!pair&&key==='left',r=large?25:8.3;
        arc(c,p.x,p.y,r,'#6c4216',1.2);
        arc(c,p.x,p.y,r-1.2,'#ffe9aa',1.1);
        if(!large)dot(c,p.x,p.y,1.7,'#fff9ce');
      }
    }
    c.restore();
  };
}

export function createReflections(main,view,book,binding,audio,still){
  const canvas=document.createElement('canvas');
  canvas.id='reflections';canvas.setAttribute('aria-hidden','true');view.after(canvas);
  const c=canvas.getContext('2d'),align=dates(book);
  let s,mat,inverse,phone,trim,photo,look,width,height,frame=0,showing=false,free=true;
  let px=0,py=0,last=0,start=0,at=-Infinity,daylight=0,curl=0,cornerSide=0;
  let burst=false,remember=false,shine=.5,slots=[];
  const sheen=sheet(144,144,1);
  // 先以每枚徽章的轮廓裁亮面。内圈珐琅漫反射，边缘以一条极细的高光收口。
  function glint(cell,dir,flash,alpha){
    const {entry,x,y,w,angle}=cell;
    const image=binding.thumb(entry);
    if(!image.naturalWidth||entry===look.lifted)return;
    const lift=entry===look.hover?look.amount:0;
    const span=w*(entry.month?1:.883)*(1+lift*.07);
    sheen.clearRect(0,0,144,144);
    sheen.drawImage(image,0,0,144,144);
    sheen.globalCompositeOperation='source-in';
    const stripe=flash?72+flash*77:72+cos(dir)*46;
    rect(sheen,0,0,144,144,tint(sheen,stripe-26,80,stripe+30,58,
      '#ffe7aa00','#fff8c333','#fffac8bb','#fffac838','#ffe7aa00'));
    sheen.globalCompositeOperation='source-over';
    c.save();c.translate(x,y-lift*.048*w);c.rotate(angle||0);
    c.globalAlpha=alpha;
    c.drawImage(sheen.canvas,-span/2,-span/2,span,span);
    c.restore();
  }
  function wake(){if(!frame&&showing&&free&&!document.hidden)frame=requestAnimationFrame(draw)}
  function draw(now){
    frame=0;
    if(!showing||!free||!s||document.hidden)return;
    const t=max(0,(now-start)/1000),dt=min(.1,max(0,(now-last)/1000));
    if(dt>=0&&dt<1/36&&last&&now-at>130){wake();return}
    last=now;
    c.clearRect(0,0,canvas.width,canvas.height);
    const moving=!still(),p=s.page;
    const over=clamp(1-(now-at-900)/580);
    const k=moving?1-exp(-dt*12):1;
    const u=over&&moving?px:-999;
    let active=moving&&over>0;
    const onPhoto=u>=56&&u<=444&&py>103&&py<463;
    const a=remember?1:onPhoto?clamp((u-33)/426):0;
    daylight=approach(daylight,a,k);
    if(p===1&&daylight){
      photo??=nightPlate(book);photo(c,daylight);active||=a!==daylight;
    }
    if((p===3||p===4)&&over){
      align(c,p,px,py,moving?over:1);
      active=true;
    }
    if(moving){
      if(!p||p===6&&!s.lid){
        const left=p===0?500:0,w=p===0?500:width;
        if(!trim)trim=gilding(view,mat,w,height,left,0);
        const intro=t<1.72;
        const center=clamp((px-left+py*.38)/(w+.38*height));
        shine=approach(shine,over?center:.5,k);
        const f=intro?-.18+1.36*clamp(t/1.72):shine;
        const intensity=intro?1:over;
        if(intensity){
          c.save();c.globalAlpha=intensity;
          trim(c,f,intensity);c.restore();
          if(!p)silver(c,inlay.x,inlay.y,inlay.r,f*4.72-3,intensity*.88);
        }
        active||=intro;
      }
      if(p===6&&s.lid||p===1){
        for(const cell of slots){
          const {x,y,w}=cell,l=hypot(px-x,py-y);
          const angle=Math.atan2(py-y,px-x);
          const sweep=1.65*t-.37;
          const f=(sweep-(x*.74+y*.42)/width)*5.8;
          const flash=clamp(1-abs(f));
          const close=clamp(1-l/(w*1.75))*over;
          const amount=max(flash*.74,close);
          if(!amount)continue;
          glint(cell,angle,flash>close?f:0,amount*.88);
        }
        active||=t<1.2;
      }

      if(p===7){
        afterglow(c,t,burst);
        const {x,y,r}=socket;
        const emphasis=clamp(1-hypot(px-x,py-y)/(r*1.8))*over;
        silver(c,x,y,r,Math.atan2(py-y,px-x),emphasis);
        active=true;
      }
      if(p&&p!==6&&!s.fold){
        const side=u<=84&&u>0&&(!phone||!s.side)?1:u>916&&u<=1000&&p!==7&&(!phone||s.side)?-1:0;
        const want=side&&py>591&&py<=680?over:0;
        if(want)cornerSide=side;
        curl=approach(curl,want,k);
        if(curl)corner(c,cornerSide>0?0:1000,cornerSide,.16+.84*curl,p===5||p===7);
        active||=curl!==want;
      }
    }
    if(active)wake();
  }
  function point(e){
    if(!free||!showing||!inverse||e.buttons&&e.type==='pointermove')return;
    if(still()&&s.page!==3&&s.page!==4)return;
    const p=inverse.transformPoint(new DOMPoint(e.clientX,e.clientY));
    px=p.x;py=p.y;at=performance.now();wake();
  }
  const events=new AbortController(),{signal}=events;
  main.addEventListener('pointermove',point,{signal});
  main.addEventListener('pointerdown',point,{signal});
  main.addEventListener('pointerleave',()=>{at=performance.now()-920;wake()},{signal});
  function suspend(){
    free=false;cancelAnimationFrame(frame);frame=0;canvas.hidden=true;
  }
  function resume(replay=false){
    free=true;canvas.hidden=!showing;
    at=-Infinity;start=performance.now();burst=replay;last=0;wake();
  }
  function bind(state,layout,single,objects){
    const same=s&&s.page===state.page;
    if(!same)remember=false;
    look=objects;s=state;phone=single;trim=null;daylight=+remember;curl=0;
    slots=binding.cells(s);
    mat=new DOMMatrix(layout.transform);inverse=mat.inverse();
    const w=layout.caseWidth||1000,h=layout.caseHeight||680;
    const d=min(2,max(1,layout.scale*devicePixelRatio));
    width=w;height=h;
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    Object.assign(canvas.style,{width:w+'px',height:h+'px',transform:layout.transform});
    if(look.lifted)suspend();else resume();
  }
  function visible(value,ready){
    showing=value;
    if(value&&ready)resume();else suspend();
  }
  function reverse(){
    remember=!remember;at=-Infinity;
    audio.play('paper');wake();
  }
  document.addEventListener('visibilitychange',wake,{signal});
  const observer=new MutationObserver(wake);
  observer.observe(document.body,{attributes:true,attributeFilter:['data-still']});
  function dispose(){
    suspend();observer.disconnect();events.abort();canvas.remove();
  }
  return {bind,visible,suspend,resume,reverse,dispose};
}

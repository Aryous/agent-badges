import { clamp,mix,tau } from './calendar.js';

const ease=x=>.5-.5*Math.cos(Math.PI*x);
const still=()=>document.body.hasAttribute('data-still');

// 从屏幕投影出发。角度只取最短一段，拖过数圈后也不会倒放所有旋转。
const nearest=(a,b)=>b+tau*Math.round((a-b)/tau);
export function arc(from,to,t){
  const f=ease(t),s=Math.sin(Math.PI*f);
  const range=Math.hypot(from.x-to.x,from.y-to.y);
  const bend=Math.min(range*.13,Math.max(0,(from.y+to.y)*.5-(from.size+to.size)*.25)*.38);
  const side=Math.sign(from.x-to.x);
  return {entry:from.entry,
    x:mix(from.x,to.x,f),y:mix(from.y,to.y,f)-bend*s,
    size:mix(from.size,to.size,f)*(1+.055*s),z:mix(from.z,to.z,f)+.64*s,
    ax:mix(from.ax,to.ax,f)-.16*s,ay:mix(from.ay,nearest(from.ay,to.ay),f)+.55*side*s,
    roll:mix(from.roll,to.roll,f)-.085*side*s,glint:s};
}

export function createFlight(dialog,orbit){
  const stage=dialog.querySelector('#turn');
  const veil=document.querySelector('#penumbra'),memory=document.querySelector('#memory');
  const front={ax:-.095,ay:-.19};
  let home,center,drag,rotation,closing=false,frame=0,progress=0;
  function run(ms,paint,done){
    cancelAnimationFrame(frame);
    const start=performance.now();
    function tick(now){
      const t=still()?1:clamp((now-start)/ms);
      paint(t);
      if(t<1)frame=requestAnimationFrame(tick);
      else done?.();
    }
    tick(start);
  }
  function frameCenter(){
    const r=stage.getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2,size:Math.min(r.width,r.height)*.92,z:2.55,roll:0};
  }
  function present(){
    const pose=arc(home,{...center,...rotation},progress);
    const shade=ease(Math.min(1,progress*1.25));
    veil.style.opacity=shade;
    memory.style.filter=shade?'opacity('+clamp(1-shade*2.6)+')':'';
    orbit().present(pose,shade);
  }
  function resize(){
    if(!home)return;
    center=frameCenter();
    home=orbit().position(home.entry)??home;
    present();
  }
  function enter(start){
    home=start;rotation=front;
    center=frameCenter();
    orbit().lift(start.entry,dialog);
    run(630,t=>{progress=t;present()});
  }
  // 收回时沿原轨迹反向行进，中途轻触空白也不用先把徽章送到屏幕中央。
  function leave(done){
    if(!home||closing)return;
    closing=true;drag=null;
    const start=progress;
    run(Math.max(120,start*525),t=>{
      progress=start*(1-t);
      present();
    },()=>{
      home=null;closing=false;
      orbit().restore();done();
    });
  }
  function flip(step=1){
    if(closing||progress<1||drag)return;
    const side=Math.round(rotation.ay/Math.PI)+step;
    const next={ay:side*Math.PI+(side%2?0:front.ay),ax:side%2?0:front.ax};
    const from=rotation;
    run(step?540:295,t=>{
      const f=ease(t);
      rotation={ay:mix(from.ay,next.ay,f),ax:mix(from.ax,next.ax,f)};
      present();
    });
  }
  stage.onpointerdown=e=>{
    if(e.button!==0||drag||closing||progress<1)return;
    cancelAnimationFrame(frame);
    stage.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,from:rotation};
  };
  stage.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y,r=center.size*.235;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    drag.moved=true;
    rotation={ax:clamp(drag.from.ax+dy/r,-1.2,1.2),ay:drag.from.ay+dx/r};
    present();
  };
  function release(e){
    if(e.pointerId!==drag?.id)return;
    const tapped=!drag.moved&&e.type==='pointerup';
    drag=null;
    flip(tapped?1:0);
  }
  stage.onpointercancel=stage.onpointerup=stage.onlostpointercapture=release;
  return {enter,leave,resize,flip,dispose(){cancelAnimationFrame(frame)}};
}

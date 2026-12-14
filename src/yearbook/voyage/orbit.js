import { sky } from '../orbit/sky.js';
import { orbitPose } from '../orbit/flight.js';
import { createEnamel, foil } from './enamel.js';
import { replaceCanvas } from '../runtime/resources.js';
import { createConstellations } from './constellation.js';
import { phase, mix, tau, pad } from './calendar.js';

// 星环与书中年度币共用一圈日期。用实际天数分扇区，闰年的二月自然多一刻。
export function createOrbit(data,onReplace) {
  let objects=document.querySelector('#objects'),models,heldPose;
  const plate=document.querySelector('#dial'),c=plate.getContext('2d');
  const nebula=sky();
  const first=Math.max(0,data.slots.findIndex(s=>s.earned.length||s.active));
  const origin=-2.84-first*tau/12;
  const seats=data.slots.filter(s=>s.active||s.earned.length);
  const warm=seats.map(s=>({entry:s.entry,size:0}));
  let poses=[],w,h,short,portrait,held,time=0,coast=0,lastSpin,constellations;
  // 拿起一枚时只冻结其余章。仍用原来的舞台、相机、珐琅和灯光绘制手里的这一枚。
  const rest=document.createElement('canvas');
  let atEdge=false;
  rest.id='orbitRest';rest.hidden=true;objects.before(rest);
  const position=entry=>poses.find(p=>p.entry===entry);
  function freeze(){
    const others=poses.filter(p=>p.entry!==held);
    // 散开的徽章可能只露出半枚。此时保留全幅，用虚焦代替缩放，避免露出快照边缘。
    atEdge=others.some(({x,y,size})=>Math.min(x,w-x,y,h-y)<size*.65+short*.065);
    models.draw(others,time);
    rest.width=objects.width;rest.height=objects.height;
    rest.getContext('2d').drawImage(objects,0,0);
    rest.hidden=false;
  }
  function lift(entry,dialog){
    if(entry===held)return;
    held=entry;freeze();
    // 近景由透明的圆形命中区接管，移进对话框的全屏画布不再拦截空白点击和焦点。
    objects.inert=true;
    dialog.prepend(objects);
    objects.style.opacity=rest.style.opacity;
  }
  // 拿起后余下的星环沿刚才的方向缓停，纸上的刻度和章一起退入远景。
  function present(pose,shade){
    const travel=1-(1-shade)**2;
    const motion=shade&&!atEdge?'rotate('+coast*travel+'rad) scale('+(1-.061*travel)+')':'';
    rest.style.filter=shade&&atEdge?'blur('+(3.5*travel)+'px)':'';
    rest.style.transform=plate.style.transform=motion;
    objects.style.opacity=mix(Number(rest.style.opacity),1,shade);
    heldPose=pose;
    models.draw([pose],time);
  }
  function restore(){
    if(!held)return;
    held=heldPose=null;
    rest.after(objects);
    objects.inert=false;
    rest.hidden=true;
    rest.width=rest.height=1;
    objects.style.opacity=rest.style.opacity;
    models.draw(poses,time);
  }
  const hover=data.slots.map(()=>0);
  function resize(){
    w=objects.clientWidth; h=objects.clientHeight;
    portrait=w<h*.97; short=Math.min(w,h);
    const d=Math.min(devicePixelRatio,2);
    plate.width=w*d; plate.height=h*d;
    c.setTransform(d,0,0,d,0,0);
    constellations=createConstellations(data);
    models.resize();
    nebula.resize(w,h);
  }
  function pick(x,y,touch=false){
    return poses.find(p=>p.size>1&&Math.hypot(x-p.x,y-p.y)<Math.max(touch?22:17,p.size*.48))?.entry;
  }
  function draw(p,t,dx,dy,under,still,beat,pointer=null){
    const gather=still?1:phase(p,.211,.33),join=still?0:phase(p,.678,.773);
    const appear=phase(p,.115,.198),visible=appear*(1-phase(p,.704,.761));
    const light=gather*appear*(1-phase(p,.745,.792));
    const rx=mix(portrait?w*.39:Math.min(w*.351,h*.64),short*.278,join);
    const ry=mix(portrait?Math.min(w*.692,h*.308):Math.min(h*.311,w*.266),short*.278,join);
    const tilt=(portrait?.135:-.166)*(1-join);
    const drift=still?0:.034*Math.sin(.34*t);
    const rotation=still?origin:origin-tau*phase(p,.265,.695)+drift;
    const spin=mix(rotation,-tau*(first<=1?1.25:2.25),join);
    const ox=w*.5-dx*7*(1-join),oy=h*(.5-.012*(1-join))-dy*6*(1-join);
    const ct=Math.cos(tilt),st=Math.sin(tilt);
    const polar=(a,k=1)=>{
      const x=rx*Math.cos(a)*k,y=ry*Math.sin(a)*k;
      return {x:ox+ct*x-st*y,y:oy+ct*y+st*x};
    };
    nebula.draw(t,dx,dy,gather,.66+.34*join,spin);
    c.clearRect(0,0,w,h);
    if(!held){
      coast=still||lastSpin==null||t<=time?0:Math.min(.056,Math.max(-.056,(spin-lastSpin)*.112/(t-time)));
      lastSpin=spin;
    }
    if(light>0){
      c.save(); c.globalAlpha=light;
      for(const [k,alpha] of [[1,.47],[1.018,.21],[.804,.46],[.64,.32],[.626,.18]]){
        c.beginPath();c.ellipse(ox,oy,rx*k,ry*k,tilt,0,tau);
        c.strokeStyle='rgba(255,217,149,'+alpha+')';c.lineWidth=.85;c.stroke();
      }
      const mark=(a,k1,k2,color,line)=>{
        const a1=polar(a,k1),a2=polar(a,k2);
        c.beginPath();c.moveTo(a1.x,a1.y);c.lineTo(a2.x,a2.y);
        c.strokeStyle=color;c.lineWidth=line;c.stroke();
      };
      for(const day of data.days){
        const a=(day.i+.5)*tau/data.days.length+spin;
        const hot=beat.entry?day.date===beat.entry.date:day.month===beat.focus;
        const k=day.observed?.678+.108*Math.sqrt(day.weight/data.peak):.663;
        mark(a,.649,k,hot?'#fff1b9':day.observed?'#ffe0a2':'#efd28e6e',hot?2.5:day.observed?1.55:.8);
        if(day.earned.length||hot){
          const pin=polar(a,.834),r=day.earned.length?(portrait?1.5:2.5):1;
          c.beginPath();c.arc(pin.x,pin.y,r,0,tau);c.fillStyle=hot?'#fffdd3':'#edbd66';c.fill();
        }
      }
      for(const slot of data.slots){
        mark(slot.start*tau+spin,.616,.849,'#eac078aa',1);
        if(!portrait&&short>580){
          const pos=polar(slot.start*tau+spin+.048,.88);
          c.font='500 '+Math.min(15,short*.0155)+'px "Avenir Next",sans-serif';
          c.textAlign='center';c.fillStyle='#ffe0a8';
          c.fillText(pad(slot.month),pos.x,pos.y+4);
        }
      }
      c.restore();
    }
    const dt=Math.max(0,t-time);
    time=t;
    rest.style.opacity=visible;
    if(!held)objects.style.opacity=visible;
    if(!visible){poses=[];return}
    poses=seats.map(slot=>{
      const i=slot.month-1;
      const entry=slot.entry,a=(slot.start+slot.end)*.5*tau+spin;
      const sin=Math.sin(a),cos=Math.cos(a),depth=sin*2.75;
      const focus=under===entry ? 1 : (entry===beat.entry||slot.month===beat.focus) ? .6 : 0;
      hover[i]=mix(hover[i],focus,still?1:.15);
      // 散落时第一枚章抬起又落下，入轨、悬停与减弱动态时都交还给原姿态。
      const lift=!still&&!under&&i===first&&slot.earned.length?
        (1-gather)*appear*Math.sin(Math.PI*phase(t%5.5,.32,1.68))**2:0;
      const free=orbitPose(i,12,{width:w,height:h},{t,spin:0,ring:0,offset:-first,dx,dy,hover:0,turn:0});
      const world=polar(a,1-.18*join);
      const z=mix(free.z,depth,gather);
      const size=mix(free.diameter*(portrait?.92:1),Math.min(short*(portrait?.158:.141),ry*.393)*(1+.218*sin),gather);
      const launch=still?0:(1-appear)*(.9+z*.14);
      return {entry,
        x:mix(w*.5+free.x*(1+launch),world.x-dx*depth*3,gather),
        y:mix(h*.5+free.y*(1+launch)-h*launch*.67+(portrait&&free.y>0?h*.02:0),world.y-dy*depth*3,gather)-lift*short*.015,
        size:size*(1+.16*hover[i]+.055*lift)*(1-phase(p,.68,.77))*(1+.42*launch),z:z+.23*hover[i],
        ax:mix(free.ax,.24*sin-.11*dy,gather),
        ay:mix(free.ay,-.48*cos+.15*dx+.1*Math.sin(t*.7+i),gather)+.11*lift+launch*1.9+join*2.5,
        roll:mix(free.roll,.16*cos,gather)+launch*.5};
    }).sort((a,b)=>b.z-a.z);
    if(!held)constellations(c,{w,h,poses,under,pointer,polar,spin,gather,visible,t,dt,still});
    if(held)freeze();
    else models.draw(poses,t);
  }
  function flatten(){
    models?.dispose();
    objects=replaceCanvas(objects);
    onReplace(objects);
    models=foil(objects);
    if(held&&heldPose){freeze();models.draw([heldPose],time)}
    else models.draw(poses,time);
  }
  try{
    models=createEnamel(objects);
    if(models.three)objects.addEventListener('webglcontextlost',flatten,{once:true});
  }catch{flatten()}
  function dispose(){
    objects.removeEventListener('webglcontextlost',flatten);
    models.dispose();rest.remove();
  }
  resize();
  return {resize,draw,pick,position,lift,restore,prewarm:()=>models.draw(warm),
    present,dispose,reduce:()=>models.reduce?.()};
}

import { clamp, mix, phase, tau } from './calendar.js';

// 一个月只留几颗主星。优先保留手中这枚章的日期，再取相隔至少三天的高峰。
// 没有活动也没有徽章的日子不补星，空月只在金属外缘返光。
export function anchors(slot) {
  const days=slot.days.filter(d=>d.observed||d.earned.length);
  const score=d=>Number(d.date===slot.entry.date);
  days.sort((a,b)=>score(b)-score(a)||b.weight-a.weight||b.earned.length-a.earned.length);
  const result=[];
  for(const d of days){
    if(result.every(other=>Math.abs(d.i-other.i)>=3))result.push(d);
    if(result.length===6)break;
  }
  const first=result[0];
  return result.sort((a,b)=>a.i-b.i).map(day=>({day,main:day===first}));
}

function glow(c,x,y,r,warm) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,warm?'#fff2bcdf':'#cdeaffc9');
  g.addColorStop(.35,warm?'#ffa54455':'#79bfff55');
  g.addColorStop(1,'#719fff00');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);
}

// 星芒与扉页题花使用同一轮廓，纵向稍长。
function star(c,x,y,r,warm) {
  glow(c,x,y,r*2,warm);
  c.fillStyle=warm?'#fff7cf':'#edfaff';
  c.beginPath();c.moveTo(x,y-r);
  c.quadraticCurveTo(x,y,x+r*.74,y);
  c.quadraticCurveTo(x,y,x,y+r);
  c.quadraticCurveTo(x,y,x-r*.74,y);
  c.quadraticCurveTo(x,y,x,y-r);
  c.fill();
}

// 流星一经划出就沿着自己的弧线飞行，尾迹不到一秒便散尽。
function meteor(c,shot,t,unit,opacity) {
  const u=(t-shot.t)/.83;
  const length=unit*.29;
  const travel=length*(1.35*u-.35*u*u),tail=length*.63*phase(u,0,.65);
  const fade=opacity*phase(u,0,.1)*(1-phase(u,.26,1));
  c.save();
  c.translate(shot.x,shot.y);
  c.rotate(shot.angle);
  c.translate(travel,0);
  c.globalAlpha=fade;
  const g=c.createLinearGradient(-tail,0,0,0);
  g.addColorStop(0,'#70a8ff00');g.addColorStop(.8,'#aedbff99');g.addColorStop(1,'#fff8cd');
  c.fillStyle=g;
  c.beginPath();c.moveTo(-tail,tail*.045);
  c.quadraticCurveTo(-tail*.45,0,0,-.95);
  c.lineTo(0,.95);c.quadraticCurveTo(-tail*.45,0,-tail,tail*.045);
  c.fill();
  star(c,0,0,3+3*fade,true);
  c.restore();
}

export function createConstellations(data){
  const months=new Map(data.slots.map(s=>[s.entry,{stars:anchors(s),light:0}]));
  let shot,previous,sweep=0;
  return function draw(c,{w,h,poses,under,pointer,polar,spin,gather,visible,t,dt,still}){
    const unit=Math.min(w,h,960);
    const center=polar(0,0);
    c.save();
    c.globalCompositeOperation='lighter';
    // 空白处划过或轻点只带起一颗流星。沿中心的切线掠过，避开题字。
    if(still)shot=null;
    if(shot&&t-shot.t>=.83)shot=null;
    if(pointer&&!under&&!still&&visible&&!shot){
      const x=pointer.x-w*.5,y=pointer.y-h*.49;
      sweep=previous?sweep*Math.exp(-dt*5)+Math.hypot(pointer.x-previous.x,pointer.y-previous.y):0;
      const rx=Math.min(w*.29,h*.42),ry=unit*.225;
      if((!previous||sweep>unit*.16)&&Math.hypot(x/rx,y/ry)>1.15&&
          !poses.some(p=>Math.hypot(p.x-pointer.x,p.y-pointer.y)<p.size*.6+12)){
        const angle=Math.atan2(y/(ry*ry),x/(rx*rx))+Math.PI*.5;
        // 在靠近屏幕边缘时朝留白更多的一侧飞。
        const reverse=x*Math.cos(angle)/(w*w)+y*Math.sin(angle)/(h*h)>0;
        shot={x:pointer.x,y:pointer.y,t,angle:angle+(reverse?Math.PI:0)};
      }
    }else sweep=0;
    previous=pointer;
    if(shot&&t>shot.t)meteor(c,shot,t,unit,visible*.86);

    for(const pose of poses){
      const {entry,x,y,size}=pose;
      const month=months.get(entry);
      const distance=pointer?Math.hypot(pointer.x-x,pointer.y-y):Infinity;
      const proximity=1-phase(distance,size*.43,size*.5+unit*.092);
      const target=under===entry?1:under?0:proximity;
      month.light=mix(month.light,target,still?1:1-Math.exp(-dt*(target>month.light?10:5)));
      const light=visible*month.light;
      if(light<.007||size<1)continue;
      c.globalAlpha=light*.7;
      glow(c,x,y,size*.96,false);
      if(!gather)continue;

      // 真实日刻向外延伸。星星越远，当日对话越多，竖屏两侧给边缘留白。
      let last;
      for(const {day,main} of month.stars){
        const angle=(day.i+.5)*tau/data.days.length+spin;
        const base=polar(angle),vx=base.x-center.x,vy=base.y-center.y;
        const room=Math.min((vx>0?w-center.x-9:center.x-9)/Math.abs(vx),
          (vy>0?h-center.y-9:center.y-9)/Math.abs(vy));
        const power=Math.sqrt(day.weight/data.peak);
        const k=1+(.53*size+unit*(.024+.082*power))/Math.hypot(vx,vy);
        const point=polar(angle,Math.min(room,k));
        const tick=polar(angle,day.earned.length?.834:.678+.108*power);
        const amount=light*gather;
        c.lineWidth=.85;
        c.strokeStyle='#cfebff';
        if(last){
          c.globalAlpha=amount*.56;
          c.beginPath();c.moveTo(last.x,last.y);c.lineTo(point.x,point.y);c.stroke();
        }
        if(main){
          c.globalAlpha=amount*.3;
          c.beginPath();c.moveTo(tick.x,tick.y);c.lineTo(point.x,point.y);c.stroke();
        }
        c.globalAlpha=amount;
        const warm=!!day.earned.length;
        star(c,tick.x,tick.y,main?5:2.6,warm);
        const pulse=still?1:.94+.12*Math.sin(2.7*t+day.i);
        star(c,point.x,point.y,(main?10:warm?6:4)*pulse*clamp(unit/750,.7,1.2),warm);
        last=point;
      }
    }
    c.restore();
  };
}

import { createObject } from '../afterglow/object.js';
import { medal } from '../alpine/medal.js';
import { supportsWebGL } from '../../viewer/scene.js';
import { badgeTitle } from '../../brands/shared/text.js';
const $=s=>document.querySelector(s);
const {PI,cos,sin,round}=Math;

export function makeViewer(book,t,en,collection,desk,still){
  const panel=$('#inspect'),stage=$('#stage'),model=$('#model'),flat=$('#fallback');
  let canvas=$('#coin'),gl=supportsWebGL();
  let object,mint,isCoin,isStamp,entry,drag,angle=0,pitch=0,turn=0;
  let home,flight,leaving=false;

  function rotate(to,ms=620){
    const from=angle,tilt=pitch,start=performance.now();
    cancelAnimationFrame(turn);
    function draw(now){
      const p=still()?1:Math.min(1,(now-start)/ms);
      const u=.5-.5*cos(PI*p);
      angle=from+(to-from)*u;
      pitch=tilt*(1-u)-.125*sin(PI*p);
      mint.render(angle,pitch,sin(PI*p));
      if(p<1)turn=requestAnimationFrame(draw);
    }
    draw(start);
  }
  function toggle(){
    if(leaving||drag)return;
    if(isStamp)return dismiss();
    if(isCoin)rotate((round(angle/PI)+1)*PI);
    else if(gl)object.flip();
  }
  canvas.onpointerdown=e=>{
    if(e.button||drag||leaving)return;
    cancelAnimationFrame(turn);
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:angle,tilt:pitch};
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    drag.moved=true;
    angle=drag.start+dx*6/canvas.clientWidth;
    pitch=Math.max(-1.2,Math.min(1.2,drag.tilt+dy*2/canvas.clientWidth));
    mint.render(angle,pitch,.28);
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(e.pointerId!==drag?.id)return;
    const tap=!drag.moved&&e.type==='pointerup';
    drag=null;
    if(tap)toggle();
    else rotate(round(angle/PI)*PI,300);
  };

  // 从当前变换接力，点开后马上按 Esc 也沿短弧原路落回。
  function fly(point,back=false){
    const start=new DOMMatrixReadOnly(getComputedStyle(stage).transform);
    flight?.cancel();
    const r=stage.getBoundingClientRect();
    const target=[point.x-r.left-r.width/2,point.y-r.top-r.height/2,point.size/r.width,point.angle];
    const from=back?[start.e,start.f,Math.hypot(start.a,start.b),Math.atan2(start.b,start.a)]:target;
    const to=back?target:[0,0,1,0];
    const lift=Math.min(48,Math.hypot(to[0]-from[0],to[1]-from[1])*.17);
    const frames=Array.from({length:21},(_,i)=>{
      const u=i/20,arc=sin(u*PI);
      const [x,y,s,a]=from.map((v,j)=>v+(to[j]-v)*u);
      const tilt=a+arc*lift*.0015*Math.sign(target[0]);
      return {transform:'translate('+x+'px,'+(y-lift*arc)+'px) rotate('+tilt+'rad) scale('+s+')'};
    });
    const a=stage.animate(frames,{duration:back?390:510,fill:'both',
      easing:back?'cubic-bezier(.45,0,.22,1)':'cubic-bezier(.17,.72,.25,1)'});
    flight=a;
    a.onfinish=a.oncancel=()=>{
      if(flight!==a)return;
      flight=null;a.cancel();
      if(back)finish();
      else panel.removeAttribute('data-flight');
    };
  }
  function clear(){
    drag=null;cancelAnimationFrame(turn);
    flight?.cancel();flight=null;
    if(isStamp){
      stage.querySelector('.enlarged')?.remove();
      panel.removeAttribute('data-stamp');
    }
    if(home)desk.hold(null);
    home=null;leaving=false;panel.removeAttribute('data-flight');
  }
  function finish(){clear();panel.close()}
  function dismiss(){
    if(leaving||!panel.open)return;
    leaving=true;drag=null;
    if(!home||still())return finish();
    const target=desk.anchor(entry)??home;
    panel.dataset.flight='back';
    if(isCoin)rotate(round(angle/(PI*2))*PI*2,260);
    else if(gl&&!isStamp)object.faceFront(260);
    fly(target,true);
  }
  panel.oncancel=e=>{e.preventDefault();dismiss()};
  panel.onclose=()=>{if(!panel.open)clear()};
  panel.onclick=e=>{
    if(e.target===panel||isStamp)dismiss();
    else if(e.target===stage&&!e.detail)toggle();
    else if(e.target===stage)dismiss();
  };
  panel.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!['Enter',' ','ArrowLeft','ArrowRight'].includes(e.key))return;
    e.stopPropagation();e.preventDefault();
    if(!e.repeat)toggle();
  };
  const observer=new MutationObserver(()=>{if(still())flight?.finish()});
  observer.observe(document.body,{attributes:true,attributeFilter:['data-still']});
  function fallback(){
    gl=false;object?.dispose();object=null;
    if(!panel.open||isCoin||isStamp)return;
    model.hidden=true;flat.hidden=false;
    stage.setAttribute('role','img');
    stage.setAttribute('aria-label',panel.getAttribute('aria-label'));
    flat.removeAttribute('src');
    collection.preview(entry,flat);
  }
  model.addEventListener('webglcontextlost',fallback,{once:true});

  function show(item){
    if(panel.open)return;
    entry=item;isCoin=item==='coin';isStamp=item==='first'||item==='now';
    panel.toggleAttribute('data-stamp',isStamp);
    panel.toggleAttribute('data-coin',isCoin);
    panel.toggleAttribute('data-case',!!item.date&&!item.month);
    const name=isCoin?t('年度铸币','Year medal'):
      item.month?t(item.month+' 月',item.config.title):
      item.date?badgeTitle(item.config,en?'en':'zh',item.progress.tier):
      item==='first'?t('山川邮票','Landscape stamp'):t('纪念邮票','Commemorative stamp');
    panel.setAttribute('aria-label',name);
    stage.setAttribute('role',isCoin||gl||isStamp?'button':'img');
    stage.setAttribute('aria-label',name+(isStamp?t('，放回',' · Return'):isCoin||gl?t('，翻转',' · Rotate'):''));
    model.hidden=!gl||isCoin||isStamp;
    canvas.hidden=!isCoin;
    flat.hidden=gl||isCoin||isStamp;
    home=desk.anchor(item);
    if(home&&!still())panel.dataset.flight='out';
    panel.showModal();
    if(isStamp){
      const image=desk.stamp(item);image.className='enlarged';stage.append(image);
    }else if(isCoin){
      mint??=medal(canvas,book,undefined,next=>{canvas=next;drag=null});
      angle=pitch=0;
      mint.render(0,0,0);
    }else if(gl){
      try{
        object??=createObject(model,still);
        object.show(item,{fresh:true});
      }catch{fallback()}
    }else fallback();
    if(home){
      desk.hold(item);
      if(!still())fly(home);
    }
  }
  show.dispose=()=>{
    observer.disconnect();
    model.removeEventListener('webglcontextlost',fallback);
    cancelAnimationFrame(turn);
    flight?.cancel();flight=null;
    object?.dispose();mint?.dispose();
  };
  show.dismiss=dismiss;
  return show;
}

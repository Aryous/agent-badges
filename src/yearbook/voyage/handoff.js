import { medal } from '../alpine/medal.js';
import { phase, mix } from './calendar.js';

// 书脊是纸面的原点。把真实封面上的币心投回屏幕，保持缩放、横竖屏和倒放一致。
function anchor(layout,x,y){
  const {w,h,angle,scale,center}=layout;
  const u=(x-center)*scale,v=(y-340)*scale;
  return {x:w/2+u*Math.cos(angle)-v*Math.sin(angle),y:h*.49+u*Math.sin(angle)+v*Math.cos(angle)};
}
export function handoff(book,reader){
  const desk=document.querySelector('#reader'),canvas=document.querySelector('#yearCoin');
  let coin;
  function draw(p,still){
    const layout=reader.snapshot(),{w,h,angle,scale}=layout;
    const reveal=phase(p,.885,.961),land=phase(p,.892,.993);
    const diameter=.585*Math.min(w,h),side=diameter*1.06;
    const cover=anchor(layout,764,342);
    const x=mix(w/2,cover.x,land),y=mix(h/2,cover.y,land);
    const width=mix(diameter,242*scale,land);
    const zoom=still?1:width/(242*scale);
    desk.style.opacity=reveal;
    desk.style.transform=land===1||!reveal||still?'none':
      'translate('+(x-cover.x)+'px,'+(y-cover.y)+'px) scale('+zoom+')';
    desk.style.transformOrigin=cover.x+'px '+cover.y+'px';
    const visible=phase(p,.743,.794)*(1-phase(p,.941,.987));
    canvas.style.opacity=visible;
    if(visible){
      canvas.style.width=canvas.style.height=side+'px';
      coin??=medal(canvas,book);
      const turn=phase(p,.805,.892),edge=Math.sin(turn*Math.PI);
      coin.render((still?+(turn<.5):1-turn)*Math.PI,still?0:-.23*edge,edge);
      canvas.style.transform='translate('+(x-side/2)+'px,'+(y-side/2)+'px) rotate('+(angle*land)+'rad) scale('+(width/diameter)+')';
    }
  }
  return {draw};
}

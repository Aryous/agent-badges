import { medal } from '../alpine/medal.js';
import { phase, mix } from './calendar.js';
import { coinRadius } from '../runtime/geometry.js';
import { coverCoin } from '../runtime/resources.js';

export function handoff(book,reader){
  const desk=document.querySelector('#reader');
  let canvas=document.querySelector('#yearCoin'),coin;
  function draw(p,still){
    if(p>=.993){
      desk.style.opacity=1;
      desk.style.transform='none';
      canvas.style.opacity=0;
      return;
    }
    const layout=reader.snapshot(),{w,h,angle}=layout;
    const reveal=phase(p,.885,.961),land=phase(p,.892,.993);
    const diameter=2*coinRadius(w,h),side=diameter*1.06;
    const cover=coverCoin(layout);
    const x=mix(w/2,cover.x,land),y=mix(h/2,cover.y,land);
    const width=mix(diameter,cover.diameter,land);
    const zoom=still?1:width/cover.diameter;
    desk.style.opacity=reveal;
    desk.style.transform=!reveal||still?'none':
      'translate('+(x-cover.x)+'px,'+(y-cover.y)+'px) scale('+zoom+')';
    desk.style.transformOrigin=cover.x+'px '+cover.y+'px';
    const visible=phase(p,.743,.794)*(1-phase(p,.941,.987));
    canvas.style.opacity=visible;
    if(visible){
      canvas.style.width=canvas.style.height=side+'px';
      coin??=medal(canvas,book,undefined,next=>canvas=next);
      const turn=phase(p,.805,.892),edge=Math.sin(turn*Math.PI);
      coin.render((still?+(turn<.5):1-turn)*Math.PI,still?0:-.23*edge,edge);
      canvas.style.transform='translate('+(x-side/2)+'px,'+(y-side/2)+'px) rotate('+(angle*land)+'rad) scale('+(width/diameter)+')';
    }
  }
  function leave(){
    desk.style.opacity=canvas.style.opacity=0;
    desk.style.transform='none';
  }
  return {draw,leave,dispose(){coin?.dispose()}};
}

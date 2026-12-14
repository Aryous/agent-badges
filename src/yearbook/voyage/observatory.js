import { badgeTitle } from '../../brands/shared/text.js';
import { createFlight } from './flight.js';

// 星环只拿起轨道上的实物。名称交给读屏，不在星空上另铺图文。
export function observatory(en,orbit){
  const dialog=document.querySelector('#archive');
  const turn=dialog.querySelector('#turn');
  const flight=createFlight(dialog,orbit);
  const name=e=>e.month?(en?e.config.title:e.month+' 月'):badgeTitle(e.config,en?'en':'zh',e.progress.tier);
  function open(entry){
    const current=orbit();
    if(dialog.open||!current)return;
    const start=current.position(entry);
    if(!start)return;
    const label=name(entry);
    dialog.setAttribute('aria-label',label);
    turn.setAttribute('aria-label',(en?'Rotate ':'旋转')+label);
    dialog.showModal();
    turn.focus({preventScroll:true});
    flight.enter(start);
  }
  function dismiss(){
    flight.leave(()=>dialog.close());
  }
  dialog.oncancel=e=>{e.preventDefault();dismiss()};
  dialog.onclick=e=>{
    if(e.target===dialog)dismiss();
    else if(e.target===turn&&!e.detail)flight.flip();
  };
  dialog.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(['ArrowLeft','ArrowRight','Enter',' '].includes(e.key)){
      e.preventDefault();
      if(!e.repeat)flight.flip(e.key==='ArrowLeft'?-1:1);
    }
  };
  return {name,open,resize:flight.resize,dispose:flight.dispose};
}

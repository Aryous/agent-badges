import { channels } from '../runtime/months.js';
import { createReflections } from './reflections.js';
import { socket } from './vesper.js';
import { dayUnit } from './measures.js';
import { en, t } from '../language.js';
import { createBinding } from './binding.js';
import { makeViewer } from './viewer.js';
import { badgeTitle } from '../../brands/shared/text.js';
import { readingOrder, locate, trayRange, folioNumber } from './leaves.js';

const $=s=>document.querySelector(s);
const host=$('#reader');
const main=$('main'),view=$('#volume'),hits=$('#hits'),menu=$('#menu');
function chaptersOf(b){
  return [
    t('留痕','Traces'),
    t('月章',b.months.filter(m=>m.observedDays).length===1?'Month medal':'Month medals'),
    b.totals.observedDays!==b.totals.activeDays?t('留下记录的日子','Days on record'):t('有对话的日子','Days in conversation'),
    t('岁月叠印','The year in two inks'),
    [b.hasA&&channels.a.name,b.hasB&&channels.b.name].filter(Boolean).join(' / '),
    t('那一天','On that day'),
    t('胡桃木收藏盒','Walnut case'),
    t('年度铸币','Year medal'),
  ];
}
const stamps={mascot:channels.a.name,prompt:channels.b.name,sun:t('日出','Sunrise'),moon:t('月夜','Moonlight')};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const label=(node,text)=>node.setAttribute('aria-label',text);
let chapters;
let reflections,audio;
let order,index=0,state,onNavigate,queued,bookmark;
let book,collection,binding,viewer,phone,layout,fx,drag,frame,thumbFrame;
const title=entry=>entry.month?t(entry.month+'月月章',entry.config.title):badgeTitle(entry.config,en?'en':'zh',entry.progress.tier);

function buttons(){
  const {page,side,fold,lid}=state;
  const count=book.totals.observedDays;
  const details=[
    book.year+' · '+t('与 AI 的一年','A year with AI'),
    book.months.filter(m=>m.observedDays).map(m=>m.month+t(' 月 ',' / ')+m.observedDays+' '+dayUnit(m.observedDays,t)).join(', '),
    count+' '+dayUnit(count,t),
    t('上半年印成朱红，下半年印成群青。','First half in vermilion, second half in blue.'),
    book.year,
    book.memoryDay.date+' · '+book.memoryCaption,
    book.badges.length+t(' 枚徽章',book.badges.length===1?' badge':' badges'),
    book.year+' · '+t('一年一枚','One coin, one year'),
  ];
  view.setAttribute('aria-label',chapters[page]+' · '+details[page]);
  host.dataset.page=page;host.dataset.side=side;
  host.dataset.fold=fold;host.dataset.lid=lid;host.dataset.tray=state.tray;
  host.dataset.card=state.card;
  const folio=i=>folioNumber(i,book.badges.length);
  const edition=book.demo?t('示例','SAMPLE'):t('私人年册','YEARBOOK');
  $('#position').textContent=page?folio(page)+'  /  '+folio(7):edition+'   /   '+book.year;
  $('#prev').hidden=!page;$('#next').hidden=index===order.length-1;
  label($('#prev'),t('上一页','Previous'));label($('#next'),t('下一页','Next'));
  hits.replaceChildren();
  for(const n of menu.querySelectorAll('nav button'))n.setAttribute('aria-current',String(+n.value===page));
  function spot(id,x,y,w,h,label,run,style='paper',item,angle=0){
    if(phone&&page&&page!==6&&!fold&&!side&&x>=500)return;
    if(phone&&page&&page!==6&&side&&x+w<=500)return;
    const b=document.createElement('button');
    b.id=id;b.className='spot '+style;b.setAttribute('aria-label',label);
    Object.assign(b.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
    if(angle)b.style.transform='rotate('+angle+'rad)';
    if(style==='tab'&&page!==6)item=id;
    if(item){
      b.onpointerenter=e=>{if(e.pointerType==='mouse')hover(item)};
      b.onfocus=()=>{if(b.matches(':focus-visible'))hover(item)};
      b.onblur=b.onpointerleave=()=>hover(null);
    }
    b.onclick=()=>{if(!fx)run()};
    hits.appendChild(b);
  }
  if(page===6){
    const {caseWidth:w,caseHeight:h}=layout;
    if(!lid)spot('lid',0,0,w,h+20,t('打开收藏盒','Open case'),()=>step(1),'lid');
    else{
      const close=()=>goto(6);
      spot('caseLock',w/2-78,h-32,156,68,t('合上收藏盒','Close case'),close,'tab');
      spot('insideLid',0,-.16*h,w,.16*h,t('合上收藏盒','Close case'),close,'lid');
      for(const {entry,x,y,w,angle} of binding.cells(state)){
        spot('piece'+book.badges.indexOf(entry),x-w/2,y-w/2,w,w,title(entry),()=>show(entry),'inlay',entry,angle);
      }
    }
    return;
  }
  if(!page){
    spot('open',500,0,500,680,t('翻开年册','Open'),()=>step(1),'');
  }
  // 书签与纸面插页对应。缎带记住合上前的那一页，不改写本机存储。
  if(!fold){
    spot('postmark',phone?972:996,164,phone?76:52,104,t('纪念明信片','Postcard'),
      ()=>page===5?toggle('card'):goto(5,+phone),'tab');
    spot('ticket',phone?972:998,466,phone?102:76,125,t('年度折页','Foldout calendar'),
      ()=>turn(order.findIndex(s=>s.fold)),'tab');
  }
  if(page&&!fold){
    // 点击角和拖纸共用同一条阅读顺序，竖屏只在可见的外缘留热区。
    if(!phone||!side)spot('leftLeaf',0,591,81,89,t('上一页','Previous'),()=>step(-1),'edge');
    if((!phone||side)&&index<order.length-1)spot('rightLeaf',919,591,81,89,t('下一页','Next'),()=>step(1),'edge');
  }
  if(page===1)spot('print',56,103,388,360,t('昼夜变色相片','Day and night print'),()=>reflections.reverse(),'photo');
  const atMonths=page===1&&(!phone||side);
  if(!fold||!phone)spot('bookmark',page?472:541,-60,255,60,
    atMonths?t('合上年册','Close book'):chapters[1],
    ()=>atMonths?goto(0):goto(1,+phone),'tab');
  const ribbon=page?t('合上年册','Close book'):bookmark?t('继续阅读','Resume'):t('年度铸币','Year medal');
  if(!fold||!phone)spot('ribbon',789,679,50,69,ribbon,()=>{
    if(page){bookmark=state;goto(0)}
    else turn(bookmark?locate(order,bookmark):order.length-1);
  },'tab');
  for(const {entry,x,y,w} of binding.cells(state)){
    spot(entry.month?'month'+entry.month:'piece'+book.badges.indexOf(entry),x-w/2,y-w/2,w,w,title(entry),()=>show(entry),'medal');
  }
  if(page===2)spot('fold',fold?990:928,fold?0:204,fold?366:72,fold?680:245,
    fold?t('收起年历','Close calendar'):t('展开年历','Open calendar'),()=>toggle('fold'));
  if(page===5){
    spot('card',535,152,422,337,t('纪念明信片','Postcard'),()=>toggle('card'));
    for(const {id,x,y,w,h,angle,symbol} of binding.postage.cells){
      const name=stamps[symbol]+t('纪念邮票',' stamp');
      spot(id==='first'?'old':'current',x-w/2,y-h/2,w,h,name,()=>show(id),'stamp',id,angle);
    }
  }
  if(page===7)spot('money',socket.x-152,socket.y-152,304,304,t('取出纪念币','Lift coin'),()=>show('coin'),'medal');
}

// 物件脱离桌面后，只留下对应的纸纹或植绒凹槽。
const look={lifted:null,hover:null,amount:0};
let hoverFrame;
function source(item){
  if(item==='coin')return $('#money');
  if(item==='first'||item==='now')return $(item==='first'?'#old':'#current');
  if(item.month)return $('#month'+item.month);
  return $('#piece'+book.badges.indexOf(item));
}
function anchor(item){
  const el=source(item);
  if(!el)return;
  const r=el.getBoundingClientRect();
  const stamp=binding.postage.cells.find(s=>s.id===item);
  const slot=state.page===6&&binding.cells(state).find(s=>s.entry===item);
  const width=el.offsetWidth*layout.scale;
  const size=stamp?width:width*(item==='coin' ? .92 : slot ? .98 : 1.08);
  return {x:r.left+r.width/2,y:r.top+r.height/2,size,angle:layout.angle+(stamp?.angle||slot?.angle||0)};
}
const still=()=>document.body.hasAttribute('data-still');
function rest(){
  cancelAnimationFrame(hoverFrame);
  look.hover=null;look.amount=0;
}
function hover(item){
  if(fx||drag||look.lifted||still()||(!item&&!look.hover))return;
  cancelAnimationFrame(hoverFrame);
  if(item&&item!==look.hover){look.hover=item;look.amount=0}
  const start=performance.now(),from=look.amount;
  function raise(now){
    if(fx||look.lifted)return;
    const p=clamp((now-start)/175);
    look.amount=from+(+!!item-from)*(1-(1-p)**3);
    if(!item&&p===1)look.hover=null;
    paint();
    if(p<1)hoverFrame=requestAnimationFrame(raise);
  }
  hoverFrame=requestAnimationFrame(raise);
}
function hold(item){
  const was=look.lifted;
  rest();look.lifted=item;paint();
  const stamp=typeof (item||was)==='string'&&(item||was)!=='coin';
  audio.play(stamp?'paper':item?'take':'place');
  if(item)reflections.suspend();
  else reflections.resume(was==='coin');
}
function paint(){
  layout=binding.draw(state,fx,look);
  hits.style.transform=layout.transform;
}
function update(){
  paint();buttons();
  reflections.bind(state,layout,phone,look);
  if([0,1].includes(state.page))binding.cells({page:1}).forEach(({entry})=>binding.thumb(entry));
  if(state.page>=3&&state.page<=6&&book.badges.length){
    const tray=state.tray+(state.page===6&&state.lid?1:0);
    book.badges.slice(...trayRange(book.badges.length,tray)).forEach(binding.thumb);
    if(state.page===5)binding.prepare();
  }
}
function refresh(){
  if(thumbFrame||fx||![1,6].includes(state.page))return;
  thumbFrame=requestAnimationFrame(()=>{thumbFrame=null;if(!fx)paint()});
}
function show(item){if(item&&!fx)viewer(item)}
function finish(commit){
  const {dest,scroll}=fx;
  if(commit){index=dest;state=order[index]}
  fx=null;hits.hidden=false;update();
  if(queued!=null){
    const dest=queued;queued=null;
    seek(dest);
  }else if(commit&&!scroll)onNavigate?.(index);
}
function ease(to=1,ms=820){
  const from=fx.p,start=performance.now();hits.hidden=true;
  cancelAnimationFrame(frame);
  if(still()||Math.abs(to-from)<.001){finish(!!to);return}
  function run(now){
    const u=still()?1:clamp((now-start)/ms);
    fx.p=from+(to-from)*(.5-.5*Math.cos(Math.PI*u));
    if(u>=1)finish(!!to);
    else{paint();frame=requestAnimationFrame(run)}
  }
  frame=requestAnimationFrame(run);
}
function rustle(){
  const {key,to}=fx;
  if(state.lid&&!to.lid)audio.play('close');
  else if(to.lid&&!state.lid)audio.play('open');
  else if(key==='page'&&to.page!==6&&state.page!==6)audio.play('page');
  else if(key!=='side')audio.play('paper');
}
function turn(dest,manual=false,scroll=false){
  if(fx||dest===index||!order[dest])return;
  const to=order[dest];
  rest();
  const key=['page','lid','tray','fold','card','side'].find(k=>state[k]!==to[k]);
  reflections.suspend();
  fx={key,to,dest,scroll,p:0};
  if(!manual)rustle();
  if(manual)return;
  const stage=state.page===6||to.page===6;
  const duration=stage?(key==='lid'?(to.lid?1040:670):key==='tray'?520:state.lid||to.lid?1440:960)
    :scroll?490:key==='page'?820:key==='side'?420:685;
  ease(1,duration);
}
// 惯性滚动跨过多页时只保留最后的落点，反向滚动也会取消排队的目标。
function seek(dest){
  if(fx){queued=dest;return}
  turn(dest,false,true);
}
function toggle(key){step(state[key]?-1:1)}
function goto(page,side=0){
  const exact=order.findIndex(s=>s.page===page&&s.side===side);
  turn(exact<0?order.findIndex(s=>s.page===page):exact);
}
function step(dir,manual=false){turn(index+dir,manual)}

function gestures(signal){
  let block=false;
  main.addEventListener('click',e=>{
    if(block&&e.detail>0){e.preventDefault();e.stopImmediatePropagation();block=false}
  },{capture:true,signal});
  main.onpointerdown=e=>{
    block=false;
    if(e.button!==0||!e.isPrimary||drag||fx||e.target.closest('header,footer,.arrow'))return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  main.onpointermove=e=>{
    if(!drag&&!fx&&e.pointerType==='mouse'){
      if(state.page===0&&!still()){
        $('#light').style.transform='translate('+((e.clientX/innerWidth-.5)*-12)+'px,'+((e.clientY/innerHeight-.5)*-10)+'px) scale(1.03)';
      }
    }
    if(e.pointerId!==drag?.id)return;
    const x=e.clientX-drag.x,y=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(x,y)<6)return;
    if(!drag.moved&&fx){drag=null;return}
    if(!drag.moved){
      const vertical=Math.abs(y)>Math.abs(x);
      if(vertical){drag=null;return}
      drag.moved=true;block=true;main.setPointerCapture(e.pointerId);
      drag.dir=x<0?1:-1;
      step(drag.dir,true);
    }
    if(fx){
      fx.p=clamp(-drag.dir*x/(layout.scale*(fx.key==='page'?640:399)));
      paint();
    }
  };
  function release(e){
    if(e.pointerId!==drag?.id)return;
    if(fx&&drag.moved){
      const go=e.type!=='pointercancel'&&fx.p>=.13;
      if(go)rustle();
      ease(+go,460);
    }
    drag=null;
    setTimeout(()=>{block=false},0);
  }
  main.onpointerup=main.onpointercancel=release;
  // 手指从画布或书签转交给书桌时，子元素失去捕获的事件也会冒泡，此时仍在翻页。
  main.onlostpointercapture=e=>{if(e.target===main)release(e)};
  $('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
  $('#index').onclick=()=>{if(!fx)menu.showModal()};
}
function controls(signal){
  const last=book.days.findLast(d=>d.observed)?.date.replaceAll('-','.');
  const text=(book.demo?t('示例年册','Sample'):t('本机年册','Local'))+(last?t('　截至 ','  ·  Through ')+last:'');
  $('#source').textContent=menu.querySelector('p').textContent=text;
  menu.querySelector('h2').textContent=t('目录','Contents');
  chapters.forEach((v,i)=>{
    if(i===6&&!book.badges.length)return;
    const b=document.createElement('button');b.value=i;
    const number=document.createElement('i');
    number.textContent=folioNumber(i,book.badges.length);
    b.append(number,v);
    b.onclick=()=>{menu.close();goto(i)};
    menu.querySelector('nav').appendChild(b);
  });
  const btn=menu.querySelector('.close');
  btn.innerHTML='<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg>';
  btn.onclick=()=>menu.close();label(btn,t('关闭','Close'));
  menu.addEventListener('click',e=>{if(e.target===menu)menu.close()},{signal});
  if(location.protocol==='file:'||location.protocol==='blob:'){
    $('#brand').removeAttribute('href');
    $('#brand').style.cursor='default';
  }
  label($('#index'),t('目录','Contents'));
  const full=$('#full');
  full.hidden=!document.fullscreenEnabled;
  label(full,t('切换全屏','Toggle fullscreen'));
  full.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
}
function settle(dest){
  rest();cancelAnimationFrame(frame);
  queued=drag=fx=null;
  index=dest;state=order[index];hits.hidden=false;
  update();
}
function reset(){
  if(index||drag||fx)settle(0);
}

export function mountReader(yearBook,notify,shared){
  const events=new AbortController(),{signal}=events;
  onNavigate=notify;
  book=yearBook;
  chapters=chaptersOf(book);
  collection=shared.collection;
  audio=shared.audio;
  binding=createBinding(view,book,t,en,collection,refresh);
  reflections=createReflections(main,view,book,binding,audio,still);
  viewer=makeViewer(book,t,en,collection,{anchor,hold,stamp:binding.postage.image},still);
  phone=binding.resize();
  order=readingOrder(phone,book.badges.length);
  state=order[index];
  controls(signal);gestures(signal);update();
  host.dataset.ready='true';
  function resize(){
    const here=order[queued]??fx?.to??state;
    phone=binding.resize();
    order=readingOrder(phone,book.badges.length);
    // 邮票、月章与年币都在右页。转为单页后仍让取出的物件落回原处。
    const right=phone&&look.lifted&&[1,5,7].includes(here.page);
    settle(locate(order,right?{...here,side:1}:here));
  }
  function dispose(){
    events.abort();rest();
    cancelAnimationFrame(frame);cancelAnimationFrame(thumbFrame);
    viewer.dispose();reflections.dispose();binding.dispose();
    binding=reflections=viewer=collection=null;
  }
  return {
    reset,seek,resize,dispose,
    enter:()=>reflections.visible(true,!fx&&!look.lifted),
    leave:()=>{reflections.visible(false,false);rest();reset()},
    snapshot:()=>layout,
    get state(){return state},
    get index(){return index},get last(){return order.length-1},
  };
}

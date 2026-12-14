import { mountPrint } from '../mirror/print.js';
import { gallery } from '../mirror/gallery.js';
import { loadYear } from '../afterglow/data.js';
import { mountReader } from '../traces/main.js';
import { daylight, terrain } from '../alpine/terrain.js';
import { landscape } from '../alpine/landscape.js';
import { compose } from '../stories.js';
import { en,t } from '../language.js';
import { calendar,clamp,phase,mix } from './calendar.js';
import { createOrbit } from './orbit.js';
import { observatory } from './observatory.js';
import { handoff } from './handoff.js';

const $=s=>document.querySelector(s);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const root=document.body;
document.documentElement.lang=t('zh-CN','en');
async function begin(){
  const book={...await loadYear()};
  const {memoryDay,memoryCaption,moments:story,works}=compose(book,en);
  const terrainData=terrain(book,daylight(book.hours));
  const dawn=landscape($('#dawn'),terrainData);
  book.memoryDay=memoryDay;
  book.memoryCaption=memoryCaption;
  book.enamel=dawn.enamel;
  book.landscape=dawn.print();
  mountPrint(book.landscape,book.year);
  const beats=story.map((_,i)=>.19+.461*i/Math.max(1,story.length-1));
  const limits=beats.slice(1).map((v,i)=>(v+beats[i])/2);
  // 每幅镜映有一段独立滚距。压缩稀疏年册时，星环收束与合盖的速度保持一致。
  const start=.675,end=.771,span=end-start;
  const length=4.8+story.length*.92,extra=works.length*1.36,total=length+extra;
  const stretch=p=>(length*p+extra*clamp((p-start)/span))/total;
  const prompts=[...beats.map(stretch),...works.map((_,i)=>stretch(start+span*(i+.5)/works.length)),stretch(.897),1];
  const mirror=gallery(book,works,terrainData.seed);
  document.title=t('留痕 · ','Traces · ')+book.year+' — Agent Badges';
  $('#prologue h1').textContent=book.year;
  const dedication=$('#prologue p');
  const title=document.createElement('span');
  title.textContent=t('你与 AI 的这一年','your year with AI');
  dedication.append(title);
  $('#down span').hidden=true;
  $('#down').setAttribute('aria-label',t('向下，回到这一年','Scroll through your year'));
  $('#skip').setAttribute('aria-label',t('直达手记','Yearbook'));
  $('#edition').toggleAttribute('data-private',!book.demo);
  $('#edition').textContent=book.demo?t('示例年册','Sample yearbook'):t('私人年册','Personal edition');
  $('#return').setAttribute('aria-label',t('回到星环','Return to orbit'));
  $('#language').textContent=t('EN','中');
  $('#language').onclick=()=>$('#lang').click();
  dawn.resize();dawn.draw(0,0,0,0);
  $('#prologue').style.opacity=1;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));

  const reader=await mountReader(book,sync);
  const data=calendar(book,reader.collection.months);
  const {audio}=reader;
  const lens=observatory(en,()=>orbit);
  const bridge=handoff(book,reader);
  const scene=$('#universe'),stars=$('#stars'),objects=$('#objects');
  const navigation=$('#navigation'),landNav=$('#landNav'),pause=$('#soundless');
  const memory=$('#memory'),prologue=$('#prologue');
  const printDialog=$('#printDialog');
  printDialog.addEventListener('close',wake);
  const archive=$('#archive');
  let orbit,under,chapter=-1,arrived=false,frame=0,elapsed=0,last=0;
  let dx=0,dy=0,mx=0,my=0,px=-1,py=-1,still=reduced.matches;
  let stride=0,target=0,distance=0,p=0,goal=0,returnTo=prompts[0],restTimer;
  // 只记停下来读过的位置，飞快穿过的章节不覆盖它。
  function remember(){
    if(p>=stretch(.17)&&p<=stretch(.676)&&Number(memory.style.opacity)>.75)returnTo=p;
  }
  // 手动翻页与滚动共用一个位置，翻完后接着向下滚就能读下一页。
  function sync(index){
    target=index;
    window.scrollTo({top:distance+stride*index,behavior:'instant'});
  }
  const jump=v=>window.scrollTo({top:distance*v,behavior:still?'instant':'smooth'});
  function motion(){
    root.toggleAttribute('data-still',still);
    for(const a of $('#light').getAnimations({subtree:true})){
      if(still)a.pause();else a.play();
    }
    const label=still?t('开启动画','Play motion'):t('暂停动画','Pause motion');
    pause.setAttribute('aria-label',label);
    $('#soundless path').setAttribute('d',still?'M6 4v16l13-8Z':'M8 5v14m8-14v14');
    wake();
  }
  pause.onclick=()=>{still=!still;motion()};
  reduced.addEventListener('change',()=>{still=reduced.matches;motion()});
  $('#skip').onclick=()=>{
    remember();
    goal=p=1;
    sync(0);
    draw();
    $('#open').focus({preventScroll:true});
  };
  $('#down').onclick=()=>jump(prompts[0]);
  $('#return').onclick=()=>{
    reader.reset();sync(0);jump(returnTo);
  };
  function representative(){
    const beat=story[chapter],month=beat.focus||Number(beat.entry?.date.slice(5,7));
    return data.slots.find(s=>s.month===month&&(s.active||s.earned.length))?.entry
      ??data.slots.find(s=>s.earned.length)?.entry??data.slots.find(s=>s.active).entry;
  }
  const monthOf=entry=>entry.month||Number(entry.date?.slice(5,7))||1;
  function take(entry){
    if(!entry||archive.open)return;
    remember();indicate(null);audio.play('star',monthOf(entry));lens.open(entry);
  }
  objects.onclick=e=>take(e.detail?orbit?.pick(e.clientX,e.clientY,e.pointerType==='touch'):representative());
  objects.onkeydown=e=>{
    if((e.key==='Enter'||e.key===' ')&&!e.repeat){
      e.preventDefault();take(representative());
    }
  };
  let tapEnd=0;
  function indicate(hit){
    if(hit&&hit!==under&&performance.now()-moved<180)audio.play('star',monthOf(hit));
    under=hit;
    objects.style.cursor=hit?'pointer':'auto';
  }
  let moved=-Infinity;
  // 避开顶部控件，湖水与天空只接下落在画面里的手势。
  window.addEventListener('click',e=>{
    if(still||archive.open||!e.detail||e.target.closest('button,a,dialog'))return;
    if(!$('#mirror').hidden){mirror.touch(e,elapsed);return}
    if(p<stretch(.04)){
      if(dawn.touch(e.clientX,e.clientY,'tap'))audio.play('lake');
    }else if(e.target===objects){
      px=e.clientX;py=e.clientY;tapEnd=performance.now()+840;
    }
  });
  window.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||archive.open||printDialog.open)return;
    moved=performance.now();tapEnd=0;
    if(!still&&!$('#mirror').hidden)mirror.touch(e,elapsed);
    if(!still&&p<stretch(.04)&&!e.target.closest('button,a'))dawn.touch(e.clientX,e.clientY,'move');
    mx=(e.clientX/innerWidth-.5)*2;my=(e.clientY/innerHeight-.5)*2;
    px=e.target===objects?e.clientX:-1;py=e.clientY;
    if(still)wake();
  });
  window.addEventListener('pointerout',e=>{if(!e.relatedTarget){px=-1;mx=my=0;indicate(null)}});
  archive.addEventListener('close',()=>{px=-1;indicate(null);wake()});
  window.addEventListener('keydown',e=>{
    if($('dialog[open]')||e.metaKey||e.altKey||e.ctrlKey)return;
    const forward=e.key==='ArrowRight'||e.key==='PageDown';
    const back=e.key==='ArrowLeft'||e.key==='PageUp';
    if(!forward&&!back)return;
    e.preventDefault();
    if(arrived){
      if(back&&!reader.state.page)jump(returnTo);
      else $(back?'#prev':'#next').click();
    }else jump(forward?prompts.find(v=>v>p+.025)??1:prompts.findLast(v=>v<p-.025)??0);
  });

  // 数字与量词不拆开，附文在相邻的语群之间换行。
  function fitCaption(){
    const row=$('#number');
    row.style.fontSize='';
    const width=memory.clientWidth,needed=row.getBoundingClientRect().width;
    if(width&&needed>width)
      row.style.fontSize=parseFloat(getComputedStyle(row).fontSize)*width/needed+'px';
  }
  function phrase(row,parts){
    row.replaceChildren();
    for(const part of parts){
      const span=document.createElement('span');
      span.textContent=part;
      row.append(span);
    }
  }
  function caption(i){
    const beat=story[i];
    $('#number').textContent=beat.value;
    if(beat.unit){
      const unit=document.createElement('small');
      unit.textContent=beat.unit;
      $('#number').append(unit);
    }
    phrase($('#sentence'),beat.parts||[beat.text]);
    chapter=i;
    objects.setAttribute('aria-label',t('取出徽章','Inspect medal')+' · '+lens.name(representative()));
    fitCaption();
  }
  function draw(){
    const reading=p>=.994;
    if(tapEnd&&performance.now()>tapEnd){tapEnd=0;px=-1}
    if(reading!==arrived){
      arrived=reading;
      if(arrived)reader.seek(target);else reader.reset();
      reader.visible(reading);
      scene.style.visibility=reading?'hidden':'';
      scene.inert=reading;
      $('#reader').inert=!reading;
      navigation.hidden=reading;
    }
    const q=p*total;
    const sceneProgress=q<start*length?q/length:q>end*length+extra?(q-extra)/length:
      start+span*(q-start*length)/(span*length+extra);
    renderScene(sceneProgress,reading);
    root.dataset.progress=p.toFixed(4);
  }
  function renderScene(p,reading){
    const moment=(p-start)/span*works.length;
    mirror.draw(works.length?moment:-1,elapsed,still);
    const covered=works.length&&moment>=.2&&moment<=works.length-.2;
    const sky=phase(p,.074,.148),landing=phase(p,.89,.961);
    const hide=phase(p,.023,.103);
    $('#dawn').style.visibility=sky===1?'hidden':'';
    if(sky<1)dawn.draw(still?0:phase(p,0,.15),dx,dy,elapsed,still);
    prologue.style.opacity=1-hide;
    prologue.style.transform='translateY('+(-50+(still?0:hide*35))+'%)';
    landNav.hidden=p>=.103;
    landNav.style.opacity=1-hide;
    navigation.style.opacity=1-phase(p,.847,.946);
    navigation.inert=p>=.94;
    stars.style.opacity=sky*(1-landing);
    if(sky>0&&!reading)orbit??=createOrbit(data);
    const i=limits.filter(l=>p>=l).length;
    if(i!==chapter)caption(i);
    const fade=limits.reduce((a,l)=>Math.min(a,phase(Math.abs(p-l),0,.021)),1);
    memory.style.opacity=phase(p,.124,.18)*fade*(1-phase(p,.687,.745));
    const live=p>.144&&p<(works.length?start:.717);
    objects.classList.toggle('live',live);
    if((objects.tabIndex===0)!==live)objects.tabIndex=live?0:-1;
    if(sky>0&&!reading){
      if(orbit&&p<.81&&!covered)orbit.draw(p,elapsed,dx,dy,under,still,story[i],live&&px>=0&&!archive.open?{x:px,y:py}:null);
      else objects.style.opacity=0;
    }else objects.style.opacity=0;
    const hover=live&&px>=0&&!archive.open?orbit.pick(px,py):null;
    if(hover!==under)indicate(hover);
    bridge.draw(p,still);
  }

  function animate(now){
    frame=0;
    if(printDialog.open)return;
    const dt=Math.min(64,now-last);last=now;
    if(!still&&!archive.open){
      elapsed+=dt/1000;
      const lag=1-Math.exp(-dt/140);
      dx=mix(dx,mx,lag);dy=mix(dy,my,lag);
    }else if(still)dx=dy=0;
    if(archive.open)return;
    p=still||Math.abs(goal-p)<.00022?goal:mix(p,goal,1-Math.exp(-dt/74));
    draw();
    if(p!==goal||(!still&&!arrived&&!archive.open&&p<stretch(.79)))wake();
  }
  function wake(){if(!frame)frame=requestAnimationFrame(animate)}
  function scroll(){
    goal=clamp(scrollY/distance);
    const leaf=clamp(Math.round((scrollY-distance)/stride),0,reader.last);
    if(leaf!==target){
      target=leaf;
      if(arrived)reader.seek(target);
    }
    clearTimeout(restTimer);
    if(goal>=stretch(.17)&&goal<=stretch(.676))restTimer=setTimeout(remember,220);
    wake();
  }
  function resize(){
    const before=distance;
    distance=Math.max(1,Math.round(total*innerHeight));
    stride=Math.max(1,Math.round(.78*innerHeight));
    root.style.height=(innerHeight+distance+reader.last*stride)+'px';
    // 换屏后页数可能变化，跟随同一个跨页或折页。
    if(before){
      if(arrived)sync(reader.index);
      else window.scrollTo({top:goal*distance,behavior:'instant'});
    }
    dawn.resize();orbit?.resize();fitCaption();scroll();
    if(archive.open){draw();lens.resize()}
  }
  window.addEventListener('scroll',scroll,{passive:true});
  window.addEventListener('resize',resize);
  resize();p=goal;motion();draw();
  root.dataset.ready='true';
  // 在山景停留时逐帧制作月章，避免所有浮雕在第一下滚动时同时装配。
  let left=data.slots.filter(s=>s.active||s.earned.length).length;
  function prepare(){
    if(p>=stretch(.115)||!left--)return;
    orbit??=createOrbit(data);orbit.prewarm();
    requestAnimationFrame(prepare);
  }
  requestAnimationFrame(prepare);
}
begin().catch(err=>{
  console.error(err);
  $('#down span').hidden=false;
  $('#down span').textContent=t('重新打开年册','Retry');
  $('#down').setAttribute('aria-label',$('#down span').textContent);
  $('#down').onclick=()=>location.reload();
});

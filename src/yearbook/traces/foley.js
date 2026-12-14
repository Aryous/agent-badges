// 所有声部都由一次动作触发，共用一小段噪声，包络和延时由音频时钟负责。
const gaps = {lake:.38, star:.46, page:.29, paper:.16, open:.6, close:.4, take:.15, place:.15};

export function createFoley(){
  let bank=null;

  function hush(){
    if(!bank)return;
    const {ctx,bus,voices,last}=bank, now=ctx.currentTime;
    last.clear();
    bus.gain.setTargetAtTime(0,now,.004);
    for(const node of voices)node.stop(now+.024);
  }
  function visibility(){
    if(document.hidden)hush();
  }
  function set(on){
    if(!on){
      document.removeEventListener('visibilitychange',visibility);
      if(bank){
        hush();
        const {ctx,voices}=bank;
        bank=null;
        if(!voices.size||ctx.state!=='running')ctx.close().catch(()=>{});
      }
      return false;
    }
    if(bank)return true;
    if(document.hidden)return false;
    try{
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      const group=bank={ctx,bus:ctx.createGain(),voices:new Set(),last:new Map()};
      group.bus.connect(ctx.destination);
      group.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const data=group.noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      document.addEventListener('visibilitychange',visibility);
      if(ctx.state!=='running')ctx.resume().catch(()=>{if(bank===group)set(false)});
      return true;
    }catch{return set(false)}
  }

  function sound(kind,variant){
    const group=bank,{ctx,bus,noise,voices,last}=group, now=ctx.currentTime;
    if(now-(last.get(kind)??-1)<gaps[kind])return;
    last.set(kind,now);
    bus.gain.setTargetAtTime(.48,now,.003);
    const drift=.97+Math.random()*.06;
    // 正弦泛音和带通摩擦声共用起落包络，改变滤波中心来模拟纸和绒的移动。
    function voice(rub,delay,hz,end,length,level,attack,pan){
      const start=now+delay+.005, stop=start+length;
      const src=rub?ctx.createBufferSource():ctx.createOscillator();
      const env=ctx.createGain();
      const body=rub?ctx.createBiquadFilter():src;
      if(rub){
        src.buffer=noise;
        body.type='bandpass';
        body.Q.value=.95;
        src.connect(body);
      }
      body.frequency.setValueAtTime(hz,start);
      body.frequency.exponentialRampToValueAtTime(end,stop);
      env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(level,start+attack);
      if(rub)env.gain.exponentialRampToValueAtTime(level*.39,start+attack+(length-attack)*.45);
      env.gain.exponentialRampToValueAtTime(.00005,stop);
      body.connect(env);
      if(pan&&ctx.createStereoPanner){
        const p=ctx.createStereoPanner();
        p.pan.value=pan;
        env.connect(p).connect(bus);
      }else env.connect(bus);
      voices.add(src);
      src.onended=()=>{
        voices.delete(src);
        if(group!==bank&&!voices.size&&ctx.state!=='closed')ctx.close().catch(()=>{});
      };
      if(rub)src.start(start,Math.random()*(1-length));
      else src.start(start);
      src.stop(stop);
    }
    const tone=(t,f,d,v,p=0,end=f)=>voice(false,t,f,end,d,v,.004,p);
    const brush=(t,f,to,d,v,a,p=0)=>voice(true,t,f*drift,to*drift,d,v,a,p);
    function wood(t,v){
      brush(t,930,350,.083,v,.003);
      tone(t,175*drift,.23,v*.62,0,145);
      tone(t,369*drift,.15,v*.33,.12);
    }
    function clasp(t){
      brush(t,3400,1500,.041,.12,.002);
      tone(t,1246*drift,.13,.042);
      tone(t+.025,2354*drift,.19,.019,-.12);
    }
    switch(kind){
      case 'lake':
        tone(0,480*drift,.18,.092,-.17,1320);
        tone(.036,707*drift,.57,.028,.19,729);
        brush(0,1200,520,.18,.065,.008);
        break;
      case 'star':{
        const m=Number.isInteger(variant)&&variant>=1&&variant<=12?variant-1:0;
        const f=293.66*2**([0,7,12,4,9,14,2,7,16,9,4,12][m]/12);
        const p=(m-5.5)*.068;
        tone(0,f,1.65,.064,p);
        tone(.009,f*2.004,.96,.018,-p);
        tone(0,f*2.73,.37,.009,p);
        break;
      }
      case 'page':
        brush(0,2240,1120,.19,.095,.024,.42);
        brush(.055,470,1420,.44,.24,.16,.17);
        brush(.18,2950,640,.29,.082,.061,-.15);
        brush(.31,690,325,.28,.21,.049,-.39);
        brush(.438,1520,480,.15,.12,.009,-.48);
        tone(.44,149,.17,.043,-.4,107);
        break;
      case 'paper':
        brush(0,1830,3280,.115,.072,.016,.21);
        brush(.063,2350,970,.19,.094,.043,-.16);
        brush(.17,3120,1310,.067,.048,.006,-.21);
        break;
      case 'open':
        clasp(.07);
        wood(.124,.092);
        brush(.18,290,670,.67,.16,.21,-.29);
        brush(.37,610,430,.49,.082,.11,.29);
        wood(.91,.115);
        break;
      case 'close':
        brush(0,680,300,.49,.17,.12,.21);
        wood(.485,.19);
        clasp(.563);
        break;
      case 'take':
        brush(0,430,1680,.25,.124,.065,-.18);
        tone(.052,1191*drift,.4,.031,.14);
        tone(.054,2765*drift,.21,.011,-.12);
        break;
      case 'place':
        brush(0,1620,315,.18,.14,.03,.15);
        tone(.044,222,.16,.077,0,168);
        tone(.044,1179*drift,.24,.044,-.12);
        tone(.058,2730*drift,.15,.017,.15);
    }
  }
  function play(kind,variant=0){
    if(!bank||document.hidden||!Object.hasOwn(gaps,kind))return;
    try{sound(kind,variant)}catch{set(false)}
  }
  return {set,play,get active(){return !!bank}};
}

// 两个场景共用同一只开关。只在本次阅读中生效。
export function mountSound(t){
  const audio=createFoley();
  if(!window.AudioContext&&!window.webkitAudioContext)return audio;
  const buttons=[];
  function update(){
    for(const button of buttons){
      button.setAttribute('aria-pressed',String(audio.active));
      button.setAttribute('aria-label',t('环境音效','Sound effects'));
      button.querySelector('.waves').setAttribute('d',audio.active?
        'M15 8.5Q18.5 12 15 15.5M18 5.5Q24.5 12 18 18.5':'M16 10l5 5m-5 0 5-5');
    }
  }
  for(const panel of document.querySelectorAll('.navigationButtons,#tools')){
    const b=document.createElement('button');
    b.className='audio';
    b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="waves"/></svg>';
    panel.querySelector('#soundless,#index').before(b);
    buttons.push(b);
    b.onclick=()=>{
      audio.set(!audio.active);update();
      if(audio.active)audio.play(panel.id?'paper':'star',1);
    };
  }
  update();
  return audio;
}

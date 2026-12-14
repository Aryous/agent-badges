import { afterEach, expect, it, vi } from 'vitest';
import { createScene, journey } from '../src/yearbook/runtime/experience.js';
import { frameBudget, motionControl } from '../src/yearbook/runtime/motion.js';
import { coverCoin, inlay, replaceCanvas } from '../src/yearbook/runtime/resources.js';
import { channels, monthEntries } from '../src/yearbook/runtime/months.js';
import { bindYear } from '../src/yearbook/afterglow/data.js';
import { calendar } from '../src/yearbook/voyage/calendar.js';

afterEach(()=>{
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('预热、快进、回看共用一份资源，离开年册后不会重新唤醒',()=>{
  const calls=[];
  const scene=createScene(()=>{
    calls.push('prepare');
    return {
      enter:()=>calls.push('enter'),
      draw:value=>calls.push(value),
      leave:()=>calls.push('leave'),
      dispose:()=>calls.push('dispose'),
    };
  });
  expect(scene.current).toBeUndefined();
  const model=scene.prepare();
  expect(scene.prepare()).toBe(model);
  scene.leave();
  scene.render(5);
  scene.render(6);
  scene.leave();
  scene.leave();
  scene.render(2);
  scene.dispose();
  scene.dispose();
  scene.render(9);
  expect(scene.current).toBeUndefined();
  expect(calls).toEqual(['prepare','enter',5,6,'leave','enter',2,'leave','dispose']);
});

it.each([[1,0],[2,1],[6,7]])('星环 %i 幕、画廊 %i 作品时，键盘与滚动定位相互可逆',(n,m)=>{
  const {position,stretch,prompts,limits,start,span}=journey(n,m);
  expect(prompts).toHaveLength(n+m+2);
  expect(prompts).toEqual([...prompts].sort((a,b)=>a-b));
  expect(limits).toHaveLength(n-1);
  for(const p of [0,start,start+span,1,...prompts]){
    expect(position(stretch(p))).toBeCloseTo(p,10);
    expect(stretch(position(p))).toBeCloseTo(p,10);
  }
  for(let i=0;i<m;i++){
    expect((position(prompts[n+i])-start)*m/span).toBeCloseTo(i+.5,10);
  }
});

it('盖上的币随封面旋转与缩放，币心相对书脊的距离不变',()=>{
  const layout={w:405,h:810,angle:Math.PI/2,scale:.65,center:750};
  const coin=coverCoin(layout);
  expect(coin.x).toBeCloseTo(layout.w/2-(inlay.y-340)*layout.scale);
  expect(coin.y).toBeCloseTo(layout.h*.49+(inlay.x-layout.center)*layout.scale);
  expect(coin.diameter).toBe(inlay.r*2*layout.scale);
});

it('单工具星环与手记复用同一枚月章，未记录的日子和截止日之后的日子分开着色',()=>{
  const daily={'2024-02-12':[400,0]};
  const facts=bindYear({year:2024,cutoff:'2024-02-25',tools:{[channels.b.id]:{daily,progress:{}}}});
  const months=monthEntries(facts);
  expect(months[1].activeDays).toBe(1);
  expect(months[1].config.relief.filter(part=>part.color==='medal:future')).toHaveLength(4);
  expect(calendar(facts,months).slots[1].entry).toBe(months[1]);
  expect(facts.months[1]).not.toHaveProperty('config');
});

it('连续严重卡顿时软件渲染也能降级',()=>{
  const budget=frameBudget();
  expect([920,16,300,1100,450,350].map(dt=>budget.sample(dt))).toEqual([false,false,false,false,true,false]);
});

it('只有持续慢帧才触发一次降级，偶发停顿或切换前后台不计入',()=>{
  const budget=frameBudget();
  for(const dt of [...Array(11).fill(43),300,...Array(11).fill(43),16,...Array(11).fill(43)])expect(budget.sample(dt)).toBe(false);
  expect(budget.sample(43)).toBe(true);
  expect(budget.reduced).toBe(true);
  expect(budget.sample(43)).toBe(false);
});

it('减少动态效果与纸面光影同步，销毁后不再响应偏好和按钮',()=>{
  const pref=Object.assign(new EventTarget(),{matches:true});
  const button=Object.assign(new EventTarget(),{querySelector:()=>button,setAttribute:vi.fn()});
  const light={pause:vi.fn(),play:vi.fn()};
  let hidden=false;
  vi.stubGlobal('matchMedia',()=>pref);
  vi.stubGlobal('document',{
    body:{toggleAttribute:(_,value)=>hidden=value,hasAttribute:()=>hidden},
    querySelector:()=>({getAnimations:()=>[light]}),
  });
  const events=new AbortController(), changed=vi.fn();
  motionControl(button,zh=>zh,events.signal,changed);
  expect(hidden).toBe(true);
  button.dispatchEvent(new Event('click'));
  expect(hidden).toBe(false);
  pref.dispatchEvent(new Event('change'));
  expect(hidden).toBe(true);
  events.abort();
  button.dispatchEvent(new Event('click'));
  pref.dispatchEvent(new Event('change'));
  expect(changed.mock.calls).toEqual([[true],[false],[true]]);
  expect(light.pause).toHaveBeenCalledTimes(2);
  expect(light.play).toHaveBeenCalledTimes(1);
});

it('丢失三维渲染时保留交互焦点与已绑定的键盘指针事件',()=>{
  const flat={focus:vi.fn()};
  const canvas={cloneNode:()=>flat,replaceWith:vi.fn(),onkeydown:vi.fn(),onclick:vi.fn()};
  vi.stubGlobal('document',{activeElement:canvas});
  expect(replaceCanvas(canvas)).toBe(flat);
  expect(canvas.replaceWith).toHaveBeenCalledWith(flat);
  expect(flat.onkeydown).toBe(canvas.onkeydown);
  expect(flat.onclick).toBe(canvas.onclick);
  expect(flat.focus).toHaveBeenCalledWith({preventScroll:true});
});

it('本机预览在关掉徽章墙后仍能用原始成品切换语言，不复制运行时 DOM',async()=>{
  const location={protocol:'blob:',href:'blob:http://127.0.0.1:4747/123',replace:vi.fn()};
  const source='<head><meta charset="utf-8"><script>window.__TRACES__ = {"book":{"year":2026},"lang":"zh"};</script></head>';
  const read=fetch;
  vi.stubGlobal('location',location);
  vi.stubGlobal('document',{getElementById:()=>({textContent:JSON.stringify(source),remove:vi.fn()})});
  vi.stubGlobal('window',{__TRACES__:{book:{year:2026},lang:'zh'}});
  const {en,switchLanguage}=await import('../src/yearbook/language.js');
  expect(en).toBe(false);
  await switchLanguage();
  const url=location.replace.mock.calls[0][0];
  const html=await (await read(url)).text();
  const original=JSON.parse(html.split('id="traces-file">')[1].split('</script>')[0]);
  expect(original).toBe(source.replace('"zh"','"en"'));
  URL.revokeObjectURL(url);
});

it('离线年册切换语言保留路径、查询参数与片段',async()=>{
  const location=new URL('file:///book%20one.html?other=1#p');
  vi.stubGlobal('location',location);
  vi.stubGlobal('window',{__TRACES__:{lang:'zh'}});
  const {en,switchLanguage}=await import('../src/yearbook/language.js');
  expect(en).toBe(false);
  switchLanguage();
  expect(location.href).toBe('file:///book%20one.html?other=1&lang=en#p');
});

// 渲染循环交给超采样的 busy：呼吸发光、补间在动时不能停笔（否则发光被冻住、火花残影留在画面上）。
import { describe, expect, it } from 'vitest';
import { Group, Scene } from 'three';
import { createDisplayLights } from '../src/viewer/scene.js';
import { createLoop } from '../src/app/loop.js';
import { createInspector } from '../src/viewer/inspector.js';
import { playAward } from '../src/viewer/award-animation.js';
import { Tweens } from '../src/viewer/anim.js';

const v3 = () => ({ x: 0, y: 0, z: 0 });

// 不需要 WebGL：用替身记录每帧推进的时间和传给超采样的绘制状态。
function setup({ pulses = [], tweening = false } = {}) {
  let frame = null;
  const stage = {
    lights: createDisplayLights(new Scene()),
    renderer: {
      setAnimationLoop(fn) {
        frame = fn;
      },
    },
    camera: { position: v3(), zoom: 1 },
    sweep: { intensity: 0, position: v3() },
  };
  const steps = [];
  const tweens = { list: tweening ? [{}] : [], step(dt) { steps.push(dt); } };
  const busy = [];
  const signatures = [];
  const accum = {
    render(sig, b) {
      busy.push(b);
      signatures.push(sig);
      return 0;
    },
    restart() {},
    reset() { signatures.length = 0; },
  };
  const inspector = {
    update() {},
    current: {
      badge: { userData: { pulses } },
      holder: { position: v3(), scale: v3() },
      pivot: { rotation: v3() },
    },
  };
  const loop = createLoop({ stage, tweens, accum }, inspector);
  loop.start();
  return { busy, signatures, lights: stage.lights, tick: (now) => frame(now), steps, loop };
}

describe('单枚查看首帧', () => {
  it('每次打开从零开始，回退的帧时间不倒播，长帧最多推进 100 毫秒', () => {
    const { tick, steps, loop } = setup();
    [10, 26, 25, 300].forEach(tick);
    loop.start();
    tick(800);
    expect(steps).toEqual([0, 0.016, 0, 0.1, 0]);
  });

  it('快速重开清空旧画面，只在新画面第一次绘制后通知一次', () => {
    const { tick, signatures, loop } = setup();
    const shown = [];
    tick(0);
    expect(signatures).toHaveLength(1);
    loop.start(() => shown.push('旧画面'));
    loop.start(() => shown.push(signatures.length));
    expect(shown).toEqual([]);
    expect(signatures).toHaveLength(0);
    tick(16);
    tick(32);
    expect(shown).toEqual([1]);
  });

  it('获得动画同步就位，首次绘制从远处的小徽章开始，下一帧才向前飞', () => {
    let tick;
    const stage = {
      renderer: { domElement: { style: {}, addEventListener() {} }, setAnimationLoop(fn) { tick = fn; } },
      view: { width: 1440, height: 900, halfH: 1, halfW: 1.6, aspect: 1.6 },
      camera: { position: v3(), zoom: 1 },
      sweep: { intensity: 0, position: v3() },
      lights: createDisplayLights(new Scene()),
    };
    const inspector = createInspector({ stage });
    const tweens = new Tweens();
    const item = { holder: new Group(), pivot: new Group(), badge: new Group() };
    inspector.open(item);
    const frames = [];
    const accum = {
      reset() {},
      render() {
        frames.push([item.holder.scale.x / inspector.layout.scale, item.holder.position.z, item.pivot.rotation.y]);
        return 0;
      },
    };
    playAward({ stage, tweens, inspector });
    expect(inspector.override.scaleMul).toBeCloseTo(0.35);
    expect(inspector.override.z).toBe(-14);
    expect(inspector.spin.angle).toBeCloseTo(-5 * Math.PI);
    createLoop({ stage, tweens, accum }, inspector).start();
    tick(0);
    tick(16);
    expect(frames[0][0]).toBeCloseTo(0.35);
    expect(frames[0][1]).toBe(-14);
    expect(frames[0][2]).toBeCloseTo(-5 * Math.PI);
    frames[1].forEach((value, i) => expect(value).toBeGreaterThan(frames[0][i]));
  });
});

describe('渲染循环的 busy', () => {
  it('切换环境光时更新超采样指纹，光线稳定后允许停笔', () => {
    const { lights, signatures, tick } = setup();
    lights.setTheme('dark', false, 0);
    lights.setTheme('light', true, 100);
    [100, 500, 900, 1000].forEach(tick);
    expect(new Set(signatures).size).toBe(3);
    expect(signatures[3]).toBe(signatures[2]);
  });

  it('有呼吸发光：busy，一直混合不停笔', () => {
    const glow = { emissiveIntensity: 0 };
    const { busy, tick } = setup({ pulses: [glow] });
    tick(1000);
    tick(1016);
    expect(busy).toEqual([true, true]);
    expect(glow.emissiveIntensity).toBeGreaterThan(0);
  });

  it('没有呼吸发光、没有补间：不 busy，可以停笔', () => {
    const { busy, tick } = setup();
    tick(1000);
    expect(busy).toEqual([false]);
  });

  it('补间进行中（获得动画的火花）：busy', () => {
    const { busy, tick } = setup({ tweening: true });
    tick(1000);
    expect(busy).toEqual([true]);
  });
});

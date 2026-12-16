import { setEngravingSize } from '../engine/badge.js';
import { signature } from '../viewer/accumulate.js';
import { clamp } from '../viewer/anim.js';

/** 渲染循环：只在单枚查看时运行。静止时超采样，停稳后换清晰的背面刻字。 */
export function createLoop(ctx, inspector) {
  const { stage, tweens, accum } = ctx;
  function renderFrame(now, dt) {
    tweens.step(dt);
    inspector.update(dt);
    const t = now / 1000;
    const current = inspector.current;
    const pulses = current?.badge.userData.pulses ?? [];
    for (const m of pulses) {
      m.emissiveIntensity = 0.06 + 0.3 * (0.5 + 0.5 * Math.sin(t * 3.4));
    }
    // 静止时超采样；呼吸发光不算移动。收敛后停笔，但呼吸发光、补间（获得动画的火花）还在动时一直画
    const { camera, sweep, lights } = stage;
    const h = current?.holder;
    const still = lights.draw((level) => accum.render(
      signature([
        ...(h ? [h.position.x, h.position.y, h.position.z, h.scale.x, current.pivot.rotation.x, current.pivot.rotation.y] : []),
        camera.position.x, camera.position.y, camera.position.z, camera.zoom,
        sweep.intensity, sweep.position.x, sweep.position.y, level,
      ]),
      pulses.length > 0 || tweens.list.length > 0,
    ), now);
    // 停稳一小会儿后，背面刻字换成 2048 的清晰版本。上传大贴图会卡一下，静止时看不出来
    if (still === 12 && current && setEngravingSize(current.badge, 2048)) accum.restart();
  }
  return {
    start(onFirstFrame) {
      // 点击时的 performance.now() 可能晚于这一帧的时间戳。每次打开都从首个渲染帧开始计时。
      let lastT = null;
      accum.reset(); // 退场中重开会跳过 stop，不能复用上一枚的叠加画布
      stage.renderer.setAnimationLoop((now) => {
        const first = lastT === null;
        const dt = first ? 0 : clamp((now - lastT) / 1000, 0, 0.1);
        lastT = now;
        renderFrame(now, dt);
        if (first) onFirstFrame?.();
      });
    },
    stop() {
      stage.renderer.setAnimationLoop(null);
      accum.reset();
    },
  };
}

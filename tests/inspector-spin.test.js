import { expect, it, vi } from 'vitest';
import { createInspector } from '../src/viewer/inspector.js';

// 浏览器验收可见的吸附与回正。这里用真实控制器推进到完全静止，无需等待 GPU。
it.each([1 / 60, 0.1])('每帧 %f 秒时，半圈拖动和快速甩动都能精确停稳', dt => {
  const events = {};
  const domElement = {
    style: {},
    setPointerCapture() {},
    addEventListener(type, fn) { events[type] = fn; },
  };
  const inspector = createInspector({ stage: {
    renderer: { domElement },
    view: { width: 1440, height: 900, halfH: 1, halfW: 1.6, aspect: 1.6 },
  } });
  const pivot = { rotation: { x: 0, y: 0 } };
  const holder = { position: { x: 0, y: 0, z: 0 }, scale: { x: 1, setScalar(v) { this.x = v; } } };
  inspector.open({ pivot, holder });
  let now = 0;
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
  const { spin } = inspector;
  try {
    for (const fling of [false, true]) {
      events.pointerdown({ clientX: 0, clientY: 0, pointerId: 1 });
      for (let i = 1; i <= 4; i++) {
        now += 36;
        events.pointermove({ clientX: i * 72, clientY: i * 6 });
      }
      if (!fling) now += 150;
      events.pointerup();
      const released = spin.angle;
      expect(Math.abs(spin.tilt)).toBeGreaterThan(0.02);
      for (let t = 0; t < 5; t += dt) inspector.update(dt);
      if (fling) expect(Math.abs(spin.angle - released)).toBeGreaterThan(Math.PI);
      else expect(inspector.face).toBe('back');
      for (let i = 0; i < 5; i++) {
        const { angle, tilt } = spin;
        inspector.update(dt);
        expect(spin.snapping).toBe(true);
        expect(Math.abs(spin.vel)).toBeLessThan(1e-3);
        expect(Math.abs(spin.tiltVel)).toBeLessThan(1e-3);
        expect(Math.abs(spin.angle - angle)).toBeLessThan(1e-4);
        expect(Math.abs(spin.tilt - tilt)).toBeLessThan(1e-4);
        expect(Math.abs(Math.sin(pivot.rotation.y))).toBeLessThan(1e-4);
        expect(Math.abs(pivot.rotation.x)).toBeLessThan(1e-4);
      }
    }
  } finally {
    clock.mockRestore();
  }
});

import { describe, expect, it } from 'vitest';
import { Scene } from 'three';
import { createDisplayLights } from '../src/viewer/scene.js';

describe('陈列光线', () => {
  it('日光加强补光，午夜加强轮廓光；实时查看后还原制图灯光和位置', () => {
    const scene = new Scene();
    const lights = createDisplayLights(scene);
    const [key, rim, fill] = scene.children;
    const sample = () => [key.position.x, key.position.y, key.intensity, rim.intensity, fill.intensity];
    const studio = [-4, 5, 2.2, 1.4, 0.5];
    expect(sample()).toEqual(studio);
    lights.setTheme('light');
    const day = lights.draw(sample);
    expect(sample()).toEqual(studio);
    lights.setTheme('dark');
    const night = lights.draw(sample);
    expect(night[3]).toBeGreaterThan(day[3]);
    expect(night[4]).toBeLessThan(day[4]);
    expect(sample()).toEqual(studio);
    expect(() => lights.draw(() => { throw new Error('上下文丢失'); })).toThrow();
    expect(sample()).toEqual(studio);
  });

  it('切换中途反向从当前光线继续，离屏和减少动态效果时直接到位', () => {
    const lights = createDisplayLights(new Scene());
    const at = (now) => lights.draw((level) => level, now);
    lights.setTheme('dark', false, 0);
    lights.setTheme('light', true, 100);
    expect(at(100)).toBe(-1);
    expect(at(500)).toBeCloseTo(0);
    const halfway = at(600);
    lights.setTheme('dark', true, 600);
    expect(at(600)).toBe(halfway);
    expect(at(1400)).toBe(-1);
    expect(lights.progress(1400)).toBe(1);
    lights.setTheme('light', false, 1500);
    expect(at(1500)).toBe(1);
    expect(lights.progress(1500)).toBe(1);
  });
});

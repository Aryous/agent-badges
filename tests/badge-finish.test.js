import { describe, expect, it } from 'vitest';
import { ShaderLib } from 'three';
import brand from '../src/brands/claude-code/brand.js';
import badges from '../src/brands/claude-code/index.js';
import { buildBadge, disposeBadge } from '../src/engine/badge.js';
import { addFinish } from '../src/engine/finish.js';

const first = badges.find(b => b.id === 'first-session');
const shield = badges.find(b => b.id === 'weekend-warrior');
const earned = { unlocked: true, earnedAt: '2025-03-02', progress: { current: 1, target: 1 } };

// 直接使用当前版本的着色器模板，检查接入位置和各材质的参数；实际编译由浏览器检查覆盖。
function shaderFor(material) {
  const shader = { ...ShaderLib.physical, uniforms: {} };
  material.onBeforeCompile(shader);
  return shader;
}

describe('徽章表面处理', () => {
  it('圆章和盾章共用金属程序，珠边只沿圆章，盾章背面沿盾形刻线', () => {
    const coin = buildBadge(first, brand, earned);
    const crest = buildBadge(shield, brand, earned);
    const a = coin.getObjectByName('rim').material;
    const b = crest.getObjectByName('rim').material;
    expect(a.customProgramCacheKey()).toBe(b.customProgramCacheKey());
    expect(shaderFor(a).uniforms.uDie.value.y).toBeCloseTo(0.94);
    expect(shaderFor(b).uniforms.uDie.value.y).toBe(0);
    expect(coin.getObjectByName('back').userData.engraving.frame).toBeNull();
    expect(crest.getObjectByName('back').userData.engraving.frame.shape.type).toBe('shield');
    disposeBadge(coin);
    disposeBadge(crest);
  });

  it('叠加星环光照时保留原来的面漆，并区分两种场景的着色器缓存', () => {
    const coin = buildBadge(first, brand, earned);
    const face = coin.getObjectByName('face').material;
    const key = face.customProgramCacheKey();
    const original = shaderFor(face);
    expect(original.vertexShader).toContain('vDie =');
    expect(original.fragmentShader).toContain('vec3 glaze');
    addFinish(face, 'orbit', shader => { shader.uniforms.sky = { value: 1 }; });
    const layered = shaderFor(face);
    expect(face.customProgramCacheKey()).not.toBe(key);
    expect(layered.uniforms.uDie.value).toEqual(original.uniforms.uDie.value);
    expect(layered.uniforms.sky.value).toBe(1);
    expect(layered.fragmentShader).toBe(original.fragmentShader);
    disposeBadge(coin);
  });

  it('未解锁剪影和独立设计的双面章不叠加常规刻印材质', () => {
    const locked = buildBadge(first, brand, { ...earned, unlocked: false, earnedAt: null });
    const plain = buildBadge({ ...first, back: { ...first.back, engraving: false } }, brand, earned);
    for (const badge of [locked, plain]) {
      for (const part of badge.children) expect(shaderFor(part.material).uniforms.uDie).toBeUndefined();
      disposeBadge(badge);
    }
  });
});

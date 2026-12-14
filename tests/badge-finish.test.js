import { describe, expect, it } from 'vitest';
import { ShaderLib } from 'three';
import brand from '../src/brands/claude-code/brand.js';
import badges from '../src/brands/claude-code/index.js';
import { BRANDS } from '../src/brands/index.js';
import { completionistConfig } from '../src/brands/shared/completionist.js';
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

  it('未解锁剪影和铸造动画用的素板保留原始材质', () => {
    const locked = buildBadge(first, brand, { ...earned, unlocked: false, earnedAt: null });
    const plain = buildBadge({ ...first, back: { ...first.back, engraving: false } }, brand, earned);
    for (const badge of [locked, plain]) {
      for (const part of badge.children) expect(shaderFor(part.material).uniforms.uDie).toBeUndefined();
      disposeBadge(badge);
    }
  });

  for (const { brand, badges, completionist } of BRANDS) {
    it(`${brand.id} 进度章从进场拼片到满进度均处理两面，内盘分离，金属共用且只抛光一次`, () => {
      const total = badges.length;
      for (const opts of [{ unlocked: 27, metal: 'stage', anim: true }, { unlocked: 27 }, { unlocked: total }]) {
        const { config, parts } = completionistConfig(completionist, { total, ...opts });
        const badge = buildBadge(config, brand, earned);
        const front = badge.children.slice(-config.relief.length);
        const back = badge.children.filter(o => o.userData.side === 'back');
        const disc = (meshes, relief) => meshes[relief.findIndex(r => r.pattern === 'sunburst')].material;
        const a = disc(front, config.relief);
        const b = disc(back, config.backRelief);
        expect(a).not.toBe(b);
        for (const m of [a, b]) expect(shaderFor(m).uniforms.uDie.value.z).toBeCloseTo(0.56);
        expect(badge.getObjectByName('back').userData.engraving).toBeUndefined();
        for (const side of ['face', 'back']) expect(shaderFor(badge.getObjectByName(side).material).fragmentShader).toContain('vec3 glaze');
        const rim = shaderFor(badge.getObjectByName('rim').material);
        expect(rim.uniforms.uDie.value.y).toBeCloseTo(opts.unlocked === total ? 0 : 0.945);
        expect(front[0].material).toBe(back[0].material);
        expect(shaderFor(front[0].material).fragmentShader.match(/vec3 satin =/g)).toHaveLength(1);
        if (parts) {
          expect(config.relief[parts.count].castShadow).toBe(false);
          expect(parts.lit.every(i => config.relief[i].castShadow === false)).toBe(true);
        }
        disposeBadge(badge);
      }
    });
  }
});

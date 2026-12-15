import { describe, expect, it } from 'vitest';
import { BRANDS } from '../src/brands/index.js';
import sampleClaude, { BRAND_ID } from '../src/data/mock-claude-code.js';
import { cast, destinations, mintCatalogue } from '../lab-assets/mint/catalogue.js';

describe('官网铸造、飞行特写和画廊共用藏品', () => {
  const { items, opening } = mintCatalogue([...BRANDS].reverse());
  const byKey = new Map(items.map((item) => [item.key, item]));

  it('倒置工具注册顺序后仍用初次相遇开场，日期来自对应工具的示例', async () => {
    expect(opening).toBe(byKey.get('claude-code/first-session'));
    expect(opening.brand.id).toBe(BRAND_ID);
    expect((await sampleClaude())[opening.badge.id].earnedAt).toBeTruthy();
  });

  it('六个镜头各有一枚对应工具的实物和独立落点', () => {
    expect(cast).toEqual([
      'claude-code/first-session', 'codex/first-thread', 'codex/night-owl',
      'claude-code/marathon', 'codex/programmers-day', 'claude-code/anniversary',
    ]);
    for (const key of cast) {
      const [brand, badge] = key.split('/');
      const tool = BRANDS.find((entry) => entry.brand.id === brand);
      expect(byKey.get(key)?.brand).toBe(tool.brand);
      expect(byKey.get(key)?.badge).toBe(tool.badges.find((b) => b.id === badge));
    }
    expect(new Set([...destinations.values()].map(String)).size).toBe(cast.length);
  });

  it('工具顺序不影响画廊展位和光轨配色，同名徽章各占一格', () => {
    expect(byKey.size).toBe(BRANDS.reduce((total, { badges }) => total + badges.length, 0));
    expect(items.map(({ key, trail }) => [key, trail])).toEqual(
      mintCatalogue(BRANDS).items.map(({ key, trail }) => [key, trail]),
    );
    expect(byKey.get('claude-code/night-owl').trail).toBe('#ffcc72');
    expect(byKey.get('codex/night-owl').trail).toBe('#5df3ff');
  });
});

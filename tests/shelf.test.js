// GitHub 主页图：挑哪些工具和徽章、文字、排版，以及命令行接收图片的规则。
import { afterEach, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import { parseArgs } from '../src/cli/args.js';
import { BRAND_INFO } from '../src/cli/summary.js';
import { normalizeProgress } from '../src/data/normalize.js';
import { pickShelf, shelfLabel } from '../src/data/shelf.js';
import { SHELF, overviewLayout, plateLayout, shelfInner, shelfLayout } from '../src/viewer/shelf-layout.js';
import { SHELF_PATH, createReceiver } from '../src/share/receive.js';

const { brand: cc, badges: ccBadges } = BRAND_INFO['claude-code'];
const { brand: cx, badges: cxBadges } = BRAND_INFO.codex;
const tiered = ccBadges.find((b) => b.tiers);
const plain = ccBadges.find((b) => !b.tiers && !b.hidden);
const hidden = ccBadges.find((b) => b.hidden);

const progressOf = (badges, raw) => normalizeProgress(raw, badges);
const ccProgress = progressOf(ccBadges, {
  [plain.id]: { unlocked: true, earnedAt: '2026-05-02', progress: { current: 1, target: 1 } },
  [tiered.id]: { value: tiered.tiers[2].threshold, earnedAt: '2026-06-01' },
  [hidden.id]: { unlocked: true, earnedAt: '2026-07-01', progress: { current: 1, target: 1 } },
});

describe('主页图：挑选徽章', () => {
  it('只放已解锁的，按目录顺序', () => {
    const [group] = pickShelf([{ brand: cc, badges: ccBadges, progress: ccProgress, local: true }]);
    const ids = group.items.map((it) => it.config.id);
    expect(ids).toEqual(ccBadges.filter((b) => [plain.id, tiered.id, hidden.id].includes(b.id)).map((b) => b.id));
    expect(group.items.every((it) => it.state.unlocked)).toBe(true);
  });

  it('同时带上这个工具的全部徽章和按天用量（总览板的铸币、总数和点阵要用）', () => {
    const daily = { '2026-05-02': { tokens: 10, turns: 1 } };
    const [group] = pickShelf([{ brand: cc, badges: ccBadges, progress: ccProgress, daily, local: true }]);
    expect(group.all).toHaveLength(ccBadges.length);
    expect(group.all.map((it) => it.config.id)).toEqual(ccBadges.map((b) => b.id));
    expect(group.daily).toBe(daily);
    // 没有按天用量时是空对象，不是 undefined
    expect(pickShelf([{ brand: cc, badges: ccBadges, progress: ccProgress, local: true }])[0].daily).toEqual({});
  });

  it('有本机数据时不混入示例数据；一枚没解锁的工具不放', () => {
    const none = progressOf(cxBadges, {});
    const mock = { brand: cx, badges: cxBadges, progress: progressOf(cxBadges, { [cxBadges[0].id]: { unlocked: true, progress: { current: 1, target: 1 } } }), local: false };
    expect(pickShelf([{ brand: cc, badges: ccBadges, progress: ccProgress, local: true }, mock]).map((g) => g.brand.id)).toEqual(['claude-code']);
    expect(pickShelf([{ brand: cc, badges: ccBadges, progress: ccProgress, local: true }, { brand: cx, badges: cxBadges, progress: none, local: true }]).map((g) => g.brand.id)).toEqual(['claude-code']);
    // 都没有本机数据（在线演示）：用示例数据
    expect(pickShelf([mock]).map((g) => g.brand.id)).toEqual(['codex']);
  });
});

describe('主页图：文字', () => {
  it('分级徽章写等级，普通徽章只写名字（不写日期）', () => {
    expect(shelfLabel(tiered, ccProgress[tiered.id], 'en').meta).toMatch(/^(Bronze|Silver|Gold|Platinum)$/);
    expect(shelfLabel(tiered, ccProgress[tiered.id], 'zh').meta).toContain(tiered.tiers[2].label);
    expect(shelfLabel(plain, ccProgress[plain.id], 'en')).toEqual({ title: expect.any(String), meta: '' });
    expect(JSON.stringify(shelfLabel(plain, ccProgress[plain.id], 'zh'))).not.toContain('2026');
  });
});

describe('主页图：排版', () => {
  it('总览板：各行从上到下排列，铸币那一行在板内', () => {
    const L = overviewLayout(53);
    const order = [L.head, L.summary, L.heat, L.legend, L.rule, L.caption, L.tools];
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(L.tools + SHELF.coin).toBeLessThan(L.height);
  });

  it('陈列板：每行 7 枚，最后一行不满时居中，不超出板面', () => {
    const L = plateLayout({ count: 9 });
    expect(L.items[7].y).toBeGreaterThan(L.items[6].y);
    expect(L.items[0].x).toBeCloseTo(SHELF.pad + (L.cell - L.badge) / 2);
    // 第二行两枚：左右留白一样
    const left = L.items[7].x - SHELF.pad;
    const right = SHELF.width - SHELF.pad - (L.items[8].x + L.badge);
    expect(left).toBeCloseTo(right);
    for (const it of L.items) {
      expect(it.x).toBeGreaterThanOrEqual(SHELF.pad);
      expect(it.x + L.badge).toBeLessThanOrEqual(SHELF.pad + shelfInner());
      expect(it.y + L.badge + SHELF.label).toBeLessThanOrEqual(L.height);
    }
  });

  it('高度随行数增长；落款只在最后一块板', () => {
    expect(plateLayout({ count: 7 }).height).toBeLessThan(plateLayout({ count: 8 }).height);
    const L = shelfLayout({ weeks: 53, counts: [25, 24] });
    expect(L.plates.map((p) => p.foot != null)).toEqual([false, true]);
  });

  it('整张图：总览板在上，板与板之间留缝，总高度刚好收住最后一块', () => {
    const L = shelfLayout({ weeks: 53, counts: [3, 10] });
    expect(L.width).toBe(SHELF.width);
    expect(L.plates[0].y).toBe(L.overview.height + SHELF.gap);
    expect(L.plates[1].y).toBe(L.plates[0].y + L.plates[0].height + SHELF.gap);
    expect(L.height).toBe(Math.ceil(L.plates[1].y + L.plates[1].height));
  });
});

describe('主页图：命令行接收图片', () => {
  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
  let server;
  afterEach(() => server?.close());

  async function start(opts) {
    const receiver = createReceiver(opts);
    server = createServer((req, res) => receiver.handle(req, res) || res.writeHead(404).end());
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}${SHELF_PATH}`;
    const post = (body, { nonce = receiver.nonce, type = 'image/png' } = {}) =>
      fetch(`${base}?nonce=${nonce}`, { method: 'POST', headers: { 'content-type': type }, body });
    return { receiver, post, base };
  }

  it('参数解析', () => {
    expect(parseArgs(['shelf', '--out', 'x.png', '--lang', 'zh'])).toMatchObject({ command: 'shelf', out: 'x.png', imageLang: 'zh' });
  });

  it('拒绝：GET、nonce 不对、不是 PNG、太大', async () => {
    const { post, base } = await start({ maxBytes: 1024 });
    expect((await fetch(base)).status).toBe(405);
    expect((await post(PNG, { nonce: 'wrong' })).status).toBe(403);
    expect((await post('hello', { type: 'text/plain' })).status).toBe(415);
    expect((await post(Buffer.alloc(40, 1))).status).toBe(400); // 声称是 PNG，内容不是
    expect((await post(Buffer.concat([PNG, Buffer.alloc(2048)]))).status).toBe(413);
  });

  it('收到 PNG 后由命令回复，只收一次', async () => {
    const { receiver, post } = await start();
    const first = post(PNG);
    const { png, respond } = await receiver.received;
    expect(png.equals(PNG)).toBe(true);
    respond(200, { ok: true, file: '/tmp/x.png' });
    const res = await first;
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, file: '/tmp/x.png' });
    expect((await post(PNG)).status).toBe(409);
  });

  it('深浅两张：前一张先回 202，收齐后由命令回复', async () => {
    const { receiver, base } = await start({ themes: ['dark', 'light'] });
    const post = (theme) => fetch(`${base}?nonce=${receiver.nonce}&theme=${theme}`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: PNG });
    expect((await fetch(`${base}?nonce=${receiver.nonce}&theme=sepia`, { method: 'POST', headers: { 'content-type': 'image/png' }, body: PNG })).status).toBe(400);
    expect((await post('light')).status).toBe(202);
    expect((await post('light')).status).toBe(409);
    const last = post('dark');
    const { pngs, respond } = await receiver.received;
    expect(Object.keys(pngs).sort()).toEqual(['dark', 'light']);
    respond(200, { ok: true });
    expect((await last).status).toBe(200);
  });

  it('不归它管的路径交还给页面服务', async () => {
    const { base } = await start();
    expect((await fetch(base.replace(SHELF_PATH, '/'))).status).toBe(404);
  });
});

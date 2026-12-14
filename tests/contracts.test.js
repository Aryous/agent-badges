import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRANDS, BRAND_IDS, brandById } from '../src/brands/index.js';
import { COLLECTORS } from '../src/collect/index.js';
import { BRAND_INFO } from '../src/cli/summary.js';
import { DATA_SOURCES } from '../src/data/progress.js';
import * as ccMetrics from '../src/data/claude-code-metrics.js';
import * as cxMetrics from '../src/data/codex-metrics.js';
import { addDays } from '../src/data/metrics-common.js';

// 项目约定的守护测试：文档（AGENTS.md / CONTRIBUTING.md）里写的每条约定，都在这里或别的测试里有一条对应。

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sorted = (a) => [...a].sort();
const read = (f) => readFileSync(join(root, f), 'utf8');

// 只看被 git 跟踪的文件：本机没提交的文件（例如宣传片）不影响结果，本机和 CI 看到的一样。
// 新建的文件要先 git add，这里才看得到；已删除但还没提交删除的文件跳过。
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter((f) => f && existsSync(join(root, f)));
const filesUnder = (dir) => tracked.filter((f) => f.startsWith(`${dir}/`) && /\.m?js$/.test(f));

const importsOf = (file) =>
  [
    ...read(file).matchAll(/^\s*(?:import|export)\b[^'"`]*?from\s*['"]([^'"]+)['"]/gm),
    ...read(file).matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm),
    ...read(file).matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g),
  ].map((m) => m[1]);

const withoutComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/.*$/gm, '');

describe('工具注册表只有一份', () => {
  it('BRANDS、COLLECTORS、DATA_SOURCES、BRAND_INFO 的工具 id 完全一致', () => {
    const ids = sorted(BRAND_IDS);
    expect(sorted(BRANDS.map((e) => e.brand.id))).toEqual(ids);
    expect(sorted(COLLECTORS.map((c) => c.BRAND_ID))).toEqual(ids);
    expect(sorted(Object.keys(DATA_SOURCES))).toEqual(ids);
    expect(sorted(Object.keys(BRAND_INFO))).toEqual(ids);
  });

  it('每个工具都写了发布日期', () => {
    for (const { brand } of BRANDS) expect(brand.launchDate, brand.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('每个采集模块都声明了对话轮数字段', () => {
    for (const c of COLLECTORS) expect(typeof c.TURNS_FIELD, c.BRAND_ID).toBe('string');
  });
});

describe('分层', () => {
  // 每一层能引用的层；不在表里的（app、site、project 和 src 根目录的入口）是入口层，可以引用任何层。
  const DEPS = {
    engine: ['engine'],
    brands: ['brands'],
    data: ['data', 'brands'],
    collect: ['collect', 'data', 'brands'],
    share: ['share', 'collect', 'data', 'brands'],
    cli: ['cli', 'share', 'collect', 'data', 'brands'],
    viewer: ['viewer', 'engine', 'data', 'brands'],
  };
  // 这些层在命令行里运行：只能用 Node 自带模块
  const NODE_ONLY = ['brands', 'data', 'collect', 'share', 'cli'];
  const layerOf = (file) => {
    const parts = relative('src', file).split('/');
    return parts.length > 1 ? parts[0] : 'entry';
  };

  it('每个文件只引用允许的层', () => {
    const bad = [];
    for (const file of filesUnder('src')) {
      const from = layerOf(file);
      const allowed = DEPS[from];
      for (const spec of importsOf(file)) {
        if (spec.startsWith('.')) {
          const target = relative(root, resolve(root, dirname(file), spec));
          if (!target.startsWith('src/')) continue;
          const to = layerOf(target);
          if (allowed && !allowed.includes(to)) bad.push(`${file} → ${target}`);
        } else if (NODE_ONLY.includes(from) && !spec.startsWith('node:')) {
          bad.push(`${file} → ${spec}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('页面（src/app/）不引用 src/share/：分享功能只在命令行里运行', () => {
    const bad = [];
    for (const file of filesUnder('src/app')) {
      for (const spec of importsOf(file).filter((s) => s.startsWith('.'))) {
        const target = relative(root, resolve(root, dirname(file), spec));
        if (target.startsWith('src/share/')) bad.push(`${file} → ${target}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('入口和采集层的边界', () => {
  it('src/collect/ 和 src/share/ 是纯逻辑：不输出到控制台，不引用 i18n', () => {
    const files = [...filesUnder('src/collect'), ...filesUnder('src/share')];
    const bad = files.filter((f) => /\bconsole\./.test(withoutComments(read(f))) || importsOf(f).some((s) => /i18n/.test(s)));
    expect(bad).toEqual([]);
  });

  it('bin/ 只是命令行入口：相对路径引用只指向 src/cli/', () => {
    const bad = [];
    for (const file of filesUnder('bin')) {
      for (const spec of importsOf(file).filter((s) => s.startsWith('.'))) {
        if (!relative(root, resolve(root, dirname(file), spec)).startsWith('src/cli/')) bad.push(`${file} → ${spec}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('不手写工具 id', () => {
  const ids = BRAND_IDS.join('|');
  // 工具专属的文件可以写自己的 id
  const OWN = new RegExp(`^src/(brands/(${ids})/|brands/index\\.js$|collect/(${ids})\\.js$|data/(${ids})-metrics\\.js$|data/mock-(${ids})\\.js$)`);
  const LITERAL = new RegExp(`(['"\`])(${ids})\\1`);

  it('src/、bin/、vite.config.js 里只有工具专属文件和标了 showcase 的展示文件出现工具 id', () => {
    const files = [...filesUnder('src'), ...filesUnder('bin'), 'vite.config.js'];
    const bad = files.filter((f) => !OWN.test(f) && !/\/\/ showcase\b/.test(read(f)) && LITERAL.test(withoutComments(read(f))));
    expect(bad).toEqual([]);
  });
});

describe('展示列表', () => {
  // 标了 showcase 的文件和素材脚本都必须真的有 { brand, id } 列表；格式变了正则匹配不到时，这里会报错而不是悄悄放过
  const LIST = /\{\s*brand:\s*'([a-z-]+)',\s*id:\s*'([a-z0-9-]+)'/g;
  const marked = [...filesUnder('src'), ...filesUnder('scripts')].filter((f) => /\/\/ showcase\b/.test(read(f)) || f === 'scripts/assets.mjs');

  it('标了 showcase 的文件和 scripts/assets.mjs 都至少列出一个 { brand, id }', () => {
    expect(marked).toContain('scripts/assets.mjs');
    expect(marked.filter((f) => [...read(f).matchAll(LIST)].length === 0)).toEqual([]);
  });

  it('首页示例卡片和安装、隐私插画选用的徽章都在注册表里', () => {
    const plates = new Set(BRANDS.flatMap(({ brand, badges }) => badges.map(b => brand.id + '-' + b.id)));
    for (const file of ['landing.html', 'lab-assets/mint/closing.js', 'lab-assets/mint/privacy.js']) {
      const picks = [...read(file).matchAll(/plates\/([a-z0-9-]+)\.webp/g)].map(([, name]) => name);
      expect(picks.length, file).toBeGreaterThan(0);
      expect(picks.filter(name => !plates.has(name)), file).toEqual([]);
    }
  });

  it('网站和素材脚本里挑出来展示的徽章都存在', () => {
    const missing = [];
    for (const f of [...filesUnder('src'), ...filesUnder('scripts')]) {
      if (!/\/\/ showcase\b/.test(read(f)) && !f.startsWith('scripts/')) continue;
      for (const [, brand, id] of read(f).matchAll(LIST)) {
        if (!brandById(brand)?.badges.some((b) => b.id === id)) missing.push(`${f}: ${brand}/${id}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

const METRICS = { 'claude-code': ccMetrics, codex: cxMetrics };
const TODAY = '2026-10-21';

// 一天的基础记录：让这一天算「有活动」，其余字段为 0
const baseDay = (brandId, extra) => ({
  ...(brandId === 'codex' ? { threads: 1, turns: 1, patches: 0 } : { sessions: 1, humanTurns: 1, toolCalls: 0 }),
  tokens: 1,
  hours: Array(24).fill(0),
  models: [],
  mcp: [],
  longestSessionMin: 0,
  ...extra,
});
const names = (n) => Array.from({ length: n }, (_, i) => `x${i}`);

// 「有数字门槛的一次性徽章」在账本里对应的字段：给出数值 n，造出刚好是 n 的账本。
// 新增这类徽章时在这里补一条，否则下面的测试会提醒。
const FIXTURES = {
  'productive-day': (b, n) => ({ '2026-03-02': baseDay(b, b === 'codex' ? { threads: n } : { sessions: n }) }),
  multitasker: (b, n) => ({ '2026-03-02': baseDay(b, { maxParallel: n }) }),
  'subagent-commander': (b, n) => ({ '2026-03-02': baseDay(b, { maxParallelAgents: n }) }),
  'bash-maniac': (b, n) => ({ '2026-03-02': baseDay(b, { bashCalls: n }) }),
  'skill-master': (b, n) => ({ '2026-03-02': baseDay(b, { skillCalls: n }) }),
  connector: (b, n) => ({ '2026-03-02': baseDay(b, { mcp: names(n) }) }),
  'model-collector': (b, n) => ({ '2026-03-02': baseDay(b, { models: names(n) }) }),
  compactor: (b, n) => ({ '2026-03-02': baseDay(b, { compactions: n }) }),
  marathon: (b, n) => ({ '2026-03-02': baseDay(b, { longestSessionMin: n * 60 }) }),
  'seven-day-streak': (b, n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays('2026-03-02', i), baseDay(b)])),
};

const isCounted = (badge) => !badge.tiers && badge.criteria.target > 1 && !badge.criteria.dynamic;

describe('每枚徽章都有统计规则', () => {
  for (const { brand, badges } of BRANDS) {
    it(`${brand.id}：RULES 的 key 和徽章 id 一一对应`, () => {
      expect(sorted(Object.keys(METRICS[brand.id].RULES))).toEqual(sorted(badges.map((b) => b.id)));
    });
    it(`${brand.id}：空账本也能算出每枚徽章的进度`, () => {
      const out = METRICS[brand.id].computeProgress({ days: {} }, badges, TODAY);
      expect(sorted(Object.keys(out))).toEqual(sorted(badges.map((b) => b.id)));
    });
  }
});

describe('门槛只写在配置里', () => {
  for (const { brand, badges } of BRANDS) {
    const { computeProgress } = METRICS[brand.id];
    const unlockedAt = (badge, n) => computeProgress({ days: FIXTURES[badge.id](brand.id, n) }, [badge], TODAY)[badge.id].unlocked;

    for (const badge of badges.filter(isCounted)) {
      it(`${brand.id}/${badge.id}：达到配置的门槛才解锁，改门槛规则跟着变`, () => {
        expect(FIXTURES[badge.id], `tests/contracts.test.js 的 FIXTURES 缺 ${badge.id}`).toBeTypeOf('function');
        const t = badge.criteria.target;
        expect(unlockedAt(badge, t)).toBe(true);
        expect(unlockedAt(badge, t - 1)).toBe(false);
        const moved = { ...badge, criteria: { ...badge.criteria, target: t + 2 } };
        expect(unlockedAt(moved, t + 1)).toBe(false);
        expect(unlockedAt(moved, t + 2)).toBe(true);
        expect(computeProgress({ days: FIXTURES[badge.id](brand.id, t) }, [badge], TODAY)[badge.id].progress.target).toBe(t);
      });

      it(`${brand.id}/${badge.id}：中英文说明里写的是配置的门槛`, () => {
        // 数字两侧不能再连着数字：5 不能靠「50」蒙混过关
        const t = new RegExp(`(?<!\\d)${badge.criteria.target}(?!\\d)`);
        expect(badge.description).toMatch(t);
        expect(badge.en.description).toMatch(t);
      });
    }
  }

  // anniversary 的 target 是 1，isCounted 会跳过它；这里单独证明规则读的是 criteria.target（年数）
  for (const { brand, badges } of BRANDS) {
    it(`${brand.id}/anniversary：target 是年数，改成 2 要满 730 天才解锁`, () => {
      const badge = badges.find((b) => b.id === 'anniversary');
      const two = { ...badge, criteria: { ...badge.criteria, target: 2 } };
      const first = '2024-03-02';
      const days = { [first]: baseDay(brand.id) };
      const at = (n) => METRICS[brand.id].computeProgress({ days }, [two], addDays(first, n))[badge.id].unlocked;
      expect(at(365)).toBe(false);
      expect(at(729)).toBe(false);
      expect(at(730)).toBe(true);
    });
  }

  it('criteria 只有 target、unit、dynamic；分级徽章不写 criteria', () => {
    for (const { badges } of BRANDS) {
      for (const b of badges) {
        if (b.tiers) expect(b.criteria, b.id).toBeUndefined();
        else expect(Object.keys(b.criteria).filter((k) => !['target', 'unit', 'dynamic'].includes(k)), b.id).toEqual([]);
      }
    }
  });
});

describe('分级徽章的规则读的是配置里的 tiers', () => {
  // 每个分级徽章用到的字段都给一个远超第一级门槛的值，连续 30 天（连续天数徽章的第一级是 30 天）。
  // 目前所有分级徽章（sessions/threads/tokens/tool-calls/web-research/file-edits/patches/active-hours/dispatches/streak-days）
  // 都能由这份账本解锁；新增的分级徽章若解锁不了，下面第一个断言会报错，需要在这里补字段。
  const RICH = { sessions: 1e8, threads: 1e8, tokens: 1e8, toolCalls: 1e8, webCalls: 1e8, editCalls: 1e8, patches: 1e8, dispatches: 1e8, activeMin: 1e8 };
  const richLedger = (brandId) => ({ days: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [addDays('2026-03-02', i), baseDay(brandId, RICH)])) });

  for (const { brand, badges } of BRANDS) {
    const { computeProgress } = METRICS[brand.id];
    for (const badge of badges.filter((b) => b.tiers)) {
      it(`${brand.id}/${badge.id}：每一级门槛放大 1e12 倍后不再达成`, () => {
        const ledger = richLedger(brand.id);
        expect(computeProgress(ledger, [badge], TODAY)[badge.id].earnedAt, '未放大时第一级必须已达成，否则这条测试什么也没证明').toMatch(/^\d{4}-\d{2}-\d{2}$/);
        const scaled = { ...badge, tiers: badge.tiers.map((t) => ({ ...t, threshold: t.threshold * 1e12 })) };
        expect(computeProgress(ledger, [scaled], TODAY)[badge.id].earnedAt).toBeNull();
      });
    }
  }
});

describe('徽章画成图片只有一个入口', () => {
  it('只有 viewer/badge-renderer.js 和导出面板直接调 renderBadgePNG', () => {
    const users = [...filesUnder('src'), ...filesUnder('tools')].filter((f) => f !== 'src/viewer/snapshot.js' && /\brenderBadgePNG\b/.test(withoutComments(read(f))));
    expect(sorted(users)).toEqual(['src/app/export-panel.js', 'src/viewer/badge-renderer.js']);
  });
});

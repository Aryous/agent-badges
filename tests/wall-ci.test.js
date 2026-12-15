import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const root = fileURLToPath(new URL('../', import.meta.url));
const ci = readFileSync(root + '.github/workflows/ci.yml', 'utf8').split('\n  browser:')[1];
const run = readFileSync(root + 'scripts/shoot.mjs', 'utf8');

it('浏览器矩阵覆盖本机所有分组且每组只跑一次，官网和主页图仍各自验证', () => {
  const groups = run.match(/const suites = \{ ([\w, ]+) \}/)[1].split(', ');
  const matrix = ci.match(/suite: \[([^\]]+)\]/)[1].split(', ');
  expect(groups).toEqual(['desktop', 'collection', 'mobile', 'variants']);
  expect(matrix.sort()).toEqual([...groups, 'shelf', 'site'].sort());
  expect(ci).toContain("if: matrix.suite != 'site' && matrix.suite != 'shelf'");
  expect(ci).toContain('WALL_SUITE: ${{ matrix.suite }}');
  expect(ci).toContain('npm run check:browser -- http://localhost:5199/ screenshots "$WALL_SUITE"');
});

it('拼错分组时直接报错，不能漏掉检查或误跑全套', () => {
  const result = spawnSync(process.execPath, ['scripts/shoot.mjs', 'http://localhost:5199/', 'screenshots', 'typo'], { cwd: root, encoding: 'utf8' });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('未知徽章墙分组 typo');
});

// 校验交给 Actions 的真实流程。发布片段在隔离上下文中运行，只提供合成的 tar 包及 npm 响应。
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const workflow = (name) => readFileSync(new URL(`../.github/workflows/${name}.yml`, import.meta.url), 'utf8');
const ci = workflow('ci');
const release = workflow('release');
const pages = workflow('pages');
const program = release.match(/node <<'NODE'\r?\n([\s\S]+?)\r?\n +NODE/)[1];
const digest = 'sha512-' + createHash('sha512').update('verified').digest('base64');
const found = { status: 0, stdout: JSON.stringify(digest) };
const missing = { status: 1, stdout: '{"error":{"code":"E404"}}' };
const different = { status: 0, stdout: '"sha512-other"' };

async function simulate(responses, calls, archive = 'verified', tag = 'v1.0.0') {
  const fake = {
    'node:crypto': { createHash },
    'node:fs': { readFileSync: () => archive },
    'node:child_process': {
      execFileSync(command, args) {
        if (command === 'tar') return JSON.stringify({ name: 'agent-badges', version: '1.0.0' });
        calls.push([command, ...args]);
      },
      spawnSync(command, args) {
        calls.push([command, ...args]);
        return responses.shift();
      },
    },
  };
  await runInNewContext(program, {
    require: (id) => fake[id],
    process: { env: { RUNNER_TEMP: '/tmp', EXPECTED_INTEGRITY: digest, GITHUB_REF_NAME: tag } },
    setTimeout: (callback) => callback(),
  });
}

describe('发布流程', () => {
  it('候选分支与发布走同一套检查，发布和手动补发都必须有匹配的版本标签', () => {
    expect(ci).toContain('branches: [main, codex/yearbook-production]');
    expect(ci).toContain('workflow_call:');
    for (const command of ['test', 'run build', 'run check:browser', 'run check:year', 'run check:shelf', 'run build:site', 'run check:site']) {
      expect(ci).toContain('npm ' + command);
    }
    expect(release).toContain("tags: ['v*']");
    expect(release).toContain('workflow_dispatch:');
    expect(release).toContain('"$GITHUB_REF_TYPE" != tag || "$GITHUB_REF_NAME" != "v$VERSION"');
    expect(release).toMatch(/ci:\s+needs: tag\s+uses: \.\/\.github\/workflows\/ci.yml/);
    expect(release).toMatch(/publish:\s+needs: ci/);
    expect(release.split('  publish:')[0]).not.toContain('id-token: write');
    expect(release.split('  publish:')[1]).toContain('id-token: write');
    expect(ci).not.toContain('id-token: write');
  });

  it('只打一次包，六个平台组合离线装包和最终发布都使用同一产物与摘要', () => {
    expect(ci.match(/npm pack\b/g)).toHaveLength(1);
    expect(ci).toContain('[ubuntu-latest, macos-latest, windows-latest]');
    expect(ci).toContain("['22.15.0', '24']");
    expect(ci).toContain('npm run check:pack -- "${{ runner.temp }}/agent-badges.tgz"');
    expect(ci).toContain('artifact-ids: ${{ needs.package.outputs.artifact_id }}');
    expect(ci).toContain('EXPECTED_INTEGRITY: ${{ needs.package.outputs.integrity }}');
    expect(release).toContain('artifact-ids: ${{ needs.ci.outputs.artifact_id }}');
    expect(release).toContain('EXPECTED_INTEGRITY: ${{ needs.ci.outputs.integrity }}');
    expect(release).not.toMatch(/npm (?:pack|run build|run check:pack)/);
    expect(pages).toMatch(/npm run build:site[\s\S]+npm run check:site[\s\S]+actions\/upload-pages-artifact/);
  });

  it('三种浏览器使用已验收包内的入口和模板', () => {
    const job = ci.split('\n  yearbook:')[1].split('\n  browser:')[0];
    expect(job).toContain('browser: [chrome, firefox, webkit]');
    expect(job).toContain('artifact-ids: ${{ needs.package.outputs.artifact_id }}');
    expect(job).toContain('TRACES_PACKAGE: ${{ runner.temp }}/package');
    expect(job).toMatch(/test "\$EXPECTED_INTEGRITY"[\s\S]+tar -xzf[\s\S]+npm run check:year/);
  });

  it('本机验包摘要不符或版本与标签不符时，不查询 npm', async () => {
    const calls = [];
    await expect(simulate([], calls, 'changed')).rejects.toThrow('摘要不匹配');
    await expect(simulate([], calls, 'verified', 'v1.0.1')).rejects.toThrow('标签不匹配');
    expect(calls).toEqual([]);
  });

  it('相同版本同一摘要幂等，摘要不同则阻断', async () => {
    const calls = [];
    await simulate([found], calls);
    await expect(simulate([different], calls)).rejects.toThrow('与验收包不一致');
    expect(calls.map((c) => c[1])).toEqual(['view', 'view']);
  });

  it('仅明确 E404 可继续，发布保留来源证明，再从 npm 核对摘要', async () => {
    const calls = [];
    await simulate([missing, missing, found], calls);
    expect(calls.map((c) => c[1])).toEqual(['view', 'publish', 'view', 'view']);
    expect(calls[1]).toEqual(['npm', 'publish', '/tmp/agent-badges.tgz', '--ignore-scripts', '--provenance']);
    await expect(simulate([missing, different], [])).rejects.toThrow('与验收包不一致');
    await expect(simulate(Array(7).fill(missing), [])).rejects.toThrow('发布后未查到');
  });

  it('鉴权、网络和格式错误全部停止发布', async () => {
    for (const result of [
      { status: 1, stdout: '{"error":{"code":"E401"}}' },
      { status: 1, stdout: 'ETIMEDOUT' },
      { status: 0, stdout: '' },
      { error: new Error('spawn failed') },
    ]) {
      const calls = [];
      await expect(simulate([result], calls)).rejects.toThrow();
      expect(calls.map((c) => c[1])).toEqual(['view']);
    }
  });
});

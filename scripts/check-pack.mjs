// 打包自检：npm pack → 装进临时目录 → 真跑一次 CLI。
// 防止 package.json 的 files 漏掉某个被 CLI 用到的文件（本机开发时不会发现）。
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'agent-badges-pack-'));
try {
  const tgz = execFileSync('npm', ['pack', '--silent', '--pack-destination', dir], { encoding: 'utf8' }).trim().split('\n').at(-1);
  writeFileSync(join(dir, 'package.json'), '{"name":"pack-check","private":true}');
  execFileSync('npm', ['install', '--silent', '--no-audit', '--no-fund', resolve(dir, tgz)], { cwd: dir, stdio: 'inherit' });
  const bin = join(dir, 'node_modules', '.bin', 'agent-badges');
  // 指向空目录：不读本机任何记录，只验证所有模块都能加载、流程能走完
  const empty = join(dir, 'empty');
  mkdirSync(join(empty, 'claude', 'projects'), { recursive: true });
  const env = { ...process.env, CLAUDE_CONFIG_DIR: join(empty, 'claude'), CODEX_HOME: join(empty, 'codex'), AGENT_BADGES_HOME: join(dir, 'home'), LANG: 'en_US.UTF-8' };
  console.log(execFileSync(bin, ['--version'], { env, encoding: 'utf8' }).trim());
  const out = JSON.parse(execFileSync(bin, ['collect', '--json'], { env, encoding: 'utf8' }));
  execFileSync(bin, ['export', join(dir, 'out')], { env });
  // 再放一条最小的 Claude Code 会话记录：采集要真的读到数据（主页图要浏览器，在 check:shelf 里检查）
  const proj = join(empty, 'claude', 'projects', 'p');
  mkdirSync(proj, { recursive: true });
  writeFileSync(join(proj, 's.jsonl'), JSON.stringify({ type: 'user', sessionId: 's', timestamp: new Date().toISOString(), message: { content: 'DO_NOT_INCLUDE_THIS_PROMPT' } }) + '\n');
  const withData = JSON.parse(execFileSync(bin, ['collect', '--json'], { env, encoding: 'utf8' }));
  if (!withData.brands.some((b) => b.id === 'claude-code')) throw new Error('采集没有读到 Claude Code 的会话记录');
  // 从真正安装的包生成两种画册，捕获漏发模板、缺依赖和误入原文。
  for (const flag of ['--sample', '--from-ledger']) {
    const file = join(dir, flag.slice(2) + '.html');
    execFileSync(bin, ['year', flag, '--no-open', '--out', file], { env });
    const html = readFileSync(file, 'utf8');
    if (!html.includes('window.__TRACES__ = ') || html.includes('DO_NOT_INCLUDE_THIS_PROMPT'))
      throw new Error('年度画册缺少数据或含有对话原文');
  }
  console.log(`pack OK: collect → ${out.brands.length} brand(s), year → sample + ledger, export → out/index.html, collect with a session → ${withData.brands.length} brand(s)`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

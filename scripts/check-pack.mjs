// 传入候选包时直接验收，开发时省略路径则按常规执行 prepack。
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const windows = process.platform === 'win32';
function npm(args, options) {
  // Windows 的 npm.cmd 不能直接交给 execFileSync。用当前 npm 的 JS 入口，路径保持独立参数。
  const cli = process.env.npm_execpath || (windows && join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'));
  return cli ? execFileSync(process.execPath, [cli, ...args], options) : execFileSync('npm', args, options);
}

if (process.argv.length > 3 || (process.argv.length === 3 && !process.argv[2].endsWith('.tgz'))) {
  throw new Error('npm run check:pack -- <path.tgz>');
}
const dir = mkdtempSync(join(tmpdir(), 'agent-badges-pack-'));
try {
  const tgz = process.argv[2]
    ? resolve(process.argv[2])
    : resolve(dir, npm(['pack', '--offline', '--cache', join(dir, 'cache'), '--silent', '--pack-destination', dir], { encoding: 'utf8' }).trim().split('\n').at(-1));
  const integrity = 'sha512-' + createHash('sha512').update(readFileSync(tgz)).digest('base64');
  if ('EXPECTED_INTEGRITY' in process.env && integrity !== process.env.EXPECTED_INTEGRITY) throw new Error('安装包摘要不符');
  console.log(integrity);

  writeFileSync(join(dir, 'package.json'), '{"name":"pack-check","private":true}');
  npm(['install', '--offline', '--cache', join(dir, 'install-cache'), '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock', tgz], { cwd: dir, stdio: 'inherit' });
  const installed = JSON.parse(readFileSync(join(dir, 'node_modules', 'agent-badges', 'package.json')));
  const source = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  if (installed.name !== source.name || installed.version !== source.version || Object.keys(installed.dependencies ?? {}).length) {
    throw new Error('安装包的名称、版本或运行时依赖不符合预期');
  }

  // 命令只访问临时目录。Windows 也必须走 npm 生成的真实启动脚本，参数均为下方固定字面量。
  const empty = join(dir, 'empty');
  const proj = join(empty, 'claude', 'projects', 'p');
  mkdirSync(proj, { recursive: true });
  const env = { ...process.env, CLAUDE_CONFIG_DIR: join(empty, 'claude'), CODEX_HOME: join(empty, 'codex'), AGENT_BADGES_HOME: join(dir, 'home'), LANG: 'en_US.UTF-8' };
  function run(...args) {
    const opts = { cwd: dir, env, encoding: 'utf8' };
    return windows
      ? execFileSync(process.env.ComSpec || 'cmd.exe', ['/d', '/c', '.\\node_modules\\.bin\\agent-badges.cmd', ...args], opts)
      : execFileSync(join(dir, 'node_modules', '.bin', 'agent-badges'), args, opts);
  }
  if (run('--version').trim() !== installed.version) throw new Error('安装后的命令版本不符');
  const emptyResult = JSON.parse(run('collect', '--json'));
  run('export', 'out');
  if (!readFileSync(join(dir, 'out/index.html'), 'utf8').includes('<html')) throw new Error('徽章墙导出失败');

  writeFileSync(join(proj, 's.jsonl'), JSON.stringify({
    type: 'user', sessionId: 's', timestamp: '2025-10-10T12:00:00Z', message: { content: 'DO_NOT_INCLUDE_THIS_PROMPT' },
  }) + '\n');
  function year(file, ...args) {
    run('year', ...args, '--no-open', '--out', file);
    const html = readFileSync(join(dir, file), 'utf8');
    const payload = html.match(/window\.__TRACES__ = (.+?);<\/script>/)?.[1];
    if (!payload || html.includes('DO_NOT_INCLUDE_THIS_PROMPT')) throw new Error('年度画册缺少数据或含有对话原文');
    return JSON.parse(payload);
  }
  const scan = year('我的 画册/留痕 2025.html', '2025', '--lang', 'zh');
  if (scan.book?.year !== 2025 || scan.lang !== 'zh') throw new Error('扫描生成年册失败');
  const withData = JSON.parse(run('collect', '--json'));
  if (!withData.brands.some((b) => b.id === 'claude-code')) throw new Error('采集没有读到 Claude Code 的会话记录');
  const ledger = year('ledger.html', '--from-ledger');
  if (JSON.stringify(scan.book) !== JSON.stringify(ledger.book)) throw new Error('账本与扫描的年度事实不一致');
  if (!year('sample.html', '--sample').sample) throw new Error('示例年册缺失');
  console.log(`pack OK: v${installed.version}, collect → ${emptyResult.brands.length} brand(s), year → scan + ledger + sample, export → out/index.html`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

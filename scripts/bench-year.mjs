// 年册命令的可复现离线基准。先运行 npm run build，再运行 node scripts/bench-year.mjs。
// 每个样本分五轮启动独立 Node 进程。冷扫描指无应用缓存，不清理操作系统的文件缓存。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zstdCompressSync } from 'node:zlib';

const bin = fileURLToPath(new URL('../bin/agent-badges.mjs', import.meta.url));
assert(existsSync(new URL('../dist/year.html', import.meta.url)), '请先运行 npm run build');
const rounds = 5;
const year = '2024';
const sentinel = 'PRIVATE-BENCH-DATA-';
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
// 峰值由实际执行 CLI 的进程报告。计时范围从进程创建到正常退出，含模板读取与成品写入。
const memoryProbe = 'data:text/javascript,' + encodeURIComponent(
  'process.on("exit", () => console.log("PEAK_RSS_KIB=" + process.resourceUsage().maxRSS))',
);

function run(env, ...args) {
  const start = performance.now();
  const out = execFileSync(process.execPath, ['--import', memoryProbe, bin, ...args], { env, encoding: 'utf8' });
  const ms = performance.now() - start;
  const rss = Number(out.match(/PEAK_RSS_KIB=(\d+)/)?.[1]);
  assert(Number.isFinite(rss) && rss > 0, '无法获取内存峰值');
  return { ms: Math.round(ms), peakKiB: rss };
}

// 两款工具等量分布，每个文件 48 轮，四分之一的 Codex 会话使用压缩格式。
function addSession(env, n) {
  const cc = [], cx = [];
  const at = minute => new Date(Date.UTC(2024, 0, (n * 37) % 365 + 1, 7 + n % 12, minute)).toISOString();
  cx.push({ type: 'session_meta', timestamp: at(0), payload: { source: 'cli' } });
  for (let i = 0; i < 48; i++) {
    const id = `${sentinel}${n}-${i}`;
    const timestamp = at(i);
    const usage = { input_tokens: 100 + n, output_tokens: i + 1 };
    const body = id + 'x'.repeat(1450);
    cc.push({ type: 'user', timestamp, sessionId: String(n), message: { content: body } });
    cc.push({ type: 'assistant', timestamp, sessionId: String(n), message: { id, model: 'claude-opus', usage } });
    cx.push({ type: 'event_msg', timestamp, payload: { type: 'task_started' } });
    cx.push({ type: 'response_item', timestamp, payload: { type: 'function_call_output', output: body } });
    cx.push({ type: 'token_usage_record', timestamp, payload: { response_id: id, usage } });
  }
  const jsonl = rows => Buffer.from(rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  const a = jsonl(cc), b = jsonl(cx);
  const compressed = n % 4 === 0;
  const file = compressed ? zstdCompressSync(b) : b;
  writeFileSync(join(env.CLAUDE_CONFIG_DIR, 'projects', 'test', n + '.jsonl'), a);
  writeFileSync(join(env.CODEX_HOME, 'sessions', 'rollout-' + n + (compressed ? '.jsonl.zst' : '.jsonl')), file);
  return { bytes: a.length + file.length, decoded: a.length + b.length };
}

function benchmark(root, scale) {
  const base = join(root, scale + 'x');
  const env = {
    ...process.env, LANG: 'en_US.UTF-8', TZ: 'UTC',
    AGENT_BADGES_HOME: join(base, 'home'),
    CLAUDE_CONFIG_DIR: join(base, 'claude'),
    CODEX_HOME: join(base, 'codex'),
  };
  mkdirSync(join(env.CLAUDE_CONFIG_DIR, 'projects', 'test'), { recursive: true });
  mkdirSync(join(env.CODEX_HOME, 'sessions'), { recursive: true });
  const sessions = 64 * scale;
  let diskBytes = 0, decodedBytes = 0;
  for (let n = 0; n < sessions; n++) {
    const { bytes, decoded } = addSession(env, n);
    diskBytes += bytes;
    decodedBytes += decoded;
  }
  const timings = {};
  let expected, htmlBytes;
  for (const [mode, budgetMs] of [['cold', 60000], ['cached', 5000], ['ledger', 2000]]) {
    // year 不会创建采集缓存。先通过普通 collect 填充一次，随后两种模式读取相同记录。
    if (mode === 'cached') {
      run(env, 'collect', '--json');
      // 仅让一个文件失效，每次增量都要重新解析它，而总量与冷扫描一致。
      appendFileSync(join(env.CODEX_HOME, 'sessions', 'rollout-1.jsonl'), '\n');
    }
    const samples = [];
    for (let i = 0; i < rounds; i++) {
      const path = join(base, `${mode}-${i}.html`);
      samples.push(run(env, 'year', year, '--no-open', '--out', path, ...(mode === 'ledger' ? ['--from-ledger'] : [])));
      if (mode === 'cold') assert(!existsSync(env.AGENT_BADGES_HOME), '冷扫描写入了本地账本或缓存');
      const html = readFileSync(path);
      assert(html.length <= 3_000_000, '年册超过 3 MB');
      assert(!html.includes(sentinel) && !html.includes(root), '成品中含有私密数据');
      const digest = sha(html);
      if (!expected) {
        const payload = JSON.parse(html.toString().match(/window\.__TRACES__ = (.*?);<\/script>/)[1]);
        assert.equal(Object.keys(payload.book.tools).length, 2);
        for (const tool of Object.values(payload.book.tools)) {
          const turns = Object.values(tool.daily).reduce((sum, pair) => sum + pair[1], 0);
          assert.equal(turns, sessions * 48, '合成样本的总轮次不符');
        }
        expected = digest;
      }
      assert.equal(digest, expected, '不同读取模式生成的年册不同');
      htmlBytes = html.length;
    }
    const medianMs = median(samples.map(t => t.ms));
    timings[mode] = { medianMs, budgetMs, peakKiB: Math.max(...samples.map(t => t.peakKiB)), samples };
    if (medianMs > budgetMs) process.exitCode = 1;
  }
  return { scale, sessionsPerTool: sessions, diskBytes, decodedBytes, htmlBytes, timings };
}

const root = mkdtempSync(join(tmpdir(), 'agent-badges-bench-'));
try {
  const device = { cpu: cpus()[0]?.model, platform: process.platform, arch: process.arch, node: process.version };
  console.log(JSON.stringify({ device, rounds, results: [1, 10].map(scale => benchmark(root, scale)) }, null, 2));
} finally {
  rmSync(root, { recursive: true, force: true });
}

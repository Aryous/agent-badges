import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from '../src/cli/args.js';
import { lang } from '../src/cli/i18n.js';
import { main } from '../src/cli/main.js';
import { openBrowser } from '../src/cli/server.js';
import { yearbookHtml } from '../src/cli/commands/year.js';

// 只替换页面模板和打开浏览器两个边界。未构建时也能用假数据走完整的命令分派与采集。
vi.mock('../src/cli/server.js', () => ({ openBrowser: vi.fn() }));
vi.mock('../src/cli/paths.js', async (original) => ({
  ...await original(),
  get YEAR() { return join(process.env.AGENT_BADGES_HOME, 'template.html'); },
}));

const template = '<!doctype html><head><meta charset="utf-8"><script>boot()</script></head>';
const payload = (file) => JSON.parse(readFileSync(file, 'utf8').match(/window\.__TRACES__ = (.*?);<\/script>/)[1]);
let root, home, books, claude;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'yearbook-'));
  home = join(root, 'home');
  books = join(home, 'yearbooks');
  claude = join(root, 'claude');
  mkdirSync(home);
  writeFileSync(join(home, 'template.html'), template);
  vi.stubEnv('AGENT_BADGES_HOME', home);
  vi.stubEnv('CLAUDE_CONFIG_DIR', claude);
  vi.stubEnv('CODEX_HOME', join(root, 'absent'));
  vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  rmSync(root, { recursive: true, force: true });
});

describe('年度画册命令', () => {
  it('识别年份与独立入口，拒绝错误年份、缺值和相互冲突的读取范围', () => {
    expect(parseArgs(['year', '--from-ledger', '2024', '--out', 'a.html', '--lang', 'en', '--no-open']))
      .toMatchObject({ command: 'year', year: 2024, fromLedger: true, out: 'a.html', outLang: 'en', open: false });
    for (const args of [
      'year 20', 'year 2025 2026', 'year 2025 --sample', 'year --sample --from-ledger',
      'year --out --sample', 'year --out a.png', 'year --sample --brand codex',
      'collect --sample', 'publish --from-ledger', 'year --json', 'year publish',
    ]) expect(() => parseArgs(args.split(' ')), args).toThrow();
  });

  it('在字符集声明与启动脚本之间插入转义后的数据', () => {
    const html = yearbookHtml(template, { s: '</script>$&' });
    expect(html).toContain('charset="utf-8">\n<script>window.__TRACES__ = {"s":"\\u003c/script>$&"};</script><script>boot()');
    expect(() => yearbookHtml('<body></body>', {})).toThrow();
  });

  it('指定示例时即便有损坏的账本也不采集，文件名与私人年册分开', async () => {
    mkdirSync(claude);
    writeFileSync(join(claude, 'stats-cache.json'), '{');
    writeFileSync(join(home, 'codex.ledger.json'), '{');
    await main(['year', '--sample', '--no-open']);
    expect(payload(join(books, 'traces-2026-sample.html'))).toEqual({ sample: true, lang });
    expect(openBrowser).not.toHaveBeenCalled();
  });

  it('仅读账本时跳过采集，只嵌入指定年度，按需打开带中文、空格的离线文件', async () => {
    mkdirSync(claude);
    writeFileSync(join(claude, 'stats-cache.json'), '{');
    const ledger = join(home, 'codex.ledger.json');
    const original = JSON.stringify({ days: { '2024-02-29': { turns: 2, tokens: 32 }, '2025-06-12': { turns: 3 } } });
    writeFileSync(ledger, original);
    const file = join(root, '留痕 2024', '年度画册.html');
    await main(['year', '2024', '--from-ledger', '--lang', 'zh', '--out', file]);
    expect(readFileSync(ledger, 'utf8')).toBe(original);
    expect(payload(file)).toMatchObject({ book: { year: 2024, tools: { codex: { daily: { '2024-02-29': [32, 2] } } } }, lang: 'zh' });
    expect(readFileSync(file, 'utf8')).not.toContain('2025-06-12');
    expect(openBrowser).toHaveBeenCalledWith(pathToFileURL(file).href);
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o077).toBe(0);
    await expect(main(['year', '--sample', '--out', file])).rejects.toThrow();
    expect(payload(file).book.year).toBe(2024);
    expect(readdirSync(join(root, '留痕 2024'))).toEqual(['年度画册.html']);
  });

  it('默认采集并保存最近有记录的年份，重复生成不覆盖，也不带出原话、目录名和身份', async () => {
    const secret = 'LEAK-12345';
    const dir = join(claude, 'projects', secret);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 's.jsonl'), JSON.stringify({
      type: 'user', sessionId: 's', timestamp: new Date('2025-06-15T09:30:00').toISOString(), message: { content: secret },
    }));
    writeFileSync(join(home, 'identity.json'), JSON.stringify({ consent: true, login: secret }));
    await main(['year', '--no-open']);
    await main(['year', '--no-open']);
    expect(readdirSync(books).sort()).toEqual(['traces-2025-2.html', 'traces-2025.html']);
    expect(readdirSync(home).sort()).toEqual(['identity.json', 'template.html', 'yearbooks']);
    const file = join(books, 'traces-2025.html');
    expect(payload(file).book.tools['claude-code'].daily).toEqual({ '2025-06-15': [0, 1] });
    for (const text of [secret, root, '__AGENT_BADGES_IDENTITY__']) expect(readFileSync(file, 'utf8')).not.toContain(text);
  });

  it('用实时会话更新年册，保留已有账本、备份、进度与缓存，下一次正常采集仍能报告新章', async () => {
    const dir = join(claude, 'projects', 'p');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 's.jsonl'), JSON.stringify({
      type: 'user', sessionId: 's', timestamp: new Date('2025-06-15T09:30:00').toISOString(), message: { content: 'hi' },
    }));
    const ledger = '{"days":{"2024-12-01":{"humanTurns":1}}}';
    const keep = { 'claude-code.ledger.json': ledger, 'claude-code.ledger.json.bak': '{}', 'claude-code.json': '{"progress":{}}' };
    for (const [name, contents] of Object.entries(keep)) writeFileSync(join(home, name), contents);
    await main(['year', '2025', '--no-open']);
    expect(payload(join(books, 'traces-2025.html')).book.tools['claude-code'].daily).toEqual({ '2025-06-15': [0, 1] });
    for (const [name, contents] of Object.entries(keep)) expect(readFileSync(join(home, name), 'utf8')).toBe(contents);
    expect(existsSync(join(home, 'cache'))).toBe(false);
  });

  it('无数据时仅提示示例，采集失败不写残缺的年册', async () => {
    await expect(main(['year'])).rejects.toThrow('year --sample');
    mkdirSync(claude);
    writeFileSync(join(claude, 'stats-cache.json'), '{');
    writeFileSync(join(home, 'codex.ledger.json'), JSON.stringify({ days: { '2025-01-01': { turns: 1 } } }));
    await expect(main(['year'])).rejects.toThrow('claude-code');
    expect(existsSync(books)).toBe(false);
    expect(openBrowser).not.toHaveBeenCalled();
  });
});

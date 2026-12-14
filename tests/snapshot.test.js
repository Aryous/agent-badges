// 全部使用合成记录验证快照边界。测试从不依赖本机的安装、时区和历史。
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { zstdCompressSync } from 'node:zlib';
import { collectAll, commitSnapshot, readSnapshot } from '../src/collect/index.js';
import { CorruptLedgerError } from '../src/collect/common.js';

let root, home, env, cc, cx;
const secret = 'private-session-id-and-raw-prompt';
const date = '2025-12-31';
const timestamp = new Date(date + 'T12:00:00').toISOString();
const meta = { type: 'session_meta', timestamp, payload: { source: 'cli' } };
const task = { type: 'event_msg', timestamp, payload: { type: 'task_started' } };
const usage = { type: 'token_usage_record', timestamp, payload: { response_id: secret, usage: { input_tokens: 100 } } };
const user = { type: 'user', sessionId: secret, timestamp, message: { content: secret } };
const rows = (...records) => records.map(r => JSON.stringify(r)).join('\n');
const filesAt = dir => readdirSync(dir, { recursive: true }).flatMap(name => {
  const path = join(dir, name);
  const stat = statSync(path);
  return stat.isFile() ? [[name, stat.mtimeMs, readFileSync(path, 'utf8')]] : [];
});

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'traces-snapshot-'));
  home = join(root, 'home');
  env = { CLAUDE_CONFIG_DIR: join(root, 'cc'), CODEX_HOME: join(root, 'cx'), AGENT_BADGES_HOME: home };
  cc = join(env.CLAUDE_CONFIG_DIR, 'projects', 'p');
  cx = join(env.CODEX_HOME, 'sessions');
  mkdirSync(cc, { recursive: true });
  mkdirSync(cx, { recursive: true });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('活动快照', () => {
  it('跨普通文件、压缩文件合并同一响应用量。冷热快照等价且重复预览不改写进度、缓存或备份', async () => {
    writeFileSync(join(cc, 's.jsonl'), rows(user));
    writeFileSync(join(cx, 'rollout-parent.jsonl'), rows(meta, task, usage));
    const large = { type: 'response_item', payload: { type: 'function_call_output', output: secret.repeat(5000) } };
    writeFileSync(join(cx, 'rollout-child.jsonl.zst'), zstdCompressSync(Buffer.from(rows(large, usage))));
    const cold = await readSnapshot({ env, asOf: date });
    expect(cold.asOf).toBe(date);
    expect(cold.ledgers.codex.days[date]).toMatchObject({ turns: 1, tokens: 100 });
    expect(cold.ledgers['claude-code'].days[date].humanTurns).toBe(1);
    expect(existsSync(home)).toBe(false);
    commitSnapshot(cold);
    const wall = await collectAll({ env });
    expect(wall.ledgers).toEqual(cold.ledgers);
    const before = filesAt(home);
    expect(before.some(([path]) => path.endsWith('.bak'))).toBe(true);
    for (const leak of [secret, root, 'rollout-parent']) expect(JSON.stringify(before)).not.toContain(leak);
    for (let i = 0; i < 2; i++) {
      const hot = await readSnapshot({ env });
      expect(hot.ledgers).toEqual(cold.ledgers);
      expect(hot.results.find(r => r.brandId === 'codex').parsed).toBe(0);
    }
    expect(filesAt(home)).toEqual(before);
  });

  it('归档与普通目录中的同一会话只计一次，后续独立会话仍可相加', async () => {
    const archive = join(env.CODEX_HOME, 'archived_sessions');
    mkdirSync(archive);
    const spawn = { type: 'response_item', timestamp, payload: { type: 'function_call', name: 'spawn_agent', arguments: secret } };
    const content = rows(meta, task, spawn, usage);
    writeFileSync(join(cx, 'rollout-a.jsonl'), content);
    writeFileSync(join(archive, 'rollout-archive.jsonl.zst'), zstdCompressSync(Buffer.from(content)));
    const cold = await readSnapshot({ env });
    expect(cold.ledgers.codex.days[date]).toMatchObject({ turns: 1, tokens: 100, dispatches: 1 });
    commitSnapshot(cold);
    expect(JSON.stringify(filesAt(home))).not.toContain(secret);
    const hot = await readSnapshot({ env });
    expect(hot.ledgers).toEqual(cold.ledgers);
    const independent = { ...usage, payload: { ...usage.payload, response_id: 'other' } };
    writeFileSync(join(cx, 'rollout-b.jsonl'), rows(meta, task, spawn, independent));
    expect((await readSnapshot({ env })).ledgers.codex.days[date]).toMatchObject({ turns: 2, tokens: 200, dispatches: 2 });
  });

  it('较少的会话记录不能抹掉已清理的用量', async () => {
    mkdirSync(home);
    writeFileSync(join(cx, 'rollout-part.jsonl'), rows(meta, task, usage));
    const old = { turns: 3, tokens: 720 };
    writeFileSync(join(home, 'codex.ledger.json'), JSON.stringify({ days: { [date]: old } }));
    expect((await readSnapshot({ env })).ledgers.codex.days[date]).toMatchObject(old);
  });

  it('在归档中先看到次日的分叉副本，也只把用量保留在真正发生的一天', async () => {
    mkdirSync(home);
    const earlier = '2025-12-30';
    const original = { ...usage, timestamp: new Date(earlier + 'T11:00:00').toISOString() };
    writeFileSync(join(cx, 'rollout-a.jsonl'), rows(usage));
    writeFileSync(join(cx, 'rollout-b.jsonl'), rows(original));
    writeFileSync(join(home, 'codex.ledger.json'), JSON.stringify({ days: { [date]: { turns: 2, tokens: 100 } } }));
    const snapshot = await readSnapshot({ env });
    expect(snapshot.ledgers.codex.days[earlier].tokens).toBe(100);
    expect(snapshot.ledgers.codex.days[date]).toMatchObject({ turns: 2, tokens: 0 });
  });

  it('账本快照跳过损坏的压缩文件；读取失败与未安装两种结果不同', async () => {
    mkdirSync(home);
    writeFileSync(join(home, 'codex.ledger.json'), JSON.stringify({ days: { [date]: { turns: 8 } } }));
    writeFileSync(join(cx, 'rollout-bad.jsonl.zst'), 'bad');
    const past = await readSnapshot({ source: 'ledger', env, brands: ['codex'] });
    expect(past.ledgers.codex.days[date].turns).toBe(8);
    expect(() => commitSnapshot(past)).toThrow();
    const failed = await readSnapshot({ env, brands: ['codex'] });
    expect(failed.results[0].error).toBeTruthy();
    const removed = await readSnapshot({ env: { ...env, CODEX_HOME: join(root, 'missing') }, brands: ['codex'] });
    expect(removed.results[0].skipped).toBe(true);
    expect(removed.ledgers).toEqual(past.ledgers);
    expect(readdirSync(home)).toEqual(['codex.ledger.json']);
  });

  it('旧账本缺字段时仍可使用。只有线程的日期不能抹掉先前完整的对话和小时分布', async () => {
    mkdirSync(home);
    const hours = Array(24).fill(0);
    hours[22] = 20;
    const old = { turns: 20, hours, tokens: 333, plan: true, dispatches: 5 };
    writeFileSync(join(home, 'codex.ledger.json'), JSON.stringify({ days: { [date]: old } }));
    writeFileSync(join(home, 'claude-code.ledger.json'), JSON.stringify({ days: { [date]: { humanTurns: 7 } } }));
    const db = new DatabaseSync(join(env.CODEX_HOME, 'state_5.sqlite'));
    db.exec('CREATE TABLE threads (created_at_ms INTEGER, source TEXT, thread_source TEXT, model TEXT, reasoning_effort TEXT, approval_mode TEXT)');
    db.prepare('INSERT INTO threads VALUES (?, ?, ?, ?, ?, ?)').run(Date.parse(timestamp), 'cli', 'user', 'x', 'high', 'never');
    db.close();
    const snapshot = await readSnapshot({ env });
    expect(snapshot.ledgers.codex.days[date]).toMatchObject({ ...old, threads: 1 });
    expect(snapshot.ledgers['claude-code'].days[date].humanTurns).toBe(7);
  });

  it('合法 JSON 但结构不符的账本不可被更新或覆盖', async () => {
    mkdirSync(home);
    writeFileSync(join(cx, 'rollout-parent.jsonl'), rows(meta, task));
    writeFileSync(join(home, 'codex.ledger.json'), '{"days":[]}');
    const before = filesAt(home);
    const { results } = await collectAll({ env, only: 'codex' });
    expect(results[0].error).toBeInstanceOf(CorruptLedgerError);
    expect(filesAt(home)).toEqual(before);
  });

  it('换时区后按当地自然日重新计算跨年记录，同一条记录不能同时出现在两年', () => {
    const instant = '2025-12-31T19:00:00.000Z';
    writeFileSync(join(cx, 'rollout-newyear.jsonl'), rows(...[meta, task, usage].map(r => ({ ...r, timestamp: instant }))));
    writeFileSync(join(cc, 's.jsonl'), rows({ ...user, timestamp: instant }));
    for (const [TZ, expected] of [['UTC', '2025-12-31'], ['Asia/Shanghai', '2026-01-01']]) {
      execFileSync(process.execPath, ['bin/agent-badges.mjs', 'collect', '--json'], { env: { ...env, TZ, PATH: process.env.PATH } });
      for (const id of ['codex', 'claude-code']) {
        const ledger = JSON.parse(readFileSync(join(home, id + '.ledger.json'), 'utf8'));
        expect(Object.keys(ledger.days)).toEqual([expected]);
        expect(ledger.firstSeen).toBe(expected);
      }
    }
  });
});

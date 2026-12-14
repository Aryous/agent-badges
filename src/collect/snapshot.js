// 活动快照仅在本机进程内流转。账本、缓存和诊断都不能随墙页或年册直接导出。
import { join } from 'node:path';
import { today } from '../data/calendar.js';
import { commitBrand, dataHome, readLedger } from './common.js';
import * as claudeCode from './claude-code.js';
import * as codex from './codex.js';

export const COLLECTORS = [claudeCode, codex];

/**
 * @param {{source?:'scan'|'ledger',brands?:string[],asOf?:string,env?:object,home?:string,onProgress?:Function}} options
 * @returns {Promise<{source:string,home:string,asOf:string,ledgers:object,results:object[]}>}
 * 固定本地日期，避免跨过午夜时两款工具统计截止日不同。未安装与读取失败分别处理。
 */
export async function readSnapshot({ source = 'scan', brands, asOf = today(), env = process.env, home = dataHome(env), onProgress } = {}) {
  if (source !== 'scan' && source !== 'ledger') throw new TypeError('未知的快照来源');
  const ledgers = {};
  const results = [];
  for (const c of COLLECTORS) {
    const brandId = c.BRAND_ID;
    if (brands && !brands.includes(brandId)) continue;
    try {
      const scanned = source === 'scan' && await c.scan({
        env, home, asOf, onProgress: onProgress && ((done, total) => onProgress(brandId, done, total)),
      });
      // 工具已经卸载时仍能给私人年册提供历史，普通采集保持跳过，不重写旧账本。
      const ledger = scanned ? scanned.ledger : readLedger(join(home, `${brandId}.ledger.json`));
      if (ledger) ledgers[brandId] = ledger;
      results.push(scanned || { brandId, skipped: true, ledger });
    } catch (error) {
      results.push({ brandId, error });
    }
  }
  return { source, home, asOf, ledgers, results };
}

/** 只有普通采集流程提交快照。各工具分别报告失败，避免丢失其它工具的成功结果。 */
export function commitSnapshot(snapshot) {
  if (snapshot.source !== 'scan') throw new TypeError('只读账本不能提交');
  const ledgers = { ...snapshot.ledgers };
  const results = snapshot.results.map((r) => {
    if (r.skipped || r.error) return r;
    const { brandId } = r;
    try {
      const collector = COLLECTORS.find((c) => c.BRAND_ID === brandId);
      return commitBrand(snapshot.home, r, collector.TURNS_FIELD);
    } catch (error) {
      delete ledgers[brandId];
      return { brandId, error };
    }
  });
  return { ...snapshot, ledgers, results };
}

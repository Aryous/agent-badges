// 普通采集沿用原接口。只需要查看记录的调用方直接使用 readSnapshot。
import { commitSnapshot, readSnapshot } from './snapshot.js';
export { COLLECTORS, commitSnapshot, readSnapshot } from './snapshot.js';

export async function collectAll({ env, home, only, onProgress, asOf } = {}) {
  const snapshot = await readSnapshot({ env, home, brands: only ? [only] : undefined, onProgress, asOf });
  return commitSnapshot(snapshot);
}

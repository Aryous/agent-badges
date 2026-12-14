import { tierIndexFor } from '../tiers.js';
import { validDate } from './calendar.js';

// 截止年末重跑既有规则，跨年升级不会抹掉旧章。无日期的模型集合无法归年，不用于追认。
// 仅传复现章面所需的档位门槛和日期，避免泄露此前所有年份的累计量。
export function annualBadges(history, badges, compute, prefix, end) {
  const raw = compute(history, badges, end);
  const progress = {};
  for (const { id, tiers } of badges) {
    const { earnedAt, value } = raw[id];
    if (!validDate(earnedAt) || !earnedAt.startsWith(prefix) || earnedAt > end) continue;
    if (tiers) {
      const tier = tiers[tierIndexFor(tiers, value)];
      if (tier) progress[id] = { value: tier.threshold, earnedAt };
    } else {
      progress[id] = { unlocked: true, earnedAt };
    }
  }
  return progress;
}

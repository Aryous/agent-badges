// 晨光与夜色仅取自本地小时分布，没有时段证据时保留中性的天色。
export function daylight(hours) {
  let morning=0, night=0;
  for(const row of hours)row.forEach((n,h)=>{
    if(h>=5&&h<9)morning+=n;
    if(h>=22||h<5)night+=n;
  });
  return (morning+2)/(morning+night+4);
}

// FNV-1a。日期和每日墨量固定山形，换语言、换屏幕、工具改名都不会挪动山脊。
function seedOf(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0) || 1;
}

export function terrain(book, light = null) {
  const { year } = book;
  const lengths = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(year, m + 1, 0)).getUTCDate());
  const monthOf = lengths.flatMap((count, m) => Array(count).fill(m));
  const index = new Map(monthOf.map((m, i) => [new Date(Date.UTC(year, 0, i + 1)).toISOString().slice(0, 10), i]));
  const turns = monthOf.map(() => 0);
  for (const d of book.days ?? []) {
    const i = index.get(d.date);
    if (i !== undefined && Number.isSafeInteger(d.weight) && d.weight > 0) turns[i] = d.weight;
  }
  const seed = seedOf(year + ':' + turns.join(','));
  const dawn = Number.isFinite(light) ? Math.min(1, Math.max(0, light)) : .5;
  const first = turns.findIndex(Boolean);
  const last = turns.findLastIndex(Boolean);
  const flow = (last - first) / (turns.length - 1);
  const highest = Math.max(1, ...turns);
  const days = turns.map(n => Math.sqrt(n / highest));

  const totals = Array(12).fill(0);
  const active = Array(12).fill(0);
  const forest = Array(12).fill(0);
  // 先合拢跨月的连续日期，再把每段的密度分摊回所在月。单日不构成连续记录。
  for (let start = 0; start < turns.length;) {
    if (!turns[start]) { start++; continue; }
    let end = start + 1;
    while (turns[end]) end++;
    const density = 1 - Math.exp(-(end - start - 1) / 9);
    for (let i = start; i < end; i++) {
      const m = monthOf[i];
      totals[m] += turns[i];
      active[m]++;
      forest[m] += density;
    }
    start = end;
  }
  const peak = Math.max(1, ...totals);
  const peaks = lengths.map((length, m) => .65 * active[m] / length + .35 * Math.sqrt(totals[m] / peak));
  const woods = lengths.map((length, m) => Math.sqrt(forest[m] / length));

  // 只有徽章没有轮数的日期也有星。同日的章按工具和徽章 ID 区分，亮度随等级变化。
  const stars = [];
  for (const entry of book.badges ?? []) {
    const day = index.get(entry.date);
    if (day === undefined) continue;
    const { config, progress, brand } = entry;
    const tier = config.tiers?.length ? ((progress?.tier ?? 0) + 1) / config.tiers.length : .5;
    const special = config.series === 'limited' || config.hidden || progress?.variant != null;
    const power = Math.min(1, .28 + .46 * tier + (special ? .26 : 0));
    stars.push({ day, power, seed: seedOf([entry.date, brand.id, config.id].join('/')) });
  }
  return { seed, lengths, peaks, days, flow, woods, dawn, stars };
}

// 插入顺序是飞行特写的出场顺序，首枚也是开场的铸造对象。坐标决定各自回到画廊的位置。
export const destinations = new Map([
  ['claude-code/first-session', [0.46, 0.413]],
  ['codex/first-thread', [0.62, 0.596]],
  ['codex/night-owl', [0.294, 0.53]],
  ['claude-code/marathon', [0.707, 0.46]],
  ['codex/programmers-day', [0.378, 0.4]],
  ['claude-code/anniversary', [0.54, 0.58]],
]);
export const cast = [...destinations.keys()];

const priorities = [
  'first-session',
  'first-thread',
  'marathon',
  'night-owl',
  'anniversary',
  'programmers-day',
  'midnight-crossing',
  'new-year',
  'seven-day-streak',
  'tool-birthday',
  'early-bird',
  'christmas',
  'tokens',
  'perfect-month',
  'spring-festival',
  'productive-day',
  'multitasker',
  'weekend-warrior',
];

export function mintCatalogue(registry) {
  // 仅用稳定排序后的序号错开外围的展位。品牌身份、同名徽章和光轨配色均不依赖注册顺序。
  const sorted = [...registry].sort((a, b) => a.brand.id.localeCompare(b.brand.id));
  const items = sorted.flatMap(({ brand, badges }, lane) =>
    badges.map((badge, idx) => ({
      brand,
      badge,
      key: brand.id + '/' + badge.id,
      trail: brand.id === 'claude-code' ? '#ffcc72' : '#5df3ff',
      priority: badge.hidden
        ? 1000 + idx
        : priorities.includes(badge.id)
          ? priorities.indexOf(badge.id)
          : 50 + ((idx * 13 + lane * 7) % 37),
    })),
  ).sort((a, b) => a.priority - b.priority);
  return { items, opening: items.find((item) => item.key === cast[0]) };
}

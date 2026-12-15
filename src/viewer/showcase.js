import { describeState, fmtDate } from './describe.js';
import { t } from './i18n.js';

// 陈列台上的双股刻线只作底纹，刻度和文字都在真实徽章之外。
function engraving() {
  const paths = Array.from({ length: 25 }, (_, i) => {
    const a = i / 24;
    return `M-20 ${110 + 110 * a}C138 ${302 - 180 * a} 255 ${15 + 155 * a} 365 ${98 + 98 * a}S525 ${233 - 151 * a} 600 148`;
  }).join('');
  const stars = [[122, 80, 6], [193, 218, 3], [412, 67, 4], [458, 225, 6], [765, 56, 6], [797, 236, 3], [987, 89, 4], [1053, 220, 7]];
  return `<svg class="filigree" viewBox="0 0 1200 300" preserveAspectRatio="none" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-width=".8" opacity=".42">
      <path d="${paths}"/><path transform="translate(1200 300) rotate(180)" d="${paths}"/>
    </g>
    ${stars.map(([x, y, r]) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0 -1.35Q.08 -.08 1 0Q.08 .08 0 1.35Q-.08 .08 -1 0Q-.08 -.08 0 -1.35" fill="currentColor"/>`).join('')}
  </svg>`;
}

function setting() {
  const lines = Array.from({ length: 144 }, (_, i) =>
    `<path d="M150 4v${i % 12 === 0 ? 8 : i % 3 === 0 ? 5 : 2.5}" transform="rotate(${i * 2.5} 150 150)"/>`);
  return `<svg class="setting" viewBox="0 0 300 300" fill="none" stroke="currentColor" aria-hidden="true">
    <circle cx="150" cy="150" r="137" stroke-width=".7"/>
    <circle cx="150" cy="150" r="149" opacity=".47" stroke-width=".85"/>
    ${lines.join('')}
  </svg>`;
}

// 按获得时间入座，中央一枚打开查看，两侧换位。只有一枚时无需导航。
export function mountShowcase(root, entries, onSelect) {
  const n = entries.length;
  if (!n) {
    root.hidden = true;
    return;
  }
  const arrow = (step, key) => `<button type="button" class="showcase-step" data-step="${step}" aria-label="${t(key)}">
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"/></svg>
  </button>`;
  root.innerHTML = `
    <h2 class="showcase-label label">${t('profile.recent')}</h2>
    <div class="display-stage">
      ${engraving()}${setting()}
      ${n > 1 ? arrow(-1, 'profile.previous') : ''}
      <div data-recent></div>
      ${n > 1 ? arrow(1, 'profile.forward') : ''}
    </div>
    <div class="showcase-caption" aria-live="polite" aria-atomic="true">
      <h3></h3><p></p>
    </div>`;
  const list = root.querySelector('[data-recent]');
  const caption = root.querySelector('.showcase-caption');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let focus = 0;
  const slots = entries.map((item, i) => {
    const d = describeState(item.config, item.state);
    const meta = [d.tier && d.meta, fmtDate(item.state.earnedAt)].filter(Boolean).join(' · ');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'profile-item';
    button.dataset.id = item.config.id;
    button.setAttribute('aria-label', [d.title, meta].join(' · '));
    button.innerHTML = '<span class="showpiece"><img alt="" draggable="false"></span>';
    button.addEventListener('click', (event) => {
      if (focus === i) onSelect(item, event.detail === 0, button);
      else select(i);
    });
    list.append(button);
    return { button, title: d.title, meta };
  });
  function select(index, initial = false) {
    focus = (index + n) % n;
    for (const [i, { button }] of slots.entries()) {
      const distance = (i - focus + n) % n;
      button.dataset.place = distance === 0 ? 'center' : distance === 1 ? 'right' : 'left';
      button.setAttribute('aria-current', String(i === focus));
    }
    const { title, meta } = slots[focus];
    caption.querySelector('h3').textContent = title;
    caption.querySelector('p').textContent = meta;
    if (!initial && !reduced.matches) {
      caption.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 340 });
    }
  }
  select(0, true);
  if (n === 1) return;
  for (const button of root.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => select(focus + Number(button.dataset.step)));
  }
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    select(focus + (e.key === 'ArrowLeft' ? -1 : 1));
    slots[focus].button.focus({ preventScroll: true });
  });

  // 横向轻扫换位，纵向交给浏览器滚动。
  let down;
  list.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) down = { x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  list.addEventListener('pointercancel', () => { down = null; });
  list.addEventListener('pointerup', (e) => {
    if (down?.id !== e.pointerId) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    down = null;
    if (Math.abs(dx) < 32 || Math.abs(dx) < Math.abs(dy)) return;
    select(focus + (dx < 0 ? 1 : -1));
    // 滑动放手后同一次点击不应再打开徽章。
    const stopClick = (event) => event.stopPropagation();
    list.addEventListener('click', stopClick, { capture: true, once: true });
    setTimeout(() => list.removeEventListener('click', stopClick, true), 0);
  });
}

import './inspect.css';
import { peakState } from '../../src/brands/shared/display-states.js';
import { badgeTitle, badgeDescription } from '../../src/brands/shared/text.js';
import { inspector, mix, phase } from './medal.js';

const PI = Math.PI;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

export function inspection({ lang, state, live, reduce, subject, items }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'inspect';
  dialog.setAttribute('aria-labelledby', 'viewName');
  dialog.setAttribute('aria-describedby', 'inspectDetail');
  dialog.innerHTML = `
    <div class="inspect-air"></div>
    <div class="inspect-seat">
      <button type="button" id="model" autofocus></button>
    </div>
    <div class="inspect-caption" aria-live="polite" aria-atomic="true">
      <span class="inspect-mark"></span>
      <h2 id="viewName"></h2>
      <p id="inspectDetail"></p>
    </div>`;
  document.body.append(dialog);
  const find = (s) => dialog.querySelector(s);
  const seat = find('.inspect-seat');
  const model = find('#model');
  const canvas = document.createElement('canvas');
  const still = new Image();
  still.alt = '';
  still.draggable = false;

  let view, selected, socket, origin, drag, swap;
  let frame = 0,
    previous = 0,
    travel = 0,
    closing = false;
  let angle = 0,
    goal = 0,
    velocity = 0,
    tilt = 0;
  let webgl = true;

  function request() {
    if (dialog.open && !frame) frame = requestAnimationFrame(draw);
  }

  // 只隐去原格位中的实物，网格的尺寸和滚动位置不变。
  function take(item) {
    socket?.classList.remove('inspect-away');
    socket = item.node.querySelector('.socket');
    socket.classList.add('inspect-away');
    selected = item;
  }

  function measure() {
    const a = socket.querySelector('img').getBoundingClientRect();
    const b = seat.getBoundingClientRect();
    // 透视相机在正面时的章面占比，缩略图则按满幅出图。
    const fill = model.firstChild === canvas && selected.badge === subject ? 0.87 : 0.83;
    origin = {
      x: a.left + a.width / 2 - (b.left + b.width / 2),
      y: a.top + a.height / 2 - (b.top + b.height / 2),
      scale: a.width / (b.width * fill),
    };
  }

  function mount(item) {
    take(item);
    const { badge, brand } = item;
    const sample = badge === subject ? state : { ...peakState(badge), earnedAt: null };
    const zh = lang() === 'zh';
    find('.inspect-mark').textContent = brand.name;
    find('#viewName').textContent = badge.hidden ? '???' : badgeTitle(badge, lang(), sample.tier);
    find('#inspectDetail').textContent = badge.hidden
      ? zh
        ? '隐藏徽章'
        : 'Hidden achievement'
      : badgeDescription(badge, lang());

    if (webgl && live()) {
      try {
        model.replaceChildren(canvas);
        view ??= inspector(canvas);
        view.mount(badge, brand, sample, lang(), badge === subject);
      } catch (error) {
        console.warn(error);
        webgl = false;
      }
    }
    if (!webgl || !live()) {
      still.src = socket.querySelector('img').src;
      model.replaceChildren(still);
      model.removeAttribute('aria-pressed');
    }
    const label = model.firstChild === canvas ? (zh ? '翻面' : 'Flip') : zh ? '关闭' : 'Close';
    model.setAttribute('aria-label', label);
    measure();
  }

  function finish() {
    cancelAnimationFrame(frame);
    frame = 0;
    socket?.classList.remove('inspect-away');
    socket = drag = swap = null;
    dialog.classList.remove('inspect-lit', 'inspect-turning', 'inspect-ready');
    dialog.close();
    selected?.node.focus({ preventScroll: true });
    selected = null;
  }

  function draw(time) {
    frame = 0;
    if (!dialog.open) return;
    const dt = previous ? clamp((time - previous) / 1000, 0, 0.05) : 0;
    previous = time;
    const quiet = reduce();
    travel = quiet ? Number(!closing) : clamp(travel + (closing ? -dt / 0.46 : dt / 0.63), 0, 1);
    if (closing && !travel) return finish();

    // 升起时先离开墙面，再沿微弧飞向视点。归位复用同一条路径，可随时打断。
    const u = phase(travel, 0, 1);
    const lift = Math.sin(PI * u);
    const settle = Math.sin(PI * phase(travel, 0.54, 1));
    const x = origin.x * (1 - u);
    const y = origin.y * (1 - u) - lift * Math.min(58, innerHeight * 0.062);
    const scale = mix(origin.scale, 1, u) + 0.055 * settle;
    model.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
    dialog.classList.toggle('inspect-ready', travel > 0.54 && !closing);

    // 方向键在侧缘最窄处交接两枚模型，共用一个渲染器。
    if (swap) {
      const t = quiet ? 1 : clamp((time - swap.start) / 490, 0, 1);
      const side = (swap.direction * PI) / 2;
      if (t < 0.5) angle = mix(swap.from, swap.face + side, 1 - Math.cos(PI * t));
      else {
        if (!swap.mounted) {
          mount(swap.item);
          swap.mounted = true;
          dialog.classList.remove('inspect-turning');
        }
        angle = mix(-side, 0, -Math.cos(PI * t));
        if (t === 1) swap = null;
      }
    } else if (!drag) {
      // 带阻尼的角速度衰减，低帧率时分步积分，避免松手后抖动。
      for (let left = dt; left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        velocity += ((goal - angle) * 208 - 23 * velocity) * h;
        angle += velocity * h;
      }
      if (quiet || (Math.abs(goal - angle) < 0.0004 && Math.abs(velocity) < 0.004)) {
        angle = goal;
        velocity = 0;
      }
    }
    if (model.firstChild === canvas) {
      const bank = Math.sign(origin.x || 1) * lift * 0.46;
      view.draw(angle + bank);
      const back = String(Math.cos(angle + bank) < 0);
      if (model.getAttribute('aria-pressed') !== back) model.setAttribute('aria-pressed', back);
    }
    if (travel !== 1 || closing || swap || (!drag && (velocity || angle !== goal))) request();
  }

  function open(index) {
    const item = items()[index];
    if (!item || dialog.open) return;
    closing = false;
    previous = travel = angle = goal = velocity = tilt = 0;
    dialog.showModal();
    mount(item);
    draw(performance.now());
    dialog.classList.add('inspect-lit');
  }

  function close() {
    if (!dialog.open || closing) return;
    closing = true;
    drag = swap = null;
    dialog.classList.remove('inspect-lit', 'inspect-ready', 'inspect-turning');
    const rect = socket.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) {
      selected.node.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    measure();
    goal = Math.round(angle / (2 * PI)) * 2 * PI;
    previous = performance.now();
    if (reduce()) return finish();
    request();
  }

  function resize() {
    if (!dialog.open) return;
    const item = items().find(({ badge }) => badge === selected.badge);
    if (!item) return finish();
    swap = drag = null;
    dialog.classList.remove('inspect-turning');
    take(item);
    measure();
    if (model.firstChild === canvas) view.fit();
    request();
  }

  function flip() {
    if (closing || swap || drag) return;
    if (model.firstChild !== canvas) return close();
    goal = PI * (Math.round(goal / PI) + 1);
    tilt = 0;
    request();
  }

  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  dialog.onclick = (e) => {
    if (!model.contains(e.target)) close();
  };
  dialog.onkeydown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    if (closing || swap || drag || e.repeat) return;
    const list = items();
    const at = list.findIndex(({ badge }) => badge === selected.badge);
    const direction = e.key === 'ArrowRight' ? 1 : -1;
    const item = list[(at + direction + list.length) % list.length];
    if (reduce() || model.firstChild !== canvas) {
      angle = goal = velocity = tilt = 0;
      mount(item);
    } else {
      swap = { item, direction, from: angle, face: PI * Math.round(angle / PI), start: performance.now() };
      goal = velocity = tilt = 0;
      dialog.classList.add('inspect-turning');
    }
    request();
  };

  model.onpointerdown = (e) => {
    if (closing || swap || !e.isPrimary || e.button !== 0) return;
    model.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, start: e.clientX, x: e.clientX, at: e.timeStamp, angle, moved: false };
    velocity = 0;
  };
  model.onpointermove = (e) => {
    if (closing || swap || model.firstChild !== canvas) return;
    if (!drag && !reduce() && e.pointerType === 'mouse') {
      const box = model.getBoundingClientRect();
      tilt = ((2 * (e.clientX - box.left)) / box.width - 1) * 0.19;
      goal = Math.round(goal / PI) * PI + tilt;
      request();
    } else if (drag?.id === e.pointerId) {
      const dx = e.clientX - drag.start;
      if (!drag.moved && Math.abs(dx) < 5) return;
      drag.moved = true;
      const gain = PI / (seat.clientWidth * 0.65);
      velocity = clamp(((e.clientX - drag.x) * gain * 1000) / Math.max(8, e.timeStamp - drag.at), -13, 13);
      angle = drag.angle + dx * gain;
      drag.x = e.clientX;
      drag.at = e.timeStamp;
      request();
    }
  };
  model.onpointerleave = () => {
    if (drag || !tilt) return;
    goal = Math.round(goal / PI) * PI;
    tilt = 0;
    request();
  };
  model.onpointerup =
    model.onpointercancel =
    model.onlostpointercapture =
      (e) => {
        if (drag?.id !== e.pointerId) return;
        const tap = !drag.moved && e.type === 'pointerup';
        if (e.timeStamp - drag.at > 90 || e.type !== 'pointerup' || reduce()) velocity = 0;
        drag = null;
        if (tap) return flip();
        tilt = 0;
        goal = Math.round((angle + velocity * 0.103) / PI) * PI;
        request();
      };
  model.onclick = (e) => {
    if (e.detail === 0) flip();
  };
  return {
    open,
    close,
    resize,
    get active() {
      return dialog.open;
    },
  };
}

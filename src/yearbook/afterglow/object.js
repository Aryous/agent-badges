import { disposeBadge } from '../../engine/badge.js';
import { clamp, ease, lerp } from '../../viewer/anim.js';
import { mountBadge } from '../../viewer/mount-badge.js';
import { createStage } from '../../viewer/scene.js';

const PI = Math.PI;
const front = { x: -0.095, y: -0.19 };

export function createObject(canvas, still) {
  const stage = createStage(canvas);
  const { scene, renderer, view, camera, sweep } = stage;
  const events = new AbortController();
  const { signal } = events;
  const saved = { touchAction: canvas.style.touchAction, cursor: canvas.style.cursor };
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  let model, active, language, next, move, drag, frame = 0;
  let x = front.x, y = front.y;

  function redraw() {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(draw);
  }

  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight || signal.aborted) return;
    renderer.setPixelRatio(Math.min(2.25, Math.max(1.5, devicePixelRatio)));
    stage.resize();
    redraw();
  }

  function unset() {
    if (!model) return;
    scene.remove(model.holder);
    disposeBadge(model.badge);
    model = null;
  }

  function install() {
    const { config, brand, progress } = next;
    const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'zh';
    const incoming = mountBadge(config, brand, progress, { stage, lang });
    // 圆角方章的对角线长于圆章的直径。按实际金属外缘计算绕原点旋转的包围球。
    const rim = incoming.badge.getObjectByName('rim').geometry.attributes.position;
    let radiusSq = 0;
    for (let i = 0; i < rim.count; i++) {
      radiusSq = Math.max(radiusSq, rim.getX(i) ** 2 + rim.getY(i) ** 2 + rim.getZ(i) ** 2);
    }
    incoming.radius = Math.sqrt(radiusSq);
    unset();
    model = incoming;
    active = next;
    language = lang;
    next = null;
    scene.add(model.holder);
  }

  function draw(now) {
    frame = 0;
    if (!model || signal.aborted) return;
    let glint = 0;
    if (move) {
      move.start ??= now;
      const t = still() ? 1 : clamp((now - move.start) / move.ms, 0, 1);
      const f = ease.inOutSine(t);
      // 换款只在转到侧边时交接。新款从另一侧转入，不穿过旧款。
      if (next && f >= 0.5) install();
      if (move.edge != null) {
        y = f < 0.5 ? lerp(move.y, move.edge, 2*f) : lerp(-PI/2, front.y, 2*f-1);
      } else y = lerp(move.y, move.to, f);
      x = lerp(move.x, move.tilt, f);
      glint = Math.sin(PI*f);
      if (t < 1) redraw();
      else move = null;
    }
    if (!view.width || !view.height) return;
    // 以视锥边界到原点的垂距限制球半径，各角度共用同一比例，翻转时不会忽大忽小。
    const half = Math.min(view.halfW, view.halfH);
    const margin = half * 0.96;
    const size = Math.min(half * 0.86, margin / Math.hypot(1, margin / camera.position.z) / model.radius);
    model.holder.scale.setScalar(size);
    model.pivot.rotation.set(x, y, 0, 'YXZ');
    sweep.position.set(3 * Math.sin(y + 0.3), 2, 4.5);
    sweep.intensity = 1.6 + 4 * glint;
    for (const m of model.badge.userData.pulses) m.emissiveIntensity = 0.45 * glint;
    renderer.render(scene, camera);
  }

  function show(entry, { fresh=false }={}) {
    if (!entry || signal.aborted) return;
    const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'zh';
    if (!fresh && entry === (next ?? active) && lang === language) return;
    next = entry;
    drag = null;
    // 从纸面拾起时已经有明确起点，首帧直接显示本枚正面，避免闪过上一枚。
    if (fresh) {
      if (entry !== active || lang !== language) install();
      else next = null;
      move = null;
      x = front.x;
      y = front.y;
      canvas.style.cursor = 'grab';
      resize();
      cancelAnimationFrame(frame);
      draw(performance.now());
      return;
    }
    if (!model || still() || entry === active) {
      install();
      move = null;
      x = front.x;
      y = front.y;
      if (!still()) move = { x: -0.26, y: -0.85, to: y, tilt: x, ms: 690 };
    } else {
      const edge = (Math.floor(y / PI + 0.5) + 0.5) * PI;
      move = { x, y, edge, tilt: front.x, ms: 640 };
    }
    resize();
    redraw();
  }

  function snap(turn) {
    if (!model) return;
    const face = Math.round(y / PI) + turn;
    const back = face % 2 !== 0;
    const to = face * PI + (back ? 0 : front.y);
    move = { x, y, to, tilt: back ? 0 : front.x, ms: turn ? 600 : 310 };
    redraw();
  }

  function settle() {
    if (next) {
      install();
      x = front.x;
      y = front.y;
    }
    move = null;
  }

  function faceFront(ms) {
    if (!model || signal.aborted) return;
    drag = null;
    canvas.style.cursor = 'grab';
    settle();
    const to = front.y + 2*PI*Math.round((y-front.y)/(2*PI));
    move = { x, y, to, tilt:front.x, ms:Math.max(1,ms) };
    redraw();
  }

  function flip() {
    settle();
    snap(1);
  }

  canvas.addEventListener('pointerdown', e => {
    if (!model || drag || e.button !== 0) return;
    e.stopPropagation();
    settle();
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    drag = { id: e.pointerId, left: e.clientX, top: e.clientY, x, y, moved: false };
    redraw();
  }, { signal });

  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.left;
    const dy = e.clientY - drag.top;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    const r = Math.max(1, Math.min(view.width, view.height) * 0.2);
    x = clamp(drag.x + dy/r, -1.2, 1.2);
    y = drag.y + dx/r;
    redraw();
  }, { signal });

  function release(e) {
    if (e.pointerId !== drag?.id) return;
    const turn = !drag.moved && e.type === 'pointerup';
    drag = null;
    canvas.style.cursor = 'grab';
    snap(turn ? 1 : 0);
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, release, { signal });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  function dispose() {
    if (signal.aborted) return;
    events.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    Object.assign(canvas.style, saved);
    unset();
    stage.dispose();
  }

  return { show, resize, dispose, flip, faceFront };
}

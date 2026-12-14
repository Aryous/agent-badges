import { inlay, replaceCanvas } from '../yearbook/runtime/resources.js';
import { createCoin } from '../yearbook/traces/mint.js';
import { profile } from '../yearbook/alpine/profile.js';
import { mix, phase, tau } from '../yearbook/voyage/calendar.js';
import { glow, gleam } from '../yearbook/voyage/dawn.js';

// 用封面同一组峰顶排出一叠金线。落印时，山脊逐道收平，纸色从天际亮起。
function engraving(c, peaks, w, h, t, x, y, d) {
  const dawn = phase(t, .43, .63);
  const light = phase(t, .54, .71);
  c.save();
  for (const [alpha, top, middle, base] of [
    [phase(t, .09, .35), '#061329', '#154657', '#051428'],
    [dawn, '#c78e50', '#ffe7ac', '#c17c44'],
  ]) {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, top);
    sky.addColorStop(.54, middle);
    sky.addColorStop(1, base);
    c.globalAlpha = alpha;
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
  }
  c.globalAlpha = light;
  c.fillStyle = '#f8f6ee';
  c.fillRect(0, 0, w, h);
  const ink = c.createLinearGradient(0, 0, w, 0);
  for (const [i, color] of ['#ba8439', '#ffe2a4', '#d8a24d', '#fff4c3', '#b07b37'].entries()) {
    ink.addColorStop(i / 4, color);
  }
  const rise = phase(t, .16, .42);
  const settle = phase(t, .51, .82);
  const intensity = rise * (1 - settle);
  const horizon = h * (.62 - rise * .10);
  c.globalAlpha = intensity;
  glow(c, x, y, d * 1.4, d, '#fff4b8d9', '#e8b16644', '#f1bc6a00');
  c.lineWidth = .85;
  c.strokeStyle = ink;
  const span = Math.max(w * 1.09, h * .95);
  for (let j = 0; j < 32; j++) {
    const f = j / 31;
    const depth = (1 - f) * (1 - settle);
    c.globalAlpha = intensity * (j % 8 ? .39 : .92);
    c.beginPath();
    c.moveTo(-1, horizon + h * depth * .11);
    for (const [i, peak] of peaks.entries()) {
      const px = w / 2 + (peak.x / 1600 - .5) * span * (1 + f * .14);
      const py = horizon + h * ((peak.y - 435) * .0011 * depth + .11 * f);
      const gap = span * .042;
      c.lineTo(px - gap * .9, py + h * (.07 + .032 * Math.sin(i * 4)) * depth);
      c.lineTo(px, py);
      c.lineTo(px + gap * .53, py + h * .042 * depth);
    }
    c.lineTo(w + 1, horizon + h * .11);
    c.stroke();
  }
  c.translate(x, y);
  c.globalAlpha = intensity * .72;
  c.strokeStyle = ink;
  for (const k of [1.15, 1.21, 1.53]) {
    c.beginPath();
    c.arc(0, 0, d * .5 * k, 0, tau);
    c.stroke();
  }
  for (let i = 0; i < 120; i++) {
    const angle = i / 120 * tau + .21 * (rise - 1);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    if (i % 10 === 0) {
      gleam(c, cos * d * .67, sin * d * .67, d * .017, '#ffdd8e');
    } else {
      const r = d * (i % 5 ? .632 : .701);
      c.beginPath();
      c.moveTo(cos * d * .61, sin * d * .61);
      c.lineTo(cos * r, sin * r);
      c.stroke();
    }
  }
  for (let i = 0; i < 78; i++) {
    const a = i * 2.4 + rise * .16;
    const r = d * (.80 + ((i * 17) % 41) / 46 + settle * .38);
    c.globalAlpha = intensity * (.46 + .35 * Math.sin(i + t * 17));
    gleam(c, Math.cos(a) * r, Math.sin(a) * r * .78, (i % 7 ? 1.5 : 4.5) * rise, '#ffecc8');
  }
  c.restore();
}

function press(c, x, y, diameter, t) {
  const u = phase(t, .805, .998);
  if (u <= 0 || u >= 1) return;
  c.save();
  c.translate(x, y);
  c.globalAlpha = Math.sin(Math.PI * u);
  c.strokeStyle = '#b17c34a6';
  c.beginPath();
  c.arc(0, 0, diameter * (.46 + .8 * u), 0, tau);
  c.stroke();
  for (let i = 0; i < 18; i++) {
    const a = tau * i / 18;
    const r = diameter * (.48 + u * (i % 2 ? .56 : 1.07));
    gleam(c, r * Math.cos(a), r * Math.sin(a), i % 2 ? 2 : 4.5, '#c38a31');
  }
  c.restore();
}

export function createSeal(root, book, data, getFace) {
  const stage = root.querySelector('.impression');
  const bed = root.querySelector('.coin-bed');
  const stamp = document.querySelector('.seal-stamp');
  const lines = stage.querySelector('.seal-lines');
  const c = lines.getContext('2d');
  const { peaks } = profile(data);
  let canvas = stage.querySelector('.seal-coin');
  let origin, coin, flat, last;
  // 双页尺寸为 1000 × 680。用封面的真实镶口定位，保留书脊的旋转和透视。
  bed.style.left = (inlay.x - 500 - inlay.r) / 5 + '%';
  bed.style.top = (inlay.y - inlay.r) / 6.8 + '%';
  bed.style.width = inlay.r * 2 / 5 + '%';

  function measure() {
    origin = undefined;
  }
  function reset() {
    stage.style.visibility = '';
    stamp.style.opacity = '';
    bed.style.opacity = '';
    origin = undefined;
  }
  function usePrint() {
    coin?.dispose();
    coin = null;
    canvas = replaceCanvas(canvas);
    const face = getFace();
    canvas.width = canvas.height = face.width;
    flat = canvas.getContext('2d');
    flat.drawImage(face, 0, 0);
    if (last) draw(...last);
  }
  // 只在有人滚过封面时才开第二个渲染器。无 WebGL 时使用原封面的珐琅印版。
  function ensureCoin() {
    if (coin || flat) return;
    if (canvas.getContext('webgl2', { antialias: true, alpha: true })) {
      try {
        coin = createCoin(canvas, book);
        canvas.addEventListener('webglcontextlost', usePrint, { once: true });
        return;
      } catch {
        // 无法建立完整金属材质时仍能落印。
      }
    }
    usePrint();
  }
  function draw(t, w, h, travel) {
    if (t <= .001 || t >= .999) {
      last = null;
      reset();
      return;
    }
    ensureCoin();
    last = [t, w, h, travel];
    if (!origin) {
      const seat = bed.getBoundingClientRect();
      const pin = stage.getBoundingClientRect();
      // 取内接圆直径，排除封面顺时针或逆时针倾斜造成的外框增量。
      const a = Math.PI / 30;
      origin = {
        x: seat.x + seat.width / 2 - pin.x,
        y: seat.y + seat.height / 2 - pin.y,
        d: seat.width / (Math.cos(a) + Math.sin(a)),
        stampY: stamp.offsetTop + stamp.offsetHeight / 2,
        size: stamp.offsetWidth,
        canvasWidth: canvas.offsetWidth,
      };
      const dpr = Math.min(2, devicePixelRatio, Math.sqrt(2800000 / (w * h)));
      if (lines.width !== Math.ceil(w * dpr)) lines.width = Math.ceil(w * dpr);
      if (lines.height !== Math.ceil(h * dpr)) lines.height = Math.ceil(h * dpr);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const lift = phase(t, .05, .43);
    const land = phase(t, .53, .84);
    const { size, stampY, canvasWidth } = origin;
    const x = mix(origin.x, w / 2, lift);
    // 与卷入视野的印记在同一位置、以同一速度会合，回滚也沿原路返回。
    const follow = mix(.79, t, phase(t, .74, .84));
    const y = mix(mix(origin.y, h * .466, lift), stampY + travel * (1 - follow), land)
      - h * .064 * Math.sin(lift * Math.PI);
    const d = mix(mix(origin.d, Math.min(w * .55, h * .44), lift), size, land);
    stage.style.visibility = 'visible';
    stamp.style.opacity = phase(t, .80, .86);
    bed.style.opacity = phase(t, .039, .055);
    c.clearRect(0, 0, w, h);
    if (t < .805) {
      engraving(c, peaks, w, h, t, x, y, d);
      lines.style.opacity = 1 - phase(t, .61, .805);
    } else {
      lines.style.opacity = 1;
      press(c, x, y, size, t);
    }
    const yaw = 1.17 * Math.sin(Math.PI * lift) - .33 * Math.sin(Math.PI * land);
    const pitch = .05 + .23 * Math.sin(Math.PI * lift) - .05 * land;
    const turn = -6 * (1 - lift) + 9 * Math.sin(Math.PI * lift);
    if (t < .87) coin?.render(yaw, pitch, .46 * Math.sin(Math.PI * lift) + .4 * land);
    const scale = d * (flat ? 1 : 1.06) / canvasWidth;
    canvas.style.opacity = phase(t, .001, .039) * (1 - phase(t, .818, .87));
    canvas.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%, -50%) rotate(' +
      turn + 'deg) scale(' + scale * (flat ? Math.cos(yaw * .62) : 1) + ',' + scale + ')';
  }
  return { draw, measure, reset };
}

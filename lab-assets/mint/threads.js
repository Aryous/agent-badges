import { phase, mix } from './medal.js';

const { sin, cos, PI } = Math;
// 金丝与实物共用行进曲线。固定每颗微粒在丝束中的偏移，因此倒放时不会随机闪动。
export function threads(canvas) {
  const c = canvas.getContext('2d');
  let w,
    h,
    vertical,
    dpr,
    unit,
    hadInk = false;
  const path = new Float32Array(201);
  const ripple = new Float32Array(201);
  const granules = Array.from({ length: 2180 }, (_, i) => {
    const seed = (k) => {
      const s = sin(i * 724.15 + k * 307.11) * 4932.85;
      return s - Math.floor(s);
    };
    return [seed(1), seed(2), seed(3) - 0.5, seed(4), seed(5)];
  });
  function fit(width, height, portrait) {
    w = width;
    h = height;
    vertical = portrait;
    dpr = Math.min(1.6, devicePixelRatio * 1.1, 2100 / Math.max(w, h));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    unit = Math.min(w, h);
  }
  function draw(p, time, intensity, frames, lane, reduced) {
    if (!intensity && !hadInk) return;
    c.clearRect(0, 0, w, h);
    hadInk = !!intensity;
    if (!hadInk) return;
    const t = reduced ? 0 : time;
    const light = phase(p, 0.114, 0.21) * (1 - phase(p, 0.265, 0.31));
    const river = phase(p, 0.3, 0.47);
    const gather = phase(p, 0.795, 0.878);
    const width = vertical ? h : w,
      height = vertical ? w : h;
    const drift = sin(0.42 * t) * 0.01;
    c.save();
    if (vertical) c.transform(0, 1, 1, 0, 0, 0);
    c.globalCompositeOperation = 'lighter';
    for (let j = 0; j <= 200; j++) {
      const u = j / 200;
      const bend = lane(u, p);
      const bend2 = 0.5 + 0.206 * sin(u * 7.25 - 3.79);
      path[j] = height * (mix(bend, bend2, gather) + drift);
      ripple[j] = unit * (0.122 + 0.074 * sin(u * 8.9 + p * 17 + t * 0.29));
    }
    const color = c.createLinearGradient(0, 0, width, 0);
    for (const [stop, col] of [
      [0, '#537bd53a'],
      [0.19, '#9bd7ff'],
      [0.39, '#d39dff99'],
      [0.605, '#ffd58a'],
      [0.85, '#d9903e'],
      [1, '#fcc47c57'],
    ])
      color.addColorStop(stop, col);
    const density = (0.24 + 0.76 * river + 0.5 * light) * intensity;
    c.strokeStyle = color;
    for (let i = 0; i < 24; i++) {
      const f = i / 23 - 0.5;
      c.lineWidth = i === 12 ? 1.12 : 0.48;
      c.globalAlpha = density * (i === 12 ? 0.73 : 0.157 + 0.14 * cos(PI * f));
      c.beginPath();
      for (let j = 0; j <= 200; j++) {
        const u = j / 200;
        const y = path[j] + f * ripple[j] * (0.71 + 0.72 * sin(u * 12 + p * 8 + f * 3));
        c.lineTo(width * u, y);
      }
      c.stroke();
    }
    // 两股较宽的柔光托住极细的钢版线，沿光带留下流动的亮点。
    for (let k = 0; k < 3; k++) {
      const u = (p * 3.17 + k * 0.328 + t * 0.013) % 1;
      const x = u * width,
        y = path[Math.round(u * 200)];
      const r = unit * 0.085;
      const halo = c.createRadialGradient(x, y, 0, x, y, r);
      halo.addColorStop(0, '#fffadf');
      halo.addColorStop(0.037, '#ffd57fbd');
      halo.addColorStop(0.18, '#eead4d43');
      halo.addColorStop(1, '#d7904b00');
      c.globalAlpha = density * sin(PI * u) ** 0.6;
      c.fillStyle = halo;
      c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < granules.length; i++) {
      const [offset, z, k, a, level] = granules[i];
      const u = (offset + 3 - p * (0.66 + z * 0.44) - ((0.005 * t) % 1)) % 1;
      const j = Math.floor(200 * u);
      const y = mix(path[j], path[j + 1], 200 * u - j) + ripple[j] * k * (0.12 + a * a * 2.47);
      const r = (0.46 + 1.92 * level ** 5) * Math.min(unit / 700, 1.35);
      c.globalAlpha = density * (0.34 + 0.23 * sin(offset * 54 + 1.6 * t + 37 * p) + 0.25 * z);
      c.fillStyle = i % 3 ? '#ffda8d' : '#92c7ff';
      c.fillRect(u * width, y, r, r);
    }
    c.restore();
    c.save();
    c.globalCompositeOperation = 'lighter';
    frames.forEach(({ x, y, d }, i) => {
      if (d < unit * 0.1 || i === 0) return;
      const r = d * 0.89;
      const glow = c.createRadialGradient(x, y, 0, x, y, r);
      const tint = ['#ffca65', '#7098ff', '#bb83ff', '#49ead3', '#69bfff', '#ff875e'][i];
      glow.addColorStop(0, tint + '92');
      glow.addColorStop(0.48, tint + '36');
      glow.addColorStop(1, tint + '00');
      c.globalAlpha = intensity * 0.69;
      c.fillStyle = glow;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    });
    c.restore();
  }
  return { fit, draw };
}

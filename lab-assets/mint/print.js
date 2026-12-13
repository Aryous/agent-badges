const { sin, cos, PI, pow } = Math;
function random(seed = 263) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function star(c, x, y, r, color) {
  c.save();
  c.fillStyle = color;
  c.translate(x, y);
  c.beginPath();
  c.moveTo(0, -r);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(0, 0, r, 0);
    c.rotate(PI / 2);
  }
  c.fill();
  c.restore();
}
export function paperGrain() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 180;
  const rnd = random();
  const c = tile.getContext('2d'),
    d = c.createImageData(180, 180);
  for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = Math.floor(255 * rnd());
  c.putImageData(d, 0, 0);
  document.querySelector('.grain').style.backgroundImage = 'url(' + tile.toDataURL() + ')';
}

// 将两股交错的金粉烘在透明底上。滚动时只移动整层，反向回看也能认出同一颗星。
export function stardust(el, w, h) {
  const rnd = random(5302);
  const q = Math.min(2, 2880 / w, 2400 / h);
  el.width = w * q;
  el.height = h * q;
  const c = el.getContext('2d');
  c.scale(q, q);
  const unit = Math.min(w, h);
  const flecks = Math.floor(Math.min(19500, w * h / 58));
  c.fillStyle = '#ffdf9f';
  for (let i = 0; i < flecks; i++) {
    const lane = i % 2;
    const u = rnd() - 0.5;
    const spread = pow(rnd(), 2) * (rnd() - 0.5);
    const v = 0.48 - u * 0.48 + sin(u * 6.3 + lane * 0.67) * 0.111 + spread * 0.45;
    const x = w * (0.5 + u);
    const y = h * v;
    const a = sin(PI * (0.5 + u)) * (0.18 + 0.72 * rnd());
    const r = (0.19 + pow(rnd(), 7) * 1.22) * Math.min(1.3, unit / 640);
    c.globalAlpha = a;
    if (i % 631 === 0) star(c, x, y, unit * 0.0047, '#fff0c6');
    else c.fillRect(x, y, r, r);
  }
  c.globalAlpha = 1;
  for (const [x, y, radius] of [
    [0.162, 0.42, 0.009],
    [0.283, 0.205, 0.005],
    [0.374, 0.107, 0.006],
    [0.78, 0.61, 0.006],
    [0.672, 0.809, 0.01],
    [0.65, 0.17, 0.008],
  ]) {
    const r = radius * unit;
    const g = c.createRadialGradient(w * x, h * y, 0, w * x, h * y, r * 5);
    g.addColorStop(0, '#ffcc805e');
    g.addColorStop(0.25, '#ffc05a1c');
    g.addColorStop(1, '#ffb34900');
    c.fillStyle = g;
    c.fillRect(x * w - 5 * r, y * h - 5 * r, 10 * r, 10 * r);
    star(c, x * w, y * h, r, '#ffe2a4');
  }
}

// 以钞票铜版的网纹排线绘制相互翻卷的缎带，明暗两版共用曲线母版。
export function etching(el, w, h, night = false, compact = false, closing = false) {
  const q = Math.min(2, Math.max(devicePixelRatio, 1.4), 3400 / w);
  el.width = w * q;
  el.height = h * q;
  const c = el.getContext('2d');
  c.scale(q, q);
  const rnd = random();
  const ink = night ? '238,194,121' : '158,111,42';
  const azure = night ? '133,174,226' : '90,113,148';
  // 透过金箔的微粒与星芒
  for (let i = 0; i < (night ? 1800 : 460); i++) {
    const x = rnd(),
      y = rnd(),
      intensity = !night && x < 0.5 && y < 0.76 ? 0.2 : 1;
    c.fillStyle = 'rgba(' + ink + ',' + rnd() * 0.57 * intensity + ')';
    c.beginPath();
    c.arc(x * w, y * h, 0.14 + pow(rnd(), 4) * 0.92, 0, PI * 2);
    c.fill();
  }
  for (const [x, y, r] of [
    [0.475, 0.68, 8],
    [0.537, 0.18, 5],
    [0.845, 0.132, 10],
    [0.934, 0.356, 5],
    [0.55, 0.765, 4],
    [0.906, 0.72, 6],
    [0.483, 0.304, 3],
    [0.71, 0.846, 4],
  ]) {
    if (!night && compact && y < 0.43) continue;
    star(c, x * w, y * h, r * (compact ? 0.6 : 1), night ? '#f4d599' : '#b78f4b');
  }
  const m = compact ? 0.66 : 1;
  const curve = (x, u, type) => {
    const w1 = 0.5 + 0.5 * cos(2 * PI * x - 1.6 + u * 2.3);
    let y;
    if (type === 0)
      y =
        0.93 -
        0.09 * sin(4.3 * x + 2.8) -
        0.122 * sin(7.63 * x + 1.6) -
        0.146 * sin(x * 3.1 + 2.9 * u + 0.46) -
        0.052 * u;
    if (type === 1)
      y = 0.935 + 0.175 * sin(4.3 * x - 0.8) - 0.126 * cos(x * 7.5 - 1.3 * u) + 0.15 * sin(x * 4.3 + 2.4 * u - 0.68);
    if (type === 2) y = 0.921 + 0.132 * cos(x * 5.5 + 1.83 * u - 0.54) + 0.064 * sin(10 * x + 5 * u) + 0.055 * u;
    if (type === 3) y = 0.933 + 0.115 * cos(x * 6.1 - 1.85 * u - 2.25) + 0.104 * sin(3.4 * x + 5.2 * u) + 0.12 * u;
    return 1 - (1 - y) * m + 0.024 * sin(17 * x + 4 * u + 0.5 * type) * w1 * m + (closing ? 0.052 : 0);
  };
  for (let layer = 0; layer < 4; layer++) {
    const color = layer === 0 || layer === 2 ? ink : azure;
    const count = compact ? 52 : 78;
    const fade = c.createLinearGradient(0, 0, w, 0);
    const stops =
      layer === 1
        ? [0.6, 0.05, 0.2, 0.65, 1]
        : layer === 2
          ? [0.55, 0.18, 0.65, 1, 0.95]
          : layer === 3
            ? [1, 0.45, 0.35, 0.65, 0.85]
            : [0.4, 0.04, 0.1, 0.63, 1];
    for (let i = 0; i < 5; i++)
      fade.addColorStop(i / 4, 'rgba(' + color + ',' + stops[i] * (night ? 0.42 : 0.64) + ')');
    c.strokeStyle = fade;
    c.lineWidth = compact ? 0.53 : 0.68;
    for (let i = 0; i < count; i++) {
      c.globalAlpha = (0.4 + 0.6 * sin((i / count) * PI)) * (layer === 1 ? 0.62 : 1);
      c.beginPath();
      for (let x = -2; x < w + 4; x += 3) c.lineTo(x, h * curve(x / w, i / count, layer));
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 1150; i++) {
    const x = rnd(),
      y = curve(x, rnd(), i % 4) + (rnd() - 0.5) * 0.085;
    if (x < 0.45 && y < 0.78) continue;
    c.fillStyle = 'rgba(' + ink + ',' + rnd() * 0.78 + ')';
    c.beginPath();
    c.arc(x * w, y * h, 0.1 + pow(rnd(), 5) * 1.4, 0, 2 * PI);
    c.fill();
  }
}

// 火星的源点投影自实际模型，反向滚动按相同轨迹收回，不用定时器。
export function sparks(canvas, frame, enabled, p, time) {
  if (!frame) return;
  const { project, fill, cut, press } = frame;
  const s = canvas.width;
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, s, s);
  if (!enabled) return;
  const carving = cut > 0 && cut < 1,
    filling = fill > 0 && fill < 1,
    striking = press > 0 && press < 1;

  const rnd = random(72);
  c.globalCompositeOperation = 'lighter';
  function coal(x, y, r, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,229,' + a + ')');
    g.addColorStop(0.11, 'rgba(255,208,98,' + a * 0.88 + ')');
    g.addColorStop(0.33, 'rgba(254,120,26,' + a * 0.42 + ')');
    g.addColorStop(1, 'rgba(251,98,15,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // 真实外缘上的两道掠光，跟随投影，而非固定在屏幕上。
  if (p < 0.8) {
    for (let i = 0; i < 2; i++) {
      const angle = 2.2 + Math.PI * i + Math.sin(time * 0.51 + i) * 0.3 + p * 4;
      const [x, y] = project(Math.cos(angle) * 0.977, Math.sin(angle) * 0.977, p > 0.55 ? -0.102 : 0.102);
      const blink = pow(Math.max(0, cos(time * 1.66 + i * PI + p * 17)), 6);
      if (blink < 0.03) continue;
      c.save();
      coal(x * s, y * s, 0.068 * s, blink * 0.9);
      c.translate(x * s, y * s);
      c.rotate(0.33);
      c.scale(0.55, 1);
      c.globalAlpha = blink * 0.84;
      star(c, 0, 0, 0.055 * s, '#fff7d4');
      c.restore();
    }
  }
  if (!(carving || filling || striking)) return;
  const prog = carving ? cut : filling ? fill : press;
  const intensity = Math.min(1, prog * 9, (1 - prog) * 10);
  const row =
    cut < 0.23
      ? [0, 0.23, 0.4, 0.423]
      : cut < 0.51
        ? [0.23, 0.28, 0.66, 0.144]
        : cut < 0.74
          ? [0.51, 0.23, 0.51, -0.092]
          : [0.74, 0.26, 0.53, -0.407];
  const x = row[2] * (1 - (2 * (cut - row[0])) / row[1]);
  if (carving) {
    const [u, v] = project(x, row[3] + 0.023 * sin(110 * cut), -0.088);
    coal(u * s, v * s, 0.048 * s, intensity);
  }
  for (let i = 0; i < (carving ? 44 : 240); i++) {
    const a = rnd() * 2 * PI,
      t = (rnd() + prog * 3) % 1;
    let q;
    if (carving) q = project(x, row[3] + 0.012 * cos(a), -0.09);
    if (filling) {
      const d = 1.38 - prog * 2.76,
        y = -0.9 + 1.8 * rnd(),
        k = (d + 0.84 * y) / 0.52;
      if (y * y + k * k > 0.76) continue;
      q = project(k, y, 0.119);
    }
    if (striking) q = project((prog * 1.6 - 0.23) * cos(a), (prog * 1.6 - 0.23) * sin(a), 0.104);
    const f = (0.02 + 0.085 * rnd()) * t;
    const xx = (q[0] + f * cos(a)) * s,
      yy = (q[1] + f * sin(a) + t * t * 0.022) * s;
    const alpha = (1 - t) * intensity;
    coal(xx, yy, (0.001 + rnd() * 0.005) * s, alpha);
    c.beginPath();
    c.moveTo(xx, yy);
    c.lineTo(xx + s * f * 0.12 * cos(a), yy + s * f * 0.12 * sin(a));
    c.lineWidth = 0.0012 * s;
    c.strokeStyle = 'rgba(255,218,139,' + alpha + ')';
    c.stroke();
  }
}

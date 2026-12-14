// 星云的密度场只在尺寸改变时采样，移动镜头时整层做远景视差。
function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const clamp = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const TAU = 2 * Math.PI;

function nebula(canvas, w, h) {
  const factor = Math.min(devicePixelRatio, 1.5, 1600 / Math.max(w, h));
  const W = canvas.width = Math.round(w * factor);
  const H = canvas.height = Math.round(h * factor);
  const ctx = canvas.getContext('2d', { alpha: false });
  const rng = randomSource(3951);
  const table = Float32Array.from({ length: 65536 }, () => rng() - .5);
  function noise(x, y) {
    const u = Math.floor(x), v = Math.floor(y);
    const a = smooth(x - u), b = smooth(y - v);
    const p = (u + 381 * v) & 65535;
    return mix(mix(table[p], table[(p + 1) & 65535], a),
      mix(table[(p + 381) & 65535], table[(p + 382) & 65535], a), b);
  }
  const image = ctx.createImageData(W, H);
  const pixels = image.data;
  const short = Math.min(W, H);
  for (let j = 0, index = 0; j < H; j++) {
    const y = j / H - .5;
    for (let i = 0; i < W; i++) {
      const x = i / W - .5;
      const u = x * 3.8 - y * 2.1;
      const v = (y + x * .64) * 4;
      const warp = noise(u + 7, v + 4) * .55 + .15 * noise(3 * u, v * 3);
      let cloud = 0, freq = 1, amp = .72;
      for (let k = 0; k < 7; k++) {
        cloud += noise((u - warp) * freq + 2.15, (v + warp) * freq * 2.2) * amp;
        freq *= 2.13;
        amp *= .63;
      }
      const axis = v + .57 * warp + cloud * .38;
      const mist = Math.exp(-Math.abs(axis) * 2.5) * clamp(.45 + cloud * 1.6);
      const veil = Math.exp(-Math.abs(axis + .12) * 8) * clamp(.5 + cloud);
      const fade = clamp((x*x + y*y) * 12);
      const edge = clamp(1.1 - y*y * 2.8 - x*x * 1.2);
      const band = edge * (.21 + fade * .94) * (mist * 1.45 + veil * .64);
      const blue = edge * (.6 + .4 * cloud) * Math.exp(-Math.abs(v) * .8);
      const warm = band * clamp(.36 - .72 * x + cloud) * .63;
      const grain = (rng() + rng() - 1) * (5.2 + 16 * band);
      pixels[index++] = 4 + edge * 3 + blue * 8 + band * 22 + warm * 81 + grain;
      pixels[index++] = 8 + edge * 5 + blue * 24 + band * 54 + warm * 42 + grain;
      pixels[index++] = 17 + edge * 12 + blue * 65 + band * 101 + grain;
      pixels[index++] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  const unit = Math.max(.7, short / 960);
  for (let i = 0; i < 10400; i++) {
    const free = i < 2550;
    const x = rng();
    const y = free ? rng() : .5 - (x - .5) * .64 + (rng()+rng()+rng()-1.5)*(.04 + .18*rng()) + .027*Math.cos(19*x);
    const power = Math.pow(rng(), 5);
    const intensity = (.13 + power * .82) * (free ? .96 : .62);
    const warm = rng() < (free ? .37 : .63);
    ctx.fillStyle = warm ? 'rgb(255,203,136)' : 'rgb(188,218,255)';
    ctx.globalAlpha = intensity;
    ctx.beginPath();
    ctx.arc(W*x, H*y, unit * (.24 + power * (free ? 1.08 : .64)), 0, TAU);
    ctx.fill();
    if (power > .92 && free) {
      const r = (4 + rng() * 8) * unit;
      const glow = ctx.createRadialGradient(W*x,H*y,0,W*x,H*y,r);
      glow.addColorStop(0, warm ? '#ffbf744d' : '#97c8ff52');
      glow.addColorStop(1,'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(W*x-r,H*y-r,2*r,2*r);
    }
  }
}

function glint(c, x, y, r, opacity) {
  c.save();
  c.translate(x,y);
  c.globalAlpha = opacity;
  const g = c.createRadialGradient(0,0,0,0,0,2*r);
  g.addColorStop(0, '#ffedbaaa');
  g.addColorStop(.17, '#ffba5b3d');
  g.addColorStop(1, '#ffbe6800');
  c.fillStyle = g;
  c.fillRect(-2*r,-2*r,4*r,4*r);
  c.fillStyle = '#fff4ce';
  c.beginPath();
  c.moveTo(0,-r);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(.04*r,-.05*r,r,0);
    c.rotate(Math.PI/2);
  }
  c.fill();
  c.restore();
}

// 两种编排共享轨道参数，星环模式下标记始终与徽章同心。
export function orbitShape(w, h) {
  const tall = w < h;
  return tall
    ? { rx: Math.min(h*.306,w*.61), ry: w*.348, tilt: -1.28 }
    : { rx: Math.min(w*.365,h*.69), ry: h*.266, tilt: -.28 };
}

export function sky() {
  const dust = document.querySelector('#dust');
  const paths = document.querySelector('#paths');
  const c = paths.getContext('2d');
  let w, h;
  const sparks = [[.12,.49,7],[.393,.237,10],[.72,.298,5],[.891,.66,12],[.585,.72,6],[.28,.84,4],[.797,.125,5],[.17,.236,5]];
  function resize(width,height) {
    w = width; h = height;
    const dpr = Math.min(devicePixelRatio, 2);
    paths.width = w*dpr; paths.height = h*dpr;
    c.setTransform(dpr,0,0,dpr,0,0);
    nebula(dust,w,h);
  }
  function draw(t, dx, dy, gather, focus, angle) {
    dust.style.transform = 'translate3d(' + (-dx*w*.009) + 'px,' + (-dy*h*.009) + 'px,0)';
    c.clearRect(0,0,w,h);
    const short = Math.min(w,h);
    const {rx,ry,tilt} = orbitShape(w,h);
    const show = 1 - focus;
    c.save();
    c.translate(w*.5-dx*7*show,h*.5-dy*7*show);
    c.rotate(tilt + .012*Math.sin(.17*t));
    const line = (x,y,alpha,offset=0) => {
      c.beginPath();
      c.ellipse(0,0,x,y,offset,0,TAU);
      c.strokeStyle = 'rgba(255,214,152,' + alpha + ')';
      c.lineWidth = .8;
      c.stroke();
    };
    const a = rx*(1+.28*(1-gather)), b = ry*(1-.11*(1-gather));
    line(a,b,show*(.32+.23*gather));
    line(a*1.021,b*1.024,.15*show);
    line(a*1.39,b*1.31,.19*show,-.1);
    line(a*.92,b*1.73,.15*show,.065);
    // 绕行时出现分度尺。
    if (gather > .01) {
      for (let j=0; j<120; j++) {
        const phase = j*TAU/120+angle;
        const x = Math.cos(phase), y = Math.sin(phase);
        const len = j%10 ? 3 : 10;
        c.beginPath(); c.moveTo(x*(a-7),y*(b-7)); c.lineTo(x*(a-7-len),y*(b-7-len));
        c.strokeStyle = 'rgba(255,222,162,' + (.4*gather*show) + ')';
        c.stroke();
      }
    }
    for (let j=0; j<6; j++) {
      const phase = .057*t+j*1.047;
      const ray = j%3 === 0;
      glint(c, a*Math.cos(phase), b*Math.sin(phase), ray ? short*.014 : short*.005,.9*show);
    }
    c.restore();
    sparks.forEach(([x,y,r],i) => glint(c,w*x-dx*12,h*y-dy*12,r*(w<600?.72:1),.62+.32*Math.sin(i+t*1.2)));
  }
  return { resize, draw };
}
